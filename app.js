import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MindARThree } from './vendor/mindar/mindar-image-three.prod.js';
import { STATIONS, roman, QUIET_TIMES, PANEL, KINDS, TRAIL, QUIZ } from './stations.js';
import { makeColourMaterial } from './colours.js';
import { buzz } from './haptics.js';

const $ = (id) => document.getElementById(id);
const show = (id) => { $(id).hidden = false; };
const hide = (id) => { $(id).hidden = true; };
const byN = (n) => STATIONS.find((s) => s.n === n);

// ---------- progress ----------
const visited = new Set(JSON.parse(localStorage.getItem('visited') || '[]'));
let current = firstUnvisited();
function firstUnvisited() {
  const trackable = STATIONS.find((s) => s.target !== null && !visited.has(s.n));
  return (trackable || STATIONS.find((s) => !visited.has(s.n)) || STATIONS[0]).n;
}
const visitLog = JSON.parse(localStorage.getItem('visitLog') || '{}');   // station -> first visit time (ms)
function markVisited(n) {
  visited.add(n); localStorage.setItem('visited', JSON.stringify([...visited]));
  if (!visitLog[n]) { visitLog[n] = Date.now(); localStorage.setItem('visitLog', JSON.stringify(visitLog)); }
  renderProgress();
}
const trailDone = () => TRAIL.every((n) => visited.has(n));
// next station on the trail that hasn't been visited, going round from n
function nextAfter(n) {
  const i = TRAIL.indexOf(n);
  const order = i < 0 ? TRAIL : [...TRAIL.slice(i + 1), ...TRAIL.slice(0, i)];
  return order.find((x) => !visited.has(x)) ?? null;
}

function renderProgress() {
  $('progress-text').textContent = `${TRAIL.filter((n) => visited.has(n)).length} of ${TRAIL.length} visited`;
  $('progress-dots').innerHTML = TRAIL.map((n) => `<i class="${n === current ? 'cur' : visited.has(n) ? 'on' : ''}"></i>`).join('');
}
function renderFinder() {
  const s = byN(current);
  $('finder-title').textContent = `Find Station ${roman(s.n)}`;
  $('finder-sub').textContent = s.target !== null
    ? `${s.title}. Follow the numbered panels around the cathedral.`
    : `${s.title}. Scanning isn’t set up for this panel yet, so tap below to read about it.`;
  const thumb = $('finder-thumb');
  thumb.style.backgroundImage = s.photo ? `url(${s.photo})` : '';
  thumb.textContent = s.photo ? '' : roman(s.n);
  renderProgress();
}
function renderList() {
  $('station-list').innerHTML = STATIONS.map((s) => `
    <li class="${visited.has(s.n) ? 'visited' : ''}"><button data-n="${s.n}" class="${s.n === current ? 'cur' : ''}">
      <span class="num">${s.n}</span><span>${s.title}</span>
      <span class="tag">${visited.has(s.n) ? 'Visited' : s.target !== null ? 'AR ready' : 'Read only'}</span>
    </button></li>`).join('');
}

// ---------- quiet times ----------
function quietNow() {
  const d = new Date(); const m = d.getHours() * 60 + d.getMinutes();
  const t = (s) => { const [h, mm] = s.split(':').map(Number); return h * 60 + mm; };
  return QUIET_TIMES.find((q) => m >= t(q.from) && m < t(q.to));
}
const quietList = QUIET_TIMES.map((q) => `${q.from}–${q.to}`).join(', ');
if (quietNow()) { $('quiet-banner').textContent = `AR is paused during services today (${quietList}).`; show('quiet-banner'); }

// ---------- landing ----------
document.querySelectorAll('[data-scroll]').forEach((b) => b.addEventListener('click', () =>
  document.querySelector(b.dataset.scroll).scrollIntoView({ behavior: 'smooth' })));

$('start').addEventListener('click', () => {
  if (quietNow()) { $('quiet-text').textContent = `AR experience not available today at these times: ${quietList}. Please be mindful of services taking place.`; show('quiet'); return; }
  if (sessionStorage.getItem('onboarded')) return startAR();
  show('camera');
});
$('quiet-close').addEventListener('click', () => hide('quiet'));
$('quiet-ok').addEventListener('click', () => { hide('quiet'); openViewer(current); });
$('cam-allow').addEventListener('click', () => { hide('camera'); show('orient'); });
$('cam-deny').addEventListener('click', () => { hide('camera'); openViewer(current); });
$('orient-next').addEventListener('click', () => { hide('orient'); sessionStorage.setItem('onboarded', '1'); startAR(); });

