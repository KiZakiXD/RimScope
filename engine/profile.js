/* RimScope — by @kizakixd (github.com/KiZakiXD · instagram @iamkizakixd) */
// RimScope profile schema v2: mapping, calibration and overlay look in one file.

export const PROFILE_VERSION = 2;
export const THEMES = ['orbit', 'cluster', 'minimal', 'broadcast'];

const pedalCal = () => ({ rest: 1, full: -1 });

export function defaultProfile(overrides = {}) {
  return {
    version: PROFILE_VERSION,
    id: 'default',
    name: 'Default wheel',
    steeringRangeDeg: 900,
    deadZone: 0.015,
    expo: 0.12,
    smoothing: 0.55,
    invertSteering: false,
    combinedPedals: false,
    theme: 'orbit',
    accent: '#b6f09c',
    showTrace: true,
    showLabels: true,
    mapping: {
      steering: 0,
      throttle: 2,
      brake: 5,
      clutch: -1,
      handbrake: -1,
      gears: { '1': 12, '2': 13, '3': 14, '4': 15, '5': 16, '6': 17, R: 18 },
    },
    calibration: {
      steering: { min: -1, centre: 0, max: 1 },
      throttle: pedalCal(),
      brake: pedalCal(),
      clutch: pedalCal(),
    },
    ...overrides,
  };
}

/** Generic starting points. No vendor artwork, no vendor lock-in. */
export const PRESETS = [
  defaultProfile({ id: 'preset-900', name: 'Generic wheel · 900°' }),
  defaultProfile({
    id: 'preset-540',
    name: 'Generic wheel · 540° (rally / drift)',
    steeringRangeDeg: 540,
    expo: 0.05,
  }),
  defaultProfile({
    id: 'preset-1080',
    name: 'Generic wheel · 1080° (truck / cruise)',
    steeringRangeDeg: 1080,
    expo: 0.2,
  }),
  defaultProfile({
    id: 'preset-combined',
    name: 'Combined pedals (one axis)',
    combinedPedals: true,
    mapping: {
      steering: 0,
      throttle: 1,
      brake: 1,
      clutch: -1,
      handbrake: -1,
      gears: {},
    },
    calibration: {
      steering: { min: -1, centre: 0, max: 1 },
      throttle: { rest: 0, full: -1 },
      brake: { rest: 0, full: 1 },
      clutch: pedalCal(),
    },
  }),
  defaultProfile({
    id: 'preset-gamepad',
    name: 'Gamepad fallback (stick + triggers)',
    steeringRangeDeg: 360,
    deadZone: 0.08,
    mapping: {
      steering: 0,
      throttle: 5,
      brake: 4,
      clutch: -1,
      handbrake: 1,
      gears: {},
    },
    calibration: {
      steering: { min: -1, centre: 0, max: 1 },
      throttle: { rest: -1, full: 1 },
      brake: { rest: -1, full: 1 },
      clutch: pedalCal(),
    },
  }),
];

const isNum = (v) => Number.isFinite(v);
const axisIndex = (v) => (Number.isInteger(v) && v >= -1 && v < 32 ? v : -1);

/** Returns a clean profile or throws with a human-readable reason. */
export function validateProfile(input) {
  if (!input || typeof input !== 'object') throw new Error('Profile must be an object');
  const base = defaultProfile();
  const p = migrateProfile(input);

  const id = String(p.id ?? '').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-');
  if (!id) throw new Error('Profile id is required');
  const name = String(p.name ?? '').trim().slice(0, 60);
  if (!name) throw new Error('Profile name is required');

  const gears = {};
  for (const [label, index] of Object.entries(p.mapping?.gears ?? {})) {
    if (['R', '1', '2', '3', '4', '5', '6', '7', '8'].includes(label)) {
      const idx = axisIndex(index);
      if (idx >= 0) gears[label] = idx;
    }
  }

  const calNum = (v, fallback) => (isNum(v) ? Math.max(-1.5, Math.min(1.5, v)) : fallback);
  const steeringCal = {
    min: calNum(p.calibration?.steering?.min, -1),
    centre: calNum(p.calibration?.steering?.centre, 0),
    max: calNum(p.calibration?.steering?.max, 1),
  };
  if (!(steeringCal.min < steeringCal.centre && steeringCal.centre < steeringCal.max)) {
    throw new Error('Steering calibration must satisfy min < centre < max');
  }
  const pedal = (name2) => ({
    rest: calNum(p.calibration?.[name2]?.rest, 1),
    full: calNum(p.calibration?.[name2]?.full, -1),
  });

  return {
    version: PROFILE_VERSION,
    id,
    name,
    steeringRangeDeg: [270, 360, 540, 720, 900, 1080, 1440].includes(p.steeringRangeDeg)
      ? p.steeringRangeDeg
      : base.steeringRangeDeg,
    deadZone: isNum(p.deadZone) ? Math.max(0, Math.min(0.4, p.deadZone)) : base.deadZone,
    expo: isNum(p.expo) ? Math.max(0, Math.min(1, p.expo)) : base.expo,
    smoothing: isNum(p.smoothing) ? Math.max(0, Math.min(1, p.smoothing)) : base.smoothing,
    invertSteering: Boolean(p.invertSteering),
    combinedPedals: Boolean(p.combinedPedals),
    theme: THEMES.includes(p.theme) ? p.theme : 'orbit',
    accent: /^#[0-9a-f]{6}$/i.test(p.accent ?? '') ? p.accent : base.accent,
    showTrace: p.showTrace !== false,
    showLabels: p.showLabels !== false,
    mapping: {
      steering: Math.max(0, axisIndex(p.mapping?.steering)),
      throttle: axisIndex(p.mapping?.throttle),
      brake: axisIndex(p.mapping?.brake),
      clutch: axisIndex(p.mapping?.clutch),
      handbrake: axisIndex(p.mapping?.handbrake),
      gears,
    },
    calibration: {
      steering: steeringCal,
      throttle: pedal('throttle'),
      brake: pedal('brake'),
      clutch: pedal('clutch'),
    },
  };
}

/** v1 profiles (flat fields) upgrade silently; unknown versions pass through. */
export function migrateProfile(input) {
  if (!input || typeof input !== 'object') return input;
  if (input.version === PROFILE_VERSION) return input;
  if (input.version === 1 || input.version === undefined) {
    const base = defaultProfile();
    return {
      ...base,
      ...input,
      version: PROFILE_VERSION,
      id: input.id ?? base.id,
      name: input.name ?? base.name,
      steeringRangeDeg: input.steeringRangeDeg ?? input.range ?? base.steeringRangeDeg,
      deadZone: input.deadZone ?? input.deadzone ?? base.deadZone,
      theme: input.theme ?? base.theme,
      mapping: { ...base.mapping, ...(input.mapping ?? {}), ...(input.axes ?? {}) },
      calibration: input.calibration ?? base.calibration,
    };
  }
  return input;
}
