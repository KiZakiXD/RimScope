// Deterministic synthetic driver: preview every theme without hardware,
// and give OBS a moving source while you arrange your scene.

import { clamp, round4 } from './telemetry.js';

/**
 * Frame for time t (ms). A lap-like loop: straights with full throttle,
 * braking zones, linked corners and gear changes that follow speed.
 */
export function demoFrame(tMs) {
  const t = tMs / 1000;
  const lap = (t % 24) / 24; // 24 s loop
  const corner = Math.sin(lap * Math.PI * 6) * Math.sin(lap * Math.PI * 2 + 0.6);
  const steering = clamp(corner * 0.72 + Math.sin(t * 2.7) * 0.03);
  const braking = Math.max(0, Math.sin(lap * Math.PI * 6 - 1.1)) ** 6;
  const brake = clamp(braking * (0.75 + 0.2 * Math.sin(t * 9)));
  const throttle = clamp(1 - brake * 1.4 - Math.abs(steering) * 0.35 + Math.sin(t * 1.3) * 0.05, 0, 1);
  const speed01 = clamp(throttle * 0.75 + (1 - brake) * 0.35 - Math.abs(steering) * 0.2, 0, 1);
  const gear = String(1 + Math.min(5, Math.floor(speed01 * 6)));
  return {
    v: 2,
    t: Math.round(tMs),
    steering: round4(steering),
    angleDeg: Math.round(steering * 4500) / 10,
    throttle: round4(throttle),
    brake: round4(brake),
    clutch: brake > 0.85 ? 0.6 : 0,
    handbrake: 0,
    gear,
    buttons: [],
    source: 'demo',
  };
}
