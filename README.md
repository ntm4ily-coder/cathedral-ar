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
1. Take a straight-on photo of the panel in normal light. Note the four outer corners of the red inner frame (pixels) in `tools/target_corners.json`.
2. Run `python3 tools/make_targets.py tools/target_corners.json assets/targets` to straighten it into `assets/targets/stationN.jpg` (the fixed layout `PANEL` in stations.js depends on).
3. Add N to `TARGET_ORDER` in `stations.js`, then recompile: serve the repo on port 8766 and run `node tools/compile.mjs` (writes `assets/targets.mind`).
4. Optional: add a `model` (3D scan, plus `modelFit`) and a `past` colour reference. Without a scan, the colour slider paints a flat impression over the photo.

Stations 2 to 13 have targets (photos from December 2026). Stations 1 and 14 still need photos.

Run locally: `python3 -m http.server 8765` then open http://localhost:8765. Phones need https for the camera, so test on Vercel.
