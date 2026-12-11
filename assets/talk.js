// Fugue One — "How\u00a0a\u00a0conversation sounds". Pinned block, no video: big type + a pink wave + the 3D earbud, all driven by scroll.
// Story (same as before): the shop owner speaks Japanese -> the voice travels to the row of mics on the earbud ->
// a counter shows the beat (0.0 -> 0.6 s) -> the English line rises in word by word; second line the same;
// the traveler's reply goes the other way and the case says it aloud in Japanese.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGLB } from './glb.js?v=2';
import { seamRing } from './seam.js';

const talk = document.querySelector('.talk');
if (talk) {
  const stage = talk.querySelector('.talk__stage'), gl = talk.querySelector('.talk__gl'), wave = talk.querySelector('.talk__wave');
  const top = talk.querySelector('.tk--top'), bot = talk.querySelector('.tk--bot'), lag = talk.querySelector('.tk-lag');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static\b/.test(location.search);
  const BEATS = [
    { src: ['この道を', 'まっすぐ', '行って、'], dst: 'Go\u00a0straight down this street,', dir: 1 },
    { src: ['二つ目の', '角を右です。'], dst: 'then right at\u00a0the\u00a0second corner.', dir: 1 },
    { src: 'Thank you. Is\u00a0it\u00a0far?', dst: ['ありがとう。', '遠いですか？'], dir: -1, you: true },
  ];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
  const goStatic = () => { talk.classList.add('talk--static'); };
  const hasGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } };
  if (reduce || !hasGL()) { goStatic(); }
  else boot();

  function boot() {
    let VH = innerHeight; const setVH = () => document.documentElement.style.setProperty('--vh', VH / 100 + 'px'); setVH();
    const mobile = () => matchMedia('(max-width: 899px) and (orientation: portrait)').matches;
    // ---------- text ----------
    function fill(el, parts, cls) {
      el.className = 'tk ' + el.className.split(' ').filter((c) => c.startsWith('tk--top') || c.startsWith('tk--bot')).join(' ') + ' ' + cls;
      const words = Array.isArray(parts) ? parts : parts.split(' ');
      el.innerHTML = words.map((w, i) => `<span class="w">${[...w].map((c) => `<span class="c">${c}</span>`).join('')}</span>${i < words.length - 1 && !Array.isArray(parts) ? ' ' : ''}`).join('');
      return [...el.querySelectorAll('.c')];
    }
    let cur = -1, topC = [], botC = [];
    function build(i) {
      const b = BEATS[i];
      topC = fill(top, b.src, b.you ? 'tk--lat tk--big' : 'tk--ja');
      botC = fill(bot, b.dst, b.you ? 'tk--ja tk--small' : 'tk--lat');
      cur = i;
    }
    function reveal(cs, prog, op) {
      const n = cs.length;
      for (let k = 0; k < n; k++) {
        const cp = clamp((prog - (k / n) * 0.7) / 0.3), ty = (1 - ease(cp)) * 105;
        const el = cs[k], key = ty.toFixed(1) + '|' + op.toFixed(2);
        if (el._k !== key) { el._k = key; el.style.setProperty('--ty', ty + '%'); el.style.setProperty('--op', op * Math.min(1, cp * 2.2)); }
      }
    }
    // ---------- 3D ----------
    const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4;
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xc9d2e6, 1.5); rim.position.set(-4, 1.5, -2); scene.add(rim);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    const budG = new THREE.Group(); scene.add(budG);
    const pinkM = new THREE.MeshStandardMaterial({ color: 0xff4d8d, emissive: 0xff4d8d, emissiveIntensity: 1.1, roughness: 0.4 });
    // the 8 mic holes in the +x end wall of earbud-v3 (ray-cast from the end-wall arc: opening centres on the real wall surface, y 0.521, outward normal in the xz plane)
    const HOLES = [[0.3250, 0.521, -0.2511, 0.200, -0.980], [0.3930, 0.521, -0.2304, 0.529, -0.849], [0.4579, 0.521, -0.1767, 0.824, -0.567], [0.4944, 0.521, -0.0961, 0.984, -0.180], [0.4944, 0.521, -0.0198, 0.984, 0.180], [0.4575, 0.521, 0.0605, 0.824, 0.567], [0.3927, 0.521, 0.1139, 0.529, 0.849], [0.3249, 0.521, 0.1346, 0.200, 0.980]];
    const MIC = HOLES.map((h) => new THREE.Vector3(h[0], h[1], h[2])), NRM = HOLES.map((h) => new THREE.Vector3(h[3], 0, h[4]));
    const dots = MIC.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 14, 14), new THREE.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0, depthTest: false })); return m; });
    let loaded = false, wrap = null;
    let micScreen = [], mic = { x: 0, y: 0 };
    function layout() {
      const W = gl.clientWidth, H = gl.clientHeight; if (!W || !H) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.6 : 2)); renderer.setSize(W, H, false);
      camera.aspect = W / H; camera.position.set(0, 0.35, 6); camera.lookAt(0, 0.15, 0); camera.updateProjectionMatrix();
      const visH = 2 * 6 * Math.tan(THREE.MathUtils.degToRad(15)), visW = visH * camera.aspect;
      const s = Math.min(mobile() ? 0.62 * visH : 0.5 * visH, 0.62 * visW);
      budG.scale.setScalar(s);
      const dpr = Math.min(devicePixelRatio, 2); wave.width = stage.clientWidth * dpr; wave.height = stage.clientHeight * dpr; wave.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
      project();
    }
    let facing = MIC.map(() => 1);
    function project() {
      budG.updateMatrixWorld(true);
      const r = gl.getBoundingClientRect(), sr = stage.getBoundingClientRect(), v = new THREE.Vector3(), nw = new THREE.Vector3(), to = new THREE.Vector3();
      micScreen = dots.map((d, j) => {
        d.getWorldPosition(v); nw.copy(NRM[j]).transformDirection(wrap ? wrap.matrixWorld : budG.matrixWorld); to.copy(camera.position).sub(v).normalize();
        facing[j] = clamp((nw.dot(to) - 0.12) / 0.3);
        const q = v.clone().project(camera); return [r.left - sr.left + (q.x + 1) / 2 * r.width, r.top - sr.top + (1 - q.y) / 2 * r.height];
      });
      let vis = micScreen.filter((m, j) => facing[j] > 0.5); if (!vis.length) vis = micScreen;
      mic = { x: Math.min(...vis.map((m) => m[0])), y: vis.reduce((a, m) => a + m[1], 0) / vis.length };
      if (!mobile()) stage.style.setProperty('--my', mic.y + 'px');
    }
    function loadBud() {
      loadGLB('assets/model/earbud-v3.glb', (g) => {
        const m = g.scene; const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3());
        m.position.sub(c);
        m.traverse((o) => { if (o.isMesh) { const t = o.material; t.map = null; t.color.set(0x3d414d); t.roughness = 0.72; t.metalness = 0; if (t.normalScale) t.normalScale.set(0, 0); t.needsUpdate = true; } });
        wrap = new THREE.Group(); wrap.position.copy(c.clone().multiplyScalar(0)); wrap.add(m);
        // keep model-space coordinates for rings/mics: shift the whole wrap so the bud is centred
        wrap.position.set(0, 0, 0); m.position.copy(c.clone().negate());
        dots.forEach((d, j) => { d.position.copy(MIC[j]).sub(c); wrap.add(d); });
        budG.add(wrap); loaded = true; layout();
      }, () => goStatic());
    }
    new IntersectionObserver((es, ob) => { if (es.some((e) => e.isIntersecting)) { ob.disconnect(); loadBud(); } }, { rootMargin: '150% 0px' }).observe(talk);
    // ---------- wave ----------
    const wctx = wave.getContext('2d');
    function drawWave(B, t, op, now) {
      const W = stage.clientWidth, H = stage.clientHeight; wctx.clearRect(0, 0, W, H);
      const x0 = parseFloat(getComputedStyle(stage).getPropertyValue('--gut')) || W * 0.05, x1 = mic.x - 6, y = mic.y;
      const inb = B.dir > 0, a = inb ? clamp((t - 0.04) / 0.36) : clamp((t - 0.46) / 0.36);
      const idle = a <= 0 || a >= 1;
      const xp = idle ? (a >= 1 ? (inb ? x1 : x0) : (inb ? x0 : x1)) : (inb ? lerp(x0, x1, ease(a)) : lerp(x1, x0, ease(a)));
      const amp = (idle ? 0 : Math.min(H * 0.05, 44) * Math.sin(Math.PI * clamp(a)) ** 0.8 * op) + 1.2;
      wctx.globalAlpha = idle ? 0.35 * op : 1; wctx.lineWidth = 2.2; wctx.strokeStyle = '#FF4D8D'; wctx.shadowColor = 'rgba(255,77,141,.85)'; wctx.shadowBlur = 14; wctx.beginPath();
      const spanL = Math.min(x0, x1), spanR = Math.max(x0, x1), N = 260;
      for (let k = 0; k <= N; k++) {
        const x = spanL + (spanR - spanL) * k / N, d = (x - xp) / (W * 0.1), w = Math.exp(-d * d);
        const trail = inb ? (x <= xp ? 0.16 : 0) : (x >= xp ? 0.16 : 0);
        const yy = y + Math.sin(x * 0.055 - now * 0.012 * B.dir) * amp * (trail + 0.84 * w) + Math.sin(x * 0.021 + t * 30) * amp * 0.14 * w;
        k ? wctx.lineTo(x, yy) : wctx.moveTo(x, yy);
      }
      wctx.stroke(); wctx.shadowBlur = 0; wctx.globalAlpha = 1;
    }
    const progEls = [...talk.querySelectorAll('.tk-prog i')];
    // ---------- loop ----------
    let visible = true, lastW = 0;
    new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); }).observe(talk);
    addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; VH = innerHeight; setVH(); } layout(); });
    lastW = innerWidth; build(0); layout();
    function frame(now) {
      requestAnimationFrame(frame);
      if (!visible) return;
      const r = talk.getBoundingClientRect(), pin = talk.offsetHeight - VH, p = clamp(-r.top / pin);
      const pp = clamp(p / 0.92), q = Math.min(2.9999, pp * 3), i = Math.floor(q), t = q - i;
      if (i !== cur) build(i);
      const B = BEATS[i], last = i === BEATS.length - 1;
      const op = Math.min(clamp(t / 0.03), last ? 1 : (t > 0.95 ? 1 - (t - 0.95) / 0.05 : 1));
      const inb = B.dir > 0;
      reveal(topC, clamp(t / 0.3), op);
      reveal(botC, clamp((t - 0.5) / 0.32), op);
      // counter: the beat between the speaker and the translation
      const cn = clamp((t - 0.4) / 0.12);
      lag.textContent = (0.6 * cn).toFixed(1) + ' s';
      lag.style.opacity = String((t > 0.4 && t < 0.86 ? 1 : 0) * op * (t > 0.7 ? 1 - (t - 0.7) / 0.16 : 1));
      progEls.forEach((el, k) => { const f = clamp(pp * 3 - k); el.style.setProperty('--f', f.toFixed(3)); });
      if (loaded) {
        budG.rotation.set(0.1, Math.PI * 1.22 + lerp(-0.12, 0.14, p), 0);
        project();
        const pulse = inb ? clamp(1 - Math.abs((t - 0.42) / 0.1)) : clamp(1 - Math.abs((t - 0.56) / 0.1));
        const showAll = /[?&]dots\b/.test(location.search);
        dots.forEach((d, j) => { if (showAll) { d.material.opacity = facing[j] * (/dots=faint/.test(location.search) ? 0.4 : 1); return; } d.material.opacity = clamp(pulse + (inb ? (t > 0.38 && t < 0.6 ? 0.5 : 0) : (t > 0.5 && t < 0.78 ? 0.5 : 0)) - j * 0.02) * op * facing[j]; });
        renderer.render(scene, camera);
        drawWave(B, t, op, now);
      }
    }
    requestAnimationFrame(frame);
    window.__talk = { project, layout };
  }
}
