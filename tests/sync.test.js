import test from 'node:test';
import assert from 'node:assert/strict';
import { openWorkspace } from '../workspace-store.js';

function setup() {
  let record = {
    raw: JSON.stringify({ groups: [], tasks: [{ id: 'a', title: 'A' }] }),
    revision: 1,
  };
  const db = {
    read: () => record,
    version: () => record.revision,
    write: (id, raw, rev) => {
      if (rev !== record.revision) throw new Error('conflict');
      record = { raw, revision: rev + 1 };
      return record.revision;
    },
  };
  return db;
}
const open = (db, status = () => {}) => openWorkspace('demo', db, status);
const rename = (store, title) => {
  store.initial.tasks[0].title = title;
  return store.commit(store.initial);
};

test('Atverta forma ir vėluojantis GET neperrašo naujo vietinio pakeitimo', async () => {
  const db = setup(),
    a = await open(db),
    b = await open(db);
  await rename(a, 'PC');
  let safe = false;
  await b.sync(
    () => safe,
    () => assert.fail(),
  );
  safe = true;
  await b.sync(
    () => safe,
    (data) => assert.equal(data.tasks[0].title, 'PC'),
  );
  const read = db.read,
    before = read();
  let release;
  db.read = () =>
    new Promise((r) => {
      release = r;
    });
  db.version = () => 3;
  const refresh = b.sync(
    () => safe,
    () => assert.fail(),
  );
  await Promise.resolve();
  await b.commit({ ...JSON.parse(before.raw), tasks: [] });
  release(before);
  await refresh;
  assert.equal(read().revision, 3);
  assert.deepEqual(JSON.parse(read().raw).tasks, []);
});

test('Po ryšio sutrikimo įrašoma naujausia kopija, dingęs patvirtinimas nekuria dublikato', async () => {
  const db = setup(),
    write = db.write,
    b = await open(db);
  db.write = () => {
    throw new TypeError('offline');
  };
  await rename(b, 'B');
  await rename(b, 'C');
  assert.ok(b.pending);
  db.write = (...args) => {
    write(...args);
    throw new TypeError('timeout');
  };
  await b.sync(
    () => true,
    () => assert.fail(),
  );
  db.write = write;
  await b.sync(
    () => true,
    () => assert.fail(),
  );
  assert.equal(db.version(), 2);
  assert.equal(JSON.parse(db.read().raw).tasks[0].title, 'C');
  assert.equal(b.pending, false);
});

test('Patvirtintas pavadinimas nekeičia kito įrenginio duomenų ir tikrina versiją pakartotinai', async () => {
  const db = setup(),
    a = await open(db);
  let error;
  const b = await open(db, (e) => {
    error = e;
  });
  a.initial.tasks.push({ id: 'b', title: 'Kitas' });
  await rename(a, 'PC');
  await rename(b, 'Tel');
  assert.equal(error.rename.remote, 'PC');
  await b.sync(
    () => true,
    () => assert.fail(),
  );
  assert.equal(db.version(), 2);
  await rename(a, 'PC2');
  await b.resolve(() => {}, true);
  assert.equal(error.rename.remote, 'PC2');
  await b.resolve(() => {}, true);
  assert.equal(db.version(), 4);
  assert.deepEqual(
    JSON.parse(db.read().raw).tasks.map((t) => t.title),
    ['Tel', 'Kitas'],
  );
});

test('Pašalintas darbas negrąžinamas, serverio kopija atveriama be įrašymo', async () => {
  const db = setup(),
    a = await open(db);
  let error;
  const b = await open(db, (e) => {
    error = e;
  });
  await a.commit({ groups: [], tasks: [] });
  await rename(b, 'Tel');
  assert.equal(error.rename, undefined);
  b.resolve(() => assert.fail(), true);
  assert.ok(b.pending);
  b.resolve((data) => assert.deepEqual(data.tasks, []), false);
  assert.equal(b.pending, false);
  assert.equal(db.version(), 2);
});
