import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/cam.y4m'] });
const ctx = await b.newContext({ viewport:{width:390,height:844}, permissions:['camera'] });
const p = await ctx.newPage();
p.on('console', m => { const t=m.text(); if(!/GL Driver|ReadPixels/.test(t)) console.log('page:', t) });
p.on('pageerror', e => console.log('err:', e.message));
p.on('requestfailed', r => console.log('fail:', r.url()));
p.on('response', r => { if (r.status()>=400) console.log('http', r.status(), r.url()) });
await p.goto('http://localhost:8765/');
await p.screenshot({path:'/tmp/s1.png'});
await p.click('#start');
try { await p.waitForSelector('#card:not([hidden])', {timeout:60000}); console.log('TARGET FOUND'); } catch(e){ console.log('target not found in 60s'); }
await p.click('#toggle3d').catch(()=>{});
await p.waitForTimeout(3000);
await p.screenshot({path:'/tmp/s2.png'});
await b.close();
