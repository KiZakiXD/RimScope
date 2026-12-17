import { demoFrame } from '/engine/demo.js';
import { normalizeFrame } from '/engine/telemetry.js';
import { defaultProfile } from '/engine/profile.js';

const params = new URLSearchParams(location.search);
const stage = document.querySelector('#stage');
const theme = ['orbit', 'cluster', 'minimal', 'broadcast'].includes(params.get('theme'))
  ? params.get('theme')
  : 'orbit';
stage.dataset.theme = theme;
document.documentElement.style.setProperty('--scale', params.get('scale') ?? '1');
if (params.get('accent')) document.documentElement.style.setProperty('--accent', params.get('accent'));
if (params.get('bg') === 'dark') document.body.classList.add('preview-bg');
if (params.get('labels') === '0') document.body.classList.add('no-labels');
if (params.get('trace') === '0') document.body.classList.add('no-trace');

const el = (id) => document.querySelector(id);
const rotor = el('#rim-rotor');
const history = [];
const peaks = { throttle: 0, brake: 0, clutch: 0 };
let lastFrameAt = 0;
let lastTraceAt = 0;

function setPedal(prefix, value, peak) {
  el(`#${prefix}-fill`).style.width = `${value * 100}%`;
  el(`#${prefix}-peak`).style.left = `calc(${peak * 100}% - 2px)`;
  el(`#${prefix}-val`).textContent = `${Math.round(value * 100)}%`;
}

function drawTrace(frame) {
  history.push(frame);
  if (history.length > 180) history.shift();
  const now = performance.now();
  if (now - lastTraceAt < 50) return; // 20 fps trace is plenty, HUD stays 60 fps
  lastTraceAt = now;
  const canvas = el('#trace');
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  const line = (key, colour, centre = false) => {
    ctx.beginPath();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    history.forEach((f, i) => {
      const x = (i / 179) * w;
      const y = centre ? h / 2 - f[key] * (h / 2 - 4) : h - 4 - f[key] * (h - 8);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };
  line('steering', '#e2e8f0', true);
  line('throttle', '#b6f09c');
  line('brake', '#fb7185');
}

function render(frame) {
  lastFrameAt = performance.now();
  el('#stale').hidden = true;
  rotor.style.transform = `rotate(${frame.angleDeg}deg)`;
  el('#angle').textContent = `${Math.round(frame.angleDeg)}°`;
  const fill = el('#steer-fill');
  const pct = Math.abs(frame.steering) * 50;
  fill.style.left = frame.steering < 0 ? `${50 - pct}%` : '50%';
  fill.style.width = `${pct}%`;
  for (const key of Object.keys(peaks)) {
    peaks[key] = Math.max(frame[key], peaks[key] * 0.995);
  }
  setPedal('thr', frame.throttle, peaks.throttle);
  setPedal('brk', frame.brake, peaks.brake);
  setPedal('clt', frame.clutch, peaks.clutch);
  el('#gear').textContent = frame.gear;
  el('#handbrake').classList.toggle('on', frame.handbrake > 0.1);
  el('#source').textContent = (frame.source ?? 'relay').toUpperCase();
  drawTrace(frame);
}

setInterval(() => {
  if (performance.now() - lastFrameAt > 2000) el('#stale').hidden = false;
}, 500);

if (params.get('demo') === '1') {
  const loop = () => {
    render(demoFrame(performance.now()));
    requestAnimationFrame(loop);
  };
  loop();
} else if (params.get('input') === 'direct') {
  // Direct mode: HUD reads the Gamepad API itself (no cockpit needed).
  const profile = defaultProfile();
  let gear = 'N';
  const loop = () => {
    const pad = [...navigator.getGamepads()].find(Boolean);
    if (pad) {
      const frame = normalizeFrame(
        { axes: [...pad.axes], buttons: pad.buttons, timestamp: performance.now(), source: 'direct' },
        profile,
        { gear },
      );
      gear = frame.gear;
      render(frame);
    }
    requestAnimationFrame(loop);
  };
  loop();
} else {
  const connect = () => {
    const events = new EventSource('/api/stream');
    events.addEventListener('frame', (event) => {
      try {
        render(JSON.parse(event.data));
      } catch {
        /* ignore a torn frame, the next one is 16 ms away */
      }
    });
    events.onerror = () => {
      events.close();
      setTimeout(connect, 1000);
    };
  };
  connect();
}
