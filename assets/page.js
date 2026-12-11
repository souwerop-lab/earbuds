(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // B2 scene lives in talk.js; here only the bar and the sticky button
  const talk = document.querySelector(".talk");
  let VH = innerHeight, lastW = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; VH = innerHeight; } });
  const barEl = document.querySelector(".bar");
  function onScroll() {
    barEl.classList.toggle("is-solid", scrollY > 40);
    const r = talk.getBoundingClientRect();
    bar && bar.classList.toggle("is-on", r.bottom < VH * 0.5 && !nearReserve() && !nearPick() && !nearVs());
  }
  const bar = document.querySelector(".stickybar"), reserve = document.getElementById("reserve");
  const nearReserve = () => { const r = reserve.getBoundingClientRect(); return r.top < VH && r.bottom > 0; };
  const pickEl = document.querySelector(".pick");
  const nearPick = () => { const r = pickEl.getBoundingClientRect(); return r.top < VH && r.bottom > 0; };
  const vsEl = document.querySelector(".vs");
  const nearVs = () => { const r = vsEl.getBoundingClientRect(); return r.top < VH && r.bottom > 0; };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // the logo scrolls to the top instead of reloading the page (and its 3D models)
  document.querySelector('.logo')?.addEventListener('click', (e) => { if (scrollY > 0 || location.hash) { e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); history.replaceState(null, '', location.pathname + location.search); } });


  // reload / back: the browser restores the scroll before the pinned scenes have their final height, so it lands far below.
  // Restore it ourselves once the layout is settled.
  const KEY = "fugue-scroll";
  try { history.scrollRestoration = "manual"; } catch (e) {}
  let saved = null;
  try { const v = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (v && v.u === location.pathname && v.w === innerWidth && v.y > 0 && !location.hash) saved = v.y; } catch (e) {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ u: location.pathname, w: innerWidth, y: Math.round(scrollY) })); } catch (e) {} };
  let st; addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(save, 120); }, { passive: true });
  addEventListener("pagehide", save);
  if (saved != null) {
    const go = () => { scrollTo(0, saved); };
    const run = () => { go(); [250, 800, 1800].forEach((t) => setTimeout(() => { if (Math.abs(scrollY - saved) > 4) go(); }, t)); };
    if (document.readyState === "complete") run(); else addEventListener("load", run, { once: true });
  }

  // B4: colour picker
  const photo = document.getElementById("pick-photo");
  const names = { graphite: "Graphite", chalk: "Chalk", glacier: "Glacier", pink: "Reply pink" };
  const sw = [...document.querySelectorAll(".swatches button")];
  sw.forEach((b, i) => {
    b.addEventListener("click", () => select(b));
    b.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!d) return; e.preventDefault(); const n = sw[(i + d + sw.length) % sw.length]; n.focus(); select(n);
    });
    b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1;
  });
  function select(b) {
    const fc = document.getElementById('form-colour'), oc = document.getElementById('ok-colour'); if (fc) fc.textContent = names[b.dataset.c]; if (oc) oc.textContent = names[b.dataset.c];
    sw.forEach((x) => { const on = x === b; x.setAttribute("aria-checked", on); x.tabIndex = on ? 0 : -1; });
    document.dispatchEvent(new CustomEvent('swatch', { detail: b.dataset.c }));
    const c = b.dataset.c, m = innerWidth < 900 ? "-m" : "", src = `assets/product-${c}${m}.webp`;
    const img = new Image(); img.src = src;
    img.onload = () => { photo.classList.add("is-fading"); setTimeout(() => { photo.removeAttribute("srcset"); photo.src = src; photo.alt = `Fugue One in ${names[c]}: two earbuds above the charging case with its cover slid open.`; photo.classList.remove("is-fading"); }, reduce ? 0 : 200); };
  }

  // B5: airplane mode
  const where = document.querySelector(".where"), plane = document.getElementById("plane"), state = where.querySelector(".where__state");
  plane.addEventListener("change", () => {
    where.classList.toggle("is-offline", plane.checked);
    state.innerHTML = plane.checked ? "<b>12\u00a0pairs offline.</b> First word in\u00a01.2\u00a0s. Nothing leaves your\u00a0phone or\u00a0case." : "<b>60+ pairs online.</b> First word in\u00a00.6\u00a0s.";
  });

  // B6: labels show when the picture is in view
  const inside = document.querySelector(".inside");
  new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && inside.classList.add("is-on")), { threshold: 0.35 }).observe(inside);

  // B8: demo form
  const form = document.querySelector(".form"), email = document.getElementById("email"), err = document.getElementById("email-err"), ok = form.querySelector(".ok");
  email.addEventListener("input", () => { if (email.getAttribute("aria-invalid") === "true" && email.validity.valid) { email.removeAttribute("aria-invalid"); err.textContent = ""; } });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!email.value || !email.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email.value) || email.value.length > 120) { email.setAttribute("aria-invalid", "true"); email.setAttribute("aria-describedby", "email-err"); err.textContent = "That address looks wrong. Check it\u00a0and\u00a0try\u00a0again."; email.focus(); return; }
    ok.hidden = false; ok.tabIndex = -1; ok.focus({ preventScroll: true }); const bt = form.querySelector("button"); setTimeout(() => ok.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }), 60); bt.disabled = true; bt.textContent = "Reserved"; bt.classList.add("is-done");
  });
})();