// ---------- shared model loading ----------
const modelCache = new Map();
// Stations without a 3D scan get a flat panel cut from their target photo (the relief inside
// the red frame), coloured with the same shader. Size: PANEL units, i.e. target width = 1.
async function loadFlatPanel(s) {
  if (!modelCache.has(s.photo)) modelCache.set(s.photo, new THREE.TextureLoader().loadAsync(s.photo));
  const map = await modelCache.get(s.photo);
  const geo = new THREE.PlaneGeometry(PANEL.w, PANEL.h);
  // show only the part of the photo inside the red frame
  const u0 = 0.5 - PANEL.w / 2, v0 = 0.5 + PANEL.y * 561 / 831 - PANEL.h * 561 / 831 / 2;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * PANEL.w, v0 + uv.getY(i) * PANEL.h * 561 / 831);
  geo.computeBoundingBox();
  const box = geo.boundingBox.clone(); box.min.z = 0; box.max.z = 1;
  const mat = makeColourMaterial(map, box, null, { flat: true });
  const wrap = new THREE.Group(); wrap.add(new THREE.Mesh(geo, mat));
  wrap.userData.material = mat; wrap.userData.size = new THREE.Vector3(PANEL.w, PANEL.h, 0); wrap.userData.flat = true;
  return wrap;
}

async function loadStationModel(s) {
  if (!s.model) return s.photo ? loadFlatPanel(s) : null;
  if (!modelCache.has(s.model)) modelCache.set(s.model, new GLTFLoader().loadAsync(s.model));
  const gltf = await modelCache.get(s.model);
  const src = gltf.scene.clone(true);
  let mesh; src.traverse((o) => { if (o.isMesh) mesh = o; });
  const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
  let past = null;
  if (s.past) {
    if (!modelCache.has(s.past)) modelCache.set(s.past, new THREE.TextureLoader().loadAsync(s.past));
    past = { map: await modelCache.get(s.past), fit: s.pastFit };
  }
  const mat = makeColourMaterial(mesh.material.map, box, past);
  mesh.material = mat;
  const size = box.getSize(new THREE.Vector3()); const centre = box.getCenter(new THREE.Vector3());
  src.position.copy(centre).multiplyScalar(-1);
  const wrap = new THREE.Group(); wrap.add(src);
  wrap.userData.material = mat; wrap.userData.size = size;
  return wrap;
}

// ---------- AR ----------
let mindar = null; let active = null; // { station, material }
let revealAnim = 0;

async function startAR() {
  hide('intro'); show('ar'); hide('error'); hide('card'); show('finder');
  renderFinder();
  try {
    mindar = new MindARThree({
      container: $('ar-container'), imageTargetSrc: './assets/targets.mind',
      uiScanning: 'no', uiLoading: 'yes', maxTrack: 1, filterMinCF: 0.0001, filterBeta: 0.001,
    });
    const { renderer, scene, camera } = mindar;
    for (const s of STATIONS.filter((x) => x.target !== null)) {
      const anchor = mindar.addAnchor(s.target);
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(PANEL.w, PANEL.h)),
        new THREE.LineBasicMaterial({ color: 0xe2d792 }));
      frame.position.y = PANEL.y;
      anchor.group.add(frame);
      loadStationModel(s).then((m) => {
        if (!m) return;
        const fit = s.modelFit || { width: 1, dy: 0 };   // flat panels are already the red frame's size
        if (!m.userData.flat) m.scale.setScalar(fit.width * PANEL.w / m.userData.size.x);
        m.position.set(0, PANEL.y + fit.dy * PANEL.w, m.userData.flat ? 0.002 : 0.02);
        anchor.group.add(m); s._material = m.userData.material;
        if (active?.station === s) applyReveal();
      });
      anchor.onTargetFound = () => onFound(s);
    }
    await mindar.start();
    renderer.setAnimationLoop(() => renderer.render(scene, camera));
  } catch (err) {
    console.error(err);
    hide('finder');
    document.querySelectorAll('.mindar-ui-loading, .mindar-ui-scanning').forEach((el) => el.remove());
    $('error').innerHTML = `<p>Could not start the camera. Please allow camera access and open this page in Safari or Chrome.</p>
      <button class="btn btn-dark" id="err-view">Explore without the camera</button>`;
    show('error');
    $('err-view').addEventListener('click', () => { stopAR(); openViewer(current); });
  }
}

