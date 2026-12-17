/* RimScope — by @kizakixd (github.com/KiZakiXD · instagram @iamkizakixd) */
// RimScope telemetry core — shared by the studio, the overlay and the tests.
// Pure functions only: no DOM, no network, no storage.

export const clamp = (value, min = -1, max = 1) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));

export const lerp = (a, b, t) => a + (b - a) * t;

/** Remove a centre dead zone, then rescale the remaining travel to 0..1. */
export function applyDeadZone(value, deadZone = 0) {
  const v = clamp(value);
  const dz = clamp(Math.abs(deadZone), 0, 0.9);
  if (Math.abs(v) <= dz) return 0;
  return Math.sign(v) * ((Math.abs(v) - dz) / (1 - dz));
}

/** Exponential response curve. expo 0 = linear, 1 = very soft near centre. */
export function applyExpo(value, expo = 0) {
  const v = clamp(value);
  const e = clamp(expo, 0, 1);
  return Math.sign(v) * (Math.abs(v) * (1 - e) + Math.abs(v) ** 3 * e);
}

/**
 * Map a raw steering axis through a three-point calibration.
 * min/centre/max are raw axis values captured in the studio wizard.
 */
export function calibrateSteering(raw, calibration = {}) {
  const min = calibration.min ?? -1;
  const centre = calibration.centre ?? 0;
  const max = calibration.max ?? 1;
  const v = Number.isFinite(raw) ? raw : centre;
  if (v <= centre) {
    const span = centre - min;
    return span <= 0 ? 0 : clamp((v - centre) / span);
  }
  const span = max - centre;
  return span <= 0 ? 0 : clamp((v - centre) / span);
}

/** Map a raw pedal axis (rest..full) to 0..1. Handles inverted axes. */
export function calibratePedal(raw, calibration = {}) {
  const rest = calibration.rest ?? 1;
  const full = calibration.full ?? -1;
  const v = Number.isFinite(raw) ? raw : rest;
  const span = full - rest;
  if (span === 0) return 0;
  return clamp((v - rest) / span, 0, 1);
}

/**
 * One Euro filter: heavy smoothing while the wheel is still,
 * almost no lag while it is moving fast. Better than a fixed EMA
 * for a steering trace that must look calm and react instantly.
 */
export class OneEuroFilter {
  constructor({ minCutoff = 1.2, beta = 0.08, derivativeCutoff = 1 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.derivativeCutoff = derivativeCutoff;
    this.reset();
  }

  reset() {
    this.x = null;
    this.dx = 0;
    this.t = null;
  }

  #alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value, timestampMs) {
    const t = Number.isFinite(timestampMs) ? timestampMs : performance.now();
    if (this.x === null || this.t === null) {
      this.x = value;
      this.t = t;
      return value;
    }
    const dt = Math.max((t - this.t) / 1000, 1 / 480);
    this.t = t;
    const rawDerivative = (value - this.x) / dt;
    const aD = this.#alpha(this.derivativeCutoff, dt);
    this.dx = lerp(this.dx, rawDerivative, aD);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    const a = this.#alpha(cutoff, dt);
    this.x = lerp(this.x, value, a);
    return this.x;
  }
}

/** Gear from H-pattern / sequential buttons. mapping: { "1": btnIndex, R: btnIndex } */
export function detectGear(buttons = [], gearButtons = {}, previous = 'N') {
  const pressed = Object.entries(gearButtons).filter(
    ([, index]) => Number.isInteger(index) && buttons[index]?.pressed,
  );
  if (pressed.length === 0) return 'N';
  // If two switches report at once (mid-shift), keep the previous gear
  // when it is one of them instead of flickering to a wrong gear.
  const labels = pressed.map(([label]) => label);
  if (labels.includes(previous)) return previous;
  return labels[labels.length - 1];
}

const axisAt = (axes, index) =>
  Number.isInteger(index) && index >= 0 && index < axes.length ? axes[index] : 0;

/**
 * Turn one raw Gamepad snapshot into a RimScope frame.
 * raw: { axes:number[], buttons:{pressed:boolean,value:number}[], timestamp }
 */
