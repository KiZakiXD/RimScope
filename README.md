# RimScope

![RimScope](brand/wordmark.svg)

[English](#english) · [Bahasa Indonesia](#bahasa-indonesia)

---

## English

Overlay that shows steering wheel, pedal, and shifter input in OBS.
Runs locally, no OBS plugin, no dependencies to install.

### Run it

You need Node.js 20+.

```bash
npm start
```

Open the cockpit to map and calibrate your wheel:

```text
http://127.0.0.1:41737/cockpit
```

Browser Source URL for OBS:

```text
http://127.0.0.1:41737/hud?theme=orbit
```

Use 800 x 600 at 60 FPS in OBS. The HUD background is transparent.
Keep the cockpit tab open while streaming, it is the part that reads
your wheel input.

No wheel yet? Try the demo:

```text
http://127.0.0.1:41737/hud?theme=orbit&demo=1
```

### Features

- Reads wheel, pedals, shifter, or gamepad through the Gamepad API
- Learn mapping: click, then move the axis or press the button
- Steering calibration (left, centre, right) and pedal calibration
- Dead zone, expo, and smoothing
- Combined pedals on one axis can be split
- 4 HUD themes: orbit, cluster, minimal, broadcast
- Input trace, pedal peak hold, gear, handbrake
- Profiles you can save, export, and import
- Session recording with CSV/JSON export
- Demo mode and direct mode without the cockpit

### How it works

```text
wheel -> cockpit (browser) -> local relay -> HUD in OBS
```

The cockpit reads input in the browser, the relay sends frames to
the HUD over SSE. Everything stays on `127.0.0.1`.

```text
bin/       entry point
engine/    telemetry maths, profiles, demo driver
relay/     local server + SSE
cockpit/   setup and capture page
hud/       OBS overlay
brand/     logo
spec/      tests
handbook/  architecture and OBS setup notes
```

### Settings

Optional, through environment variables:

- `RIMSCOPE_HOST` default `127.0.0.1`
- `RIMSCOPE_PORT` default `41737`
- `RIMSCOPE_TOKEN` locks the write endpoints if you bind past localhost
- `RIMSCOPE_DATA` profile storage folder

### Test

```bash
npm test
```

---

## Bahasa Indonesia

Overlay buat nampilin input setir, pedal, dan shifter di OBS.
Jalan lokal, tanpa plugin OBS, tanpa install dependency.

### Jalanin

Butuh Node.js 20+.

```bash
npm start
```

Buka cockpit buat mapping dan kalibrasi:

```text
http://127.0.0.1:41737/cockpit
```

URL buat Browser Source OBS:

```text
http://127.0.0.1:41737/hud?theme=orbit
```

Di OBS pakai ukuran 800 x 600, 60 FPS. Background HUD transparan.
Tab cockpit jangan ditutup pas stream, itu yang baca input wheel-nya.

Belum punya wheel? Coba demo dulu:

```text
http://127.0.0.1:41737/hud?theme=orbit&demo=1
```

### Fitur

- Baca wheel, pedal, shifter, atau gamepad lewat Gamepad API
- Mapping pakai tombol Learn, tinggal gerakin axis / tekan tombol
- Kalibrasi steering kiri-tengah-kanan, pedal lepas-injak
- Dead zone, expo, smoothing
- Pedal gabungan satu axis bisa dipisah
- 4 tema HUD: orbit, cluster, minimal, broadcast
- Trace input, peak pedal, gear, handbrake
- Profil bisa disimpan, export, import
- Rekam sesi, export CSV/JSON
- Mode demo dan mode direct tanpa cockpit

### Cara kerja

```text
wheel -> cockpit (browser) -> relay lokal -> HUD di OBS
```

Cockpit baca input dari browser, relay kirim frame ke HUD pakai SSE.
Semua lokal di `127.0.0.1`, nggak ada data keluar.

```text
bin/       entry point
engine/    hitungan telemetri, profil, demo driver
relay/     server lokal + SSE
cockpit/   halaman setup dan capture
hud/       overlay buat OBS
brand/     logo
spec/      test
handbook/  catatan arsitektur dan setup OBS
```

### Setting

Opsional, lewat environment variable:

- `RIMSCOPE_HOST` default `127.0.0.1`
- `RIMSCOPE_PORT` default `41737`
- `RIMSCOPE_TOKEN` buat ngunci endpoint tulis kalau bind keluar localhost
- `RIMSCOPE_DATA` folder simpan profil

### Test

```bash
npm test
```

---

## License / Lisensi

MIT © 2026 KiZakiXD
