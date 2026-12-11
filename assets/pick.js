// Fugue One — "Pick yours": 3D case (base + sliding cover) with two earbuds, colour swatches, drag to turn.
// Loads only when the block is near the viewport. Without WebGL the product photo stays.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loader as makeLoader, variant, loadGLB } from './glb.js?v=2';
import { seamRing } from './seam.js';

const wrap = document.querySelector('.pick__img');
const canvas = wrap && wrap.querySelector('.pick__gl');
if (canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static\b/.test(location.search);
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); boot(); } }, { rootMargin: '400px 0px' });
  io.observe(wrap);

  function boot() {
    let renderer;
    if (document.querySelector('.show--nogl')) return;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.42;
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 4); scene.add(key);
    const fill = new THREE.DirectionalLight(0xdfe6ff, 0.6); fill.position.set(-4, 2, -2); scene.add(fill);
    const camera = new THREE.PerspectiveCamera(26, 1.5, 0.05, 40);

    const rig = new THREE.Group(); scene.add(rig);           // turns with the finger
    const model = new THREE.Group(); rig.add(model);
    const COLORS = { graphite: null, chalk: 0xc4c1b8, glacier: 0x9fb2c0, pink: 0xff4d8d };
    const mats = [];        // { mat, color, map, avg }
    let lid = null, hinge = null, buds = [], pinkM = null; const linings = [], lidParts = [];
    const SEAT = { S: 0.4, Y: 0.347 - 0.025 - 0.15, GAP: 0.14 }; // same numbers as build/carve-case-v3.mjs: bud scale, bud-bottom height in the socket, |z| of the two sockets
    const state = { open: 0, target: reduce ? 1 : 0, az: -0.3, vaz: 0, dragging: false, auto: !reduce, dirty: true, tint: 'graphite' };

    let W = 0, H = 0, raf = 0, visible = true, touched = false;
    const loader = makeLoader();
    const avgLinear = (tex) => {
      try {
        const img = tex.image, c = document.createElement('canvas'); c.width = c.height = 16;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0, 16, 16);
        const d = g.getImageData(0, 0, 16, 16).data; let r = 0, gr = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; }
        const n = d.length / 4, lin = (v) => Math.pow(v / 255, 2.2);
        return new THREE.Color(lin(r / n), lin(gr / n), lin(b / n));
      } catch (e) { return new THREE.Color(0.35, 0.35, 0.35); }
    };
    const register = (root, flat) => root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const m = o.material;
      if (o.name === 'tray' || o.name === 'pocket') { m.color.set(0x2a2d35); m.roughness = 0.78; m.metalness = 0; m.map = null; if (m.normalScale) m.normalScale.set(0, 0); linings.push(o); return; } // dark lining with baked shading, no tint
      m.roughness = Math.max(0.5, m.roughness ?? 0.6); m.metalness = Math.min(m.metalness ?? 0, 0.1);
      if (flat) { m.map = null; m.color.set(0x2c2f36); m.roughness = 0.74; m.metalness = 0; if (m.normalScale) m.normalScale.set(0.3, 0.3); m.needsUpdate = true; }
      if (!mats.some((x) => x.mat === m)) mats.push({ mat: m, color: m.color.clone(), map: m.map });
    });

    let loaded = 0;
    const done = () => {
      if (++loaded < 2) return;
      wrap.classList.add('is-3d'); layout(); frame();
    };
    loader.load(variant('assets/model/case-v3.glb'), (g) => {
      const c = g.scene; model.add(c); register(c, true);
      c.traverse((o) => { if (o.name === 'cover' || o.name === 'pocket') lidParts.push(o); if (o.name === 'cover') lid = o; });
      if (lid) { // hinge along the back edge of the case: the lid (shell + its pocket) turns up and back instead of sliding off
        hinge = new THREE.Group(); hinge.position.set(0, 0.347, -0.355); c.add(hinge);
        lidParts.forEach((p) => { p.position.add(new THREE.Vector3(0, -0.347, 0.355)); hinge.add(p); }); // (the nodes already carry the quantization offset)
      }
      c.position.y = -0.0;
      done();
    }, undefined, () => {});
    loadGLB('assets/model/earbud-v3.glb', (g) => {
      const e = g.scene; register(e, true);
      pinkM = new THREE.MeshStandardMaterial({ color: 0xff4d8d, emissive: 0xff4d8d, emissiveIntensity: 1.1, roughness: 0.4 });
      [1, -1].forEach((m) => { // the second bud is the mirror image (scale.z < 0), like a left/right pair
        const b = e.clone(true);
        b.scale.set(SEAT.S, SEAT.S, SEAT.S * m);
        b.position.set(0, SEAT.Y, SEAT.GAP * m);
        b.userData.m = m;
        model.add(b); buds.push(b);
      });
      done();
    }, () => {});

    function setTint(name) {
      state.tint = name; if (pinkM) { const c = name === 'pink' ? 0xffffff : 0xff4d8d; pinkM.color.set(c); pinkM.emissive.set(c); }
      const hex = COLORS[name];
      for (const x of mats) {
        if (hex == null) { x.mat.map = x.map; x.mat.color.copy(x.color); }
        else { x.mat.map = null; x.mat.color.set(hex); }
        x.mat.needsUpdate = true;
      }
      state.dirty = true; frame();
    }
    document.addEventListener('swatch', (e) => setTint(e.detail));
    { const cur = document.querySelector('.swatches [aria-checked="true"]'); if (cur && cur.dataset.c !== 'graphite') setTint(cur.dataset.c); }

    // open / close the cover
    const toggle = document.getElementById('pick-lid');
    const setOpen = (v) => { state.target = v ? 1 : 0; if (toggle) { toggle.setAttribute('aria-pressed', v ? 'true' : 'false'); toggle.textContent = v ? 'Close the case' : 'Open the case'; } frame(); };
    if (toggle) toggle.addEventListener('click', () => { touched = true; setOpen(state.target < 0.5); });
    // slide open once, when the block is on screen
    if (!reduce) new IntersectionObserver((es, ob) => { if (es.some((e) => e.isIntersecting)) { ob.disconnect(); setTimeout(() => { if (!touched) setOpen(true); }, 350); } }, { threshold: 0.6 }).observe(wrap);
    else setOpen(true);

    // drag to turn (horizontal only, vertical swipes scroll the page)
    let lastX = 0;
    canvas.addEventListener('pointerdown', (e) => { state.dragging = true; state.auto = false; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-drag'); });
    canvas.addEventListener('pointermove', (e) => { if (!state.dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; state.vaz = dx * 0.01; state.az += state.vaz; state.dirty = true; frame(); });
    const end = () => { state.dragging = false; canvas.classList.remove('is-drag'); frame(); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); state.auto = false; state.az += d * 0.18; state.dirty = true; frame(); } });

    function layout() {
      W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
      renderer.setSize(W, H, false); camera.aspect = W / H;
      const dist = camera.aspect < 1.2 ? 4.0 : 3.5;
      camera.position.set(0, 1.7 * dist / 3.2, dist); camera.lookAt(0, 0.4, 0); camera.updateProjectionMatrix();
      state.dirty = true;
    }
    addEventListener('resize', () => { layout(); frame(); });

    new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); if (visible) frame(); }).observe(wrap);
    const ease = (t) => t * t * (3 - 2 * t);
    function frame() { if (!raf) raf = requestAnimationFrame(tick); }
    let last = 0;
    function tick(now) {
      raf = 0; const dt = Math.min(64, last ? now - last : 16); last = now; if (!visible || !W) return;
      let busy = false;
      const d = state.target - state.open;
      if (Math.abs(d) > 0.001) { state.open += Math.sign(d) * Math.min(Math.abs(d), dt / 1500); busy = true; state.dirty = true; } else state.open = state.target;
      if (state.auto && !state.dragging) { state.az += 0.0035; busy = true; state.dirty = true; }
      if (!state.dragging && Math.abs(state.vaz) > 0.0004) { state.az += state.vaz; state.vaz *= 0.92; busy = true; state.dirty = true; }
      if (state.dirty) {
        const o = state.open;
        // 0..0.5 the lid opens, 0.5..1 the buds leave their sockets on an arc (reverse on closing: buds sit first, then the lid shuts)
        if (hinge) hinge.rotation.x = -ease(Math.min(1, o / 0.5)) * 1.85;
        const k = ease(Math.min(1, Math.max(0, (o - 0.5) / 0.5)));
        buds.forEach((b) => {
          const m = b.userData.m, sw = Math.sin(Math.PI * k);
          b.position.set(m * 0.0 + (-0.26 * k) + 0.06 * sw, SEAT.Y + 0.46 * k + 0.1 * sw, SEAT.GAP * m + m * 0.2 * k);
          b.rotation.set(0.28 * k * m, m * 0.9 * k, 0.1 * k);
        });
        rig.rotation.y = state.az; model.position.x = 0;
        renderer.render(scene, camera);
        state.dirty = false;
      }
      if (busy) frame(); else last = 0;
    }
    // gentle sway stops after the first open; the user keeps control
    if (!reduce) setTimeout(() => { state.auto = false; }, 5000);
    window.__pick = { state, setTint, setOpen, get hinge() { return hinge; }, buds };
  }
}
