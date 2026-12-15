import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { spaces } from '../server/spaces.js';
import { addExamples } from '../project-examples.js';
import { historyTracker, removeProject } from '../project-model.js';
import { workload } from '../resources.js';
import { transition } from '../planner.js';
import { openWorkspace } from '../workspace-store.js';
const old = {
  groups: [],
  tasks: [{ id: 'a', title: 'Senas', due: '2026-12-15', period: 'weekly' }],
};
function database(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(
    'PRAGMA foreign_keys=ON;' + readFileSync('drizzle/0000_spaces.sql', 'utf8'),
  );
  for (const owner of ['a', 'b'])
    db.prepare('INSERT INTO spaces VALUES(?,?,?,?,?,?)').run(
      owner,
      'main',
      'Main',
      'main',
      JSON.stringify(old),
      3,
    );
  db.exec(readFileSync('drizzle/0001_projects.sql', 'utf8'));
  const first = (sql, ...args) => db.prepare(sql).get(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args).changes;
  const batch = (queries) => {
    db.exec('BEGIN');
    try {
      const result = queries.map((q) => run(...q)).at(-1);
      db.exec('COMMIT');
      return result;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
  const call = (owner, body) =>
    spaces(
      { first, run, batch },
      owner,
      '/api/spaces/main',
      body ? 'PUT' : 'GET',
      () => body,
    );
  return { db, first, call };
}
const examples = () => {
  const data = structuredClone(old);
  let n = 0;
  const seed = () => addExamples(data, [], () => String(++n));
  assert.ok(seed());
  assert.equal(seed(), false);
  return data;
};
test('Ankstesnė schema, nekintama kopija, paskyrų izoliacija ir pasenusios versijos apsauga', async (t) => {
  const { first, call } = database(t);
  const original = await call('a');
  assert.equal(original.raw, JSON.stringify(old));
  const data = examples(),
    raw = JSON.stringify(data);
  await call('a', { raw, revision: 3 });
  assert.deepEqual(await call('b'), original);
  assert.deepEqual(await call('a'), { raw, revision: 4 });
  assert.equal(first("SELECT count(*) n FROM tasks WHERE owner='a'").n, 23);
  assert.equal(first("SELECT count(*) n FROM projects WHERE owner='a'").n, 6);
  assert.equal(
    first("SELECT raw FROM project_backup WHERE owner='a'").raw,
    original.raw,
  );
  data.tasks.pop();
  await assert.rejects(call('a', { raw: JSON.stringify(data), revision: 3 }), {
    status: 409,
  });
  await assert.rejects(call('a', { raw: original.raw, revision: 4 }), {
    status: 409,
  });
  assert.equal((await call('a')).raw, raw);
  await call('b', { raw: JSON.stringify(data), revision: 3 });
  assert.equal((await call('a')).raw, raw);
  assert.equal(JSON.parse((await call('b')).raw).tasks.length, 22);
  const restore = JSON.parse(
    first("SELECT raw FROM project_backup WHERE owner='a'").raw,
  );
  await call('a', {
    raw: JSON.stringify({ ...restore, projects: [] }),
    revision: 4,
  });
  assert.deepEqual(JSON.parse((await call('a')).raw), { ...old, projects: [] });
  assert.equal(
    first("SELECT raw FROM project_backup WHERE owner='a'").raw,
    original.raw,
  );
});
test('Nesėkminga operacija ir netinkami ryšiai nekeičia ankstesnių įrašų', async (t) => {
  const { call, db } = database(t),
    data = examples(),
    raw = JSON.stringify(data);
  await call('a', { raw, revision: 3 });
  data.tasks[0].projectId = 'missing';
  await assert.rejects(call('a', { raw: JSON.stringify(data), revision: 4 }), {
    status: 400,
  });
  db.exec(
    "CREATE TRIGGER broken BEFORE INSERT ON tasks BEGIN SELECT RAISE(ABORT,'test failure'); END",
  );
  await assert.rejects(call('a', { raw, revision: 4 }), /test failure/);
  assert.deepEqual(await call('a'), { raw, revision: 4 });
});
test('Projekto darbų būsenos, kartojimas, istorija ir atsiejimas', () => {
  const data = examples(),
    log = historyTracker(data),
    task = data.tasks[1];
  const { counts } = workload(data.tasks, '2026-12-15');
  assert.equal(counts.blocked, 3);
  assert.equal(counts.idea, 1);
  assert.equal(
    Object.values(counts).reduce((a, b) => a + b),
    23,
  );
  task.period = 'weekly';
  task.done = false;
  const next = transition(data.tasks, task, 'done', () => 'next');
  assert.equal(next.projectId, task.projectId);
  assert.ok(next.checks.every((v) => !v.done));
  task.role = 'Testas';
  log.track(data);
  assert.match(task.history[0].text, /Atsakomybė/);
  removeProject(data, task.projectId);
  assert.ok(!task.projectId && !next.projectId);
  assert.equal(data.tasks.length, 24);
});
test('Vienalaikis pervadinimas išsaugo abiejų pakeitimų istoriją', async () => {
  const data = examples();
  let record = { raw: JSON.stringify(data), revision: 0 },
    conflict;
  const backend = {
    read: () => record,
    write: (id, raw, rev) => {
      if (rev !== record.revision) throw new Error('conflict');
      record = { raw, revision: rev + 1 };
      return rev + 1;
    },
  };
  const open = () =>
    openWorkspace('main', backend, (e) => {
      conflict = e;
    });
  const a = await open(),
    b = await open();
  for (const [client, title] of [
    [a, 'A'],
    [b, 'B'],
  ]) {
    const log = historyTracker(client.initial);
    client.initial.tasks[0].title = title;
    log.track(client.initial);
    await client.commit(client.initial);
  }
  assert.equal(conflict.rename.local, 'B');
  await b.resolve(() => {}, true);
  const task = JSON.parse(record.raw).tasks[0];
  assert.equal(task.title, 'B');
  assert.equal(task.history.length, 2);
});
