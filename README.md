# Cathedral AR (web prototype)

Static WebAR site for Nottingham Cathedral. No build step, no third-party AR hosting.
Live: https://cathedral-ar.vercel.app (auto-deploys from `main`).

- Tracking: MindAR 1.2.5 (MIT), vendored in `vendor/mindar`
- Rendering: three.js 0.160, vendored in `vendor/three`
- Fonts: Lobster and Poppins (SIL OFL), self-hosted in `assets/fonts`
- Images in `assets/img` exported from the Figma design

## Files
- `stations.js` – the 14 Stations of the Cross, their text, which ones have an AR target, and service quiet times
- `colours.js` – shader for the "Pugin's colours" artistic impression (today/colour slider)
- `haptics.js` – buzz on recognition (Android vibrate, iOS switch-toggle tick)
- `app.js` – screens: landing → camera access → orientation → AR (finder, card, next station, list) and a no-camera viewer

## Adding a station
1. Take a straight-on photo of the panel in normal light, crop to the frame, save as `assets/targets/stationN.jpg`.
2. Recompile all targets into `assets/targets.mind` in the same order (MindAR online compiler, or `tools/compile.html` + `tools/compile.mjs`).
3. In `stations.js` set that station's `target` (its index in the .mind file) and `photo`; add `model` if there is a scan.

Run locally: `python3 -m http.server 8765` then open http://localhost:8765. Phones need https for the camera, so test on Vercel.
