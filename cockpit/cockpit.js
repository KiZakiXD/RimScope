/* RimScope — by @kizakixd (github.com/KiZakiXD · instagram @iamkizakixd) */
import { PRESETS, defaultProfile, validateProfile } from '/engine/profile.js';
import {
  OneEuroFilter,
  SessionRecorder,
  frameChanged,
  normalizeFrame,
} from '/engine/telemetry.js';

const $ = (selector) => document.querySelector(selector);
const relayToken = new URLSearchParams(location.search).get('token')
  ?? localStorage.getItem('rimscope-token') ?? '';
if (relayToken) localStorage.setItem('rimscope-token', relayToken);
const authHeaders = relayToken ? { 'x-rimscope-token': relayToken } : {};
const MAP_FIELDS = [
  ['steering', 'Steering axis'],
  ['throttle', 'Throttle axis'],
  ['brake', 'Brake axis'],
  ['clutch', 'Clutch axis'],
  ['handbrake', 'Handbrake button'],
];

let profile = loadLocalProfile();
let gear = 'N';
let lastSent = null;
let lastSentAt = 0;
let framesThisSecond = 0;
let learnTarget = null;
let learnBaseline = null;
const recorder = new SessionRecorder();
const steeringFilter = new OneEuroFilter();

function loadLocalProfile() {
  try {
    return validateProfile(JSON.parse(localStorage.getItem('rimscope-profile')));
  } catch {
    return defaultProfile();
  }
}

function persistLocal() {
  localStorage.setItem('rimscope-profile', JSON.stringify(profile));
}

function currentPad() {
  const pads = [...navigator.getGamepads()].filter(Boolean);
  const selected = $('#device').value;
  return pads.find((pad) => String(pad.index) === selected) ?? pads[0] ?? null;
}

function refreshDevices() {
  const pads = [...navigator.getGamepads()].filter(Boolean);
  const select = $('#device');
  const previous = select.value;
  select.innerHTML = pads.length
    ? pads.map((pad) => `<option value="${pad.index}">${escapeHtml(pad.id.slice(0, 72))}</option>`).join('')
    : '<option value="">Belum ada perangkat — tekan tombol di wheel</option>';
  if (pads.some((pad) => String(pad.index) === previous)) select.value = previous;
}

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function renderMapping() {
  $('#mapping').innerHTML = MAP_FIELDS.map(
    ([field, label]) => `
      <div class="map-row">
        <span>${label}</span>
        <output id="map-${field}">${profile.mapping[field] < 0 ? '—' : profile.mapping[field]}</output>
        <button type="button" data-learn="${field}">Learn</button>
      </div>`,
  ).join('') + `
    <div class="map-row">
      <span>Gear 1–6 + R (tombol berurutan)</span>
      <output>${Object.values(profile.mapping.gears).join(',') || '—'}</output>
      <button type="button" data-learn="gears">Learn</button>
    </div>`;
  document.querySelectorAll('[data-learn]').forEach((button) => {
    button.addEventListener('click', () => startLearn(button.dataset.learn, button));
  });
}

function startLearn(field, button) {
  const pad = currentPad();
  learnTarget = field;
  learnBaseline = pad
    ? { axes: [...pad.axes], buttons: pad.buttons.map((b) => b.pressed) }
    : { axes: [], buttons: [] };
  document.querySelectorAll('[data-learn]').forEach((b) => b.classList.remove('learning'));
  button.classList.add('learning');
  button.textContent = field === 'gears' ? 'Tekan gear 1…' : 'Gerakkan…';
  if (field === 'gears') profile.mapping.gears = {};
}

function pollLearn(pad) {
  if (!learnTarget || !pad) return;
  if (learnTarget === 'handbrake' || learnTarget === 'gears') {
    const index = pad.buttons.findIndex(
      (button, i) => button.pressed && !learnBaseline.buttons[i],
    );
    if (index < 0) return;
    if (learnTarget === 'handbrake') {
      profile.mapping.handbrake = index;
      finishLearn();
    } else {
      const labels = ['1', '2', '3', '4', '5', '6', 'R'];
      const next = labels[Object.keys(profile.mapping.gears).length];
      profile.mapping.gears[next] = index;
      learnBaseline.buttons = pad.buttons.map((b) => b.pressed);
      const button = document.querySelector('[data-learn="gears"]');
      if (Object.keys(profile.mapping.gears).length >= labels.length) finishLearn();
      else if (button) button.textContent = `Tekan gear ${labels[Object.keys(profile.mapping.gears).length]}…`;
    }
    return;
  }
  let best = -1;
  let bestDelta = 0.35;
  pad.axes.forEach((value, i) => {
    const delta = Math.abs(value - (learnBaseline.axes[i] ?? 0));
    if (delta > bestDelta) {
      bestDelta = delta;
      best = i;
    }
  });
  if (best >= 0) {
    profile.mapping[learnTarget] = best;
    finishLearn();
  }
}

