#!/usr/bin/env node
/* RimScope — by @kizakixd (github.com/KiZakiXD · instagram @iamkizakixd) */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRelay } from '../relay/hub.js';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const host = process.env.RIMSCOPE_HOST ?? '127.0.0.1';
const port = Number(process.env.RIMSCOPE_PORT ?? 41737);
const dataDir = process.env.RIMSCOPE_DATA ?? join(rootDir, 'data');

const { server } = await createRelay({ rootDir, dataDir });

server.listen(port, host, () => {
  const base = `http://${host}:${port}`;
  console.log('');
  console.log('  RimScope — wheel & pedal telemetry for stream overlays');
  console.log('  by @kizakixd · github.com/KiZakiXD · instagram @iamkizakixd');
  console.log(`  Cockpit (setup + capture) : ${base}/cockpit`);
  console.log(`  HUD for OBS Browser Source: ${base}/hud?theme=orbit`);
  console.log('');
  if (host !== '127.0.0.1' && host !== 'localhost') {
    console.log('  Warning: bound beyond localhost. Set RIMSCOPE_TOKEN before sharing this port.');
  }
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