function onFound(s) {
  if (active?.station === s && !$('card').hidden) return;
  buzz();
  markVisited(s.n);
  current = s.n;
  active = { station: s };
  fillCard(s);
  hide('finder'); show('card'); $('card').classList.remove('collapsed');
  // gently demonstrate the slider: wipe colour in to halfway
  $('reveal').value = 0; applyReveal();
  cancelAnimationFrame(revealAnim);
  const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 1400); $('reveal').value = Math.round(50 * (1 - (1 - k) ** 3)); applyReveal(); if (k < 1) revealAnim = requestAnimationFrame(step); };
  revealAnim = requestAnimationFrame(step);
}

function fillCard(s) {
  $('card-num').textContent = s.n; $('card-roman').textContent = roman(s.n);
  $('card-title').textContent = s.title; $('card-hook').textContent = s.hook;
  $('card-kind').textContent = KINDS[s.kind] || ''; $('card-flag').textContent = s.flag || ''; $('card-flag').hidden = !s.flag;
  $('card-more-text').textContent = s.more; $('card-more').open = false;
  const nx = nextAfter(s.n);
  const done = trailDone();
  $('next-btn').classList.toggle('finish', done);
  $('next-btn').textContent = done ? 'You’ve finished! See your stamp →' : nx ? `Next: Station ${roman(nx)} →` : 'See all stations →';
  $('next-btn').onclick = () => {
    cancelAnimationFrame(revealAnim);
    if (done) { openComplete(); return; }
    if (!nx) { renderList(); show('list'); return; }
    current = nx; active = null; hide('card'); show('finder'); renderFinder();
  };
}

function applyReveal() {
  const v = $('reveal').value / 100;
  const m = active?.station?._material; if (m) m.uniforms.uReveal.value = v;
  if (viewerMat) viewerMat.uniforms.uReveal.value = v;
}
$('card-toggle').addEventListener('click', () => {
  const c = $('card').classList.toggle('collapsed'); $('card-toggle').setAttribute('aria-expanded', String(!c));
});
$('reveal').addEventListener('input', () => {
  cancelAnimationFrame(revealAnim); applyReveal();
  // fold the details away while the visitor compares, so more of the panel is visible
  if (!$('card').classList.contains('collapsed')) { $('card').classList.add('collapsed'); $('card-toggle').setAttribute('aria-expanded', 'false'); }
});

async function stopAR() {
  cancelAnimationFrame(revealAnim);
  if (mindar) { mindar.renderer.setAnimationLoop(null); try { await mindar.stop(); } catch {} $('ar-container').innerHTML = ''; mindar = null; }
  active = null; hide('card'); hide('ar'); show('intro');
}
$('close').addEventListener('click', stopAR);
$('no-scan').addEventListener('click', () => openViewer(current));

// ---------- stations list ----------
$('stations-btn').addEventListener('click', () => { renderList(); show('list'); });
$('list-close').addEventListener('click', () => hide('list'));
$('station-list').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-n]'); if (!b) return;
  current = Number(b.dataset.n); hide('list'); active = null; hide('card');
  if ($('ar').hidden) openViewer(current); else { show('finder'); renderFinder(); }
});