function finishLearn() {
  learnTarget = null;
  persistLocal();
  renderMapping();
  syncControls();
}

function syncControls() {
  $('#combined').checked = profile.combinedPedals;
  $('#invert').checked = profile.invertSteering;
  $('#range').value = String(profile.steeringRangeDeg);
  $('#deadzone').value = profile.deadZone;
  $('#expo').value = profile.expo;
  $('#smoothing').value = profile.smoothing;
  $('#theme').value = profile.theme;
  $('#accent').value = profile.accent;
  $('#show-trace').checked = profile.showTrace;
  $('#show-labels').checked = profile.showLabels;
  $('#profile-name').value = profile.name;
  updateOutputs();
  updateHudUrl();
}

function updateOutputs() {
  $('#deadzone-val').textContent = Number($('#deadzone').value).toFixed(3);
  $('#expo-val').textContent = Number($('#expo').value).toFixed(2);
  $('#smoothing-val').textContent = Number($('#smoothing').value).toFixed(2);
}

function hudUrl(preview = false) {
  const url = new URL('/hud', location.origin);
  url.searchParams.set('theme', profile.theme);
  url.searchParams.set('accent', profile.accent);
  if (!profile.showTrace) url.searchParams.set('trace', '0');
  if (!profile.showLabels) url.searchParams.set('labels', '0');
  if (preview) url.searchParams.set('bg', 'dark');
  return url.toString();
}

function updateHudUrl() {
  $('#hud-url').value = hudUrl();
  const preview = hudUrl(true);
  if ($('#preview').src !== preview) $('#preview').src = preview;
}

function readControls() {
  profile = validateProfile({
    ...profile,
    combinedPedals: $('#combined').checked,
    invertSteering: $('#invert').checked,
    steeringRangeDeg: Number($('#range').value),
    deadZone: Number($('#deadzone').value),
    expo: Number($('#expo').value),
    smoothing: Number($('#smoothing').value),
    theme: $('#theme').value,
    accent: $('#accent').value,
    showTrace: $('#show-trace').checked,
    showLabels: $('#show-labels').checked,
  });
  steeringFilter.minCutoff = 2.4 - profile.smoothing * 1.9;
  persistLocal();
  updateOutputs();
  updateHudUrl();
}

function renderRaw(pad) {
  const box = $('#raw');
  if (!pad) {
    box.innerHTML = '<div><b>STATUS</b>Menunggu perangkat</div>';
    return;
  }
  const axes = pad.axes
    .map(
      (value, i) => `<div><b>AXIS ${i}</b>${value.toFixed(3)}
        <div class="bar"><i style="width:${((value + 1) / 2) * 100}%"></i></div></div>`,
    )
    .join('');
  const pressed = pad.buttons.flatMap((b, i) => (b.pressed ? [i] : []));
  box.innerHTML = `${axes}<div><b>BUTTONS</b>${pressed.join(', ') || '—'}</div>`;
}

async function relay(frame) {
  const now = performance.now();
  if (!frameChanged(lastSent, frame) && now - lastSentAt < 250) return;
  lastSent = frame;
  lastSentAt = now;
  try {
    await fetch('/api/frame', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...authHeaders },
      body: JSON.stringify(frame),
      keepalive: true,
    });
  } catch {
    /* relay dot shows the problem; capture keeps running */
  }
}

let rawRenderAt = 0;
function captureLoop() {
  const pad = currentPad();
  pollLearn(pad);
  let frame = null;
  if (pad) {
    frame = normalizeFrame(
      { axes: [...pad.axes], buttons: pad.buttons, timestamp: performance.now() },
      profile,
      { gear },
    );
    gear = frame.gear;
    frame.steering = Math.round(
      steeringFilter.filter(frame.steering, frame.t) * 10000,
    ) / 10000;
    frame.angleDeg = Math.round(frame.steering * (profile.steeringRangeDeg / 2) * 10) / 10;
  }
  if (frame) {
    framesThisSecond += 1;
    recorder.push(frame);
    relay(frame);
    $('#frame-age').textContent = `${frame.gear} · ${Math.round(frame.angleDeg)}°`;
  }
  if (performance.now() - rawRenderAt > 120) {
    rawRenderAt = performance.now();
    renderRaw(pad);
  }
  requestAnimationFrame(captureLoop);
}

async function refreshProfiles() {
  try {
    const { profiles } = await (await fetch('/api/profiles')).json();
    $('#profile-list').innerHTML = profiles
      .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
      .join('');
  } catch {
    $('#profile-msg').textContent = 'Relay belum terjangkau.';
  }
}

