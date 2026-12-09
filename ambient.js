/* Ambient sound mixer. Every sound is generated live with Web Audio: no audio files. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const KEY = "focus-timer:ambient:v1";

  const SOUNDS = [
    { id: "rain",  name: "Rain",        icon: "rain" },
    { id: "cafe",  name: "Café",   icon: "coffee" },
    { id: "fire",  name: "Fireplace",   icon: "flame" },
    { id: "waves", name: "Waves",       icon: "wave" },
    { id: "white", name: "White noise", icon: "noise" },
    { id: "pink",  name: "Pink noise",  icon: "noise" },
    { id: "brown", name: "Brown noise", icon: "noise" },
  ];

  let a;
  try { a = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { a = {}; }
  a = { on: {}, vol: {}, master: 70, onlyRunning: false, ...a };
  for (const s of SOUNDS) { if (a.vol[s.id] == null) a.vol[s.id] = 50; a.on[s.id] = !!a.on[s.id]; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(a));

  // ---------- Audio ----------
  let ctx = null, master = null, gate = null;
  const live = {}; // id -> { vol: GainNode, stop() }
  let timerRunning = false;

  function ensureCtx() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = a.master / 100;
    gate = ctx.createGain(); gate.gain.value = 1;
    master.connect(gate).connect(ctx.destination);
    return ctx;
  }
  const buffers = {};
  function noiseBuffer(kind) {
    if (buffers[kind]) return buffers[kind];
    const len = ctx.sampleRate * 6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === "white") d[i] = w * 0.5;
        else if (kind === "pink") { // Paul Kellet's filter
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown
      }
      // crossfade the loop point so it doesn't click
      const f = 2048;
      for (let i = 0; i < f; i++) { const t = i / f; d[i] = d[i] * t + d[len - f + i] * (1 - t); }
    }
    return (buffers[kind] = buf);
  }
  function src(kind) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer(kind); s.loop = true;
    s.loopStart = 2048 / ctx.sampleRate; s.loopEnd = s.buffer.duration;
    s.start(0, Math.random() * 4);
    return s;
  }
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

  // Each builder wires into `out` and returns its own stop function.
  const BUILD = {
    white(out) { const s = src("white"); chain(s, gain(0.6), out); return () => s.stop(); },
    pink(out) { const s = src("pink"); chain(s, gain(0.9), out); return () => s.stop(); },
    brown(out) { const s = src("brown"); chain(s, gain(0.9), out); return () => s.stop(); },
    rain(out) {
      const s = src("pink"), s2 = src("white");
      chain(s, filt("highpass", 350), filt("lowpass", 5200), gain(0.85), out);
      const drops = gain(0);
      chain(s2, filt("bandpass", 3200, 0.9), drops, out);
      const tick = () => { // random droplets in the next 120 ms
        const t = ctx.currentTime;
        for (let i = 0; i < 5; i++) {
          const at = t + Math.random() * 0.12, peak = 0.05 + Math.random() * 0.25;
          drops.gain.setValueAtTime(peak, at); drops.gain.setTargetAtTime(0, at + 0.002, 0.012);
        }
      };
      const iv = setInterval(tick, 120);
      return () => { clearInterval(iv); s.stop(); s2.stop(); };
    },
    fire(out) {
      const rumble = src("brown"), hiss = src("pink"), crack = src("white");
      chain(rumble, filt("lowpass", 500), gain(0.9), out);
      chain(hiss, filt("bandpass", 1200, 0.5), gain(0.06), out);
      const pops = gain(0);
      chain(crack, filt("highpass", 1800), filt("lowpass", 7000), pops, out);
      let next = 0;
      const iv = setInterval(() => {
        const t = ctx.currentTime;
        while (next < t + 0.2) {
          next = Math.max(next, t) + 0.03 + Math.random() ** 2 * 0.5;
          const big = Math.random() < 0.15, peak = big ? 0.6 + Math.random() * 0.4 : 0.1 + Math.random() * 0.25;
          pops.gain.setValueAtTime(peak, next); pops.gain.setTargetAtTime(0, next + 0.001, big ? 0.02 : 0.006);
        }
      }, 100);
      return () => { clearInterval(iv); rumble.stop(); hiss.stop(); crack.stop(); };
    },
    waves(out) {
      const s = src("brown"), s2 = src("pink");
      const swell = gain(0.45), lfo = ctx.createOscillator(), depth = gain(0.4);
      lfo.frequency.value = 0.09; lfo.connect(depth).connect(swell.gain); lfo.start();
      chain(s, filt("lowpass", 900), swell, out);
      const foam = gain(0.08), lfo2 = ctx.createOscillator(), d2 = gain(0.07);
      lfo2.frequency.value = 0.09; lfo2.connect(d2).connect(foam.gain); lfo2.start();
      chain(s2, filt("highpass", 1500), foam, out);
      return () => { s.stop(); s2.stop(); lfo.stop(); lfo2.stop(); };
    },
    cafe(out) {
      // murmur: band-passed pink noise with slowly wandering loudness, plus the odd cup clink
      const s = src("pink"), s2 = src("brown");
      const mur = gain(0.5);
      chain(s, filt("bandpass", 520, 0.6), filt("peaking", 1400, 1), mur, out);
      chain(s2, filt("lowpass", 300), gain(0.25), out);
      const iv = setInterval(() => {
        const t = ctx.currentTime;
        mur.gain.setTargetAtTime(0.35 + Math.random() * 0.35, t, 0.4);
        if (Math.random() < 0.06) { // clink
          const o = ctx.createOscillator(), g = gain(0), f = 2400 + Math.random() * 2200;
          o.type = "sine"; o.frequency.value = f;
          const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = f * 2.76;
          const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
          if (pan) pan.pan.value = Math.random() * 1.6 - 0.8;
          o.connect(g); o2.connect(g);
          (pan ? chain(g, pan, out) : g.connect(out));
          const v = 0.015 + Math.random() * 0.03;
          g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
          o.start(t); o2.start(t); o.stop(t + 0.4); o2.stop(t + 0.4);
        }
      }, 300);
      return () => { clearInterval(iv); s.stop(); s2.stop(); };
    },
  };

  function startSound(id) {
    if (live[id]) return;
    ensureCtx();
    if (ctx.state === "suspended") ctx.resume();
    const vol = gain(0);
    vol.connect(master);
    const stop = BUILD[id](vol);
    vol.gain.setTargetAtTime(volFor(id), ctx.currentTime, 0.3); // fade in
    live[id] = { vol, stop };
  }
  function stopSound(id) {
    const l = live[id];
    if (!l) return;
    delete live[id];
    l.vol.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => { try { l.stop(); } catch { /* already stopped */ } l.vol.disconnect(); }, 700);
  }
  const volFor = (id) => (a.vol[id] / 100) ** 1.6; // gentler at the low end

  function applyGate() {
    if (!gate) return;
    const open = !a.onlyRunning || timerRunning;
    gate.gain.setTargetAtTime(open ? 1 : 0, ctx.currentTime, 0.25);
  }
  window.addEventListener("timer-state", (e) => { timerRunning = !!e.detail?.running; applyGate(); renderBtn(); });

  // Browsers only allow sound after a click or key press, so saved sounds resume on the first one.
  const anyOn = () => SOUNDS.some((s) => a.on[s.id]);
  function resumeSaved() {
    document.removeEventListener("pointerdown", resumeSaved, true);
    document.removeEventListener("keydown", resumeSaved, true);
    if (!anyOn()) return;
    for (const s of SOUNDS) if (a.on[s.id]) startSound(s.id);
    applyGate(); render();
  }
  document.addEventListener("pointerdown", resumeSaved, true);
  document.addEventListener("keydown", resumeSaved, true);

  // ---------- Mixer UI ----------
  const btn = $("#ambient-btn");
  const box = document.createElement("div");
  box.className = "mixer"; box.id = "mixer"; box.hidden = true;
  box.innerHTML = `<header><b>Ambient sounds</b><button class="mix-stop" type="button">Stop all</button></header>
    <div class="mix-rows"></div>
    <footer>
      <label class="mix-row master"><span class="mix-name">Master</span><input type="range" min="0" max="100" class="mix-master" /></label>
      <label class="mix-check"><input type="checkbox" class="mix-only" /> Play only while the timer runs</label>
    </footer>`;
  document.body.appendChild(box);
  const rows = $(".mix-rows", box);
  for (const s of SOUNDS) {
    const row = document.createElement("div");
    row.className = "mix-row"; row.dataset.id = s.id;
    row.innerHTML = `<button type="button" class="mix-toggle" title="Play ${s.name}">${icon(s.icon)}<span class="mix-name">${s.name}</span></button>
      <input type="range" min="0" max="100" aria-label="${s.name} volume" />`;
    const tg = $(".mix-toggle", row), rg = $("input", row);
    rg.value = a.vol[s.id];
    tg.onclick = () => { a.on[s.id] = !a.on[s.id]; save(); a.on[s.id] ? startSound(s.id) : stopSound(s.id); applyGate(); render(); };
    rg.oninput = () => {
      a.vol[s.id] = +rg.value; save();
      if (!a.on[s.id] && a.vol[s.id] > 0) { a.on[s.id] = true; startSound(s.id); applyGate(); render(); }
      if (live[s.id]) live[s.id].vol.gain.setTargetAtTime(volFor(s.id), ctx.currentTime, 0.05);
    };
    rows.appendChild(row);
  }
  $(".mix-stop", box).onclick = () => { for (const s of SOUNDS) { a.on[s.id] = false; stopSound(s.id); } save(); render(); };
  const mm = $(".mix-master", box);
  mm.value = a.master;
  mm.oninput = () => { a.master = +mm.value; save(); if (master) master.gain.setTargetAtTime(a.master / 100, ctx.currentTime, 0.05); };
  const only = $(".mix-only", box);
  only.checked = a.onlyRunning;
  only.onchange = () => { a.onlyRunning = only.checked; save(); applyGate(); renderBtn(); };

  function renderBtn() {
    const playing = Object.keys(live).length > 0;
    btn.classList.toggle("active", playing);
    btn.classList.toggle("waiting", playing && a.onlyRunning && !timerRunning);
  }
  function render() {
    for (const row of rows.children) row.classList.toggle("on", !!a.on[row.dataset.id]);
    renderBtn();
  }
  function place() {
    const r = btn.getBoundingClientRect();
    box.style.top = r.bottom + 8 + "px";
    box.style.maxHeight = `calc(100dvh - ${Math.round(r.bottom + 16)}px)`; // short screens: the list scrolls instead of running off the bottom
    if (innerWidth < 600) { box.style.left = "8px"; box.style.right = "8px"; box.style.width = "auto"; return; }
    box.style.left = ""; box.style.width = "";
    box.style.right = Math.max(8, innerWidth - r.right) + "px";
  }
  const toggle = () => { box.hidden = !box.hidden; if (!box.hidden) place(); btn.classList.toggle("open", !box.hidden); };
  btn.onclick = (e) => { e.stopPropagation(); toggle(); };
  window.addEventListener("toggle-ambient", toggle);
  window.addEventListener("close-overlays", () => { box.hidden = true; btn.classList.remove("open"); });
  document.addEventListener("pointerdown", (e) => { if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) { box.hidden = true; btn.classList.remove("open"); } });
  addEventListener("resize", () => { if (!box.hidden) place(); });
  render();
})();