export function normalizeFrame(raw, profile, state = {}) {
  const axes = raw?.axes ?? [];
  const buttons = raw?.buttons ?? [];
  const map = profile.mapping;
  const cal = profile.calibration;

  let steering = calibrateSteering(axisAt(axes, map.steering), cal.steering);
  if (profile.invertSteering) steering = -steering;
  steering = applyExpo(applyDeadZone(steering, profile.deadZone), profile.expo);

  const pedal = (name) => {
    const index = map[name];
    if (!Number.isInteger(index) || index < 0) return 0;
    return calibratePedal(axisAt(axes, index), cal[name]);
  };

  let throttle = pedal('throttle');
  let brake = pedal('brake');
  // Combined-pedal wheels report throttle/brake on one axis.
  if (profile.combinedPedals && map.throttle === map.brake) {
    const combined = calibrateSteering(axisAt(axes, map.throttle), {
      min: cal.throttle.full,
      centre: cal.throttle.rest,
      max: cal.brake.full,
    });
    throttle = clamp(-combined, 0, 1);
    brake = clamp(combined, 0, 1);
  }

  const handbrakeButton = buttons[map.handbrake];
  const handbrake = handbrakeButton
    ? clamp(handbrakeButton.value ?? (handbrakeButton.pressed ? 1 : 0), 0, 1)
    : 0;

  const gear = detectGear(buttons, map.gears, state.gear ?? 'N');
  const range = profile.steeringRangeDeg ?? 900;

  return {
    v: 2,
    t: Math.round(raw?.timestamp ?? Date.now()),
    steering: round4(steering),
    angleDeg: Math.round(steering * (range / 2) * 10) / 10,
    throttle: round4(throttle),
    brake: round4(brake),
    clutch: round4(pedal('clutch')),
    handbrake: round4(handbrake),
    gear,
    buttons: buttons.flatMap((b, i) => (b?.pressed ? [i] : [])),
    source: raw?.source ?? 'gamepad',
  };
}

export const round4 = (v) => Math.round(v * 10000) / 10000;

export function frameChanged(a, b, epsilon = 0.002) {
  if (!a || !b) return true;
  if (a.gear !== b.gear) return true;
  return ['steering', 'throttle', 'brake', 'clutch', 'handbrake'].some(
    (key) => Math.abs((a[key] ?? 0) - (b[key] ?? 0)) > epsilon,
  );
}

/** Validate a frame arriving at the relay so a bad client cannot poison overlays. */
export function sanitizeFrame(input) {
  if (!input || typeof input !== 'object') return null;
  const num = (v, min, max) =>
    Number.isFinite(v) ? clamp(v, min, max) : null;
  const steering = num(input.steering, -1, 1);
  const throttle = num(input.throttle, 0, 1);
  const brake = num(input.brake, 0, 1);
  if (steering === null || throttle === null || brake === null) return null;
  const gear = ['R', 'N', '1', '2', '3', '4', '5', '6', '7', '8'].includes(input.gear)
    ? input.gear
    : 'N';
  return {
    v: 2,
    t: Number.isFinite(input.t) ? Math.round(input.t) : Date.now(),
    steering: round4(steering),
    angleDeg: Number.isFinite(input.angleDeg)
      ? clamp(input.angleDeg, -1080, 1080)
      : Math.round(steering * 450),
    throttle: round4(throttle),
    brake: round4(brake),
    clutch: round4(num(input.clutch, 0, 1) ?? 0),
    handbrake: round4(num(input.handbrake, 0, 1) ?? 0),
    gear,
    buttons: Array.isArray(input.buttons)
      ? input.buttons.filter((n) => Number.isInteger(n) && n >= 0 && n < 64).slice(0, 32)
      : [],
    source: ['gamepad', 'direct'].includes(input.source) ? input.source : 'gamepad',
  };
}

/** Ring-buffer session recorder with a simple smoothness score. */
export class SessionRecorder {
  constructor(capacity = 60 * 60 * 30) {
    this.capacity = capacity;
    this.frames = [];
    this.recording = false;
  }

  start() {
    this.frames = [];
    this.recording = true;
  }

  stop() {
    this.recording = false;
    return this.summary();
  }

  push(frame) {
    if (!this.recording) return;
    this.frames.push(frame);
    if (this.frames.length > this.capacity) this.frames.shift();
  }

  summary() {
    const f = this.frames;
    if (f.length < 2) {
      return { frames: f.length, durationMs: 0, smoothness: 100, peakBrake: 0, peakThrottle: 0, shifts: 0 };
    }
    let jerk = 0;
    let shifts = 0;
    let peakBrake = 0;
    let peakThrottle = 0;
    for (let i = 1; i < f.length; i += 1) {
      jerk += Math.abs(f[i].steering - f[i - 1].steering);
      if (f[i].gear !== f[i - 1].gear) shifts += 1;
      peakBrake = Math.max(peakBrake, f[i].brake);
      peakThrottle = Math.max(peakThrottle, f[i].throttle);
    }
    const meanStep = jerk / (f.length - 1);
    return {
      frames: f.length,
      durationMs: f[f.length - 1].t - f[0].t,
      // 0.02 mean steering step per frame ≈ a busy but controlled driver.
      smoothness: Math.max(0, Math.min(100, Math.round(100 - meanStep * 900))),
      peakBrake: round4(peakBrake),
      peakThrottle: round4(peakThrottle),
      shifts,
    };
  }

  toCsv() {
    const head = 't,steering,angle_deg,throttle,brake,clutch,handbrake,gear';
    const rows = this.frames.map((f) =>
      [f.t, f.steering, f.angleDeg, f.throttle, f.brake, f.clutch, f.handbrake, f.gear].join(','),
    );
    return [head, ...rows].join('\n');
  }
}
