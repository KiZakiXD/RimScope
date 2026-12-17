# OBS setup

1. Start RimScope: `npm start`
2. Open the cockpit: <http://127.0.0.1:41737/cockpit>
3. Plug in your wheel and press any button on it so the browser lists it.
4. Use **Learn** mapping and the calibration buttons once; save a profile.
5. Pick a theme, copy the HUD URL from the cockpit.
6. In OBS: **Sources → + → Browser**, paste the URL.
   - Width `800`, Height `600`
   - FPS `60`
   - Leave custom CSS empty; the HUD is already transparent.
7. Keep the cockpit tab open while streaming — it is the capture source.
   Minimizing it is fine; closing it stops the frames (the HUD shows
   `NO SIGNAL` after two seconds).

## Tips

- **No wheel yet?** Add `&demo=1` to the HUD URL to arrange your scene
  with the synthetic driver, then remove it before going live.
- **Two overlays, one capture.** Add the HUD twice with different themes;
  the relay fans frames out to every subscriber.
- **Smaller footprint.** `&scale=0.6` shrinks the stage, or resize the
  Browser Source in OBS and let it scale.
- **Pedals only.** `theme=minimal&labels=0` plus cropping in OBS gives a
  clean pedal bar strip.
- **Wheel not listed?** Browsers only expose a gamepad after a button
  press. Also check the cockpit is on `127.0.0.1`, not a LAN address —
  the Gamepad API needs a secure context, and localhost counts as one.
