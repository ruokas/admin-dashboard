import test from 'node:test';
import assert from 'node:assert/strict';
import { preferences, notices } from '../overview.js';
import { browserStore, openWorkspace } from '../workspace-store.js';

test('Apžvalga išlaiko pasirinktą eilę, atmeta nežinomas skiltis ir pasikartojimus', () => {
  assert.deepEqual(
    preferences({ stats: false, visible: ['library', 'x', 'day', 'library'] }),
    { stats: false, visible: ['library', 'day'] },
  );
  assert.deepEqual(preferences({ visible: [] }), preferences());
});

test('Pranešimai rodomi tik aktualiems darbams ir vėl išryškėja pasikeitus terminui', () => {
  const task = { due: '2026-12-31' };
  const tasks = [
    { due: '2027-01-02' },
    task,
    { due: '2026-12-03', done: true },
    { due: '2027-01-01' },
  ];
  const events = notices(tasks, '2026-12-31');
  assert.deepEqual(
    events.map((n) => n.label),
    ['Šiandien', 'Rytoj'],
  );
  task.readNotice = events[0].token;
  assert.ok(notices(tasks, '2026-12-31')[0].read);
  assert.equal(notices(tasks, '2027-01-01')[0].read, false);
  task.due = '2026-12-28';
  assert.equal(notices(tasks, '2026-12-31')[0].read, false);
});

test('Sugadinta versija neperrašoma ir originalą galima atkurti', async () => {
  for (const raw of ['{', 'null', '{}', '{"groups":false}']) {
    let writes = 0;
    const store = { read: () => ({ raw }), write: () => writes++ };
    await assert.rejects(
      openWorkspace('main', store, () => {}),
      { message: 'invalid', raw },
    );
    assert.equal(writes, 0);
  }
});

test('Pasenęs skirtukas neperrašo naujesnio įrašo', async () => {
  let raw = null;
  const backend = browserStore({
    getItem: () => raw,
    setItem: (key, value) => {
      raw = value;
    },
  });
  const a = await openWorkspace('main', backend, () => {});
  let error, backup;
  const b = await openWorkspace('main', backend, (e, data) => {
    error = e;
    backup = data;
  });
  await a.commit({ groups: [], title: 'A' });
  await b.commit({ groups: [], title: 'B' });
  assert.equal(JSON.parse(raw).title, 'A');
  assert.equal(error.message, 'conflict');
  assert.equal(JSON.parse(backup).title, 'B');
  assert.ok(b.pending);
});

test('Asinchroniniai įrašymai vyksta paeiliui naudojant naujausią versiją', async () => {
  const writes = [];
  let release;
  const backend = {
    read: async () => ({ raw: null, revision: 0 }),
    write: async (space, raw, rev) => {
      writes.push([space, JSON.parse(raw).title, rev]);
      if (!rev)
        await new Promise((r) => {
          release = r;
        });
      return rev + 1;
    },
  };
  const store = await openWorkspace('test', backend, () => {});
  const saving = store.commit({ title: 'pirma' });
  store.commit({ title: 'antra' });
  store.commit({ title: 'trečia' });
  assert.ok(store.pending);
  release();
  await saving;
  assert.deepEqual(writes, [
    ['test', 'pirma', 0],
    ['test', 'trečia', 1],
  ]);
  assert.equal(store.pending, false);
});

test('Laikinai nepavykus išsaugoti, galima pakartoti įrašymą', async () => {
  let failed = true;
  const statuses = [];
  const store = await openWorkspace(
    'main',
    {
      read: () => ({ raw: null }),
      write: () => {
        if (failed) throw new Error('quota');
        return 'v1';
      },
    },
    (e) => statuses.push(e?.message),
  );
  await store.commit({ groups: [] });
  assert.ok(store.pending);
  failed = false;
  await store.retry();
  assert.equal(store.pending, false);
  assert.deepEqual(statuses, ['quota', undefined]);
});
