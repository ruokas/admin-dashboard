const fail = (status) => {
  throw Object.assign(new Error('request'), { status });
};

export async function spaces(db, owner, path, method, parse) {
  const versionOnly = method === 'GET' && path.endsWith('/revision');
  if (versionOnly) path = path.slice(0, -'/revision'.length);
  const match = path.match(/^\/api\/spaces\/(main|[a-f0-9-]{36})$/);
  if (!match) fail(404);
  const id = match[1];
  if (method === 'GET') {
    const record = await db.first(
      versionOnly
        ? 'SELECT revision FROM spaces WHERE owner=? AND id=?'
        : 'SELECT raw, revision FROM spaces WHERE owner=? AND id=?',
      owner,
      id,
    );
    if (!record) fail(404);
    return record;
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
  const result = await db.run(
    'UPDATE spaces SET raw=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?',
    raw,
    owner,
    id,
    revision,
  );
  if (!result) fail(409);
  return { revision: revision + 1 };
}
