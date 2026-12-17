# Roadmap

## Shipped in 1.0

- Gamepad-API capture for any HID wheel / pedals / shifter / gamepad
- Learn mapping, three-point steering + pedal calibration
- Dead zone, expo, One Euro smoothing, combined-pedal splitting
- Relay with SSE fan-out, direct mode, deterministic demo driver
- Four HUD themes, peak-hold pedals, input trace, gear + handbrake
- Versioned profiles with presets, export/import, atomic local storage
- Session recording with smoothness score and CSV/JSON export
- Zero dependencies, localhost-first, optional write token

## Next

- [ ] Sequential shifter + paddle gear estimation mode
- [ ] Per-theme layout editor (drag blocks, save into the profile)
- [ ] Replay a recorded session into the HUD for scene checks
- [ ] OBS WebSocket helper: auto-create the Browser Source
- [ ] Force-feedback strength estimate from steering velocity (labelled as estimate)
- [ ] Standalone packaged builds (single-file executable per OS)
- [ ] Touch / phone second-screen pedal view on the LAN with token auth
