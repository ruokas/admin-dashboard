import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { worker } from '../server/sites.js';

test('Sites D1 – paskyrų izoliacija, pervadinimas, versijos ir pakartotinis atvėrimas', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync('drizzle/0000_spaces.sql', 'utf8'));
  db.exec(readFileSync('drizzle/0001_projects.sql', 'utf8'));
  const DB = {
    prepare: (sql) => ({
      bind: (...args) => ({
        first: () => db.prepare(sql).get(...args),
        run: () => ({ meta: db.prepare(sql).run(...args) }),
        all: () => ({ results: db.prepare(sql).all(...args) }),
      }),
    }),
    batch: (commands) => commands.map((c) => c.all()),
  };
  const origin = 'https://demo.invalid';
  const call = (owner, path = 'account', method = 'GET', data, user = owner) =>
    worker({}).fetch(
      new Request(origin + '/api/' + path, {
        method,
        headers: {
          'oai-authenticated-user-id': owner,
          'X-ED-User': user,
          Origin: origin,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      }),
      { DB },
    );
  assert.equal((await call('')).status, 401);
  for (const id of ['a', 'b'])
    assert.equal((await (await call(id)).json()).spaces.length, 1);
  const path = 'spaces/main',
    raw =
      '{"groups":[{"items":[{"id":"s","url":"https://demo.invalid/"}]}],"tasks":[{"title":"Bandymas","due":"2026-12-15","systemId":"s"}]}';
  const save = () => call('a', path, 'PUT', { raw, revision: 0 });
  assert.equal((await save()).status, 200);
  assert.equal((await save()).status, 409);
  assert.deepEqual(await (await call('a', path + '/revision')).json(), {
    revision: 1,
  });
  assert.equal(
    (await call('b', path + '/revision', 'GET', undefined, 'a')).status,
    401,
  );
  assert.deepEqual(await (await call('b', path + '/revision')).json(), {
    revision: 0,
  });
  assert.equal(
    (await call('b', path, 'PUT', { raw, revision: 0 }, 'a')).status,
    401,
  );
  assert.equal((await (await call('b', path)).json()).raw, null);
  const other = 'spaces/00000000-0000-0000-0000-000000000001';
  const create = () => call('a', other, 'POST', { name: 'Kopija' });
  assert.equal((await create()).status, 200);
  assert.equal((await create()).status, 409);
  assert.equal((await call('b', other)).status, 404);
  assert.equal((await call('b', other, 'PATCH', { name: 'Kita' })).status, 409);
  assert.equal((await call('a', path, 'PATCH', { name: 'Pirma' })).status, 200);
  assert.deepEqual(
    (await (await call('a')).json()).spaces.map((x) => x.name),
    ['Pirma', 'Kopija'],
  );
  assert.deepEqual(await (await call('a', path)).json(), { raw, revision: 1 });
  db.exec(readFileSync('drizzle/0002_desks.sql', 'utf8'));
  const load = async (owner) => (await call(owner, 'desks/main')).json();
  const original = await load('a');
  assert.equal(original.desk.data[0].url, 'https://demo.invalid/');
  const saveDesk = (body) => call('a', 'desks/main', 'PUT', body);
  assert.equal((await saveDesk(original)).status, 200);
  assert.equal((await saveDesk(original)).status, 409);
  const updated = await load('a');
  updated.desk.pins = [0];
  assert.equal((await saveDesk(updated)).status, 200);
  assert.equal((await saveDesk(updated)).status, 409);
  assert.deepEqual(await load('a'), { ...updated, revision: 2 });
  assert.equal((await load('b')).desk.data.length, 0);
  assert.equal(
    (await call('b', 'desks/main', 'PUT', updated, 'a')).status,
    401,
  );
  const privatePath = other.replace('spaces', 'desks');
  assert.equal((await call('b', privatePath)).status, 404);
  assert.equal((await call('b', privatePath, 'PUT', original)).status, 409);
  updated.desk.data[0].url = 'javascript:alert(1)';
  assert.equal((await saveDesk({ ...updated, revision: 2 })).status, 400);
  assert.deepEqual(await (await call('a', path)).json(), { raw, revision: 1 });
});
