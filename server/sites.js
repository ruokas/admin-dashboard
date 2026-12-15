import { spaces } from './spaces.js';

const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src https:; img-src 'self' data: https:; base-uri 'none'; form-action 'self'",
};
function problem(status) {
  return Response.json({ error: true }, { status, headers });
}

async function api(request, db, path) {
  const owner = request.headers.get('oai-authenticated-user-id');
  if (!owner) return problem(401);
  const { method } = request;
  if (method === 'GET' && path === '/api/account') {
    const [, list] = await db.batch([
      db
        .prepare(
          "INSERT OR IGNORE INTO spaces(owner,id,name,slug) VALUES(?,'main','Mano erdvė','mano erdvė')",
        )
        .bind(owner),
      db
        .prepare('SELECT id,name FROM spaces WHERE owner=? ORDER BY rowid')
        .bind(owner),
    ]);
    return Response.json({ login: owner, spaces: list.results }, { headers });
  }
  if (request.headers.get('X-ED-User') !== encodeURIComponent(owner))
    return problem(401);
  if (method !== 'GET') {
    if (request.headers.get('Origin') !== new URL(request.url).origin)
      return problem(403);
    if (request.headers.get('Content-Type') !== 'application/json')
      return problem(415);
  }
  const result = await spaces(
    {
      batch: async (statements) =>
        (
          await db.batch(
            statements.map(([sql, ...args]) => db.prepare(sql).bind(...args)),
          )
        ).at(-1).meta.changes,
      first: (sql, ...args) =>
        db
          .prepare(sql)
          .bind(...args)
          .first(),
      run: async (sql, ...args) =>
        (
          await db
            .prepare(sql)
            .bind(...args)
            .run()
        ).meta.changes,
    },
    owner,
    path,
    method,
    async () => {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object')
        throw Object.assign(new Error(), { status: 400 });
      if (
        typeof body.raw === 'string' &&
        new TextEncoder().encode(body.raw).length > 1900000
      )
        throw Object.assign(new Error(), { status: 413 });
      return body;
    },
  );
  return Response.json(result, { headers });
}

export function worker(assets) {
  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
      if (pathname.startsWith('/api/')) {
        try {
          return await api(request, env.DB, pathname);
        } catch (error) {
          return problem(
            [400, 404, 405, 409, 413].includes(error.status)
              ? error.status
              : 503,
          );
        }
      }
      const path = pathname === '/' ? '/index.html' : pathname;
      if (request.method !== 'GET' || !Object.hasOwn(assets, path))
        return problem(404);
      const type = path.endsWith('.html')
        ? 'text/html'
        : path.endsWith('.css')
          ? 'text/css'
          : 'text/javascript';
      return new Response(assets[path], {
        headers: { ...headers, 'Content-Type': type + '; charset=utf-8' },
      });
    },
  };
}
