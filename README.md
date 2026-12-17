# RimScope

![RimScope](brand/wordmark.svg)

Overlay buat nampilin input setir, pedal, dan shifter di OBS.
Jalan lokal, tanpa plugin OBS, tanpa install dependency.

## Jalanin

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

## Fitur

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

## Cara kerja

```text
wheel -> cockpit (browser) -> relay lokal -> HUD di OBS
```

Cockpit baca input dari browser, relay kirim frame ke HUD pakai SSE.
Semua lokal di `127.0.0.1`, nggak ada data keluar.

Foldernya:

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

## Setting

Opsional, lewat environment variable:

- `RIMSCOPE_HOST` default `127.0.0.1`
- `RIMSCOPE_PORT` default `41737`
- `RIMSCOPE_TOKEN` buat ngunci endpoint tulis kalau bind keluar localhost
- `RIMSCOPE_DATA` folder simpan profil

## Test

```bash
npm test
```

## Lisensi

MIT © 2026 KiZakiXD
