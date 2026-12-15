/* eslint-env node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createHub } from '../server/server.js';

test('Paskyrų darbo erdvės atskirtos, įrašymas tikrina versiją ir sesiją', async (t) => {
  const server = createHub(':memory:');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const credentials = { login: 'bandymas', password: randomUUID() };
  async function call(
    path,
    method = 'GET',
    body,
    cookie = '',
    login = credentials.login,
  ) {
    return fetch(origin + '/api/' + path, {
      method,
      headers: {
        origin,
        cookie,
        'content-type': 'application/json',
        'x-ed-user': login,
      },
      body: JSON.stringify(body),
    });
  }
  async function session(action, user) {
    const response = await call(action, 'POST', user);
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  }
  const first = await session('register', credentials);
  const space = 'spaces/main';
  const raw = JSON.stringify({ groups: [], tasks: [{ title: 'Bandymas' }] });
  assert.equal(
    (await call(space, 'PUT', { raw, revision: 0 }, first)).status,
    200,
  );
  assert.equal(
    (await call(space, 'PUT', { raw, revision: 0 }, first)).status,
    409,
  );
  const second = await session('login', credentials);
  assert.deepEqual(await (await call(space, 'GET', undefined, second)).json(), {
    raw,
    revision: 1,
  });
  const other = await session('register', {
    login: 'kita',
    password: randomUUID(),
  });
  assert.equal((await call(space, 'GET', undefined, other)).status, 401);
  assert.equal(
    (await (await call(space, 'GET', undefined, other, 'kita')).json()).raw,
    null,
  );
  const upgraded = JSON.stringify({
    groups: [],
    projects: [{ id: 'p', title: 'Projektas', group: 1 }],
    tasks: [{ id: 't', projectId: 'p', title: 'Bandymas', due: '2026-12-15' }],
  });
  assert.equal(
    (await call(space, 'PUT', { raw: upgraded, revision: 1 }, first)).status,
    200,
  );
  assert.deepEqual(await (await call(space, 'GET', undefined, second)).json(), {
    raw: upgraded,
    revision: 2,
  });
  assert.equal(
    (await call(space, 'PUT', { raw: upgraded, revision: 1 }, first)).status,
    409,
  );
  await call('logout', 'POST', {}, first);
  assert.equal((await call('account', 'GET', undefined, first)).status, 401);
});
