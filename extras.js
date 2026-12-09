/* Extras: draggable study quotes + interface options. Saved in localStorage. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const KEY = "focus-timer:extras:v1";

  const BUILT_IN = [
    ["The secret of getting ahead is getting started.", "Mark Twain"],
    ["It always seems impossible until it's done.", "Nelson Mandela"],
    ["Well begun is half done.", "Aristotle"],
    ["Don't watch the clock; do what it does. Keep going.", "Sam Levenson"],
    ["Quality is not an act, it is a habit.", "Will Durant"],
    ["Little by little, one travels far.", "Proverb"],
    ["The expert in anything was once a beginner.", "Helen Hayes"],
    ["Success is the sum of small efforts, repeated day in and day out.", "Robert Collier"],
    ["You don't have to see the whole staircase, just take the first step.", "Martin Luther King Jr."],
    ["Concentrate all your thoughts upon the work at hand.", "Alexander Graham Bell"],
    ["The beautiful thing about learning is that nobody can take it away from you.", "B.B. King"],
    ["What we learn with pleasure we never forget.", "Alfred Mercier"],
    ["Learning never exhausts the mind.", "Leonardo da Vinci"],
    ["Start where you are. Use what you have. Do what you can.", "Arthur Ashe"],
    ["Discipline is choosing between what you want now and what you want most.", "Abraham Lincoln (attributed)"],
    ["Energy and persistence conquer all things.", "Benjamin Franklin"],
    ["It does not matter how slowly you go as long as you do not stop.", "Confucius"],
    ["One hour of focus beats a day of distraction.", ""],
    ["Close the other tabs. This is the one that matters.", ""],
    ["Future you is counting on the next 25 minutes.", ""],
    ["You don't need more time. You need fewer distractions.", ""],
    ["Read it once more. Then explain it to yourself.", ""],
    ["Progress, not perfection.", ""],
    ["The pain of studying is temporary. Not knowing lasts longer.", ""],
    ["Do the hard chapter first.", ""],
  ];

  let x;
  try { x = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { x = {}; }
  x = {
    show: true, every: "session", style: "condensed", size: 24, width: 300, opacity: 60, align: "right",
    author: false, builtin: true, custom: "", pos: null, index: 0, side: "right",
    ui: { brand: true, task: true, dots: true, zen: true, opacity: 100 },
    ...x,
  };
  if (!x.condensedMigrated) { x.style = "condensed"; x.size = 24; x.width = 300; x.align = "right"; x.author = false; x.opacity = 60; x.condensedMigrated = true; }
  if (!x.sideMigrated) { x.pos = null; x.sideMigrated = true; } // move existing users to the new beside-the-timer spot once
  x.ui = { brand: true, task: true, dots: true, zen: true, opacity: 100, ...(x.ui || {}) };
  const save = () => localStorage.setItem(KEY, JSON.stringify(x));

  // ---------- Quotes ----------
  const box = $("#quote");
  function pool() {
    const mine = x.custom.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.match(/^(.*?)\s+[-–—]\s+([^-–—]+)$/);
      return m ? [m[1].trim(), m[2].trim()] : [l, ""];
    });
    const all = (x.builtin ? BUILT_IN : []).concat(mine);
    return all.length ? all : BUILT_IN;
  }
  function renderQuote() {
    box.hidden = !x.show;
    if (!x.show) return;
    const list = pool();
    const [text, who] = list[((x.index % list.length) + list.length) % list.length];
    $("#quote-text").textContent = x.style === "condensed" ? `\u201C${text}\u201D` : text;
    const cap = $("#quote-author");
    cap.textContent = who ? who : "";
    cap.hidden = !x.author || !who;
    box.className = "quote quote-" + x.style;
    box.style.setProperty("--q-size", x.size + "px");
    box.style.setProperty("--q-width", x.width + "px");
    box.style.opacity = x.opacity / 100;
    box.style.textAlign = x.align;
    placeQuote();
  }
  function nextQuote() {
    const n = pool().length;
    if (n > 1) {
      let i; do { i = Math.floor(Math.random() * n); } while (i === x.index % n);
      x.index = i;
    }
    save();
    box.classList.add("swap");
    setTimeout(() => { renderQuote(); box.classList.remove("swap"); }, 250);
  }

  // Position is stored as the card's center in % of the window, so it survives resizing.
  // shrink the box to the widest wrapped line so alignment hugs the text
  function shrinkToText() {
    box.style.width = "";
    const r = document.createRange();
    r.selectNodeContents($("#quote-text"));
    const rects = [...r.getClientRects()];
    if (!rects.length) return;
    const widest = Math.max(...rects.map((q) => q.width));
    const cs = getComputedStyle(box);
    box.style.width = Math.ceil(widest + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) + 1 + "px";
  }
  function placeQuote() {
    box.style.maxWidth = ""; box.style.width = "";
    let p = x.pos;
    if (!p) {
      // default: beside the timer (left or right), vertically centered on the clock
      const clock = document.querySelector("#clock").getBoundingClientRect();
      const dock = document.querySelector("#dock");
      const dockRight = dock && dock.classList.contains("open") && innerWidth > 999 ? dock.getBoundingClientRect().right : 0;
      const gapR = innerWidth - clock.right, gapL = clock.left - dockRight;
      const gap = x.side === "left" ? gapL : gapR;
      if (gap >= 220) {
        const maxW = Math.min(parseFloat(box.style.getPropertyValue("--q-width")) || x.width, gap - 48);
        box.style.maxWidth = maxW + "px";
        shrinkToText();
        const qw = box.offsetWidth, offset = Math.min(72, Math.max(32, gap * 0.12));
        const cx = x.side === "left" ? clock.left - offset - qw / 2 : clock.right + offset + qw / 2;
        p = { x: (cx / innerWidth) * 100, y: ((clock.top + clock.height / 2) / innerHeight) * 100 };
      } else { // narrow screen: no room beside the timer, sit just under it instead
        box.style.maxWidth = Math.min(x.width, innerWidth - 32) + "px";
        shrinkToText();
        const z = timerZone(), c = document.querySelector("#clock").getBoundingClientRect();
        const bottom = z ? z.b : c.bottom + 120;
        p = { x: ((c.left + c.width / 2) / innerWidth) * 100, y: ((bottom + box.offsetHeight / 2 + 2) / innerHeight) * 100 };
      }
    }
    if (x.pos) shrinkToText();
    const w = box.offsetWidth, h = box.offsetHeight;
    const cx = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, (p.x / 100) * innerWidth));
    const cy = Math.max(h / 2 + 8, Math.min(innerHeight - h / 2 - 8, (p.y / 100) * innerHeight));
    // default spot: nearest place clear of the timer, the open dock, the music player and the top bar
    const spot = x.pos ? keepOut(cx - w / 2, cy - h / 2, w, h) : freeSpot(cx - w / 2, cy - h / 2, w, h, obstacles());
    // no free space anywhere (tiny or very short screens): hide it rather than cover the timer
    box.classList.toggle("nofit", !spot);
    const [l, t] = spot || [cx - w / 2, cy - h / 2];
    box.style.left = l + "px";
    box.style.top = t + "px";
  }
  let drag = null;
  // Invisible keep-out zone around the timer: the quote can't be dropped inside it.
  // If it would overlap, it's pushed to the closest edge (left, right, above or below).
  const ZONE_PAD = 24;
  function timerZone() {
    let z = null;
    for (const sel of [".modes", "#clock", ".task", ".controls", "#sessions", "#goal"]) {
      const el = document.querySelector(sel);
      if (!el || el.hidden || !el.offsetParent) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      z = z ? { l: Math.min(z.l, r.left), t: Math.min(z.t, r.top), r: Math.max(z.r, r.right), b: Math.max(z.b, r.bottom) } : { l: r.left, t: r.top, r: r.right, b: r.bottom };
    }
    return z && { l: z.l - ZONE_PAD, t: z.t - ZONE_PAD, r: z.r + ZONE_PAD, b: z.b + ZONE_PAD };
  }
  // Things a floating item (quote, music player) should not cover by default
  function obstacles(skip) {
    const list = [], z = timerZone(), pad = 12;
    if (z) list.push(z);
    const tb = document.querySelector(".topbar");
    if (tb) list.push({ l: 0, t: 0, r: innerWidth, b: tb.getBoundingClientRect().bottom });
    if (document.body.classList.contains("dock-open") && innerWidth >= 600)
      document.querySelectorAll(".dock .widget").forEach((el) => { const r = el.getBoundingClientRect(); if (r.width && r.height) list.push({ l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad }); });
    const mu = document.querySelector("#music");
    if (skip !== "music" && mu && !mu.hidden && !mu.classList.contains("docked")) { const r = mu.getBoundingClientRect(); if (r.width) list.push({ l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad }); }
    return list;
  }
  // nearest spot to (left, top) that is on screen and clear of every obstacle; null if there is none
  function freeSpot(left, top, w, h, obs) {
    const hit = (x, y) => obs.some((o) => x < o.r && x + w > o.l && y < o.b && y + h > o.t);
    const inView = (x, y) => x >= 8 && y >= 8 && x + w <= innerWidth - 8 && y + h <= innerHeight - 8;
    if (inView(left, top) && !hit(left, top)) return [left, top];
    let best = null, bd = Infinity;
    for (let y = 8; y + h <= innerHeight - 8; y += 10) for (let x = 8; x + w <= innerWidth - 8; x += 10) {
      if (hit(x, y)) continue;
      const d = Math.hypot(x - left, y - top);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  }
  window.layout = { timerZone: () => timerZone(), obstacles, freeSpot };
  function overTimer(left, top, w, h) {
    const z = timerZone();
    return !!z && !(left + w <= z.l || left >= z.r || top + h <= z.t || top >= z.b);
  }
  function keepOut(left, top, w, h) {
    const z = timerZone();
    if (!z || left + w <= z.l || left >= z.r || top + h <= z.t || top >= z.b) return [left, top];
    const fitsX = (x) => x >= 8 && x + w <= innerWidth - 8, fitsY = (y) => y >= 8 && y + h <= innerHeight - 8;
    const options = [
      [z.l - w, top], [z.r, top], [left, z.t - h], [left, z.b],
    ].filter(([x, y]) => fitsX(x) && fitsY(y));
    if (!options.length) return null; // window too small to keep them apart
    options.sort((a, b) => Math.hypot(a[0] - left, a[1] - top) - Math.hypot(b[0] - left, b[1] - top));
    return options[0];
  }
  // keep the default spot right when the dock opens/closes or the clock changes size
  if (window.ResizeObserver) new ResizeObserver(() => { if (!x.pos && !drag) placeQuote(); }).observe(document.querySelector("#clock"));
  document.querySelector("#dock-btn")?.addEventListener("click", () => setTimeout(() => { if (!x.pos && !drag) placeQuote(); }, 350));
  // the clock font can finish loading after the first placement, widening the digits
  document.fonts?.ready.then(() => { if (!x.pos && !drag) placeQuote(); });
  addEventListener("load", () => { if (!x.pos && !drag) placeQuote(); });
  // the clock slides over when the dock opens; follow it once layout transitions settle
  document.addEventListener("transitionend", (e) => { if (!x.pos && !drag && e.target.contains?.(document.querySelector("#clock"))) placeQuote(); });
  box.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    e.preventDefault(); // stop the browser from starting a text selection or native drag
    const r = box.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, sx: e.clientX, sy: e.clientY, from: [r.left, r.top] };
    box.classList.remove("returning");
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
    drag.moved = true;
    box.classList.add("dragging");
    const w = box.offsetWidth, h = box.offsetHeight;
    const left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - drag.dx));
    const top = Math.max(8, Math.min(innerHeight - h - 8, e.clientY - drag.dy));
    box.style.left = left + "px"; box.style.top = top + "px";
    // over the timer: the timer frosts over and the quote stays crisp on top
    document.body.classList.toggle("quote-over", overTimer(left, top, w, h));
  });
  const endDrag = () => {
    if (!drag) return;
    const moved = drag.moved, from = drag.from;
    drag = null;
    box.classList.remove("dragging");
    document.body.classList.remove("quote-over");
    if (moved) {
      const w = box.offsetWidth, h = box.offsetHeight;
      const l0 = parseFloat(box.style.left), t0 = parseFloat(box.style.top);
      if (overTimer(l0, t0, w, h)) {
        // can't stay on the timer: glide back where it came from, or to the closest free spot
        const back = !overTimer(from[0], from[1], w, h) ? from : keepOut(l0, t0, w, h) || from;
        box.classList.add("returning");
        box.style.left = back[0] + "px"; box.style.top = back[1] + "px";
        setTimeout(() => box.classList.remove("returning"), 520);
      }
      const r = { left: parseFloat(box.style.left), top: parseFloat(box.style.top), width: w, height: h };
      x.pos = { x: ((r.left + r.width / 2) / innerWidth) * 100, y: ((r.top + r.height / 2) / innerHeight) * 100 };
      save();
    } else if (x.every === "never") nextQuote();
  };
  box.addEventListener("pointerup", endDrag);
  box.addEventListener("pointercancel", endDrag);
  box.addEventListener("dblclick", nextQuote);
  window.addEventListener("next-quote", () => { if (x.show) nextQuote(); });
  addEventListener("resize", () => { if (!drag) placeQuote(); });
  addEventListener("music-placed", () => { if (!x.pos && !drag) placeQuote(); });
  addEventListener("toggle-dock", () => setTimeout(() => { if (!x.pos && !drag) placeQuote(); }, 350));

  let timer = null;
  function schedule() {
    clearInterval(timer);
    const m = parseInt(x.every, 10);
    if (m > 0) timer = setInterval(nextQuote, m * 60000);
  }
  addEventListener("session-end", () => { if (x.every === "session") nextQuote(); });

  // ---------- Interface ----------
  function applyUI() {
    document.body.classList.toggle("no-brand", !x.ui.brand);
    document.body.classList.toggle("no-task", !x.ui.task);
    document.body.classList.toggle("no-dots", !x.ui.dots);
    document.documentElement.style.setProperty("--ui-opacity", x.ui.opacity / 100);
    localStorage.setItem("focus-timer:zen", x.ui.zen ? "on" : "off");
    window.refreshControls?.();
  }

  // ---------- Settings bindings ----------
  const bind = (id, key, kind) => {
    const el = $("#" + id);
    if (kind === "check") el.checked = x[key]; else el.value = x[key];
    el.addEventListener("input", () => {
      x[key] = kind === "check" ? el.checked : kind === "num" ? +el.value : el.value;
      save(); renderQuote();
      if (key === "every") schedule();
    });
  };
  bind("q-show", "show", "check"); bind("q-every", "every"); bind("q-style", "style");
  bind("q-size", "size", "num"); bind("q-width", "width", "num"); bind("q-opacity", "opacity", "num");
  bind("q-align", "align"); bind("q-author", "author", "check"); bind("q-builtin", "builtin", "check");
  bind("q-custom", "custom");
  $("#q-side").value = x.side;
  $("#q-side").addEventListener("input", (e) => { x.side = e.target.value; x.pos = null; save(); renderQuote(); });
  $("#q-next").onclick = nextQuote;
  $("#q-reset").onclick = () => { x.pos = null; save(); placeQuote(); };

  const ui = { "ui-brand": "brand", "ui-task": "task", "ui-dots": "dots", "ui-zen": "zen", "ui-opacity": "opacity" };
  for (const [id, key] of Object.entries(ui)) {
    const el = $("#" + id);
    if (el.type === "checkbox") el.checked = x.ui[key]; else el.value = x.ui[key];
    el.addEventListener("input", () => { x.ui[key] = el.type === "checkbox" ? el.checked : +el.value; save(); applyUI(); });
  }

  applyUI();
  // New random quote on every page load (never the same as last time)
  { const n = pool().length; if (n > 1) { let i; do { i = Math.floor(Math.random() * n); } while (i === x.index % n); x.index = i; save(); } }
  renderQuote();
  schedule();
  document.fonts?.ready.then(() => { if (!drag) placeQuote(); });
})();
