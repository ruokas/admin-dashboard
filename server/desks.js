import { fromLegacy, validDesk } from '../desk-model.js';

export async function desks(db, owner, id, method, parse) {
  const reject = (status) => {
    throw Object.assign(new Error('desk'), { status });
  };
  const key = [String(owner), id];
  if (method === 'GET') {
    const row = await db.first(
      'SELECT d.content,d.revision,CASE WHEN d.content IS NULL THEN s.raw END AS legacy FROM spaces s LEFT JOIN desks d ON d.owner=s.owner AND d.space=s.id WHERE s.owner=? AND s.id=?',
      ...key,
    );
    if (!row) reject(404);
    return {
      revision: row.revision || 0,
      desk: row.content
        ? JSON.parse(row.content)
        : fromLegacy(JSON.parse(row.legacy || 'null')),
    };
  }
  if (method !== 'PUT') reject(405);
  const { revision, desk } = await parse();
  if (!Number.isSafeInteger(revision) || revision < 0 || !validDesk(desk))
    reject(400);
  const content = JSON.stringify(desk);
  if (new TextEncoder().encode(content).length > 1500000) reject(413);
  const changed =
    revision === 0
      ? await db.run(
          'INSERT INTO desks(owner,space,revision,content) SELECT owner,id,1,? FROM spaces WHERE owner=? AND id=? ON CONFLICT(owner,space) DO NOTHING',
          content,
          ...key,
        )
      : await db.run(
          'UPDATE desks SET content=?,revision=revision+1 WHERE owner=? AND space=? AND revision=?',
          content,
          ...key,
          revision,
        );
  if (!changed) reject(409);
  return { revision: revision + 1 };
}
