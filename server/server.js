/* eslint-env node */
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { readFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const derive = promisify(scrypt);
const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const root = new URL('../', import.meta.url);
const expires = 8 * 60 * 60 * 1000;
const fail = (status) => {
  throw Object.assign(new Error('request'), { status });
};

async function json(req) {
  if (req.headers['content-type'] !== 'application/json') fail(415);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) fail(413);
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body && typeof body === 'object') return body;
  } catch {
    /* Return the same response for invalid JSON and missing fields. */
  }
  fail(400);
}

function send(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(value));
}

export function createHub(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt BLOB NOT NULL, secret BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS spaces (
      owner INTEGER NOT NULL REFERENCES users(id), id TEXT NOT NULL, name TEXT NOT NULL,
      slug TEXT NOT NULL, raw TEXT, revision INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(owner,id), UNIQUE(owner,slug)
    );
  `);
  const query = (sql) => db.prepare(sql);
  let attempts = [];
  async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src https:; img-src 'self' data: https:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    const host = req.headers.host;
    if (
      !['127.0.0.1', 'localhost'].some(
        (h) => host === h + ':' + req.socket.localPort,
      )
    )
      fail(403);
    const path = req.url.split('?')[0];
    const method = req.method;
    if (method !== 'GET' && req.headers.origin !== 'http://' + host) fail(403);
    if (!path.startsWith('/api/')) {
      if (method !== 'GET') fail(405);
      const html = path === '/' || path === '/index.html';
      if (
        !html &&
        !/^\/(?:[a-z0-9-]+\.js|styles\/(?:components\/)?[a-z0-9-]+\.css)$/.test(
          path,
        )
      )
        fail(404);
      let file = await readFile(
        new URL(html ? 'index.html' : path.slice(1), root),
        'utf8',
      );
      if (html) file = file.replace('src="app.js"', 'src="account.js"');
      res.setHeader(
        'Content-Type',
        (html
          ? 'text/html'
          : path.endsWith('.css')
            ? 'text/css'
            : 'text/javascript') + '; charset=utf-8',
      );
      return res.end(file);
    }
    const token = hashToken(
      req.headers.cookie?.match(
        /(?:^|; *)ed_session=([a-f0-9]{64})(?:;|$)/,
      )?.[1] || '',
    );
    if (method === 'POST' && ['/api/login', '/api/register'].includes(path)) {
      attempts = attempts.filter((t) => t > Date.now() - 60000);
      if (attempts.length >= 12) fail(429);
      attempts.push(Date.now());
      const { login, password } = await json(req);
      if (
        typeof login !== 'string' ||
        !/^[\p{L}\p{N}._-]{3,48}$/u.test(login) ||
        typeof password !== 'string' ||
        password.length < 12 ||
        password.length > 256
      )
        fail(400);
      const name = login.normalize().toLowerCase();
      const user = query('SELECT * FROM users WHERE login=?').get(name);
      const salt = user?.salt || randomBytes(16);
      const secret = await derive(password, salt, 64, {
        N: 32768,
        maxmem: 64 * 1024 * 1024,
      });
      let owner = user?.id;
      if (path === '/api/register') {
        const result = query(
          'INSERT OR IGNORE INTO users(login,salt,secret) VALUES(?,?,?)',
        ).run(name, salt, secret);
        if (!result.changes) fail(409);
        owner = result.lastInsertRowid;
        query(
          "INSERT INTO spaces(owner,id,name,slug) VALUES(?,'main','Mano erdvė','mano erdvė')",
        ).run(owner);
      } else if (!user || !timingSafeEqual(secret, user.secret)) fail(401);
      const fresh = randomBytes(32).toString('hex');
      query('DELETE FROM sessions WHERE expires<=? OR token=?').run(
        Date.now(),
        token,
      );
      query('INSERT INTO sessions VALUES(?,?,?)').run(
        hashToken(fresh),
        owner,
        Date.now() + expires,
      );
      res.setHeader(
        'Set-Cookie',
        'ed_session=' +
          fresh +
          '; HttpOnly; SameSite=Strict; Path=/api; Max-Age=' +
          expires / 1000,
      );
      return send(res, 200, { ok: true });
    }
    const user = query(
      'SELECT u.id,u.login FROM users u JOIN sessions s ON u.id=s.owner WHERE s.token=? AND s.expires>?',
    ).get(token, Date.now());
    if (!user) fail(401);
    if (path === '/api/account' && method === 'GET') {
      const spaces = query(
        'SELECT id,name FROM spaces WHERE owner=? ORDER BY rowid',
      ).all(user.id);
      return send(res, 200, { login: user.login, spaces });
    }
    // A tab opened before an account change must never save into the new account.
    if (req.headers['x-ed-user'] !== encodeURIComponent(user.login)) fail(401);
    if (path === '/api/logout' && method === 'POST') {
      query('DELETE FROM sessions WHERE token=?').run(token);
      res.setHeader(
        'Set-Cookie',
        'ed_session=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0',
      );
      return send(res, 200, { ok: true });
    }
    const match = path.match(/^\/api\/spaces\/(main|[a-f0-9-]{36})$/);
    if (!match) fail(404);
    const id = match[1];
    if (method === 'GET') {
      const record = query(
        'SELECT raw, revision FROM spaces WHERE owner=? AND id=?',
      ).get(user.id, id);
      if (!record) fail(404);
      return send(res, 200, record);
    }
    const body = await json(req);
    if (method === 'PATCH' || method === 'POST') {
      const name =
        typeof body.name === 'string' ? body.name.trim().normalize() : '';
      if (!name || name.length > 40) fail(400);
      const sql =
        method === 'POST'
          ? 'INSERT OR IGNORE INTO spaces(name,slug,owner,id) VALUES(?,?,?,?)'
          : 'UPDATE OR IGNORE spaces SET name=?,slug=? WHERE owner=? AND id=?';
      const result = query(sql).run(
        name,
        name.toLocaleLowerCase('lt'),
        user.id,
        id,
      );
      if (!result.changes) fail(409);
      return send(res, 200, { name });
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
    const result = query(
      'UPDATE spaces SET raw=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?',
    ).run(raw, user.id, id, revision);
    if (!result.changes) fail(409);
    send(res, 200, { revision: revision + 1 });
  }
  const server = createServer((req, res) =>
    handle(req, res).catch((err) => {
      send(res, err.status || (err.code === 'ENOENT' ? 404 : 500), {
        error: true,
      });
    }),
  );
  server.on('close', () => db.close());
  return server;
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const dir = join(homedir(), '.ed-hub');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  createHub(join(dir, 'hub.sqlite')).listen(3030, '127.0.0.1', () =>
    console.log('ED Hub · SQLite · 3030'),
  );
}