// ---------- viewer (no camera) ----------
let viewer = null; let viewerMat = null;
async function openViewer(n) {
  closeViewer();
  const s = byN(n); current = n;
  $('v-roman').textContent = roman(n); $('v-title').textContent = s.title;
  $('v-hook').textContent = s.hook; $('v-more').textContent = s.more;
  const media = $('v-media'); media.innerHTML = '';
  media.style.backgroundImage = s.photo ? `url(${s.photo})` : '';
  const nx = nextAfter(n);
  $('v-next').textContent = nx ? `Next: Station ${roman(nx)}` : 'See all stations';
  $('v-next').onclick = () => (nx ? openViewer(nx) : (renderList(), show('list')));
  show('viewer'); markVisited(n);
  document.querySelectorAll('#viewer .reveal, #viewer .slide-hint').forEach((el) => el.remove());
  if (!s.model && !s.photo) { media.textContent = 'A photo of this panel will be added soon.'; return; }
  media.style.backgroundImage = '';
  const hint = document.createElement('p'); hint.className = 'slide-hint'; hint.textContent = '↔ Slide to see the difference';
  const slider = document.createElement('div'); slider.className = 'reveal';
  slider.innerHTML = '<span>Today</span><input type="range" min="0" max="100" value="50" aria-label="Reveal Pugin\'s colours"><span>Pugin’s colours</span>';
  media.after(hint, slider);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  media.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
  const m = await loadStationModel(s); if (!$('viewer').hidden) scene.add(m);
  viewerMat = m.userData.material; viewerMat.uniforms.uReveal.value = 0.5;
  slider.querySelector('input').addEventListener('input', (e) => { viewerMat.uniforms.uReveal.value = e.target.value / 100; });
  cam.position.set(0, 0, 2.5);
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.enablePan = false; controls.minDistance = 1.5; controls.maxDistance = 5;
  controls.minAzimuthAngle = -0.9; controls.maxAzimuthAngle = 0.9; controls.minPolarAngle = 0.7; controls.maxPolarAngle = 2.4;
  const resize = () => { const r = media.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, cam); });
  viewer = { renderer, resize };
}
function closeViewer() {
  if (viewer) { viewer.renderer.setAnimationLoop(null); viewer.renderer.dispose(); removeEventListener('resize', viewer.resize); viewer = null; viewerMat = null; }
  hide('viewer');
}
$('viewer-back').addEventListener('click', () => closeViewer());

// ---------- trail complete ----------
const fmtDate = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function tripSummary() {
  const times = TRAIL.map((n) => visitLog[n]).filter(Boolean);
  const mins = times.length > 1 ? Math.max(1, Math.round((Math.max(...times) - Math.min(...times)) / 60000)) : null;
  return { count: TRAIL.length, mins, date: fmtDate(new Date(times.length ? Math.max(...times) : Date.now())) };
}
function openComplete() {
  const t = tripSummary();
  $('c-date').textContent = t.date; $('stamp-date').textContent = t.date.toUpperCase();
  $('c-stats').innerHTML = `<div><b>${t.count}</b><span>stations</span></div><div><b>${t.mins ?? '–'}</b><span>minutes</span></div>`;
  renderCertButton(); show('complete'); buzz();
  $('stamp').classList.remove('in'); void $('stamp').offsetWidth; $('stamp').classList.add('in');
}
$('complete-close').addEventListener('click', () => hide('complete'));
$('c-again').addEventListener('click', () => { hide('complete'); renderList(); show('list'); });
// ---------- quiz ----------
let qi = 0; let qScore = 0;
// once the certificate is saved, the summary button opens it again instead of the quiz
const certName = () => localStorage.getItem('certName');
function renderCertButton() { $('c-quiz').textContent = certName() !== null ? 'See my certificate' : 'Answer a quiz to save your certificate'; }
$('c-quiz').addEventListener('click', async () => {
  hide('q-done'); hide('q-cert');
  if (certName() !== null) { hide('q-ask'); $('cert-img').src = await drawCertificate(certName()); show('q-cert'); show('quiz'); return; }
  qi = 0; qScore = 0; show('q-ask'); renderQuestion(); show('quiz');
});
$('quiz-close').addEventListener('click', () => hide('quiz'));
function renderQuestion() {
  const q = QUIZ[qi];
  $('q-step').textContent = QUIZ.length > 1 ? ` · ${qi + 1} of ${QUIZ.length}` : ''; $('q-dots').hidden = QUIZ.length < 2;
  $('q-dots').innerHTML = QUIZ.map((_, i) => `<i class="${i < qi ? 'on' : i === qi ? 'cur' : ''}"></i>`).join('');
  $('q-text').textContent = q.q; hide('q-explain'); hide('q-next');
  $('q-options').innerHTML = q.options.map((o, i) => `<button class="q-opt" data-i="${i}">${o}</button>`).join('');
}
$('q-options').addEventListener('click', (e) => {
  const b = e.target.closest('.q-opt'); if (!b || b.disabled) return;
  const q = QUIZ[qi]; const pick = Number(b.dataset.i);
  if (pick === q.answer) { qScore++; buzz(); }
  [...$('q-options').children].forEach((el, i) => { el.disabled = true; el.classList.toggle('right', i === q.answer); el.classList.toggle('picked', i === pick && pick !== q.answer); });
  $('q-explain').textContent = (pick === q.answer ? 'Correct! ' : 'Not quite. ') + q.explain; show('q-explain');
  $('q-next').textContent = qi < QUIZ.length - 1 ? 'Next question →' : 'See my result →'; show('q-next');
});
$('q-next').addEventListener('click', () => {
  qi++;
  if (qi < QUIZ.length) { renderQuestion(); return; }
  hide('q-ask'); $('q-score').textContent = qScore === QUIZ.length ? 'Well done!' : 'Good try!'; show('q-done');
});

