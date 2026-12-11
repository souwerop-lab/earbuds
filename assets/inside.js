// Fugue One — "Inside": pinned exploded view, built like Lego. There is no assembled picture: five layers (shell, board,
// light guide, outer plate, ear tip) sit in their assembled pose in depth order, scroll takes them off one after another
// along their own axes, labels draw their leader lines and write in, then the parts click back home (spring settle + contact shadow).
// Same part scale in every frame. ?static / reduced motion / short landscape = the exploded layout with labels at once.
const sec = document.querySelector('.inside');
if (sec && sec.querySelector('.ix')) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static\b/.test(location.search);
  const ix = sec.querySelector('.ix'), svg = sec.querySelector('.ix__lines');
  const compact = () => matchMedia('(max-height: 560px) and (orientation: landscape)').matches;
  let still = reduce || compact();
  sec.classList.add('is-js'); sec.classList.toggle('inside--static', still);
  let VH = innerHeight; const setVH = () => document.documentElement.style.setProperty('--vh', VH / 100 + 'px'); setVH();
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => t * t * (3 - 2 * t), easeOut = (t) => 1 - Math.pow(1 - t, 3), lerp = (a, b, t) => a + (b - a) * t;
  const easeBack = (t, c1 = 1.9) => { const c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const mobile = () => matchMedia('(max-width: 899px) and (orientation: portrait)').matches;

  const ORDER = ['shell', 'board', 'guide', 'plate', 'tip'];                 // depth order, bottom to top
  const BOX = { plate: [520, 185], guide: [464, 178], board: [377, 146], shell: [518, 377], tip: [183, 192] };   // layer sizes in reference px (the images are ~1.6-2.2x denser: build/inside_hires.py)
  // reference frame = the 1672x941 exploded picture; assembled pose (centre, scale) and the shortened exploded pose (centre)
  const AS = { shell: [637.3, 542.5, 1], board: [710.1, 438.3, 1], guide: [617.1, 459.7, 1], plate: [662.7, 442.7, 1], tip: [691.2, 635.2, 1] };   // = the first-screen photo; the board sits fully under the plate (checked pixel by pixel)
  const ORIG = { shell: [637.3, 542.5], board: [873, 410], guide: [1097, 295], plate: [1287, 180], tip: [333, 735] };
  const TRAVEL = 0.72;                                                         // how far parts travel compared with the old picture
  const FIN = {}; ORDER.forEach((k) => { FIN[k] = [AS[k][0] + (ORIG[k][0] - AS[k][0]) * TRAVEL, AS[k][1] + (ORIG[k][1] - AS[k][1]) * TRAVEL]; });
  const AREF = [650, 540];                                                     // centre of the assembled earbud
  const TAGK = ['plate', 'guide', 'board', 'tip'];
  const TAGOFF = { plate: [150, 150], guide: [-330, -165], board: [-390, -125], tip: [330, 70] };   // label centre relative to the part centre (reference px)
  const ANCH = { plate: [215, 49], guide: [-188, -6], board: [-79, -20], tip: [55, 10] };           // leader start relative to the part centre
  const ROT = { plate: 8, guide: -10, board: 6, shell: 0, tip: 11 };
  const TIP_AXIS = [145, 120], TIP_D2 = { pc: [230, 40], m: [170, -35] };                                                  // nozzle axis in the picture (reference px): the tip slides off it right-down
  const OUT = { plate: 0.12, guide: 0.17, board: 0.21, tip: 0.25, shell: 9 }, BACK = { tip: 0.79, board: 0.82, guide: 0.85, plate: 0.88, shell: 9 };
  const TAGS = { plate: [0.42, 0.50], guide: [0.48, 0.56], board: [0.54, 0.62], tip: [0.60, 0.68] }, LABELS_OFF = 0.75, STILL_P = 0.5;

  const el = {}, tagEl = {}, words = {}, paths = {}, dots = {};
  ORDER.forEach((k) => { el[k] = sec.querySelector(`.ix__p[data-k="${k}"]`); });
  const NS = 'http://www.w3.org/2000/svg';
  TAGK.forEach((k) => {
    const t = sec.querySelector(`.ix__tag[data-k="${k}"]`); tagEl[k] = t; const txt = t.textContent; t.textContent = '';
    words[k] = txt.split(' ').map((w, i, a) => { const s = document.createElement('span'); s.className = 'iw'; s.textContent = w + (i < a.length - 1 ? ' ' : ''); t.appendChild(s); return s; });
    const p = document.createElementNS(NS, 'path'), d = document.createElementNS(NS, 'circle'); d.setAttribute('r', '3.2');
    svg.appendChild(p); svg.appendChild(d); paths[k] = p; dots[k] = d;
  });

  let W = 0, H = 0, S = 1, shiftX = 0, shiftY = 0; const asm = {}, fin = {};
  let cur = still ? STILL_P : 0;
  function layout() {
    W = ix.clientWidth; H = ix.clientHeight; if (!W || !H) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const m = mobile(), tagPos = {}, anchor = {};
    if (!m) {
      // desktop: the exploded layout fills the stage, the assembled earbud sits in the middle (a slow pan joins the two)
      const top = still ? 20 : 150, bottom = still ? H - 20 - 4 * 44 - 20 : H - 28;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      ORDER.forEach((k) => { const [w, h] = BOX[k]; x0 = Math.min(x0, FIN[k][0] - w / 2); x1 = Math.max(x1, FIN[k][0] + w / 2); y0 = Math.min(y0, FIN[k][1] - h / 2); y1 = Math.max(y1, FIN[k][1] + h / 2); });
      TAGK.forEach((k) => { const cx = FIN[k][0] + TAGOFF[k][0], cy = FIN[k][1] + TAGOFF[k][1]; x0 = Math.min(x0, cx - 200); x1 = Math.max(x1, cx + 200); y0 = Math.min(y0, cy - 20); y1 = Math.max(y1, cy + 20); });
      if (!still) for (let i = 1; i < 20; i++) {                               // the ear tip's arc stays on the stage too
        const u = i / 20, v = 1 - u, A = AS.tip, F = FIN.tip, P1 = [A[0] + TIP_AXIS[0], A[1] + TIP_AXIS[1]], P2 = [F[0] + TIP_D2.pc[0], F[1] + TIP_D2.pc[1]];
        const bx = v * v * v * A[0] + 3 * v * v * u * P1[0] + 3 * v * u * u * P2[0] + u * u * u * F[0], by = v * v * v * A[1] + 3 * v * v * u * P1[1] + 3 * v * u * u * P2[1] + u * u * u * F[1];
        x1 = Math.max(x1, bx + BOX.tip[0] / 2); y1 = Math.max(y1, by + BOX.tip[1] / 2);
      }
      const bw = x1 - x0, bh = y1 - y0, Rc = [(x0 + x1) / 2, (y0 + y1) / 2], mid = [W / 2, (top + bottom) / 2];
      S = Math.min((W - 2 * 40) / bw, (bottom - top) / bh, 1.15);
      const px = (r) => [(r[0] - Rc[0]) * S + mid[0], (r[1] - Rc[1]) * S + mid[1]];
      ORDER.forEach((k) => { fin[k] = px(FIN[k]); const a = px([AS[k][0], AS[k][1]]); asm[k] = [a[0], a[1], S * AS[k][2]]; });
      const ac = px(AREF); shiftX = mid[0] - ac[0]; shiftY = mid[1] - ac[1];            // at the start the assembled earbud is exactly at the stage centre
      TAGK.forEach((k) => { tagPos[k] = [fin[k][0] + TAGOFF[k][0] * S, fin[k][1] + TAGOFF[k][1] * S]; anchor[k] = [fin[k][0] + ANCH[k][0] * S, fin[k][1] + ANCH[k][1] * S]; });
    } else {
      // phone: the parts keep the assembled scale and stack in a herringbone: wide parts centred, small ones to a side with the label opposite
      S = Math.min((W * 0.64) / 560, 0.5); shiftX = shiftY = 0;
      const top = still ? 100 : 128, bottom = H - 84;
      const hh = {}; ORDER.forEach((k) => { hh[k] = BOX[k][1] * S * 0.86; });
      const plateLab = 46, order = ['plate', 'guide', 'board', 'shell', 'tip'];
      const sum = order.reduce((a, k) => a + hh[k], 0) + plateLab + 14, gap = clamp((bottom - top - sum) / 4, 4, 30);
      let y = top;
      const side = { guide: -1, board: 1, tip: -1 };                       // -1: part on the left, label on the right
      order.forEach((k) => { fin[k] = [W / 2 + (side[k] ? side[k] * W * (k === 'board' ? 0.25 : 0.2) : 0), y + hh[k] / 2]; y += hh[k] + gap + (k === 'plate' ? plateLab : 0) + (k === 'board' ? 14 : 0); });
      const mid = [W / 2, (top + bottom) / 2]; const sc = (r) => [mid[0] + (r[0] - AREF[0]) * S, mid[1] + (r[1] - AREF[1]) * S];
      ORDER.forEach((k) => { const a = sc([AS[k][0], AS[k][1]]); asm[k] = [a[0], a[1], S * AS[k][2]]; });
      TAGK.forEach((k) => {
        const t = tagEl[k]; t.style.maxWidth = k === 'plate' ? (W - 40) + 'px' : (W * (k === 'board' ? 0.38 : 0.42)) + 'px'; t.style.whiteSpace = k === 'plate' ? 'nowrap' : 'normal';
        if (k === 'plate') { tagPos[k] = [W / 2, fin[k][1] + hh[k] / 2 + 8 + 17]; anchor[k] = [W / 2, fin[k][1] + hh[k] / 2 - 2]; }
        else if (k === 'board') { tagPos[k] = [W * 0.74, fin.shell[1] + hh.shell / 2 - 38]; anchor[k] = [fin[k][0] + 0.04 * W, fin[k][1] + hh[k] / 2 - 4]; }
        else { const sd = side[k], pw = BOX[k][0] * S * 0.8; tagPos[k] = [W / 2 - sd * W * 0.285 - (k === 'board' ? sd * W * 0.02 : 0), fin[k][1] - (k === 'board' ? 52 : 0)]; anchor[k] = [fin[k][0] - sd * pw * 0.45, fin[k][1]]; }
      });
    }
    if (still && !m) TAGK.forEach((k, i) => { tagEl[k].style.maxWidth = (W - 40) + 'px'; tagEl[k].style.whiteSpace = 'nowrap'; tagPos[k] = [W / 2, H - 22 - (TAGK.length - 1 - i) * 44]; anchor[k] = [W / 2, tagPos[k][1]]; });
    ORDER.forEach((k) => { const [w, h] = BOX[k]; el[k].style.width = w + 'px'; el[k].style.height = h + 'px'; el[k].style.left = (fin[k][0] - w / 2) + 'px'; el[k].style.top = (fin[k][1] - h / 2) + 'px'; });
    TAGK.forEach((k) => {
      const t = tagEl[k], tw = t.offsetWidth, th = t.offsetHeight; let [cx, cy] = tagPos[k]; cx = clamp(cx, tw / 2 + 16, W - tw / 2 - 16); cy = clamp(cy, th / 2 + 4, H - th / 2 - 4);
      t.style.transform = `translate(${(cx - tw / 2).toFixed(1)}px, ${(cy - th / 2).toFixed(1)}px)`;
      const [ax, ay] = anchor[k], dx = cx - ax, dy = cy - ay, kx = Math.abs(dx) > 0.01 ? (tw / 2 + 3) / Math.abs(dx) : 9, ky = Math.abs(dy) > 0.01 ? (th / 2 + 3) / Math.abs(dy) : 9, kk = Math.min(kx, ky, 1);
      paths[k].setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} L${(cx - dx * kk).toFixed(1)} ${(cy - dy * kk).toFixed(1)}`); paths[k].setAttribute('pathLength', '1'); paths[k].style.strokeDasharray = '1';
      dots[k].setAttribute('cx', ax.toFixed(1)); dots[k].setAttribute('cy', ay.toFixed(1));
    });
    draw(cur);
  }

  function draw(p) {
    if (!W || !asm.shell) return;
    const m = mobile();
    // a short "breath" before the first part leaves: the stack lifts a little and turns a few degrees
    const br = Math.sin(Math.PI * clamp((p - 0.03) / 0.09)), brA = -3.2 * br, brY = -8 * br * (m ? 0.6 : 1), brR = brA * Math.PI / 180, cx0 = asm.shell[0], cy0 = asm.shell[1];
    const rotAbout = (x, y) => { const dx = x - cx0, dy = y - cy0; return [dx * Math.cos(brR) - dy * Math.sin(brR) - dx, dx * Math.sin(brR) + dy * Math.cos(brR) - dy + brY]; };
    const pos = {}; let gsum = 0, gn = 0;
    ORDER.forEach((k) => {
      const t2 = clamp((p - BACK[k]) / 0.12);
      // the ear tip leaves slowly (ease in-out) so the pull-off along the nozzle reads before the swing to the left
      const t1 = clamp((p - OUT[k]) / (k === 'tip' ? 0.22 : 0.2)), out = k === 'tip' ? 0.5 - 0.5 * Math.cos(Math.PI * t1) : easeOut(t1);
      pos[k] = t2 > 0 ? 1 - easeBack(t2, k === 'plate' ? 0.6 : 1.9) : out;   // the plate lands last and only just overshoots, so the parts under it stay covered
      if (k !== 'shell' && k !== 'tip') { gsum += clamp(pos[k]); gn++; }
    });
    // the composition pans from "assembled in the middle" to "exploded fills the stage"; the pan is driven by the plate, guide and board
    // and is over before the ear tip moves, so the tip's pull-off to the right is not eaten by the pan
    const g = gsum / gn, pan = m ? 0 : 1 - ease(clamp(g * 1.3));
    ORDER.forEach((k) => {
      const a = asm[k], f = fin[k], q = pos[k], t2 = clamp((p - BACK[k]) / 0.12);
      let x = lerp(a[0], f[0], q), y = lerp(a[1], f[1], q);
      if (k === 'tip') {
        // cubic Bezier, the same curve both ways: first off the nozzle along its axis (right and down, out of the notch),
        // then a swing down and to the left; on the way back the tip comes up the same axis and pushes onto the nozzle
        const d1 = TIP_AXIS, d2 = m ? TIP_D2.m : TIP_D2.pc, c1 = [a[0] + d1[0] * S, a[1] + d1[1] * S], c2 = [f[0] + d2[0] * S, f[1] + d2[1] * S];
        if (q < 0) { x = a[0] + q * 0.5 * d1[0] * S; y = a[1] + q * 0.5 * d1[1] * S; }   // spring overshoot: a few px further onto the nozzle
        else { const u = clamp(q), v = 1 - u; x = v * v * v * a[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * f[0]; y = v * v * v * a[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * f[1]; }
      }
      x += shiftX * pan; y += shiftY * pan;
      const arc = k === 'tip' ? 0 : Math.sin(Math.PI * clamp(q)) * (m ? 0 : 20 * S) * (ROT[k] > 0 ? -1 : 1), rot = ROT[k] * 0.5 * Math.sin(Math.PI * clamp(q));
      const [bx, by] = rotAbout(x, y), settle = t2 > 0.78 && t2 < 1 ? Math.sin(Math.PI * (t2 - 0.78) / 0.22) : 0, sh = clamp(q);
      el[k].style.opacity = '1';                      // no part ever fades: overlapped parts are covered by the ones above them, nothing dissolves
      const shA = k === 'board' ? 0.45 * clamp(q * 5) + 0.2 * settle : 0.45 + 0.2 * settle;   // the board casts no shadow while it is home under the plate
      el[k].style.filter = k === 'guide' ? '' : `drop-shadow(0 ${(3 + 7 * sh).toFixed(1)}px ${(5 + 6 * sh + 5 * settle).toFixed(1)}px rgba(0,0,0,${shA.toFixed(2)}))`;
      el[k].style.transform = `translate3d(${(x - f[0] + bx).toFixed(1)}px,${(y - f[1] + arc + by).toFixed(1)}px,0) rotate(${(rot + brA).toFixed(2)}deg) scale(${lerp(a[2], S, q).toFixed(3)})`;
    });
    const off = still ? 0 : clamp((p - LABELS_OFF) / 0.03);
    TAGK.forEach((k) => {
      if (still) { paths[k].style.opacity = 0; dots[k].style.opacity = 0; tagEl[k].style.opacity = 1; words[k].forEach((w) => { w.style.transition = 'none'; w.style.opacity = 1; w.style.transform = 'none'; }); return; }
      const [a, b] = TAGS[k], line = Math.min(clamp((p - a) / ((b - a) * 0.45)), 1 - off), txt = clamp((p - (a + (b - a) * 0.35)) / ((b - a) * 0.65));
      const on = txt > 0 && off < 0.5;
      paths[k].style.strokeDashoffset = (1 - easeOut(line)).toFixed(3); paths[k].style.opacity = on && line > 0 ? 1 : 0; dots[k].style.opacity = on ? clamp(line * 3) : 0;
      tagEl[k].style.opacity = on ? 1 : 0;
      if (tagEl[k]._on !== on) { tagEl[k]._on = on; words[k].forEach((w, i) => { w.style.transition = `opacity ${on ? .38 : .2}s cubic-bezier(.23,1,.32,1) ${on ? i * 70 : 0}ms, transform ${on ? .38 : .2}s cubic-bezier(.23,1,.32,1) ${on ? i * 70 : 0}ms`; w.style.opacity = on ? 1 : 0; w.style.transform = on ? 'none' : 'translateY(5px)'; }); }
    });
  }

  function progress() { const r = sec.getBoundingClientRect(), pin = sec.offsetHeight - VH; return clamp(-r.top / Math.max(1, pin)); }
  let visible = true, ticking = false;
  new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); if (visible) tick(); }).observe(sec);
  function tick() { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; if (!visible) return; const p = still ? STILL_P : Math.min(1, progress() / 0.94); if (Math.abs(p - cur) > 0.0004 || p === 0 || p === 1) { cur = p; draw(p); } }); }
  let lastW = innerWidth;
  addEventListener('scroll', tick, { passive: true });
  const go = () => { const st = reduce || compact(); if (st !== still) { still = st; sec.classList.toggle('inside--static', still); } layout(); cur = still ? STILL_P : Math.min(1, progress() / 0.94); draw(cur); };
  addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; VH = innerHeight; setVH(); } go(); });
  go();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
  window.__inside = { draw, layout };
}
