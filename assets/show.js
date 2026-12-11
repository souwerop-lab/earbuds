// Fugue One — B1 "show": 3D earbud, cinematic camera moves driven by scroll.
// The model is built from simple shapes until assets/model/earbud.glb (Tripo) exists; then the GLB is used.
// Keyframes K below: p = scroll progress of the pinned section; camera orbits the earbud.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGLB, later } from './glb.js?v=2';
import { seamRing } from './seam.js';

const show = document.querySelector('.show');
const stage = show.querySelector('.show__stage');
const canvas = show.querySelector('.show__gl');
const steps = [...show.querySelectorAll('[data-in]')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static\b/.test(location.search);
if (reduce) show.classList.add('show--flat'); else show.classList.add('is-js');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const D = Math.PI / 180;

// ---------- keyframes (az/el in degrees around the earbud; sx = screen shift, + moves the bud right) ----------
const K = [
  { p: 0.00, az: 28,  el: 16, dist: 7.4, t: [0.15, -0.75, 0], sx: 0,     roll: 0,  glow: 0.35 },
  { p: 0.10, az: 40,  el: 16, dist: 7.2, t: [0.15, -0.6, 0], sx: 0,     roll: 0,  glow: 0.35 },
  { p: 0.26, az: 62,  el: 10, dist: 4.4, t: [0.9, -0.1, 0],  sx: -0.36, roll: -4, glow: 0.4 },  // beak + mics
  { p: 0.36, az: 80,  el: 8,  dist: 4.0, t: [0.95, -0.1, 0], sx: -0.36, roll: -2, glow: 0.4 },
  { p: 0.50, az: -30, el: 26, dist: 5.0, t: [0.1, -0.3, 0], sx: 0.34,   roll: 3,  glow: 1.0 },  // glowing seam
  { p: 0.60, az: -50, el: 22, dist: 4.8, t: [0.1, -0.3, 0], sx: 0.34,   roll: 2,  glow: 1.0 },
  { p: 0.74, az: -160, el: 14, dist: 6.6, t: [0.1, -0.35, 0], sx: -0.05, roll: 0, glow: 0.5 },  // whole bud + numbers
  { p: 0.84, az: -195, el: 16, dist: 6.4, t: [0.1, -0.35, 0], sx: -0.05, roll: 0, glow: 0.5 },
  { p: 0.92, az: -205, el: 22, dist: 6.0, t: [0.1, -0.3, 0], sx: 0, roll: 0, glow: 0.8 },
  { p: 1.00, az: -225, el: 26, dist: 5.0, t: [0.1, -0.3, 0], sx: 0, roll: 0, glow: 0.6 },
];
function frameAt(p) {
  let i = 0;
  while (i < K.length - 2 && p > K[i + 1].p) i++;
  const a = K[i], b = K[i + 1], k = smooth(clamp((p - a.p) / (b.p - a.p)));
  const o = {};
  for (const key of ['az', 'el', 'dist', 'sx', 'roll', 'glow']) o[key] = lerp(a[key], b[key], k);
  o.t = a.t.map((v, j) => lerp(v, b.t[j], k));
  return o;
}

// ---------- renderer ----------
let renderer;
try {
  if (show.classList.contains('show--nogl')) throw new Error('no webgl');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { show.classList.add('show--nogl', 'show--flat'); }
const bootDone = () => window.__boot && window.__boot.finish();
if (renderer) init(); else bootDone();

function init() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc9d2e6, 1.7); rim.position.set(-5, 2, -4); scene.add(rim);
  const under = new THREE.PointLight(0xff4d8d, 0, 6); under.position.set(0, -1.6, 0); scene.add(under);

  const bud = new THREE.Group(); scene.add(bud);
  const pink = new THREE.MeshStandardMaterial({ color: 0xff4d8d, emissive: 0xff4d8d, emissiveIntensity: 1.2, roughness: 0.4 });
  // the boot screen leaves once the model is in, its shaders are compiled and the first frame is drawn
  const onModel = () => { renderer.compile(scene, camera); lastKey = ''; render(true); show.classList.add('show--live'); bootDone(); };
  if (canvas.dataset.glb) { tryGLB(bud, pink, onModel); } else { buildProcedural(bud, pink); bootDone(); }

  // ---------- size / layout ----------
  let VH = innerHeight, lastW = innerWidth, W = 0, H = 0, mob = false, top = 0, pin = 1;
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight; mob = innerWidth < 900;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    top = show.getBoundingClientRect().top + scrollY; pin = Math.max(1, show.offsetHeight - VH);
    render(true);
  }
  addEventListener('resize', () => { if (innerWidth !== lastW || Math.abs(innerHeight - VH) > 160) { lastW = innerWidth; VH = innerHeight; layout(); } });
  addEventListener('load', layout);

  // ---------- render ----------
  const tgt = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let lastKey = '', t0 = performance.now();
  const forced = new URLSearchParams(location.search).get('p'); // ?p=0.5 freezes the scene for checks
  function progress() { return forced !== null ? +forced : reduce ? 0 : clamp((scrollY - top) / pin); }
  function render(force) {
    const p = progress();
    const now = performance.now();
    // after the boot screen the camera settles in a touch (1.5 s); before that it waits a little further back
    const boot = window.__boot, intro = boot ? 1 - easeOut(boot.endAt ? clamp((now - boot.endAt) / 1500) : 0) : 0;
    const idle = p < 0.08 || intro > 0; // gentle float only on the first screen
    const key = p.toFixed(4) + '|' + W + 'x' + H;
    if (!force && !idle && key === lastKey) return;
    lastKey = key;
    const f = frameAt(p);
    const time = (now - t0) / 1000;
    const float = idle && !reduce ? clamp(1 - p / 0.08) : 0;
    // narrow screens need the camera further back and no side shift
    const dist = f.dist * (camera.aspect < 1 ? lerp(1, 1.95, clamp((1 - camera.aspect) * 1.6)) : 1) * (1 + 0.06 * intro);
    const sx = mob ? 0 : f.sx;
    const az = (f.az + Math.sin(time * 0.5) * 6 * float) * D, el = f.el * D;
    tgt.set(f.t[0], f.t[1] + Math.sin(time * 0.9) * 0.05 * float, f.t[2]);
    camera.position.set(tgt.x + dist * Math.cos(el) * Math.sin(az), tgt.y + dist * Math.sin(el), tgt.z + dist * Math.cos(el) * Math.cos(az));
    camera.up.set(0, 1, 0);
    camera.lookAt(tgt);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    const shift = -sx * dist * Math.tan(camera.fov * D / 2) * camera.aspect;
    camera.position.addScaledVector(right, shift); tgt.addScaledVector(right, shift);
    camera.lookAt(tgt);
    camera.rotateZ(f.roll * D);
    pink.emissiveIntensity = 0.4 + f.glow * 0.9;
    under.intensity = 0;
    renderer.render(scene, camera);
    ui(p);
  }

  // ---------- text ----------
  function ui(p) {
    if (reduce) { steps[0].classList.add('is-on'); return; }
    stage.style.setProperty('--w', clamp(p / 0.12).toFixed(3));
    stage.style.setProperty('--out', clamp((p - 0.93) / 0.07).toFixed(3));
    for (const s of steps) {
      const a = +s.dataset.in, b = +s.dataset.out;
      const on = p >= a && p < b;
      s.classList.toggle('is-on', on);
      s.classList.toggle('is-past', p >= b);
    }
  }

  addEventListener('show:redraw', () => { lastKey = ''; });
  layout();
  let onScreen = true; new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); }, { rootMargin: '200px 0px' }).observe(canvas);
  (function loop() { if (onScreen || !window.__showRendered) { render(false); window.__showRendered = true; } requestAnimationFrame(loop); })();
}

