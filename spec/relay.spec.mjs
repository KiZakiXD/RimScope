/* RimScope — by @kizakixd (github.com/KiZakiXD · instagram @iamkizakixd) */
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createRelay } from '../relay/hub.js';

const rootDir = fileURLToPath(new URL('..', import.meta.url));

async function boot(t, options = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'rimscope-'));
  const { server } = await createRelay({ rootDir, dataDir, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

test('health, cockpit and HUD are served', async (t) => {
  const base = await boot(t);
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.app, 'rimscope');
  assert.match(await (await fetch(`${base}/cockpit`)).text(), /RimScope/);
  assert.match(await (await fetch(`${base}/hud`)).text(), /RimScope HUD/);
  assert.equal((await fetch(`${base}/engine/telemetry.js`)).status, 200);
});

test('path traversal is refused', async (t) => {
  const base = await boot(t);
  const res = await fetch(`${base}/cockpit/%2e%2e/package.json`);
  assert.notEqual(res.status, 200);
});

test('frames relay to SSE subscribers and invalid frames are rejected', async (t) => {
  const base = await boot(t);
  const bad = await fetch(`${base}/api/frame`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nope: true }),
  });
  assert.equal(bad.status, 422);

  const controller = new AbortController();
  const stream = await fetch(`${base}/api/stream`, { signal: controller.signal });
  const reader = stream.body.getReader();
  const posted = await fetch(`${base}/api/frame`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ steering: 0.25, throttle: 0.8, brake: 0, gear: '4' }),
  });
  assert.equal(posted.status, 202);
  let text = '';
  const decoder = new TextDecoder();
  while (!text.includes('"gear":"4"')) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value);
  }
  controller.abort();
  assert.match(text, /event: frame/);
});

test('profile CRUD round-trips through the relay', async (t) => {
  const base = await boot(t);
  const put = await fetch(`${base}/api/profiles`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'drift', name: 'Drift night', steeringRangeDeg: 540 }),
  });
  assert.equal(put.status, 200);
  const got = await (await fetch(`${base}/api/profiles/drift`)).json();
  assert.equal(got.profile.steeringRangeDeg, 540);
  const del = await fetch(`${base}/api/profiles/drift`, { method: 'DELETE' });
  assert.equal(del.status, 200);
  assert.equal((await fetch(`${base}/api/profiles/drift`)).status, 404);
  const delDefault = await fetch(`${base}/api/profiles/default`, { method: 'DELETE' });
  assert.equal(delDefault.status, 422);
});

test('token protects writes when configured', async (t) => {
  const base = await boot(t, { token: 'secret-token' });
  const frame = { steering: 0, throttle: 0, brake: 0 };
  const denied = await fetch(`${base}/api/frame`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(frame),
  });
  assert.equal(denied.status, 401);
  const allowed = await fetch(`${base}/api/frame`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rimscope-token': 'secret-token' },
    body: JSON.stringify(frame),
  });
  assert.equal(allowed.status, 202);
});
