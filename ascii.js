/* Secret ASCII mode: type "ascii" in the task box and press Enter ("exit" goes back).
   It only changes how things look. The timer, settings, widgets and sync underneath stay the same code.
   The city is drawn once into a canvas; only the rain, the train, the cars and a few windows are redrawn. */
(() => {
  "use strict";
  const KEY = "focus-timer:ascii", MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
  const $ = (s, el = document) => el.querySelector(s), body = document.body, root = document.documentElement;
  const on = () => body.classList.contains("ascii");
  const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const smooth = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  const hex = (h) => { const n = parseInt(/^#[\da-f]{6}$/i.test(h) ? h.slice(1) : "888888", 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), css = (c) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join()})`;
  const lum = (c) => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;

  // ---------- Colors: always the person's own theme ----------
  let P = null; // palette
  function palette() {
    const cs = getComputedStyle(root), v = (n) => hex(cs.getPropertyValue(n).trim()), light = body.classList.contains("light");
    const accent = v("--accent"), text = v("--text"), bg1 = v("--bg1"), bg2 = v("--bg2");
    const paper = light ? mix(bg1, [255, 255, 255], .35) : mix([7, 7, 10], bg1, .22);
    const line = css(mix(paper, text, .42)), hot = css(accent);
    const box = (c) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='27' height='27' fill='none' stroke='${c}' stroke-width='1.3'><path d='M4.5 1.5v6M1.5 4.5h6M22.5 1.5v6M19.5 4.5h6M4.5 19.5v6M1.5 22.5h6M22.5 19.5v6M19.5 22.5h6M10.5 4.5h6M10.5 22.5h6M4.5 10v7M22.5 10v7'/></svg>`)}")`;
    const set = (k, x) => { if (root.style.getPropertyValue(k) !== x) root.style.setProperty(k, x); };
    set("--as-bg", css(paper)); set("--as-line", line); set("--as-box", box(line)); set("--as-hot", box(hot));
    // a sheet with letter-shaped holes: whatever color is behind it shows through as characters
    const glyphs = "HNM@#%&8WKXH0N".split("").map((g, i) => `<text x='${(i % 7) * 7 + 3.5}' y='${i < 7 ? 8.6 : 18.6}'>${g === "&" ? "&amp;" : g}</text>`).join("");
    set("--as-sheet", `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='49' height='20'><mask id='m'><rect width='49' height='20' fill='white'/><g fill='black' font-family='monospace' font-weight='bold' font-size='11' text-anchor='middle'>${glyphs}</g></mask><rect width='49' height='20' fill='${css(paper)}' mask='url(#m)'/></svg>`)}")`);
    return { light, accent, text, bg1, bg2, paper };
  }
  // on paper (light themes) bright things become dark ink instead
  const ink = (c) => { if (!P.light) return c; const k = Math.min(1, .16 + lum(c) * 1.05), m = Math.max(...c, 1); return mix(P.paper, c.map((v) => (v / m) * 95), k); };

  // ---------- The city ----------
  const base = document.createElement("canvas"), over = document.createElement("canvas");
  base.id = "ascii-city"; over.id = "ascii-over"; $("#bg").append(base, over);
  const bx = base.getContext("2d"), ox = over.getContext("2d");
  let W = 0, H = 0, C = 0, R = 0, cw = 6, ch = 10, ui = 1, G = [], lamps = [], street = 0, rail = 0;
  const put = (x, y, g, c) => { if (x >= 0 && y >= 0 && x < C && y < R) G[y * C + x] = [g, c]; };
  const word = (x, y, s, c) => [...s].forEach((g, i) => put(x + i, y, g, c));

  function skyColors() { // the background picked in Settings, read back at one color per character
    const o = document.createElement("canvas"); o.width = C; o.height = R;
    const k = o.getContext("2d", { willReadFrequently: true }), live = body.classList.contains("live-bg") && $("#bg-live canvas");
    if (live && live.width > 1) k.drawImage(live, 0, 0, C, R);
    else { const g = k.createLinearGradient(C * .1, 0, C * .9, R); g.addColorStop(0, css(P.bg2)); g.addColorStop(.6, css(P.bg1)); g.addColorStop(1, css(P.bg2)); k.fillStyle = g; k.fillRect(0, 0, C, R); }
    return k.getImageData(0, 0, C, R).data;
  }

  // One building. Faces are made of characters: every style has its own window pattern.
  const FACES = [
    (x, y) => (y % 2 ? (x % 3 === 2 ? 0 : 1) : 0),   // pairs of windows
    (x) => (x % 2 ? 1 : 0),                          // vertical strips
    (x, y) => (y % 2 ? 1 : 0),                       // long bands
    (x, y) => (x % 4 && y % 3 ? 1 : 0),              // big panes
    (x, y) => ((x + y) % 2 ? 1 : 0),                 // tiny checker
    (x, y) => (x % 3 && y % 2 ? 1 : 0),
  ];
  const PANE = ["[]", "||", "==", "HHHH", "oo", "###"], WALL = [":", "'", "-", "+", ".", "|"];
  function building(x0, w, top, bottom, id, o) {
    const r = (n) => hash(id, n + o.seed), style = (r(1) * 6) | 0, side = Math.max(1, Math.round(w * .2)), step = r(2) > .5 && w > 9 ? 2 + ((r(3) * 3) | 0) : 0;
    const wall = mix(o.wall, P.accent, r(4) * .1), lit = o.lit * (.55 + r(5) * .8), hues = [P.accent, [255, 205, 130], mix([255, 205, 130], P.accent, .5), mix(P.bg2, [190, 225, 255], .65)];
    const main = hues[(r(6) * 4) | 0];
    for (let y = Math.max(0, top); y < bottom; y++) {
      const d = y - top, inset = step && d < 5 ? step : 0;
      for (let x = x0 + inset; x < x0 + w - inset; x++) {
        const u = x - x0, g = PANE[style][(style ? u : u % 3) % PANE[style].length], right = u >= w - side - inset;
        if (d === 0 || (step && d === 5 && (u < step || u >= w - step))) { put(x, y, d ? "_" : "=", mix(wall, P.text, .42)); continue; }
        if (u === inset) { put(x, y, "|", mix(wall, P.text, .32)); continue; }
        if (right) { put(x, y, u % 2 ? "/" : ":", mix(P.paper, wall, .62)); continue; }
        const pane = FACES[style](u, d), floor = hash(id * 31 + d, 7 + o.seed) > .9, isLit = pane && (floor || hash(x * 3 + id, y * 5 + o.seed) < lit);
        if (isLit) {
          const c = hash(x, y + id) > .82 ? hues[(hash(x, y) * 4) | 0] : main, k = o.glow * (.55 + hash(y, x + id) * .55);
          put(x, y, g, mix(P.paper, c, k)); if (o.near) lamps.push([x, y, g, c, k]);
        } else put(x, y, pane ? g : WALL[style], mix(P.paper, wall, pane ? .62 : .9));
      }
    }
    // roofs: masts, water towers, vents, billboards
    const mid = x0 + (w >> 1), trim = mix(wall, P.text, .3), kind = r(8);
    if (kind < .3) { const n = 3 + ((r(9) * 6) | 0); for (let i = 1; i <= n; i++) put(mid, top - i, i === n ? "*" : "|", i === n ? [255, 92, 84] : trim); if (n > 5) { put(mid - 1, top - 3, "-", trim); put(mid + 1, top - 3, "-", trim); } }
    else if (kind < .5 && w > 8) { word(mid - 2, top - 1, "/| |\\", trim); word(mid - 2, top - 2, "[###]", trim); word(mid - 2, top - 3, "[###]", trim); word(mid - 1, top - 4, "/^\\", trim); }
    else if (kind < .68 && w > 11 && o.near) { const s = ["FOCUS", "RAMEN", "HOTEL", "24/7", "CAFE", "ARCADE"][(r(10) * 6) | 0]; word(mid - 4, top - 3, "+" + "-".repeat(s.length + 2) + "+", trim); word(mid - 4, top - 2, "| " + s + " |", P.accent); word(mid - 4, top - 1, "+" + "-".repeat(s.length + 2) + "+", trim); }
    else if (kind < .85) for (let i = 1; i < w - 1; i += 3) put(x0 + i, top - 1, "n", trim);
    // a neon sign down the front
    if (o.near && r(11) > .5 && w > 8 && bottom - top > 14) {
      const s = ["HOTEL", "RAMEN", "BOOKS", "TEA", "OPEN", "STUDY", "SUSHI", "KARAOKE"][(r(12) * 8) | 0], sx = x0 + 2 + ((r(13) * (w - side - 6)) | 0), sy = top + 4 + ((r(14) * 5) | 0), c = r(15) > .4 ? P.accent : mix([120, 230, 255], P.bg2, .25);
      word(sx, sy - 1, "+-+", c); [...s].forEach((g, i) => word(sx, sy + i, `|${g}|`, mix(c, [255, 255, 255], .25))); word(sx, sy + s.length, "+-+", c);
    }
  }
  function layer(o) {
    for (let x = -((hash(o.seed, 1) * 6) | 0), i = 0; x < C; i++) {
      const w = Math.round(o.w[0] + hash(i, o.seed) * (o.w[1] - o.w[0])), side = Math.abs(((x + w / 2) / C) * 2 - 1); // 0 in the middle, 1 at the edges
      const tall = lerp(o.mid, o.edge, smooth(Math.min(1, Math.max(0, side * 1.5 - .42)))) * (.72 + hash(i, o.seed + 2) * .5);
      building(x, w, Math.round(street - R * tall), street, i + o.seed * 100, o);
      x += w + (hash(i, o.seed + 3) > .8 ? 1 : 0);
    }
  }
  function drawCell(k, x, y, g, c) { k.fillStyle = css(P.paper); k.fillRect(x * cw, y * ch, cw + .6, ch + .6); k.fillStyle = css(ink(c)); k.fillText(g, (x + .5) * cw, (y + .5) * ch); }

  let dirty = 0;
  const later = () => { clearTimeout(dirty); dirty = setTimeout(paint, 60); };
  function paint() {
    clearTimeout(dirty);
    if (!on()) return;
    P = palette(); W = innerWidth; H = innerHeight;
    const photo = $("#bg-image").classList.contains("on") || $("#bg-video").classList.contains("on");
    body.classList.toggle("ascii-photo", photo); // your own picture or video shows through the letter sheet instead
    drawFace();
    if (photo) { bx.clearRect(0, 0, base.width, base.height); G = []; return; }
    ui = Math.max(.72, Math.min(2, Math.min(W / 1440, H / 800))); if (W < 600) ui = .8;
    cw = 5 * ui; ch = 7.6 * ui; C = Math.ceil(W / cw); R = Math.ceil(H / ch);
    const dpr = Math.min(2, devicePixelRatio || 1);
    used.length = 0;
    for (const [cv, k, d] of [[base, bx, dpr], [over, ox, Math.min(1.5, dpr)]]) { cv.width = W * d; cv.height = H * d; k.setTransform(d, 0, 0, d, 0, 0); k.textAlign = "center"; k.textBaseline = "middle"; k.font = `800 ${8.3 * ui}px ${MONO}`; }
    G = new Array(C * R).fill(null); lamps = []; street = R - 8; rail = R - 17;
    // sky: the chosen gradient, as clouds of characters
    const sky = skyColors(), S = " .'`,:;-~+=xo*%#";
    for (let y = 0; y < street; y++) for (let x = 0; x < C; x++) {
      const i = (y * C + x) * 4, c = [sky[i], sky[i + 1], sky[i + 2]], cloud = noise(x * .035, y * .11) * .65 + noise(x * .11 + 9, y * .3) * .35;
      const calm = 1 - .78 * Math.exp(-(((x / C - .5) / .2) ** 2) - (((y / R - .44) / .32) ** 2)); // quiet behind the clock
      const l = (P.light ? 1 - lum(c) * .7 : lum(c)) * calm, n = Math.min(S.length - 1, ((l * .8 + .1 * calm + (cloud - .5) * .7 + (hash(x, y) - .5) * .12) * S.length) | 0);
      if (n > 0) put(x, y, S[n], mix(P.paper, c, (P.light ? .9 : .42 + l * .6) * (.35 + calm * .65)));
    }
    const haze = (t) => mix(P.paper, mix(P.bg2, P.text, .35), t);
    layer({ seed: 11, w: [7, 15], mid: .31, edge: .8, wall: haze(.4), lit: .3, glow: .5 });
    layer({ seed: 23, w: [10, 22], mid: .24, edge: .6, wall: haze(.56), lit: .5, glow: .78 });
    layer({ seed: 37, w: [13, 30], mid: .16, edge: .4, wall: haze(.7), lit: .56, glow: 1.05, near: true });
    // raised railway in front of it all
    const steel = haze(.6);
    for (let x = 0; x < C; x++) { put(x, rail, "=", mix(steel, P.text, .3)); put(x, rail + 1, "XH"[x % 2], mix(P.paper, steel, .75)); if (x % 22 < 2) for (let y = rail + 2; y < street; y++) put(x, y, x % 22 ? "|" : "H", steel); }
    // wet street: the lights above, smeared downwards
    for (let y = street; y < R; y++) for (let x = 0; x < C; x++) {
      const up = G[(street - 2 - (y - street) * 3) * C + Math.min(C - 1, Math.max(0, x + ((hash(x, y) * 3) | 0) - 1))], c = up ? up[1] : steel;
      put(x, y, y === street ? "_" : "~-=~_-"[(hash(x >> 1, y) * 6) | 0], mix(P.paper, y === street ? mix(steel, P.text, .3) : c, y === street ? 1 : .62 - (y - street) * .05));
    }
    bx.fillStyle = css(P.paper); bx.fillRect(0, 0, W, H);
    for (let i = 0; i < G.length; i++) if (G[i]) { bx.fillStyle = css(ink(G[i][1])); bx.fillText(G[i][0], ((i % C) + .5) * cw, (((i / C) | 0) + .5) * ch); }
    // what moves reuses a fixed set of colors
    drops = Array.from({ length: Math.round((C * R) / 130) }, (_, i) => ({ x: (hash(i, 5) * C) | 0, y: hash(i, 6) * R, v: 2 + hash(i, 7) * 2.8, far: hash(i, 8) > .4 }));
    cars = Array.from({ length: Math.round(C / 26) }, (_, i) => ({ x: hash(i, 15) * C, v: (.5 + hash(i, 16) * .7) * (i % 2 ? 1 : -1), row: i % 2 ? street + 4 : street + 2 }));
    train.x = train.x ?? -10;
    tint = { near: css(ink(mix(P.paper, mix(P.text, [170, 215, 240], .5), .62))), far: css(ink(mix(P.paper, mix(P.text, [170, 215, 240], .5), .3))), head: css(ink([255, 240, 200])), tail: css(ink([255, 84, 72])), car: css(ink(haze(.85))), win: css(ink(mix(P.accent, [255, 244, 214], .35))), bg: css(P.paper) };
    step(true);
  }

  // ---------- What moves ----------
  const used = []; // cells drawn last time: only those are wiped
  let turn = 0, drops = [], cars = [], tint = {}, timer = 0;
  const train = { x: null, wait: 0 }, CAR = ["._______________.", "|[##][##] [##]|]", "'-o-o-------o-o-'"], CARS = 6;
  function step(once) {
    turn++;
    for (let i = 0; i < used.length; i += 2) ox.clearRect(used[i] - 1, used[i + 1] - 1, cw + 2, ch + 2);
    used.length = 0;
    const g = (s, x, y) => { const px = x * cw, py = y * ch; ox.fillText(s, px + cw / 2, py + ch / 2); used.push(px, py); };
    for (const far of [true, false]) { ox.fillStyle = far ? tint.far : tint.near; for (const d of drops) if (d.far === far) { const y = d.y | 0; g(far ? ":" : "|", d.x, y); if (!far) g("|", d.x, y - 1); d.y += far ? d.v * .7 : d.v; if (d.y > R - (far ? 7 : 1)) { d.y = -2; d.x = (Math.random() * C) | 0; } } }
    // the train, every so often
    const len = CARS * 17;
    if (train.wait > 0) train.wait--; else {
      train.x += 2.9; const x0 = train.x | 0;
      for (let x = Math.max(0, x0 - len); x < Math.min(C, x0); x++) { const u = x - (x0 - len); for (let r = 0; r < 3; r++) { ox.fillStyle = tint.bg; ox.fillRect(x * cw, (rail - 3 + r) * ch, cw + .6, ch + .6); used.push(x * cw, (rail - 3 + r) * ch); const c = CAR[r][u % 17] || " "; ox.fillStyle = c === "#" ? tint.win : tint.car; if (c !== " ") g(c, x, rail - 3 + r); } }
      if (x0 - len > C) { train.x = -4; train.wait = 160; }
    }
    for (const c of cars) { const x = c.x | 0, f = c.v > 0; ox.fillStyle = tint.car; g("[", x, c.row); g("#", x + 1, c.row); g("#", x + 2, c.row); g("]", x + 3, c.row); ox.fillStyle = tint.head; g("=", f ? x + 4 : x - 1, c.row); if (f) g("-", x + 5, c.row); else g("-", x - 2, c.row); ox.fillStyle = tint.tail; g("*", f ? x - 1 : x + 4, c.row); c.x += c.v; if (c.x > C + 6) c.x = -6; if (c.x < -6) c.x = C + 6; }
    // every few seconds some windows switch on or off
    for (let i = 0; i < 6 && lamps.length && !once && turn % 16 === 0; i++) { const [x, y, gl, c, k] = lamps[(Math.random() * lamps.length) | 0]; if (G[y * C + x]?.[0] === gl && y < rail) drawCell(bx, x, y, gl, mix(P.paper, c, Math.random() > .4 ? k : .16)); }
  }
  // 6 steps a second, 3 while the window isn't focused, none while it's hidden or covered by a sheet
  function loop() {
    clearTimeout(timer);
    if (!on() || document.hidden) return;
    if (G.length && !body.classList.contains("overlay-open")) step();
    timer = setTimeout(loop, document.hasFocus() ? 165 : 400);
  }
  document.addEventListener("visibilitychange", loop);

  // ---------- The clock, built from characters ----------
  const clock = $("#clock"), face = document.createElement("canvas"), fx = face.getContext("2d"), GW = 15, GH = 15;
  face.className = "ascii-face"; face.setAttribute("aria-hidden", "true");
  const masks = {}; let shown = "", change = {}, scramble = 0;
  function mask(g) {
    if (masks[g]) return masks[g];
    const o = document.createElement("canvas"), w = g === ":" ? 5 : GW; o.width = w * 4; o.height = GH * 4;
    const k = o.getContext("2d", { willReadFrequently: true }); k.font = "800 100px Geist, Inter, system-ui, sans-serif";
    const m = k.measureText(g), z = k.measureText("0"), mw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, sx = (g === ":" ? 12 : g === "1" ? 34 : w * 4 - 2) / mw;
    k.translate((w * 4 - mw * sx) / 2, 0); k.scale(sx, (GH * 4 - 1) / (z.actualBoundingBoxAscent + z.actualBoundingBoxDescent)); k.fillText(g, m.actualBoundingBoxLeft, z.actualBoundingBoxAscent);
    const d = k.getImageData(0, 0, w * 4, GH * 4).data, a = [];
    for (let y = 0; y < GH; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += d[((y * 4 + j) * w * 4 + x * 4 + i) * 4 + 3]; a.push(s / 4080); }
    return (masks[g] = { w, a });
  }
  const size = (w, h) => { const d = Math.min(3, (devicePixelRatio || 1) * ((parseFloat(getComputedStyle(root).getPropertyValue("--ui")) || 1))); if (face.width !== Math.round(w * d) || face.height !== Math.round(h * d)) { face.width = Math.round(w * d); face.height = Math.round(h * d); face.style.width = w + "px"; face.style.height = h + "px"; } fx.setTransform(d, 0, 0, d, 0, 0); fx.textAlign = "center"; fx.textBaseline = "middle"; };
  function drawFace(force = true) {
    if (!on() || !P) return;
    const t = $(".time", clock), ring = $(".ring-wrap, .dial", clock), words = clock.classList.contains("style-words");
    clock.classList.toggle("ascii-plain", words || !!ring);
    if (!t || words) { face.remove(); return; }
    if (face.parentNode !== clock) clock.append(face);
    if (ring) return drawRing(ring);
    const s = (clock.classList.contains("live") ? t.textContent.match(/[\d:]+/)?.[0] : clock.dataset.t) || t.textContent.trim();
    if (!force && s === shown && !Object.keys(change).length) return;
    if (s.length === shown.length) [...s].forEach((g, i) => { if (g !== shown[i]) change[i] = 3; }); else force = true;
    shown = s;
    const list = [...s].map(mask), cols = list.reduce((a, m) => a + m.w, 0) + (s.length - 1) * 1.6, w = t.offsetWidth, k = Math.min(w / cols, 9), kh = Math.min(k * 1.56, (t.offsetHeight * .98) / GH), full = k * cols;
    size(w, GH * kh); if (force) fx.clearRect(0, 0, w, GH * kh); face.style.left = t.offsetLeft + "px"; face.style.top = t.offsetTop + (t.offsetHeight - GH * kh) / 2 + "px";
    fx.font = `800 ${Math.min(k * 1.62, kh * 1.12)}px ${MONO}`;
    let x0 = (w - full) / 2;
    const col = hex(getComputedStyle(t).getPropertyValue("--clock-color").trim() || "#" + P.text.map((v) => v.toString(16).padStart(2, "0")).join("")), top = clock.classList.contains("has-color") ? col : P.text;
    list.forEach((m, i) => {
      const z = change[i] || 0;
      if (!force && !z) { x0 += (m.w + 1.6) * k; return; }
      if (!force) fx.clearRect(x0 - k * .5, 0, (m.w + 1) * k, GH * kh);
      for (let y = 0; y < GH; y++) for (let x = 0; x < m.w; x++) {
        const v = m.a[y * m.w + x], r = hash(x + i * 31, y + (z > 1 ? z * 13 : 0)); if (v < .3 && !(z > 1 && r > .92)) continue; if (z > 1 && r < z * .14) continue;
        const e = v < .72; fx.fillStyle = css(mix(P.paper, mix(top, P.accent, (y / GH) * .85), (e ? .66 : 1) * (.86 + r * .14)));
        fx.fillText(s[i] === ":" ? "#" : e ? "oahx"[(r * 4) | 0] : "HNM@8W#&"[(r * 8) | 0], x0 + (x + .5) * k, (y + .5) * kh);
      }
      x0 += (m.w + 1.6) * k; if (z) z > 1 ? change[i]-- : delete change[i];
    });
    clearTimeout(scramble); if (Object.keys(change).length) scramble = setTimeout(() => drawFace(false), 60);
  }
  function drawRing(el) {
    const w = el.offsetWidth, k = 7, kh = 11, n = Math.floor(w / k), m = Math.floor(w / kh), r0 = w * .455, prog = $(".prog", el), hands = [...el.querySelectorAll(".hand:not([hidden])")];
    size(w, w); fx.clearRect(0, 0, w, w); let ex = 0, ey = 0; for (let e = el; e && e !== clock; e = e.offsetParent) { ex += e.offsetLeft; ey += e.offsetTop; } face.style.left = ex + "px"; face.style.top = ey + "px"; fx.font = `700 11px ${MONO}`;
    const part = prog ? 1 - (parseFloat(prog.style.strokeDashoffset) || 0) / 282.74 : 1, turn = hands.map((h) => [((parseFloat(/rotate\(([-\d.]+)/.exec(h.style.transform)?.[1]) || 0) * Math.PI) / 180, h.classList.contains("lh-h") ? .5 : .78]);
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
      const dx = (x + .5) * k - w / 2, dy = (y + .5) * kh - w / 2, d = Math.hypot(dx, dy); let a = Math.atan2(dx, -dy); if (a < 0) a += Math.PI * 2;
      let g = "", c = null;
      if (Math.abs(d - r0) < 9) { const done = prog && a / (Math.PI * 2) <= part, tick = !prog && Math.abs(((a / (Math.PI / 6) + .5) % 1) - .5) < .07; g = done || tick ? "#@HN"[(hash(x, y) * 4) | 0] : prog ? ":" : "."; c = done || tick ? P.accent : mix(P.paper, P.text, .35); }
      for (const [t, len] of turn) { const u = dx * Math.sin(t) - dy * Math.cos(t), v = Math.abs(dx * Math.cos(t) + dy * Math.sin(t)); if (u > -4 && u < r0 * len && v < 5) { g = "#"; c = len < .6 ? P.text : P.accent; } }
      if (g) { fx.fillStyle = css(c); fx.fillText(g, (x + .5) * k, (y + .5) * kh); }
    }
  }
  let faceTimer = 0;
  new MutationObserver((l) => { if (on() && !faceTimer && l.some((m) => m.target !== face)) faceTimer = requestAnimationFrame(() => { faceTimer = 0; drawFace(!!$(".ring-wrap, .dial", clock) || !face.isConnected); }); }).observe(clock, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "data-t"] });
  if (window.ResizeObserver) new ResizeObserver(() => drawFace()).observe(clock);

  // ---------- Following the theme ----------
  const look = () => ["--accent", "--text", "--bg1", "--bg2", "--clock-scale"].map((k) => root.style.getPropertyValue(k)).join() + body.classList.contains("light") + body.classList.contains("live-bg") + $("#bg-image").className + $("#bg-video").className;
  let seen = "";
  const watch = () => { if (!on()) return; const l = look(); if (l !== seen) { seen = l; later(); } };
  for (const [el, a] of [[root, "style"], [body, "class"], [$("#bg-image"), "class"], [$("#bg-video"), "class"]]) new MutationObserver(watch).observe(el, { attributes: true, attributeFilter: [a] });
  addEventListener("resize", () => { if (on()) later(); });
  document.fonts?.addEventListener?.("loadingdone", () => { if (on()) { for (const k in masks) delete masks[k]; later(); } });

  // ---------- Switching ----------
  function fonts() {
    if ($("#ascii-font")) return Promise.resolve();
    return new Promise((ok) => { const l = document.createElement("link"); l.id = "ascii-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Geist:wght@800&family=JetBrains+Mono:wght@400;700;800&display=swap"; l.onload = () => Promise.all(["700 12px 'JetBrains Mono'", "800 12px 'JetBrains Mono'", "800 12px Geist"].map((f) => document.fonts.load(f))).then(ok, ok); l.onerror = ok; document.head.append(l); setTimeout(ok, 1500); });
  }
  function apply(v) {
    body.classList.toggle("ascii", v);
    try { v ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch {}
    if (v) { seen = look(); paint(); loop(); } else { clearTimeout(timer); face.remove(); body.classList.remove("ascii-photo"); clock.classList.remove("ascii-plain"); }
    dispatchEvent(new Event("resize")); // widgets and the quote find their places again
  }
  // The new look opens in a circle from the clock, with a ring of loose characters on its edge
  async function toggle(v = !on()) {
    if (v) await fonts();
    if (!document.startViewTransition || document.hidden) return apply(v);
    const edge = document.createElement("canvas"), k = edge.getContext("2d"), w = innerWidth, h = innerHeight; edge.id = "ascii-edge"; edge.width = w; edge.height = h; body.append(edge);
    const at = clock.getBoundingClientRect(), x = at.left + at.width / 2, y = at.top + at.height / 2, far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 60, ms = 1300, ease = "cubic-bezier(.5,0,.3,1)";
    root.classList.add("ascii-swap");
    const vt = document.startViewTransition(() => apply(v));
    try {
      await vt.ready;
      const run = root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: ms, easing: ease, fill: "both", pseudoElement: "::view-transition-new(root)" });
      const p = P || palette(), size = 15; k.font = `700 13px ${MONO}`; k.textAlign = "center"; k.textBaseline = "middle";
      const draw = () => {
        const q = run.effect.getComputedTiming().progress; k.clearRect(0, 0, w, h); if (q == null || q >= 1) return;
        const r = far * q, f = (performance.now() / 60) | 0;
        for (let j = 0; j * size < h; j++) for (let i = 0; i * 9 < w; i++) { const d = Math.hypot(i * 9 + 4 - x, j * size + 7 - y) - r + (hash(i, j) - .5) * 60; if (d < -80 || d > 34) continue; const b = 1 - Math.abs(d + 20) / 70; k.fillStyle = css(p.paper); k.fillRect(i * 9, j * size, 9.5, size + .5); k.fillStyle = css(b > .55 ? p.text : b > .25 ? p.accent : mix(p.paper, p.text, .45)); k.fillText("HNM@#%&01<>=+*;:"[(hash(i + f, j) * 16) | 0], i * 9 + 4.5, j * size + 7); }
        requestAnimationFrame(draw);
      };
      draw(); await run.finished;
    } catch {}
    await vt.finished.catch(() => {}); edge.remove(); root.classList.remove("ascii-swap");
  }
  const task = $("#task-input");
  addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.target !== task) return;
    const w = task.value.trim().toLowerCase();
    if (!(w === "ascii" && !on()) && !(w === "exit" && on())) return;
    e.preventDefault(); e.stopImmediatePropagation();
    task.value = ""; task.dispatchEvent(new Event("input", { bubbles: true })); task.blur(); toggle();
  }, true);
  let saved = false; try { saved = localStorage.getItem(KEY) === "1"; } catch {}
  if (saved) { fonts().then(() => { if (on()) paint(); }); apply(true); }
})();
