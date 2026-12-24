import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MindARThree } from './vendor/mindar/mindar-image-three.prod.js';

const $ = (id) => document.getElementById(id);
let mindar = null;
let model = null;
let showModel = false;

$('start').addEventListener('click', startAR);
$('close').addEventListener('click', stopAR);
$('toggle3d').addEventListener('click', () => {
  showModel = !showModel;
  if (model) model.visible = showModel;
  $('toggle3d').textContent = showModel ? 'Hide 3D scan' : 'Show 3D scan';
});

async function startAR() {
  $('intro').hidden = true;
  $('ar').hidden = false;
  $('error').hidden = true;
  try {
    mindar = new MindARThree({
      container: $('ar-container'),
      imageTargetSrc: './assets/targets.mind',
      uiScanning: 'no', uiLoading: 'yes',
      filterMinCF: 0.0001, filterBeta: 0.001, // steadier overlay
    });
    const { renderer, scene, camera } = mindar;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444433, 2.2));

    const anchor = mindar.addAnchor(0);
    // Target image is 1 unit wide in anchor space.
    model = await loadModel('./assets/station7.glb');
    model.visible = showModel;
    anchor.group.add(model);

    // Thin gold frame so visitors see the panel has been recognised
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 734 / 612)),
      new THREE.LineBasicMaterial({ color: 0xe8c85a })
    );
    anchor.group.add(frame);

    anchor.onTargetFound = () => { $('card').hidden = false; $('hint').hidden = true; };
    anchor.onTargetLost = () => { $('hint').hidden = false; };

    await mindar.start();
    renderer.setAnimationLoop(() => renderer.render(scene, camera));
  } catch (err) {
    console.error(err);
    $('hint').hidden = true;
    document.querySelectorAll('.mindar-ui-loading, .mindar-ui-scanning').forEach((el) => el.remove());
    $('error').textContent = 'Could not start the camera. Please allow camera access and open this page in Safari or Chrome.';
    $('error').hidden = false;
  }
}

async function loadModel(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const obj = gltf.scene;
  // Normalise: centre and scale so its widest side matches the panel width.
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  obj.position.sub(centre);
  const wrap = new THREE.Group();
  wrap.add(obj);
  wrap.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
  wrap.position.z = 0.25; // float slightly in front of the wall
  return wrap;
}

async function stopAR() {
  if (mindar) {
    mindar.renderer.setAnimationLoop(null);
    await mindar.stop();
    $('ar-container').innerHTML = '';
    mindar = null; model = null;
  }
  $('card').hidden = true; $('hint').hidden = false;
  $('ar').hidden = true; $('intro').hidden = false;
}
