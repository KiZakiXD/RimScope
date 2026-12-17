# RimScope

![RimScope](brand/wordmark.svg)

[English](#english) · [Bahasa Indonesia](#bahasa-indonesia) · [中文](#中文)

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

## 中文

在 OBS 里显示方向盘、踏板和换挡杆输入的叠加层。
本地运行，不需要 OBS 插件，也不用安装任何依赖。

### 运行

需要 Node.js 20+。

```bash
npm start
```

打开 cockpit 页面做映射和校准：

```text
http://127.0.0.1:41737/cockpit
```

OBS 浏览器源地址：

```text
http://127.0.0.1:41737/hud?theme=orbit
```

OBS 里用 800 x 600、60 FPS。HUD 背景是透明的。
直播时不要关 cockpit 标签页，它负责读取方向盘输入。

还没有方向盘？先试演示模式：

```text
http://127.0.0.1:41737/hud?theme=orbit&demo=1
```

### 功能

- 通过 Gamepad API 读取方向盘、踏板、换挡杆或手柄
- Learn 映射：点一下，动轴或按按钮就行
- 方向盘校准（左、中、右）和踏板校准
- 死区、expo 曲线和平滑
- 单轴合并踏板可以拆开
- 4 种 HUD 主题：orbit、cluster、minimal、broadcast
- 输入轨迹、踏板峰值、档位、手刹
- 配置文件可保存、导出、导入
- 录制会话，导出 CSV/JSON
- 演示模式和不用 cockpit 的直连模式

### 工作方式

```text
方向盘 -> cockpit（浏览器） -> 本地 relay -> OBS 里的 HUD
```

cockpit 在浏览器里读输入，relay 用 SSE 把帧发给 HUD。
全部在 `127.0.0.1` 本地运行，数据不会出去。

```text
bin/       入口
engine/    遥测计算、配置文件、演示驱动
relay/     本地服务器 + SSE
cockpit/   设置和采集页面
hud/       OBS 叠加层
brand/     logo
spec/      测试
handbook/  架构和 OBS 设置说明
```

### 设置

可选，通过环境变量：

- `RIMSCOPE_HOST` 默认 `127.0.0.1`
- `RIMSCOPE_PORT` 默认 `41737`
- `RIMSCOPE_TOKEN` 绑定到 localhost 以外时锁定写接口
- `RIMSCOPE_DATA` 配置文件存放目录

### 测试

```bash
npm test
```

---

## License / Lisensi / 许可证

MIT © 2026 KiZakiXD
