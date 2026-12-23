/* Secret weather: type "snow" or "rain" in the task box and press Enter. "clear" stops it.
   The timer itself never changes. Everything is drawn on two see-through canvases on top of the page:
   one for what has settled (redrawn only when it changes) and one for what is moving.
   Snow lands on the real shapes on screen, digits included, piles up, slides when it gets too steep, falls off
   when something moves, and can be brushed away with the pointer. Rain splashes, drips and fills a puddle. */
(() => {
  "use strict";
  const KEY = "focus-timer:weather", COL = 2; // one column of snow is 2px wide
  const $ = (s) => document.querySelector(s), body = document.body, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let kind = "", ending = false, W = 0, H = 0, ui = 1, raf = 0, slow = 0, last = 0, clock = 0;
  let settled, moving, sx, mx; // canvases and their contexts

  // ---------- What things can land on ----------
  // A surface is a row of columns: `base` is where the shape starts in each one (Infinity = nothing there), `h` the snow on it.
  let surfaces = new Map(), scanAt = 0, dirty = true;
  const paper = document.createElement("canvas"), px = paper.getContext("2d", { willReadFrequently: true });

  function boxShape(r, radius) {
    const n = Math.max(1, Math.round(r.width / COL)), base = new Float32Array(n), R = Math.min(radius, r.height / 2, r.width / 2);
    for (let i = 0; i < n; i++) { const d = Math.min((i + .5) * COL, r.width - (i + .5) * COL); base[i] = r.top + (d < R ? R - Math.sqrt(Math.max(0, R * R - (R - d) ** 2)) : 0); }
    return { x: r.left, base };
  }
  // The outline of real text, from above: draw the same letters in the same places and look for the first pixel in each column
  function textShape(el) {
    const r = el.getBoundingClientRect(); if (r.width < 4) return null;
    const cs = getComputedStyle(el), n = Math.ceil(r.width / COL) + 4, x0 = r.left - 4, y0 = r.top - r.height * .1, w = n * COL, h = Math.ceil(r.height * 1.2);
    if (w * h > 1.5e6) return boxShape(r, 0);
    paper.width = w; paper.height = h; px.fillStyle = "#000"; px.textBaseline = "alphabetic";
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(); let node;
    while ((node = walk.nextNode())) {
      const c = getComputedStyle(node.parentElement); px.font = `${c.fontStyle} ${c.fontWeight} 100px ${c.fontFamily}`;
      const m = px.measureText("0"), full = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
      for (let i = 0; i < node.length; i++) {
        if (/\s/.test(node.data[i])) continue;
        range.setStart(node, i); range.setEnd(node, i + 1); const q = range.getBoundingClientRect(); if (!q.width) continue;
        const k = q.height / full; px.setTransform(k, 0, 0, k, q.left - x0, q.top - y0 + m.fontBoundingBoxAscent * k); px.fillText(node.data[i], 0, 0); px.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
    const d = px.getImageData(0, 0, w, h).data, base = new Float32Array(n).fill(Infinity);
    for (let i = 0; i < n; i++) for (let y = 0; y < h; y++) if (d[(y * w + i * COL) * 4 + 3] > 110 || d[(y * w + i * COL + 1) * 4 + 3] > 110) { base[i] = y0 + y; break; }
    return { x: x0, base };
  }

  // how well each column holds snow: flat tops all of it, round corners less, steep sides none
  function grip(base) {
    const n = base.length, g = new Float32Array(n), at = (i, j) => (j < 0 || j >= n || base[j] === Infinity ? base[i] + COL * 1.2 : base[j]);
    for (let i = 0; i < n; i++) if (base[i] !== Infinity) g[i] = clamp(1.75 - (Math.abs(at(i, i - 2) - base[i]) + Math.abs(at(i, i + 2) - base[i])) / (COL * 4) * 1.5, 0, 1);
    return g;
  }

  // What's on screen now: [name, element, "box" | "text", most snow it holds, what it shows]
  function things() {
    const out = [], ink = body.dataset.shape === "ink", add = (name, el, how, cap, say = "") => { if (el && el.offsetParent !== null && !el.hidden) out.push([name, el, how, cap, say]); };
    const c = $("#clock"), t = c && c.querySelector(".time"), dial = c && c.querySelector(".ring-wrap, .dial");
    if (dial) add("dial", dial, "round", 4.5 * ui);
    else if (t && c.classList.contains("style-card")) t.querySelectorAll(".cell").forEach((e, i) => add("card" + i, e, "box", 5 * ui));
    else if (t && !c.classList.contains("editing")) add("time", t, "text", 4.5 * ui, t.textContent);
    const bar = $("#pbar.pbar-under"); if (bar) add("bar", bar, "box", 2.4 * ui);
    if (!body.classList.contains("zen")) { add("task", $("#task-input"), "line", 1.8 * ui); if (!ink) add("modes", $("#modes"), "box", 3.5 * ui); }
    add("start", $("#start-btn"), ink ? "text" : "box", (ink ? 2 : 4) * ui, $("#start-btn").textContent);
    document.querySelectorAll(".pw").forEach((e) => { if (e.dataset.w !== "quote" && getComputedStyle(e).visibility !== "hidden" && !e.closest(".pw-tray")) out.push(["pw" + e.dataset.w, e, "box", 7.5 * ui, ""]); });
    // the quote stays clear, snow on its letters makes it hard to read
    if (body.classList.contains("dock-open")) document.querySelectorAll("#dock > .widget").forEach((e) => add(e.id, e, "box", 7 * ui));
    return out;
  }
  function scan() {
    const seen = new Set(["ground"]);
    for (const [name, el, how, cap, say] of things()) {
      const r = el.getBoundingClientRect(); if (r.width < 6 || r.bottom < 0 || r.top > H || +getComputedStyle(el).opacity < .05) continue;
      seen.add(name);
      const old = surfaces.get(name), sig = [r.left, r.top, r.width, r.height].map((v) => Math.round(v)).join() + "|" + how;
      if (old && old.sig === sig && old.say === say) { old.cap = cap; continue; }
      const cs = getComputedStyle(el);
      const shape = how === "text" ? textShape(el) : how === "round" ? boxShape(r, 1e4) : how === "line" ? boxShape({ left: r.left, top: r.bottom - 1, width: r.width, height: 1 }, 0) : boxShape(r, (parseFloat(cs.borderTopLeftRadius) || 0) * (r.width / (el.offsetWidth || r.width)));
      if (!shape) continue;
      const s = { name, el, sig, say, cap, how, rect: r, x: shape.x, base: shape.base, h: new Float32Array(shape.base.length), hold: grip(shape.base), wet: 0, beads: [] };
      if (old && old.sig === sig) { // same place, new text: only the digits that changed drop their snow
        for (let i = 0; i < s.h.length; i++) { const same = Math.abs(old.base[i] - s.base[i]) < 1.5 || (old.base[i] === Infinity && s.base[i] === Infinity); if (same) s.h[i] = old.h[i]; else shake(old, i, 0, 0); }
      } else if (old) { // it moved: the snow is left behind and falls
        const vx = clamp((old.rect.left - r.left) * -3, -160, 160); for (let i = 0; i < old.h.length; i++) shake(old, i, vx, -20);
      }
      surfaces.set(name, s); dirty = true;
    }
    for (const [name, s] of surfaces) if (!seen.has(name)) { for (let i = 0; i < s.h.length; i++) shake(s, i, 0, 0); surfaces.delete(name); dirty = true; }
  }
  function ground() {
    const n = Math.ceil(W / COL) + 1, old = surfaces.get("ground"), h = new Float32Array(n);
    if (old) for (let i = 0; i < n; i++) h[i] = old.h[Math.min(i, old.h.length - 1)];
    surfaces.set("ground", { name: "ground", how: "ground", cap: Math.min(17, H * .021), x: 0, base: new Float32Array(n).fill(H), h, hold: new Float32Array(n).fill(1), wet: 0, beads: [], rect: { left: 0, right: W, top: H, bottom: H + 1 } });
    if (!water || water.y.length !== n) water = { level: 0, y: new Float32Array(n), v: new Float32Array(n) };
  }

  // ---------- Snow ----------
  let flakes = [], bits = [], drops = [], water = null, sprites = [];
  const FAR = 0, NEAR = 1;
  const newFlake = (y) => { const near = Math.random() < .45, r = near ? rnd(.85, 1.9) : rnd(.5, .95); return { x: rnd(-60, W + 60), y: y ?? rnd(-40, -5), r: r * Math.max(1, ui * .9), near: near ? NEAR : FAR, vy: near ? rnd(30, 56) : rnd(17, 29), ph: rnd(0, 7), sw: rnd(5, 16), vx: 0, a: near ? rnd(.4, .7) : rnd(.16, .34) }; };
  // one column's snow comes loose and falls as small lumps
  function shake(s, i, vx, vy) {
    const h = s.h[i]; if (h < .4) { s.h[i] = 0; return; }
    s.h[i] = 0; dirty = true;
    if (bits.length < 700 && Math.random() < .3) bits.push({ x: s.x + i * COL, y: s.base[i] - h * Math.random(), vx: vx + rnd(-14, 14), vy: vy + rnd(-10, 10), r: clamp(Math.sqrt(h) * .6, .6, 1.4), m: h * COL * 2.2 });
  }
  function drop(s, i, amount) { // lay some snow down around a column, less and less as it gets full
    const spread = s.how === "text" ? 5 : 9, n = s.h.length; let sum = 0; const w = [];
    for (let k = -spread; k <= spread; k++) { const j = i + k, v = j < 0 || j >= n || s.base[j] === Infinity || Math.abs(s.base[j] - s.base[i]) > 9 ? 0 : 1 - (k / (spread + 1)) ** 2; w.push(v); sum += v; }
    if (!sum) return;
    for (let k = -spread; k <= spread; k++) if (w[k + spread]) { const j = i + k; s.h[j] += (amount / COL) * (w[k + spread] / sum) * (s.hold[j] ? Math.max(0, 1 - s.h[j] / (s.cap * s.hold[j])) : 0); }
    dirty = true; s.moved = true;
  }
  // Too steep and it slides to the lower side; past an edge it falls off
  function settle(s) {
    if (!s.moved && s.how !== "ground") return; s.moved = false;
    const { h, base } = s, n = h.length, steep = COL * 1.15;
    for (let pass = 0; pass < 2; pass++) for (let q = 0; q < n; q++) {
      const i = pass ? n - 1 - q : q; if (h[i] < .05) continue;
      const top = base[i] - h[i];
      for (const j of pass ? [i + 1, i - 1] : [i - 1, i + 1]) {
        const out = j < 0 || j >= n || base[j] === Infinity || s.hold[j] < .08;
        if (s.how === "ground" && out) continue;
        const next = out ? base[i] + 1 : base[j] - h[j], over = next - top - steep * (out ? 1.6 : 1);
        if (over <= 0) continue;
        const go = Math.min(h[i], over * .5); h[i] -= go; s.moved = true;
        if (!out && base[j] - base[i] < 14) h[j] += go;
        else if (go > .25 && bits.length < 500 && Math.random() < .3) bits.push({ x: s.x + j * COL, y: top, vx: (j - i) * rnd(4, 18), vy: 0, r: rnd(.5, 1), m: go * COL * 3 });
      }
    }
  }
  // the first surface a falling thing crosses between y0 and y1
  function hit(x, y0, y1) {
    let best = null, by = Infinity, bi = 0;
    for (const s of surfaces.values()) { const i = Math.floor((x - s.x) / COL); if (i < 0 || i >= s.h.length) continue; const top = s.base[i] - s.h[i] - (s.name === "ground" && water ? water.level + water.y[i] : 0); if (top < by && y0 <= top + 2 && y1 >= top) { best = s; by = top; bi = i; } }
    return best && { s: best, i: bi, y: by };
  }
  const solid = []; // tiles that snow and rain pass behind, so no text is ever covered
  const behind = (x, y) => { for (const r of solid) if (x > r.left && x < r.right && y > r.top && y < r.bottom) return true; return false; };

  const crowd = () => Math.round(clamp((W * H) / 6800, 45, 360)); // how many flakes
  const breeze = () => Math.sin(clock * .11) * 9 + Math.sin(clock * .31 + 2) * 5 + Math.sin(clock * .9) * 2;
  function snow(dt) {
    const wind = breeze(), want = ending || kind !== "snow" ? 0 : crowd();
    if (flakes.length < want) { const n = Math.min(want - flakes.length, 5); for (let i = 0; i < n; i++) flakes.push(newFlake()); }
    let keep = 0;
    for (const f of flakes) {
      f.ph += dt * (f.near ? 1.5 : 1); f.vx *= 1 - 2.2 * dt; const y0 = f.y;
      if (f.push) { f.push *= 1 - 3 * dt; if (Math.abs(f.push) < 2) f.push = 0; }
      f.x += (wind * (f.near ? 1 : .6) + Math.sin(f.ph) * f.sw + f.vx) * dt; f.y += (f.vy + (f.push || 0)) * dt;
      if (f.x < -70) f.x += W + 130; else if (f.x > W + 70) f.x -= W + 130;
      if (f.age < 2) f.age += dt;
      if (ending) f.a -= dt * .3; // the last ones fade out
      let gone = f.y > H + 6 || f.a <= 0;
      if (f.near) { const at = hit(f.x, y0, f.y); if (at) { drop(at.s, at.i, f.r * f.r * 6.5); gone = true; } }
      if (gone) { if (keep >= want) continue; Object.assign(f, newFlake(), { age: 2 }); }
      flakes[keep++] = f;
    }
    flakes.length = keep;
  }
  function lumps(dt) {
    let keep = 0;
    for (const b of bits) {
      const y0 = b.y; b.vy = Math.min(b.vy + 520 * dt, 420); b.vx *= 1 - 1.2 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.t = (b.t || 0) + dt;
      if (b.y > H + 8 || b.x < -20 || b.x > W + 20) continue;
      if (b.t > .06) { const at = hit(b.x, y0, b.y); if (at) { if (b.water) splash(b.x, at.y, at, 2); else drop(at.s, at.i, Math.min(b.m, 14)); continue; } }
      bits[keep++] = b;
    }
    bits.length = keep;
  }
  function melt(dt) { // after it stops, or under rain
    let left = 0; const k = 1 - dt * (kind === "rain" && !ending ? .12 : .55), less = dt * (kind === "rain" && !ending ? .4 : 1.6);
    for (const s of surfaces.values()) for (let i = 0; i < s.h.length; i++) if (s.h[i] > 0) { s.h[i] = Math.max(0, s.h[i] * k - less); left += s.h[i]; }
    if (left) dirty = true; return left;
  }

  // ---------- Rain ----------
  const newDrop = () => { const near = Math.random() < .45; return { x: rnd(-120, W + 120), y: rnd(-H * .6, -10), near, v: near ? rnd(720, 900) : rnd(500, 640), l: near ? rnd(12, 20) : rnd(7, 11) }; };
  function splash(x, y, at, n) {
    if (at.s.name === "ground") { const j = clamp(at.i, 1, water.v.length - 2); water.v[j] -= 9; water.v[j - 1] -= 4.5; water.v[j + 1] -= 4.5; water.level = Math.min(water.level + .012 * (1440 / W), Math.min(9, H * .012)); }
    else { at.s.wet = Math.min(1, at.s.wet + .02); if (at.s.h[at.i] > .2) { for (let k = -3; k <= 3; k++) if (at.s.h[at.i + k]) at.s.h[at.i + k] *= .8; dirty = true; } }
    for (let i = 0; i < n && spray.length < 400; i++) spray.push({ x, y: y - 1, vx: rnd(-42, 42), vy: rnd(-80, -28), r: rnd(.4, .8), t: 0 });
  }
  let spray = [];
  function rain(dt) {
    const slant = 70 + breeze() * 1.5, want = ending || kind !== "rain" ? 0 : Math.round(clamp((W * H) / 7200, 45, 340));
    while (drops.length < want) drops.push(newDrop());
    let keep = 0;
    for (const d of drops) {
      const y0 = d.y; d.y += d.v * dt; d.x += slant * dt * (d.near ? 1 : .7); let gone = d.y - d.l > H;
      if (d.near) { const at = hit(d.x, y0, d.y); if (at) { splash(d.x, at.y, at, Math.random() < .5 ? 2 : 1); gone = true; } }
      if (gone) { if (keep >= want) continue; Object.assign(d, newDrop(), { y: rnd(-90, -10) }); }
      drops[keep++] = d;
    }
    drops.length = keep;
    keep = 0; for (const p of spray) { p.t += dt; p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t < .42 && p.y < H) spray[keep++] = p; } spray.length = keep;
    // water gathers under things as beads, which grow, wander together and fall
    for (const s of surfaces.values()) {
      if (s.name === "ground" || s.how === "text" || s.how === "round") continue;
      s.wet = Math.max(0, s.wet - dt * .05); const r = s.rect, room = Math.min(r.height / 2, 24);
      if (s.wet > .15 && s.beads.length < r.width / 90 && Math.random() < s.wet * dt * 2.2) s.beads.push({ x: rnd(r.left + room, r.right - room), r: .6 });
      s.beads = s.beads.filter((b) => { b.r += dt * (.35 + s.wet * .7); b.x += Math.sin(clock + b.x) * dt * 2; if (b.r < 2.1) return true; bits.push({ x: b.x, y: r.bottom + 4, vx: 0, vy: 0, r: 1.4, water: true, m: 0 }); return false; });
    }
    // the puddle: every column is a small spring tied to its neighbors
    const { y, v } = water, n = y.length;
    for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < n; i++) { const l = y[Math.max(0, i - 1)], q = y[Math.min(n - 1, i + 1)]; v[i] += ((l + q - 2 * y[i]) * 900 - y[i] * 14) * dt * .5; v[i] *= 1 - 1.5 * dt; } for (let i = 0; i < n; i++) y[i] = clamp(y[i] + v[i] * dt * .5, -9, 9); }
    if (ending || kind !== "rain") water.level = Math.max(0, water.level - dt * 7);
  }

  // ---------- The pointer: brushes snow away, pushes flakes, makes waves ----------
  let mouse = null;
  function brush(e) {
    if (!kind) return;
    const p = { x: e.clientX, y: e.clientY, t: performance.now() }, o = mouse; mouse = p; if (!o || p.t - o.t > 120) return;
    const s = Math.max(.008, (p.t - o.t) / 1000), vx = clamp((p.x - o.x) / s, -900, 900), vy = clamp((p.y - o.y) / s, -900, 900); if (Math.hypot(vx, vy) < 40) return;
    for (const f of flakes) { const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < 90) { const k = (1 - d / 90) * .35; f.vx = clamp(f.vx + vx * k, -260, 260); f.push = clamp((f.push || 0) + vy * k * .6, -200, 200); } }
    for (const u of surfaces.values()) {
      const a = Math.floor((Math.min(p.x, o.x) - 7 - u.x) / COL), b = Math.ceil((Math.max(p.x, o.x) + 7 - u.x) / COL);
      for (let i = Math.max(0, a); i <= Math.min(u.h.length - 1, b); i++) { const top = u.base[i] - u.h[i]; if (u.h[i] > .4 && Math.max(p.y, o.y) > top - 5 && Math.min(p.y, o.y) < u.base[i] + 7) { shake(u, i, vx * .3, -Math.abs(vx) * .12 + Math.min(0, vy * .3) - 25); u.moved = true; } }
      if (u.name === "ground" && water.level > 2 && p.y > H - water.level - 12) { const i = clamp(Math.round(p.x / COL), 3, water.v.length - 4); for (let k = -3; k <= 3; k++) water.v[i + k] += clamp(vx * .12, -60, 60) * (k < 0 ? 1 : -1); }
    }
  }

  // ---------- Drawing ----------
  function makeSprites() { // soft round flakes, a little blurry like something close to a lens
    const light = body.classList.contains("light");
    sprites = [.45, .75].map((soft) => { const c = document.createElement("canvas"); c.width = c.height = 32; const k = c.getContext("2d"), g = k.createRadialGradient(16, 16, 0, 16, 16, 16), rgb = "255,255,255"; g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(soft, `rgba(${rgb},.92)`); g.addColorStop(1, `rgba(${light ? "150,170,205" : rgb},0)`); k.fillStyle = g; k.fillRect(0, 0, 32, 32); return c; });
  }
  function drawSettled() { // fainter on the timer while something is dragged over it, like the timer itself
    dirty = false; sx.globalAlpha = 1; sx.clearRect(0, 0, W, H); const frosted = body.classList.contains("quote-over"); const light = body.classList.contains("light"); let cleared = false;
    for (const s of surfaces.values()) {
      if (s.name !== "ground" && !cleared) { cleared = true; for (const r of solid) if (r.bottom > H - 60) sx.clearRect(r.left, r.top, r.width, r.height); } // the drift lies behind the widgets
      const { h, base } = s, n = h.length; let i = 0;
      while (i < n) {
        if (h[i] < .3) { i++; continue; }
        const a = i; let peak = Infinity, low = -Infinity; while (i < n && h[i] >= .3) { peak = Math.min(peak, base[i] - h[i]); low = Math.max(low, base[i]); i++; }
        if (i - a < 4) continue;
        sx.globalAlpha = frosted && /^(time|card|dial|bar|task|modes|start)/.test(s.name) ? .2 : .86;
        const X = (j) => s.x + (j + .5) * COL, Y = (j) => { let t = 0; for (let k = -5; k <= 5; k++) { const q = j + k; if (q >= a && q < i) t += h[q] * (6 - Math.abs(k)); } return base[j] - t / 36; }; // smooth, and thinning out to nothing at both ends
        sx.beginPath(); sx.moveTo(s.x + a * COL, base[a] + .6); for (let j = a; j < i; j++) sx.lineTo(X(j), Y(j)); sx.lineTo(s.x + i * COL, base[i - 1] + .6); for (let j = i - 1; j >= a; j--) sx.lineTo(X(j), base[j] + .8); sx.closePath();
        const g = sx.createLinearGradient(0, peak, 0, Math.max(low, peak + 6)); g.addColorStop(0, "#ffffff"); g.addColorStop(.45, light ? "#edf2fb" : "#eef2fa"); g.addColorStop(1, light ? "#b9c7e0" : "#aebbd6"); sx.fillStyle = g; sx.fill();
        if (light) { sx.beginPath(); for (let j = a; j < i; j++) sx.lineTo(X(j), Y(j)); sx.strokeStyle = "rgba(110,132,175,.3)"; sx.lineWidth = 1; sx.stroke(); }
      }
    }
  }
  function drawMoving() {
    mx.clearRect(0, 0, W, H); const light = body.classList.contains("light"), wet = light ? "70,95,140" : "205,225,250";
    for (const f of flakes) { if (behind(f.x, f.y)) continue; const d = f.r * 2.9; mx.globalAlpha = Math.max(0, f.a) * Math.min(1, (f.age ?? 2) / 2); mx.drawImage(sprites[f.r > 1.5 ? 0 : 1], f.x - d / 2, f.y - d / 2, d, d); }
    mx.globalAlpha = 1;
    for (const b of bits) { if (behind(b.x, b.y)) continue; mx.fillStyle = b.water ? `rgba(${wet},.5)` : "rgba(246,248,253,.7)"; mx.beginPath(); if (b.water) mx.ellipse(b.x, b.y, b.r * .8, b.r * 1.5, 0, 0, 7); else mx.arc(b.x, b.y, b.r, 0, 7); mx.fill(); }
    if (drops.length || spray.length) {
      const slant = (70 + breeze() * 1.5) / 1100;
      for (const near of [false, true]) { mx.strokeStyle = `rgba(${wet},${near ? .34 : .17})`; mx.lineWidth = near ? 1 : .8; mx.beginPath(); for (const d of drops) if (d.near === near && d.y > 0 && !behind(d.x, d.y)) { mx.moveTo(d.x, d.y); mx.lineTo(d.x - d.l * slant, d.y - d.l); } mx.stroke(); }
      mx.fillStyle = `rgba(${wet},.42)`; mx.beginPath(); for (const p of spray) { mx.moveTo(p.x + p.r, p.y); mx.arc(p.x, p.y, p.r, 0, 7); } mx.fill();
    }
    if (kind === "rain") for (const s of surfaces.values()) { // hanging beads
      for (const b of s.beads) { const y = s.rect.bottom; mx.fillStyle = `rgba(${wet},.45)`; mx.beginPath(); mx.ellipse(b.x, y + b.r * .5, b.r * .9, b.r * 1.25, 0, 0, 7); mx.fill(); }
      if (s.wet > .05 && s.how !== "ground" && s.how !== "text") { mx.strokeStyle = `rgba(${wet},${(s.wet * .24).toFixed(2)})`; mx.lineWidth = 1; mx.beginPath(); for (let i = 0; i < s.base.length; i += 2) mx.lineTo(s.x + (i + .5) * COL, s.base[i] - .5); mx.stroke(); }
    }
    if (water && water.level > .5) {
      const top = H - water.level, y = water.y, g = mx.createLinearGradient(0, top, 0, H); g.addColorStop(0, `rgba(${wet},.2)`); g.addColorStop(1, `rgba(${wet},.07)`);
      mx.beginPath(); mx.moveTo(0, H); for (let i = 0; i < y.length; i++) mx.lineTo(i * COL, top - y[i]); mx.lineTo(W, H); mx.closePath(); mx.fillStyle = g; mx.fill();
      mx.beginPath(); for (let i = 0; i < y.length; i++) mx.lineTo(i * COL, top - y[i]); mx.strokeStyle = `rgba(${wet},.26)`; mx.lineWidth = 1; mx.stroke();
    }
  }

  // ---------- Running ----------
  function size() {
    W = innerWidth; H = innerHeight; ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui")) || 1;
    const d = Math.min(devicePixelRatio || 1, W * H > 3e6 ? 1 : 1.5);
    for (const [c, k] of [[settled, sx], [moving, mx]]) { c.width = W * d; c.height = H * d; k.setTransform(d, 0, 0, d, 0, 0); }
    ground(); dirty = true; scanAt = 0; flakes = flakes.filter((f) => f.x < W + 60 && f.y < H);
  }
  function frame(now) {
    raf = 0; if (!kind || document.hidden) return;
    // up to 60 a second, 30 on a computer that can't keep up, 20 while you're in another window
    const gap = !document.hasFocus() ? 48 : slow > 40 ? 32 : 15;
    if (now - last < gap - 1) { raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (gap === 15) slow = clamp(slow + (dt > .022 ? 1 : -.5), 0, 60);
    if (!body.classList.contains("overlay-open")) { // nothing to see behind a sheet: wait
      clock += dt;
      if (now > scanAt) { scan(); solid.length = 0; for (const s of surfaces.values()) if (s.how === "box" && /^(pw|w-)/.test(s.name)) solid.push(s.rect); scanAt = now + ($(".pw.held, .pw.landing, .modes.jelly") ? 0 : 200); }
      snow(dt); lumps(dt); if (kind === "rain" || drops.length || water.level > 0) rain(dt);
      for (const s of surfaces.values()) settle(s);
      const left = ending || kind === "rain" ? melt(dt) : 1;
      if (dirty && (now - (frame.at || 0) > 66 || bits.length)) { frame.at = now; drawSettled(); }
      drawMoving();
      if (ending && !left && !flakes.length && !drops.length && !bits.length && !spray.length && water.level <= 0) return stop();
    }
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (kind && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function start(k) {
    if (!settled) {
      [settled, moving] = ["weather-settled", "weather-moving"].map((id) => { const c = document.createElement("canvas"); c.id = id; c.className = "weather"; c.setAttribute("aria-hidden", "true"); body.append(c); return c; });
      sx = settled.getContext("2d"); mx = moving.getContext("2d");
      addEventListener("resize", size); addEventListener("pointermove", brush, { passive: true });
    }
    kind = k; ending = false; body.dataset.weather = k; makeSprites(); size();
    // already in the air when it starts, faded in: from the top alone it would take half a minute to reach the timer
    if (k === "snow") while (flakes.length < crowd()) flakes.push(Object.assign(newFlake(rnd(0, H)), { age: 0 }));
    wake();
  }
  function stop() { // everything has melted: leave nothing behind
    kind = ""; ending = false; delete body.dataset.weather; removeEventListener("resize", size); removeEventListener("pointermove", brush);
    settled.remove(); moving.remove(); settled = moving = null; surfaces = new Map(); flakes = []; bits = []; drops = []; spray = []; water = null;
  }
  document.addEventListener("visibilitychange", wake);
  new MutationObserver(() => { if (kind) { makeSprites(); dirty = true; } }).observe(body, { attributes: true, attributeFilter: ["class"] });

  // ---------- The secret ----------
  const save = (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} };
  addEventListener("keydown", (e) => {
    const task = $("#task-input"); if (e.key !== "Enter" || e.target !== task || e.isComposing) return;
    const w = task.value.trim().toLowerCase(), on = kind && !ending;
    // typing the one that is already on just keeps it going
    if (w !== "snow" && w !== "rain" && !(w === "clear" && on)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    task.value = ""; task.dispatchEvent(new Event("input", { bubbles: true })); task.blur();
    if (w === "clear") { ending = true; save(""); wake(); } else { if (!(on && w === kind)) start(w); save(w); }
  }, true);
  let was = ""; try { was = localStorage.getItem(KEY); } catch {}
  if (was === "snow" || was === "rain") start(was);
})();
