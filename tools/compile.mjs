// Compiles assets/targets/stationN.jpg (in TARGET_ORDER) into assets/targets.mind.
// Usage: python3 -m http.server 8766 (in the repo root), then node tools/compile.mjs
import { chromium } from 'playwright';
import { writeFileSync, readFileSync } from 'fs';
const order = JSON.parse(readFileSync(new URL('../stations.js', import.meta.url), 'utf8').match(/TARGET_ORDER = (\[[^\]]*\])/)[1]);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('console', (m) => { if (!m.text().startsWith('progress')) console.log('page:', m.text()); });
p.on('pageerror', (e) => console.log('err:', e.message));
await p.goto('http://localhost:8766/tools/compile.html');
await p.waitForFunction('window.ready === true');
const b64 = await p.evaluate((urls) => window.compileTargets(urls), order.map((n) => `../assets/targets/station${n}.jpg`));
const buf = Buffer.from(b64, 'base64');
writeFileSync(new URL('../assets/targets.mind', import.meta.url), buf);
console.log('targets:', order.join(','), 'bytes', buf.length);
await b.close();
