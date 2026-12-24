import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MindARThree } from './vendor/mindar/mindar-image-three.prod.js';
import { STATIONS, roman, QUIET_TIMES } from './stations.js';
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
function markVisited(n) { visited.add(n); localStorage.setItem('visited', JSON.stringify([...visited])); renderProgress(); }
function nextAfter(n) { return n >= STATIONS.length ? null : n + 1; }

function renderProgress() {
  $('progress-text').textContent = `${visited.size} of ${STATIONS.length} visited`;
  $('progress-dots').innerHTML = STATIONS.map((s) => `<i class="${s.n === current ? 'cur' : visited.has(s.n) ? 'on' : ''}"></i>`).join('');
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
async function loadStationModel(s) {
  if (!s.model) return null;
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
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1.2)),
        new THREE.LineBasicMaterial({ color: 0xe2d792 }));
      anchor.group.add(frame);
      loadStationModel(s).then((m) => {
        if (!m) return;
        m.scale.setScalar(0.95 / Math.max(m.userData.size.x, m.userData.size.y * 0.83));
        m.position.z = 0.02;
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
  hide('finder'); show('card');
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
  $('card-more-text').textContent = s.more; $('card-more').open = false;
  const nx = nextAfter(s.n);
  $('next-btn').innerHTML = nx ? `Next: Station ${roman(nx)} →<b>${byN(nx).title}</b>` : `You’ve reached the last station →<b>See all stations</b>`;
  $('next-btn').onclick = () => {
    cancelAnimationFrame(revealAnim);
    if (!nx) { renderList(); show('list'); return; }
    current = nx; active = null; hide('card'); show('finder'); renderFinder();
  };
}

function applyReveal() {
  const v = $('reveal').value / 100;
  const m = active?.station?._material; if (m) m.uniforms.uReveal.value = v;
  if (viewerMat) viewerMat.uniforms.uReveal.value = v;
}
$('reveal').addEventListener('input', () => { cancelAnimationFrame(revealAnim); applyReveal(); });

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
  const old = document.querySelector('#viewer .reveal'); if (old) old.remove();
  if (!s.model) { if (!s.photo) media.textContent = 'A photo and 3D view of this panel will be added soon.'; return; }
  media.style.backgroundImage = '';
  const slider = document.createElement('div'); slider.className = 'reveal';
  slider.innerHTML = '<span>Today</span><input type="range" min="0" max="100" value="50" aria-label="Reveal Pugin\'s colours"><span>Pugin’s colours</span>';
  media.after(slider);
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

renderProgress();

