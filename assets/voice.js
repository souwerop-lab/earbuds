/* Fugue One — hero "voice in particles".
   The other person's line dissolves into particles, they fly into the earbud's beak
   (the mics face the other person) and come out one beat later as your translation. */
(() => {
  const PAIRS = [
    { a: "駅はどこですか？", la: "Japanese", b: "Where is the station?" },
    { a: "これを包んでもらえますか？", la: "Japanese", b: "Could you wrap this for me?" },
    { a: "何時に閉まりますか？", la: "Japanese", b: "What time do you close?" },
    { a: "お会計を分けられますか？", la: "Japanese", b: "Can we split the bill?" },
    { a: "これにグルテンは入っていますか？", la: "Japanese", b: "Does this have gluten?" },
  ];
  const BEAK = { x: 0.757, y: 0.41 };          // beak tip inside the earbud image box (fractions)
  const T = { in: 0.5, dis: 1.25, disD: 1.1, leg1: 0.85, beat: 0.25, leg2: 0.9, back: 0.6, hold: 7.2, out: 0.6, gap: 0.3 };

  const hero = document.querySelector(".hero");
  const cv = document.querySelector(".voice");
  const bud = document.querySelector(".bud");
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]static\b/.test(location.search);
  const debug = /[?&]debug\b/.test(location.search);

  let W = 0, H = 0, DPR = 1, L = null, pairIx = 0, scene = null, t0 = 0, raf = 0;
  const mouse = { x: -1e4, y: -1e4, nx: 0, ny: 0 };
  let dust = [];

  const SRC_COL = [238, 237, 233], DST_COL = [255, 77, 141];
  const rnd = (i, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);

  function layout() {
    const r = hero.getBoundingClientRect();
    W = r.width; H = r.height; DPR = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const mob = W < 900;
    const g = mob ? 20 : clamp(W * 0.044, 20, 64);
    L = mob
      ? { mob, g, srcX: g, srcY: H * 0.17, dstR: W - g, dstY: H * 0.27, size: 34, budX: 0.5, budY: 0.47, budW: Math.min(W * 1.02, 470) }
      : { mob, g, srcX: g + W * 0.02, srcY: H * 0.25, dstR: W - g - W * 0.01, dstY: H * 0.43, size: clamp(W * 0.058, 52, 92), budX: 0.55, budY: 0.64, budW: clamp(W * 0.5, 520, 900) };
    hero.style.setProperty("--bud-x", L.budX * 100 + "%");
    hero.style.setProperty("--bud-y", L.budY * 100 + "%");
    hero.style.setProperty("--bud-w", L.budW + "px");
    const budH = L.budW * (1024 / 1536);
    L.beak = { x: W * L.budX - L.budW / 2 + L.budW * BEAK.x, y: H * L.budY - budH / 2 + budH * BEAK.y };
    dust = Array.from({ length: mob ? 60 : 140 }, (_, i) => ({ x: rnd(i, 3) * W, y: rnd(i, 4) * H, v: 0.08 + rnd(i, 5) * 0.25, s: 0.6 + rnd(i, 6) * 1.1, a: 0.08 + rnd(i, 7) * 0.22, ox: 0, oy: 0 }));
  }

  // Render a line of text to its own canvas; fit to the available width.
  function textCanvas(str, font, weight, size, maxW) {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    let s = size;
    x.font = `${weight} ${s}px "${font}"`;
    while (x.measureText(str).width > maxW && s > 18) { s -= 1; x.font = `${weight} ${s}px "${font}"`; }
    const m = x.measureText(str);
    const w = Math.ceil(m.width + s * 0.2), h = Math.ceil(s * 1.35);
    c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR);
    x.scale(DPR, DPR);
    x.font = `${weight} ${s}px "${font}"`;
    x.letterSpacing = "-0.02em";
    x.textBaseline = "alphabetic";
    return { c, w, h, size: s, base: s * 1.02, draw(col) { x.clearRect(0, 0, w, h); x.fillStyle = col; x.fillText(str, s * 0.05, s * 1.02); } };
  }
  function sample(tc, ox, oy, step) {
    const d = tc.c.getContext("2d").getImageData(0, 0, tc.c.width, tc.c.height).data;
    const pts = [], st = Math.max(1, Math.round(step * DPR)), cw = tc.c.width;
    for (let y = 0; y < tc.c.height; y += st) for (let x = 0; x < cw; x += st) if (d[(y * cw + x) * 4 + 3] > 140) pts.push({ x: ox + x / DPR, y: oy + y / DPR });
    pts.sort((p, q) => p.x - q.x);
    return pts;
  }

  function build(pair) {
    const maxW = L.mob ? W - 2 * L.g : W * 0.6;
    const src = textCanvas(pair.a, "Noto Sans JP", 400, L.size * 0.9, maxW);
    const dst = textCanvas(pair.b, "Funnel Display", 500, L.size * 1.1, L.mob ? W - 2 * L.g : W * 0.62);
    src.draw("#A7ACB4"); dst.draw("#FF4D8D");
    const sx = L.srcX, sy = L.srcY - src.base, dx = L.dstR - dst.w, dy = L.dstY - dst.base;
    const step = L.mob ? 2.2 : 2.6;
    const sp = sample(src, sx, sy, step), dp = sample(dst, dx, dy, step);
    const N = Math.min(L.mob ? 1300 : 2600, Math.max(sp.length, dp.length));
    const sMin = sp[0].x, sW = sp[sp.length - 1].x - sMin, dMin = dp[0].x, dW = dp[dp.length - 1].x - dMin;
    const parts = [];
    for (let i = 0; i < N; i++) {
      const a = sp[Math.floor((i * sp.length) / N)], b = dp[Math.floor((i * dp.length) / N)];
      const rel = T.dis + ((a.x - sMin) / sW) * T.disD + rnd(i, 1) * 0.12;
      const l1 = T.leg1 * (0.85 + rnd(i, 2) * 0.35), l2 = T.leg2 * (0.85 + rnd(i, 8) * 0.3);
      // control points: leg 1 swirls up and over, leg 2 sprays out of the beak
      const c1 = { x: (a.x + L.beak.x) / 2 + (rnd(i, 9) - 0.3) * W * 0.18, y: Math.min(a.y, L.beak.y) - H * (0.02 + rnd(i, 10) * 0.12) + (L.mob ? H * 0.12 : 0) };
      const c2 = { x: L.beak.x + (b.x - L.beak.x) * 0.25 + (rnd(i, 11) - 0.5) * W * 0.12, y: L.beak.y - H * (0.04 + rnd(i, 12) * 0.08) };
      const arr = rel + l1, emit = arr + T.beat + rnd(i, 13) * 0.06;
      parts.push({ a, b, c1, c2, rel, l1, l2, arr, emit, land: emit + l2, w: (rnd(i, 14) - 0.5) * 26, s: 0.9 + rnd(i, 15) * 1.0, ox: 0, oy: 0 });
    }
    const landEnd = parts.reduce((m, p) => Math.max(m, p.land), 0);
    return { pair, src, dst, sx, sy, dx, dy, sMin, sW, dMin, dW, parts, landEnd, end: Math.max(landEnd + 2.4, T.hold) };
  }

  const quad = (p0, c, p1, t) => { const u = 1 - t; return { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y }; };

  // draw a text canvas with a soft wipe: show = "left" shows x < edge, "right" shows x > edge
  const tmp = document.createElement("canvas"), tctx = tmp.getContext("2d");
  function drawWipe(tc, x, y, edge, show, alpha) {
    if (alpha <= 0) return;
    const cw = tc.c.width, ch = tc.c.height;
    if (tmp.width < cw || tmp.height < ch) { tmp.width = cw; tmp.height = ch; }
    tctx.clearRect(0, 0, tmp.width, tmp.height);
    tctx.globalCompositeOperation = "source-over";
    tctx.drawImage(tc.c, 0, 0);
    tctx.globalCompositeOperation = "destination-in";
    const e = (edge - x) * DPR, soft = 36 * DPR;
    const g = tctx.createLinearGradient(e - soft, 0, e + soft, 0);
    const on = "rgba(0,0,0,1)", off = "rgba(0,0,0,0)";
    g.addColorStop(0, show === "left" ? on : off);
    g.addColorStop(1, show === "left" ? off : on);
    tctx.fillStyle = g; tctx.fillRect(0, 0, cw, ch);
    ctx.globalAlpha = alpha;
    ctx.drawImage(tmp, 0, 0, cw, ch, x * DPR, y * DPR, cw, ch);
    ctx.globalAlpha = 1;
  }

  function label(txt, x, y, col, alpha, alignRight) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.font = `500 ${13 * DPR}px "Funnel Sans"`;
    ctx.fillStyle = col; ctx.textAlign = alignRight ? "right" : "left";
    ctx.fillText(txt, x * DPR, y * DPR);
    ctx.textAlign = "left"; ctx.globalAlpha = 1;
  }

  let glow = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!scene) return;
    const t = (now - t0) / 1000, S = scene;
    // trails: fade what was drawn before instead of clearing
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, cv.width, cv.height * 0); // keep trails

    // mouse drift of the earbud (parallax, small)
    mouse.nx += ((mouse.x > -1e3 ? (mouse.x / W - 0.5) : 0) - mouse.nx) * 0.05;
    mouse.ny += ((mouse.y > -1e3 ? (mouse.y / H - 0.5) : 0) - mouse.ny) * 0.05;
    bud.style.setProperty("--px", (mouse.nx * -14).toFixed(2) + "px");
    bud.style.setProperty("--py", (mouse.ny * -10).toFixed(2) + "px");

    // dust
    ctx.globalCompositeOperation = "lighter";
    for (const d of dust) {
      d.y -= d.v; if (d.y < -4) { d.y = H + 4; d.x = Math.random() * W; }
      const dx = d.x + d.ox - mouse.x, dy = d.y + d.oy - mouse.y, r2 = dx * dx + dy * dy;
      if (r2 < 14000) { const f = (1 - r2 / 14000) * 3; d.ox += (dx / Math.sqrt(r2 + 1)) * f; d.oy += (dy / Math.sqrt(r2 + 1)) * f; }
      d.ox *= 0.95; d.oy *= 0.95;
      ctx.fillStyle = `rgba(238,237,233,${d.a})`;
      ctx.fillRect((d.x + d.ox) * DPR, (d.y + d.oy) * DPR, d.s * DPR, d.s * DPR);
    }
    ctx.globalCompositeOperation = "source-over";

    // texts
    const fadeOut = 1 - clamp((t - S.end) / T.out);
    const srcIn = easeOut(clamp(t / T.in));
    const srcEdge = S.sMin - 40 + (S.sW + 120) * clamp((t - T.dis) / T.disD);
    const srcBack = clamp((t - S.landEnd - 0.2) / T.back) * 0.5;  // the original line comes back, dimmed, as the "first voice"
    // clear the area under the crisp texts so trails don't smear them
    ctx.clearRect(S.sx * DPR, S.sy * DPR, S.src.c.width, S.src.c.height);
    ctx.clearRect(S.dx * DPR, S.dy * DPR, S.dst.c.width, S.dst.c.height);
    if (t < S.landEnd + 0.3) drawWipe(S.src, S.sx, S.sy, srcEdge, "right", srcIn * fadeOut);
    if (srcBack > 0) drawWipe(S.src, S.sx, S.sy, 1e5, "left", srcBack * fadeOut);
    label(S.pair.la, S.sx + 2, S.sy - 6, "#8C929B", srcIn * fadeOut * (L.mob ? 0.9 : 1));

    let dstEdge = S.dMin - 40, flying = 0, arriving = 0;
    const P = S.parts;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (t < p.rel) continue;
      let pos, col, al = 1, sz = p.s;
      if (t < p.arr) {
        const k = ease(clamp((t - p.rel) / p.l1));
        pos = quad(p.a, p.c1, L.beak, k);
        const n = Math.sin(k * Math.PI);
        pos.x += p.w * n * 0.6; pos.y += p.w * n;
        col = SRC_COL; al = 0.85; sz = p.s * (1 - k * 0.45);
        flying++;
        if (k > 0.92) arriving++;
      } else if (t < p.emit) {
        continue; // inside the earbud: one beat of silence
      } else if (t < p.land) {
        const k = ease(clamp((t - p.emit) / p.l2));
        pos = quad(L.beak, p.c2, p.b, k);
        const n = Math.sin(k * Math.PI);
        pos.y -= p.w * n * 0.5;
        col = DST_COL; al = 0.95; sz = p.s * (0.6 + k * 0.5);
        flying++;
        if (k < 0.08) arriving++;
      } else {
        if (p.b.x > dstEdge) dstEdge = p.b.x;
        const k = clamp((t - p.land) / 0.45);
        if (k >= 1) continue;
        pos = p.b; col = DST_COL; al = (1 - k) * 0.9;
      }
      // cursor pushes particles aside
      const mx = pos.x + p.ox - mouse.x, my = pos.y + p.oy - mouse.y, r2 = mx * mx + my * my;
      if (r2 < 9000) { const f = (1 - r2 / 9000) * 2.2, r = Math.sqrt(r2 + 1); p.ox += (mx / r) * f; p.oy += (my / r) * f; }
      p.ox *= 0.93; p.oy *= 0.93;
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${al * fadeOut})`;
      ctx.fillRect((pos.x + p.ox) * DPR, (pos.y + p.oy) * DPR, sz * DPR, sz * DPR);
    }
    ctx.globalCompositeOperation = "source-over";
    drawWipe(S.dst, S.dx, S.dy, dstEdge + 10, "left", fadeOut);
    const dIn = clamp((t - P[0].land) / 0.4);
    label("English · first word 0.6 s", S.dx + S.dst.w - S.dst.size * 0.1, S.dy - 6, "#FF7FAD", dIn * fadeOut, true);

    // the beak lights up while the voice passes through it
    glow += (Math.min(1, arriving / 40) - glow) * 0.15;
    if (glow > 0.01) {
      const R = (L.mob ? 26 : 38) * DPR;
      const g = ctx.createRadialGradient(L.beak.x * DPR, L.beak.y * DPR, 0, L.beak.x * DPR, L.beak.y * DPR, R);
      g.addColorStop(0, `rgba(255,77,141,${0.4 * glow})`); g.addColorStop(1, "rgba(255,77,141,0)");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g; ctx.fillRect(L.beak.x * DPR - R, L.beak.y * DPR - R, 2 * R, 2 * R);
      ctx.globalCompositeOperation = "source-over";
    }
    if (debug) { ctx.fillStyle = "#0f0"; ctx.fillRect(L.beak.x * DPR - 3, L.beak.y * DPR - 3, 6, 6); }

    if (t > S.end + T.out + T.gap) next(now);
  }

  function next(now) {
    pairIx = (pairIx + 1) % PAIRS.length;
    scene = build(PAIRS[pairIx]); t0 = now;
  }

  function drawStatic() {
    const S = build(PAIRS[0]);
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawWipe(S.src, S.sx, S.sy, 1e5, "left", 0.7);
    drawWipe(S.dst, S.dx, S.dy, 1e5, "left", 1);
    label(S.pair.la, S.sx + 2, S.sy - 6, "#8C929B", 1);
    label("English · first word 0.6 s", S.dx + S.dst.w - S.dst.size * 0.1, S.dy - 6, "#FF7FAD", 1, true);
  }

  addEventListener("pointermove", (e) => { const r = hero.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
  addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e4; });

  let lastW = 0;
  function start() {
    layout(); lastW = W;
    if (reduce) { drawStatic(); return; }
    scene = build(PAIRS[pairIx]); t0 = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  addEventListener("resize", () => {
    const w = hero.getBoundingClientRect().width;
    if (Math.abs(w - lastW) < 2 && Math.abs(hero.getBoundingClientRect().height - H) < 120) return; // ignore mobile toolbar jumps
    start();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && scene && !reduce) { scene = build(scene.pair); t0 = performance.now(); } });

  Promise.all([document.fonts.load('400 40px "Funnel Sans"'), document.fonts.load('400 40px "Noto Sans JP"', "駅"), document.fonts.load('500 40px "Funnel Display"')]).then(start, start);
})();
