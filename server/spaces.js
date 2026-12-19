import { desks } from './desks.js';
import { validRecords } from '../record-validation.js';
const fail = (status) => {
  throw Object.assign(new Error('request'), { status });
};

// Each statement checks the old revision. The final UPDATE consumes it within
// the same transaction. A rejected stale batch therefore has no side effects.
async function saveRecords(db, owner, id, revision, data) {
  const { projects, tasks = [] } = data;
  if (!validRecords(data)) fail(400);
  const match = 'owner=? AND id=? AND revision=?';
  const guard = 'EXISTS (SELECT 1 FROM spaces WHERE ' + match + ')';
  const key = [owner, id, revision];
  const remove = (table) => [
    'DELETE FROM ' + table + ' WHERE owner=? AND space=? AND ' + guard,
    owner,
    id,
    ...key,
  ];
  const insert = (table, items, extra = '') => [
    'INSERT INTO ' +
      table +
      " SELECT ?,?,json_extract(value,'$.id')," +
      extra +
      'key,value FROM json_each(?) WHERE ' +
      guard,
    owner,
    id,
    JSON.stringify(items),
    ...key,
  ];
  const raw = JSON.stringify({ ...data, projects: [], tasks: [] });
  const changed = await db.batch([
    [
      'INSERT OR IGNORE INTO project_backup SELECT owner,id,revision,raw FROM spaces WHERE ' +
        match,
      ...key,
    ],
    remove('tasks'),
    remove('projects'),
    insert('projects', projects),
    insert('tasks', tasks, "json_extract(value,'$.projectId'),"),
    [
      'UPDATE spaces SET raw=?,separated=1,revision=revision+1 WHERE ' + match,
      raw,
      ...key,
    ],
  ]);
  if (!changed) fail(409);
  return { revision: revision + 1 };
}

const readRecords = `SELECT raw, revision, separated,
 (SELECT json_group_array(data) FROM (SELECT data FROM projects WHERE owner=s.owner AND space=s.id ORDER BY position)) AS projects,
 (SELECT json_group_array(data) FROM (SELECT data FROM tasks WHERE owner=s.owner AND space=s.id ORDER BY position)) AS tasks
 FROM spaces s WHERE owner=? AND id=?`;

export async function spaces(db, owner, path, method, parse) {
  const desk = path.match(/^\/api\/desks\/(main|[a-f0-9-]{36})$/);
  if (desk) return desks(db, owner, desk[1], method, parse);
  const versionOnly = method === 'GET' && path.endsWith('/revision');
  if (versionOnly) path = path.slice(0, -'/revision'.length);
  const match = path.match(/^\/api\/spaces\/(main|[a-f0-9-]{36})$/);
  if (!match) fail(404);
  const id = match[1];
  if (method === 'GET') {
    const record = await db.first(
      versionOnly
        ? 'SELECT revision FROM spaces WHERE owner=? AND id=?'
        : readRecords,
      owner,
      id,
    );
    if (!record) fail(404);
    if (versionOnly) return record;
    let { raw, revision } = record;
    if (record.separated) {
      const data = JSON.parse(raw);
      for (const field of ['projects', 'tasks'])
        data[field] = JSON.parse(record[field]).map((value) =>
          JSON.parse(value),
        );
      raw = JSON.stringify(data);
    }
    return { raw, revision };
  }
  const body = await parse();
  if (method === 'PATCH' || method === 'POST') {
    const name =
      typeof body.name === 'string' ? body.name.trim().normalize() : '';
    if (!name || name.length > 40) fail(400);
    const sql =
      method === 'POST'
        ? 'INSERT OR IGNORE INTO spaces(name,slug,owner,id) VALUES(?,?,?,?)'
        : 'UPDATE OR IGNORE spaces SET name=?,slug=? WHERE owner=? AND id=?';
    const result = await db.run(
      sql,
      name,
      name.toLocaleLowerCase('lt'),
      owner,
      id,
    );
    if (!result) fail(409);
    return { name };
  }
  if (method !== 'PUT') fail(405);
  const { raw, revision } = body;
  if (typeof raw !== 'string' || !Number.isSafeInteger(revision)) fail(400);
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    fail(400);
  }
  if (!Array.isArray(data?.groups)) fail(400);
  if ('projects' in data) return saveRecords(db, owner, id, revision, data);
  const result = await db.run(
    'UPDATE spaces SET raw=?,revision=revision+1 WHERE owner=? AND id=? AND revision=? AND separated=0',
    raw,
    owner,
    id,
    revision,
  );
  if (!result) fail(409);
  return { revision: revision + 1 };
}
