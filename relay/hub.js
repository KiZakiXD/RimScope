/* RimScope — by @kizakixd (github.com/KiZakiXD · instagram @iamkizakixd) */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { sanitizeFrame } from '../engine/telemetry.js';
import { ProfileStore } from './profile-store.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'SAMEORIGIN',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'",
};

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(payload);
}

async function readJsonBody(req, limit = 256 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Body too large');
    chunks.push(chunk);
  }
  if (size === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

/**
 * RimScope relay: serves the cockpit + HUD, accepts telemetry frames
 * from the cockpit capture loop and fans them out to HUDs over SSE.
 * Localhost-first by design; nothing leaves the machine.
 */
export async function createRelay({
  rootDir,
  dataDir,
  token = process.env.RIMSCOPE_TOKEN ?? '',
} = {}) {
  const store = await new ProfileStore(join(dataDir, 'profiles.json')).load();
  const subscribers = new Set();
  let latestFrame = null;
  let frameCount = 0;
  const startedAt = Date.now();

  const broadcast = (frame) => {
    const line = `event: frame\ndata: ${JSON.stringify(frame)}\n\n`;
    for (const res of subscribers) res.write(line);
  };

  const heartbeat = setInterval(() => {
    for (const res of subscribers) res.write(': ping\n\n');
  }, 15000);
  heartbeat.unref?.();

  const authorized = (req) =>
    !token || req.headers['x-rimscope-token'] === token;

  async function serveStatic(req, res, pathname) {
    const routes = [
      ['/cockpit/', join(rootDir, 'cockpit')],
      ['/hud/', join(rootDir, 'hud')],
      ['/engine/', join(rootDir, 'engine')],
      ['/brand/', join(rootDir, 'brand')],
    ];
    let filePath = null;
    if (pathname === '/' || pathname === '/cockpit') {
      filePath = join(rootDir, 'cockpit', 'index.html');
    } else if (pathname === '/hud') {
      filePath = join(rootDir, 'hud', 'index.html');
    } else {
      for (const [prefix, dir] of routes) {
        if (pathname.startsWith(prefix)) {
          const rel = normalize(decodeURIComponent(pathname.slice(prefix.length)));
          if (rel.startsWith('..') || rel.includes(`..${sep}`)) return sendJson(res, 400, { error: 'Bad path' });
          filePath = join(dir, rel === '.' ? 'index.html' : rel);
          break;
        }
      }
    }
    if (!filePath) return sendJson(res, 404, { error: 'Not found' });
    try {
      const body = await readFile(filePath);
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'content-type': MIME[extname(filePath)] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      sendJson(res, 404, { error: 'Not found' });
    }
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const { pathname } = url;

      if (pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, {
          app: 'rimscope',
          version: '1.0.0',
          uptimeMs: Date.now() - startedAt,
          subscribers: subscribers.size,
          framesRelayed: frameCount,
          lastFrameAt: latestFrame?.t ?? null,
        });
      }

      if (pathname === '/api/stream' && req.method === 'GET') {
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          'content-type': 'text/event-stream',
          'cache-control': 'no-store',
          connection: 'keep-alive',
        });
        res.write('retry: 1000\n\n');
        if (latestFrame) res.write(`event: frame\ndata: ${JSON.stringify(latestFrame)}\n\n`);
        subscribers.add(res);
        req.on('close', () => subscribers.delete(res));
        return;
      }

      if (pathname === '/api/frame' && req.method === 'POST') {
        if (!authorized(req)) return sendJson(res, 401, { error: 'Bad token' });
        const frame = sanitizeFrame(await readJsonBody(req, 16 * 1024));
        if (!frame) return sendJson(res, 422, { error: 'Invalid frame' });
        latestFrame = frame;
        frameCount += 1;
        broadcast(frame);
        return sendJson(res, 202, { ok: true, subscribers: subscribers.size });
      }

      if (pathname === '/api/profiles' && req.method === 'GET') {
        return sendJson(res, 200, { profiles: store.list() });
      }
      if (pathname === '/api/profiles' && req.method === 'PUT') {
        if (!authorized(req)) return sendJson(res, 401, { error: 'Bad token' });
        try {
          const profile = await store.save(await readJsonBody(req));
          return sendJson(res, 200, { profile });
        } catch (error) {
          return sendJson(res, 422, { error: error.message });
        }
      }
      const profileMatch = pathname.match(/^\/api\/profiles\/([a-z0-9-_]+)$/);
      if (profileMatch && req.method === 'GET') {
        const profile = store.get(profileMatch[1]);
        return profile
          ? sendJson(res, 200, { profile })
          : sendJson(res, 404, { error: 'Profile not found' });
      }
      if (profileMatch && req.method === 'DELETE') {
        if (!authorized(req)) return sendJson(res, 401, { error: 'Bad token' });
        try {
          const removed = await store.remove(profileMatch[1]);
          return sendJson(res, removed ? 200 : 404, { removed });
        } catch (error) {
          return sendJson(res, 422, { error: error.message });
        }
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        return serveStatic(req, res, pathname);
      }
      return sendJson(res, 405, { error: 'Method not allowed' });
    } catch (error) {
      return sendJson(res, 500, { error: 'Relay error', detail: error.message });
    }
  });

  server.on('close', () => clearInterval(heartbeat));
  return { server, store, subscribers: () => subscribers.size };
}
