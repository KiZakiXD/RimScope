# RimScope architecture

```text
wheel / pedals / shifter (HID)
        │  Gamepad API
        ▼
cockpit (browser tab) ── normalize + calibrate + filter ──► POST /api/frame
                                                                │
                                                     relay (Node, 127.0.0.1)
                                                                │  SSE /api/stream
                                                                ▼
                                              HUD in OBS Browser Source (×N)
```

## Decisions

**Capture in the browser, not in native code.** The Gamepad API is the one
input path that works the same on Windows, macOS and Linux for arbitrary HID
racing gear. A native host would mean three platform codebases and vendor
quirks; a browser tab means the user already has the runtime installed.

**SSE, not WebSocket.** Telemetry is one-way (cockpit → HUDs), text-framed,
and must reconnect by itself inside OBS. Server-Sent Events gives all three
with zero dependencies on either side. The cockpit posts frames with
`fetch` + `keepalive`, throttled by an epsilon change detector plus a
250 ms heartbeat, so a still wheel costs almost nothing.

**One shared engine.** `engine/` is pure JavaScript with no DOM or network
access. The cockpit imports it for capture, the HUD imports it for direct
mode and demo mode, the relay imports it to validate incoming frames, and
the test suite imports it directly. One implementation of calibration,
filtering and gear detection — no drift between copies.

**Frames are small and versioned.** A frame is
`{ v, t, steering, angleDeg, throttle, brake, clutch, handbrake, gear, buttons, source }`.
The relay sanitizes every frame before fan-out, so a buggy or hostile local
client cannot push NaNs or out-of-range values into an overlay.

**Profiles are data, not settings scattered in storage.** Mapping,
calibration and look live in one schema-versioned JSON document
(`engine/profile.js`). Old versions migrate forward; invalid documents are
rejected with a readable reason; the relay persists them with atomic writes.

**Rendering budget.** The HUD updates CSS transforms and widths only, draws
the input trace on canvas at 20 fps, and keeps peak-hold markers decaying
in the render loop. No framework, no layout thrash, 60 fps in OBS.

## Security posture

- Binds to `127.0.0.1` unless explicitly configured otherwise.
- Optional shared token (`RIMSCOPE_TOKEN`) gates every write endpoint.
- Static serving is allow-listed to `cockpit/`, `hud/`, `engine/`, `brand/`
  with path-traversal checks; responses carry CSP and nosniff headers.
- No analytics, no cloud, no external requests at runtime.