$('c-cert').addEventListener('click', () => drawCertificate($('c-name').value.trim()).then((url) => {
  const a = document.createElement('a'); a.href = url; a.download = 'pugin-trail-certificate.png'; a.click();
  localStorage.setItem('certName', $('c-name').value.trim()); renderCertButton();
  $('cert-img').src = url; hide('q-done'); show('q-cert');   // show what they saved
}));
$('cert-back').addEventListener('click', () => { hide('quiz'); hide('q-cert'); show('complete'); $('complete').scrollTo(0, 0); });

// Certificate as a PNG the visitor can keep (1080×1350, drawn on a canvas so it works offline).
async function drawCertificate(name) {
  await document.fonts.load('40px Lobster'); await document.fonts.load('500 20px Poppins');
  const t = tripSummary(); const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#dad4be'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2b2815'; g.lineWidth = 3; g.strokeRect(40, 40, W - 80, H - 80); g.lineWidth = 1; g.strokeRect(56, 56, W - 112, H - 112);
  g.fillStyle = '#2b2815'; g.textAlign = 'center';
  g.font = '500 26px Poppins'; g.fillText('NOTTINGHAM CATHEDRAL', W / 2, 150);
  g.font = '400 84px Lobster'; g.fillText('The Pugin Trail', W / 2, 260);
  g.font = '400 30px Poppins'; g.fillText('This is to certify that', W / 2, 340);
  g.font = '400 64px Lobster'; g.fillText(name || 'a curious visitor', W / 2, 425);
  g.font = '400 30px Poppins';
  ['walked the Stations of the Cross, II to XIII,', 'and saw Pugin’s panels in colour again.'].forEach((l, i) => g.fillText(l, W / 2, 495 + i * 44));
  // trip numbers
  [[String(t.count), 'stations'], [t.mins ? String(t.mins) : '–', 'minutes']].forEach(([num, label], i) => {
    const x = W / 2 + (i ? 20 : -260), y = 585;
    g.fillStyle = 'rgba(43,40,21,.08)'; g.beginPath(); g.roundRect(x, y, 240, 130, 24); g.fill();
    g.fillStyle = '#2b2815'; g.font = '400 64px Lobster'; g.fillText(num, x + 120, y + 70);
    g.font = '400 24px Poppins'; g.fillText(label, x + 120, y + 108);
  });
  drawStamp(g, W / 2, 900, 165, t.date.toUpperCase(), -0.12);
  g.font = '500 28px Poppins'; g.fillText(t.date, W / 2, 1130);
  g.font = '400 22px Poppins'; g.globalAlpha = .7;
  g.fillText('Restoring Pugin · Nottingham Cathedral', W / 2, 1210);
  g.fillText('Colours shown in the app are an artistic impression.', W / 2, 1244); g.globalAlpha = 1;
  return c.toDataURL('image/png');
}
function drawStamp(g, x, y, r, date, rot) {
  const ink = '#7a5b12';
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(r / 190, r / 190); r = 190; g.strokeStyle = ink; g.fillStyle = ink;
  g.lineWidth = 8; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r - 46, 0, 7); g.stroke();
  // letters spaced evenly right round the ring
  const ring = (text, rad, start) => { g.font = '600 26px Poppins';
    const ws = [...text].map((ch) => g.measureText(ch).width / rad); const gap = (Math.PI * 2 - ws.reduce((a, b) => a + b, 0)) / ws.length;
    let a = start; [...text].forEach((ch, i) => { g.save(); g.rotate(a + ws[i] / 2); g.fillText(ch, 0, -rad); g.restore(); a += ws[i] + gap; }); };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  ring('NOTTINGHAM CATHEDRAL • PUGIN TRAIL • ', r - 23, -Math.PI / 2 - 1.2);
  g.fillRect(-5, -110, 10, 56); g.fillRect(-22, -96, 44, 10);          // cross
  g.font = '400 92px Lobster'; g.fillText('II–XIII', 0, -4);
  g.font = '600 22px Poppins'; g.fillText('STATIONS COMPLETE', 0, 62); g.font = '500 18px Poppins'; g.fillText(date, 0, 94);
  g.restore();
}

renderProgress();