// ---------- procedural earbud (until the Tripo GLB arrives) ----------
function stadium(x0, x1, r) {
  const s = new THREE.Shape();
  s.moveTo(x0, -r); s.lineTo(x1, -r);
  s.absarc(x1, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(x0, r);
  s.absarc(x0, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  return s;
}
function buildProcedural(g, pink) {
  const shell = new THREE.MeshPhysicalMaterial({ color: 0x2a2d33, roughness: 0.62, metalness: 0.0, clearcoat: 0.25, clearcoatRoughness: 0.6, sheen: 0.3, sheenColor: 0x555a63 });
  const plateM = new THREE.MeshPhysicalMaterial({ color: 0x2f3239, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.45 });
  const tipM = new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.8 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x050506 });

  // inner pebble body
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), shell);
  body.scale.set(0.98, 0.74, 0.74); body.position.set(-0.3, -0.52, 0); g.add(body);

  // flat outer plate with the beak (stadium, extruded upward)
  const X0 = -0.62, X1 = 0.92, R = 0.47, TH = 0.26;
  const plateG = new THREE.ExtrudeGeometry(stadium(X0, X1, R), { depth: TH, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 8, curveSegments: 64 });
  plateG.rotateX(-Math.PI / 2); // extrusion now goes +y, shape lies in x/-z
  const plate = new THREE.Mesh(plateG, plateM); plate.position.y = 0.02; g.add(plate);

  // pink seam under the plate
  const pts = stadium(X0, X1, R + 0.02).getPoints(160).map((v) => new THREE.Vector3(v.x, -0.02, -v.y));
  const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 320, 0.016, 8, true), pink); g.add(seam);

  // three microphone holes on the beak end
  for (const a of [-0.32, 0, 0.32]) {
    const h = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), dark);
    const nx = Math.cos(a), nz = -Math.sin(a);
    h.position.set(X1 + (R + 0.071) * nx, 0.02 + TH / 2, (R + 0.071) * nz);
    h.lookAt(h.position.x + nx, h.position.y, h.position.z + nz);
    g.add(h);
  }

  // silicone ear tip, pointing to the inner side and slightly forward/down
  const prof = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; prof.push(new THREE.Vector2(0.16 + 0.34 * Math.sin(t * Math.PI * 0.62), t * 0.5)); }
  prof.push(new THREE.Vector2(0.12, 0.52));
  const tip = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), 64), tipM); tip.add(dome);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.12, 32), dark); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.53; tip.add(hole);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.4, 48), shell); neck.position.y = -0.12; tip.add(neck);
  tip.scale.setScalar(0.62);
  tip.position.set(0.22, -0.78, 0.4);
  tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.3, -0.42, 0.86).normalize());
  g.add(tip);
  g.userData.procedural = true;
}

