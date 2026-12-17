import assert from 'node:assert/strict';
import test from 'node:test';
import { demoFrame } from '../engine/demo.js';
import { defaultProfile, migrateProfile, validateProfile } from '../engine/profile.js';
import {
  OneEuroFilter,
  SessionRecorder,
  applyDeadZone,
  applyExpo,
  calibratePedal,
  calibrateSteering,
  detectGear,
  frameChanged,
  normalizeFrame,
  sanitizeFrame,
} from '../engine/telemetry.js';

test('dead zone and expo shape the centre without touching full lock', () => {
  assert.equal(applyDeadZone(0.01, 0.05), 0);
  assert.equal(applyDeadZone(1, 0.05), 1);
  assert.equal(applyExpo(1, 0.8), 1);
  assert.ok(Math.abs(applyExpo(0.5, 1)) < 0.5);
});

test('three-point steering calibration handles an off-centre wheel', () => {
  const cal = { min: -0.9, centre: 0.05, max: 0.95 };
  assert.equal(calibrateSteering(0.05, cal), 0);
  assert.equal(calibrateSteering(-0.9, cal), -1);
  assert.equal(calibrateSteering(0.95, cal), 1);
  assert.ok(calibrateSteering(0.5, cal) > 0.49 && calibrateSteering(0.5, cal) < 0.51);
});

test('pedal calibration works for inverted and normal axes', () => {
  assert.equal(calibratePedal(1, { rest: 1, full: -1 }), 0);
  assert.equal(calibratePedal(-1, { rest: 1, full: -1 }), 1);
  assert.equal(calibratePedal(0.5, { rest: -1, full: 1 }), 0.75);
});

test('normalizeFrame maps axes, buttons and gear into one frame', () => {
  const profile = defaultProfile({ deadZone: 0, expo: 0 });
  const buttons = Array.from({ length: 20 }, () => ({ pressed: false, value: 0 }));
  buttons[14].pressed = true; // gear 3 in the default mapping
  const frame = normalizeFrame(
    { axes: [0.5, 0, -1, 0, 0, 0], buttons, timestamp: 1000 },
    profile,
  );
  assert.equal(frame.steering, 0.5);
  assert.equal(frame.angleDeg, 225);
  assert.equal(frame.throttle, 1);
  assert.equal(frame.brake, 0.5);
  assert.equal(frame.gear, '3');
});

test('combined pedals split one axis into throttle and brake', () => {
  const profile = validateProfile({
    ...defaultProfile(),
    combinedPedals: true,
    deadZone: 0,
    expo: 0,
    mapping: { steering: 0, throttle: 1, brake: 1, clutch: -1, handbrake: -1, gears: {} },
    calibration: {
      steering: { min: -1, centre: 0, max: 1 },
      throttle: { rest: 0, full: -1 },
      brake: { rest: 0, full: 1 },
      clutch: { rest: 1, full: -1 },
    },
  });
  const buttons = [];
  const throttleSide = normalizeFrame({ axes: [0, -1], buttons, timestamp: 1 }, profile);
  const brakeSide = normalizeFrame({ axes: [0, 1], buttons, timestamp: 2 }, profile);
  assert.deepEqual([throttleSide.throttle, throttleSide.brake], [1, 0]);
  assert.deepEqual([brakeSide.throttle, brakeSide.brake], [0, 1]);
});

test('gear detection holds the previous gear during a double press', () => {
  const buttons = Array.from({ length: 8 }, () => ({ pressed: false }));
  buttons[2].pressed = true;
  buttons[3].pressed = true;
  assert.equal(detectGear(buttons, { '2': 2, '3': 3 }, '2'), '2');
  assert.equal(detectGear([], { '2': 2 }, '2'), 'N');
});

test('One Euro filter calms jitter but follows a fast flick', () => {
  const filter = new OneEuroFilter({ minCutoff: 1, beta: 0.05 });
  let value = filter.filter(0, 0);
  for (let i = 1; i <= 30; i += 1) value = filter.filter(i % 2 ? 0.01 : -0.01, i * 16);
  assert.ok(Math.abs(value) < 0.01, `jitter leaked through: ${value}`);
  for (let i = 31; i <= 45; i += 1) value = filter.filter(1, i * 16);
  assert.ok(value > 0.8, `flick was over-smoothed: ${value}`);
});

test('sanitizeFrame rejects garbage and clamps the rest', () => {
  assert.equal(sanitizeFrame(null), null);
  assert.equal(sanitizeFrame({ steering: 'x', throttle: 0, brake: 0 }), null);
  const frame = sanitizeFrame({ steering: 5, throttle: 2, brake: -1, gear: '9', buttons: [1, 999] });
  assert.equal(frame.steering, 1);
  assert.equal(frame.throttle, 1);
  assert.equal(frame.brake, 0);
  assert.equal(frame.gear, 'N');
  assert.deepEqual(frame.buttons, [1]);
});

test('frameChanged respects epsilon and gear changes', () => {
  const a = demoFrame(1000);
  assert.equal(frameChanged(a, { ...a, steering: a.steering + 0.001 }), false);
  assert.equal(frameChanged(a, { ...a, gear: a.gear === '1' ? '2' : '1' }), true);
});

test('demo driver produces a plausible moving frame', () => {
  const frames = Array.from({ length: 240 }, (_, i) => demoFrame(i * 100));
  assert.ok(frames.some((f) => f.brake > 0.5));
  assert.ok(frames.some((f) => f.throttle > 0.8));
  assert.ok(new Set(frames.map((f) => f.gear)).size >= 3);
  for (const f of frames) {
    assert.ok(f.steering >= -1 && f.steering <= 1);
    assert.ok(f.throttle >= 0 && f.throttle <= 1);
  }
});

test('profile validation cleans input and migration upgrades v1', () => {
  const clean = validateProfile({ id: 'GT3 Malam!', name: ' GT3 ', theme: 'nope', accent: 'red' });
  assert.equal(clean.id, 'gt3-malam-');
  assert.equal(clean.theme, 'orbit');
  assert.match(clean.accent, /^#[0-9a-f]{6}$/i);
  assert.throws(
    () => validateProfile({ id: 'x', name: 'x', calibration: { steering: { min: 0, centre: -1, max: 1 } } }),
    /min < centre < max/,
  );
  const migrated = migrateProfile({ version: 1, id: 'old', name: 'Old', range: 540 });
  assert.equal(migrated.version, 2);
  assert.equal(migrated.steeringRangeDeg, 540);
});

test('session recorder summarises and exports CSV', () => {
  const recorder = new SessionRecorder();
  recorder.start();
  for (let i = 0; i < 120; i += 1) recorder.push(demoFrame(i * 16));
  const summary = recorder.stop();
  assert.equal(summary.frames, 120);
  assert.ok(summary.smoothness >= 0 && summary.smoothness <= 100);
  assert.ok(recorder.toCsv().startsWith('t,steering,angle_deg'));
  assert.equal(recorder.toCsv().split('\n').length, 121);
});
