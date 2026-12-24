# Cathedral AR (web prototype)

Static WebAR site for Nottingham Cathedral. No build step, no third-party AR hosting.

- Tracking: MindAR 1.2.5 (MIT), vendored in `vendor/mindar`
- Rendering: three.js 0.160, vendored in `vendor/three`
- Stop 1: Station 7 ("Jesus falls the second time"). Target image `assets/station7-target.jpg`, compiled to `assets/targets.mind`; 3D scan `assets/station7.glb` (Polycam photogrammetry)

Run locally: `python3 -m http.server 8765` then open http://localhost:8765 (camera needs https on phones, so test on the Vercel URL).

Recompile targets: serve the folder, then `node tools/compile.mjs` (needs Playwright + Chrome), or use the MindAR online compiler.
Deploy: Vercel, framework "Other", no build command, output directory `.`.