async function checkRelay() {
  try {
    const health = await (await fetch('/api/health')).json();
    $('.status').classList.add('ok');
    $('#relay-text').textContent = `Relay aktif · ${health.subscribers} HUD`;
  } catch {
    $('.status').classList.remove('ok');
    $('#relay-text').textContent = 'Relay mati';
  }
}

function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function bind() {
  for (const id of ['combined', 'invert', 'range', 'deadzone', 'expo', 'smoothing', 'theme', 'accent', 'show-trace', 'show-labels']) {
    $(`#${id}`).addEventListener('input', readControls);
  }
  document.querySelectorAll('[data-cal]').forEach((button) => {
    button.addEventListener('click', () => {
      const pad = currentPad();
      if (!pad) return;
      const [group, key] = button.dataset.cal.split('.');
      const axisIndex = profile.mapping[group];
      if (!Number.isInteger(axisIndex) || axisIndex < 0) return;
      profile.calibration[group][key] = pad.axes[axisIndex];
      try {
        profile = validateProfile(profile);
        persistLocal();
        const original = button.textContent;
        button.textContent = '✓ tersimpan';
        setTimeout(() => { button.textContent = original; }, 1200);
      } catch (error) {
        $('#profile-msg').textContent = `Kalibrasi ditolak: ${error.message}`;
      }
    });
  });
  $('#copy-url').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('#hud-url').value);
    $('#copy-url').textContent = 'Tercopy ✓';
    setTimeout(() => { $('#copy-url').textContent = 'Copy URL'; }, 1400);
  });
  $('#profile-save').addEventListener('click', async () => {
    const name = $('#profile-name').value.trim() || profile.name;
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'default';
    profile = validateProfile({ ...profile, id, name });
    const res = await fetch('/api/profiles', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', ...authHeaders },
      body: JSON.stringify(profile),
    });
    $('#profile-msg').textContent = res.ok ? `Profil "${name}" tersimpan.` : 'Gagal menyimpan profil.';
    persistLocal();
    refreshProfiles();
  });
  $('#profile-load').addEventListener('click', async () => {
    const id = $('#profile-list').value;
    const { profile: loaded } = await (await fetch(`/api/profiles/${id}`)).json();
    if (loaded) {
      profile = validateProfile(loaded);
      persistLocal();
      renderMapping();
      syncControls();
    }
  });
  $('#profile-delete').addEventListener('click', async () => {
    await fetch(`/api/profiles/${$('#profile-list').value}`, { method: 'DELETE', headers: authHeaders });
    refreshProfiles();
  });
  $('#preset-list').innerHTML = PRESETS.map(
    (p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`,
  ).join('');
  $('#preset-apply').addEventListener('click', () => {
    const preset = PRESETS.find((p) => p.id === $('#preset-list').value);
    if (preset) {
      profile = validateProfile({ ...preset, id: 'default', name: preset.name });
      persistLocal();
      renderMapping();
      syncControls();
    }
  });
  $('#profile-export').addEventListener('click', () =>
    download(`${profile.id}.rimscope.json`, JSON.stringify(profile, null, 2), 'application/json'));
  $('#profile-import').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      profile = validateProfile(JSON.parse(await file.text()));
      persistLocal();
      renderMapping();
      syncControls();
      $('#profile-msg').textContent = `Profil "${profile.name}" ter-import.`;
    } catch (error) {
      $('#profile-msg').textContent = `Import gagal: ${error.message}`;
    }
  });
  $('#record-toggle').addEventListener('click', () => {
    if (!recorder.recording) {
      recorder.start();
      $('#record-toggle').textContent = 'Stop rekam';
      $('#record-summary').textContent = 'Merekam…';
    } else {
      const s = recorder.stop();
      $('#record-toggle').textContent = 'Mulai rekam';
      $('#record-csv').disabled = false;
      $('#record-json').disabled = false;
      $('#record-summary').textContent =
        `${s.frames} frame · ${(s.durationMs / 1000).toFixed(1)} dtk · smoothness ${s.smoothness}/100 · ${s.shifts} shift`;
    }
  });
  $('#record-csv').addEventListener('click', () =>
    download('rimscope-session.csv', recorder.toCsv(), 'text/csv'));
  $('#record-json').addEventListener('click', () =>
    download('rimscope-session.json', JSON.stringify(recorder.frames, null, 2), 'application/json'));
  addEventListener('gamepadconnected', refreshDevices);
  addEventListener('gamepaddisconnected', refreshDevices);
}

renderMapping();
syncControls();
bind();
refreshDevices();
refreshProfiles();
checkRelay();
setInterval(checkRelay, 4000);
setInterval(() => {
  $('#fps').textContent = `${framesThisSecond} fps`;
  framesThisSecond = 0;
}, 1000);
requestAnimationFrame(captureLoop);