// ---------- Tripo GLB, if present ----------
async function tryGLB(g, pink, onModel) {
  const url = canvas.dataset.glb; // set data-glb="assets/model/earbud.glb" once the Tripo model is in place
  if (!url) return;
  // with the boot screen the download already runs (started in <head>); without it, wait until the page has painted
  const go = (fn) => (window.__boot ? fn() : later(fn));
  go(() => loadGLB(url, (gltf) => {
    const m = gltf.scene;
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const s = 2.45 / Math.max(size.x, size.z);
    m.position.sub(c).multiplyScalar(s); m.scale.setScalar(s);
    m.position.y -= 0.35;
    m.traverse((o) => { if (o.isMesh && o.material) { const mt = o.material; mt.map = null; mt.color.set(0x2c2f36); mt.roughness = 0.74; mt.metalness = 0; if ('clearcoat' in mt) mt.clearcoat = 0; if (mt.normalScale) mt.normalScale.set(0.08, 0.08); mt.needsUpdate = true; } });
    // light guide: the seam glow is a thin pink tube around the lower edge of the outer plate, made in code (not from Tripo)
    // (no glowing seam any more: the model stays a calm satin graphite)
    g.clear(); g.add(m);
    // no boot screen in front (or it already left on its time limit): fade the model in instead of popping it
    if (!window.__boot || window.__boot.gone) { canvas.style.transition = 'none'; canvas.style.opacity = 0; requestAnimationFrame(() => requestAnimationFrame(() => { canvas.style.transition = 'opacity .8s ease-out'; canvas.style.opacity = 1; })); }
    onModel();
  }, () => { show.classList.add('show--nogl', 'show--flat'); bootDone(); }));
}
