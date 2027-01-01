/* Focus Timer — vanilla JS, no build step. Everything is saved in localStorage. */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const STORE_KEY = "focus-timer:v1";

  // ---------- Presets ----------
  // "Calm" presets are the ones offered. "Vivid" (the original brighter ones) and "Retired" (near twins of a Calm one) only show for whoever still uses them.
  const THEMES = {
    graphite: { group: "Calm", name: "Graphite", accent: "#e6e2da", text: "#f2f0ec", bg1: "#141414", bg2: "#2b2a28", font: "Geist" },
    fjord:    { group: "Calm", name: "Fjord",    accent: "#9bbbcd", text: "#e6e9ea", bg1: "#15191d", bg2: "#2e3841", font: "Geist" },
    moss:     { group: "Calm", name: "Moss",     accent: "#a9b78d", text: "#e8ebdf", bg1: "#141813", bg2: "#2d3627", font: "Geist" },
    clay:     { group: "Calm", name: "Clay",     accent: "#d6a679", text: "#f0e6da", bg1: "#1b1613", bg2: "#3d2c22", font: "Geist" },
    tide:     { group: "Calm", name: "Tide",     accent: "#86c1b6", text: "#e2efec", bg1: "#0e191b", bg2: "#1f3b3d", font: "Geist" },
    rosewood: { group: "Calm", name: "Rosewood", accent: "#dca3a6", text: "#f2e5e5", bg1: "#1a1415", bg2: "#3b2629", font: "Plus Jakarta Sans" },
    sakura:   { group: "Calm", name: "Sakura",   accent: "#ff8fab", text: "#fff2f5", bg1: "#2a1222", bg2: "#5c2a4a", font: "Plus Jakarta Sans" },
    ink:      { group: "Calm", name: "Ink",      accent: "#a8b9d9", text: "#dfe5ee", bg1: "#0f1217", bg2: "#1e2533", font: "JetBrains Mono" },
    ember:    { group: "Retired", name: "Ember",    accent: "#e2a06a", text: "#f3ece4", bg1: "#151110", bg2: "#40291d", font: "Geist" },
    dune:     { group: "Calm", name: "Dune",     accent: "#a8622a", text: "#38291b", bg1: "#f5ead8", bg2: "#e8cfab", font: "Geist" },
    paper:    { group: "Retired", name: "Paper",    accent: "#56708c", text: "#2a2c2f", bg1: "#f3f1ec", bg2: "#e2ded6", font: "Manrope" },
    sage:     { group: "Retired", name: "Sage",     accent: "#5f7458", text: "#26301f", bg1: "#e8ece0", bg2: "#ccd5c0", font: "Manrope" },
    dusk:     { group: "Vivid", name: "Dusk",     accent: "#f4a261", text: "#ffffff", bg1: "#1d2b53", bg2: "#7e2553", font: "Geist" },
    forest:   { group: "Vivid", name: "Forest",   accent: "#a7c957", text: "#f2f7ee", bg1: "#0b2e1f", bg2: "#386641", font: "Geist" },
    ocean:    { group: "Vivid", name: "Ocean",    accent: "#7ad3ff", text: "#ffffff", bg1: "#03045e", bg2: "#0096c7", font: "Geist" },
    mono:     { group: "Vivid", name: "Mono",     accent: "#ffffff", text: "#ffffff", bg1: "#0d0d0d", bg2: "#3a3a3a", font: "JetBrains Mono" },
    sunrise:  { group: "Vivid", name: "Sunrise",  accent: "#ffd166", text: "#2b2118", bg1: "#ffb4a2", bg2: "#ffe5b4", font: "Plus Jakarta Sans" },
    synth:    { group: "Vivid", name: "Synth",    accent: "#ff4ecd", text: "#e8f7ff", bg1: "#12002b", bg2: "#2d00f7", font: "JetBrains Mono" },
    matcha:   { group: "Vivid", name: "Matcha",   accent: "#606c38", text: "#283618", bg1: "#dde5b6", bg2: "#fefae0", font: "Geist" },
    midnight: { group: "Vivid", name: "Midnight", accent: "#9d8cff", text: "#e6e6ff", bg1: "#0a0a1a", bg2: "#1f1b4d", font: "Geist" },
  };

  // Hand-tuned counterpart for every preset: the light version of dark themes and the dark
  // version of light ones. Same hue family, softer contrast, never a straight inversion.
  const ALT = {
    graphite: { accent: "#3a3936", text: "#1e1d1b", bg1: "#f4f3f0", bg2: "#e2e0da" },
    fjord:    { accent: "#4a7084", text: "#222b30", bg1: "#f0f2f1", bg2: "#d9dfe1" },
    moss:     { accent: "#5b6b3e", text: "#23291b", bg1: "#f0f2ea", bg2: "#dbe1cf" },
    clay:     { accent: "#9a5f33", text: "#33261c", bg1: "#f7f1ea", bg2: "#e9dccd" },
    tide:     { accent: "#2f7468", text: "#16302c", bg1: "#edf5f3", bg2: "#d3e6e2" },
    rosewood: { accent: "#9b4f56", text: "#3a2326", bg1: "#f8eff0", bg2: "#ead7d9" },
    ink:      { accent: "#3e5683", text: "#1a2233", bg1: "#eff1f6", bg2: "#d9dfeb" },
    ember:    { accent: "#a65a24", text: "#33241a", bg1: "#f8f0e8", bg2: "#ecd8c6" },
    dune:     { accent: "#e3a65c", text: "#f3e9d8", bg1: "#17110a", bg2: "#4a3318" },
    paper:    { accent: "#9fb5cc", text: "#e9e7e2", bg1: "#16171a", bg2: "#2a2c31" },
    sage:     { accent: "#a8bd9c", text: "#e4eadc", bg1: "#131711", bg2: "#2a3324" },
    dusk:     { accent: "#c8642a", text: "#2a2140", bg1: "#f6e9f0", bg2: "#e3e6f7" },
    forest:   { accent: "#3f7d2c", text: "#15301f", bg1: "#eef6e6", bg2: "#d4e8c6" },
    ocean:    { accent: "#0a6fa3", text: "#0a2540", bg1: "#eaf6fc", bg2: "#cfe8f7" },
    sakura:   { accent: "#c2456b", text: "#3d1a2b", bg1: "#fff1f4", bg2: "#f6d3df" },
    mono:     { accent: "#111111", text: "#111111", bg1: "#f5f5f5", bg2: "#dedede" },
    sunrise:  { accent: "#ffbf5e", text: "#fff1e0", bg1: "#2b1712", bg2: "#5a2f22" },
    synth:    { accent: "#c2189a", text: "#1d0b3d", bg1: "#f5ecff", bg2: "#e0dcff" },
    matcha:   { accent: "#b5c46e", text: "#eef2dc", bg1: "#141a0e", bg2: "#2d3a1c" },
    midnight: { accent: "#5a49d6", text: "#1c1a3d", bg1: "#f0effc", bg2: "#dcdaf6" },
  };

  const CLOCK_STYLES = [
    { id: "digital", name: "Digital", pv: "25:00" },
    { id: "minimal", name: "Minimal", pv: "<span style='font-weight:300'>25:00</span>" },
    { id: "bold",    name: "Bold",    pv: "<b style='font-weight:800'>25:00</b>" },
    { id: "outline", name: "Outline", pv: "<span style='color:transparent;-webkit-text-stroke:1px currentColor;font-weight:800'>25</span>" },
    { id: "mono",    name: "Mono",    pv: "<span style='font-family:JetBrains Mono,monospace'>25:00</span>" },
    { id: "glow",    name: "Glow",    pv: "<span style='color:var(--accent);text-shadow:0 0 8px var(--accent)'>25:00</span>" },
    { id: "card",    name: "Flip cards", pv: "<span class='pv-cards'><i>2</i><i>5</i></span>" },
    { id: "ring",    name: "Ring",    pv: icon("ring") },
    { id: "analog",  name: "Analog",  pv: icon("clock") },
    { id: "words",   name: "Words",   pv: "<span style='font-family:Manrope,sans-serif;font-weight:300;font-size:15px'>twenty</span>" },
  ];

  const DEFAULT_SCENES = [
    // Guess: a long-running lofi live stream. Remove it if it ever stops working.
    { type: "youtube", id: "jfKfPfyJRdk", title: "Lofi beats (live)" },
  ];

  // ---------- Live gradients ----------
  // Slowly melting mesh backgrounds. Each one also sets the UI colors so everything matches.
  // base = the deep color underneath, blobs = five soft color fields that drift, accent/text = UI.
  const LIVE = {
    aurora:  { name: "Aurora",        base: "#04131a", blobs: ["#17c3a0", "#1f6fe0", "#0fb5c9", "#e3b341", "#0d6b52"], accent: "#f0cc62", text: "#eef7f4" },
    melt:    { name: "Melt",          base: "#1a0414", blobs: ["#ff2e63", "#b5179e", "#6a0dad", "#ff6a3d", "#f72585"], accent: "#ff9dbb", text: "#fff1f6" },
    lagoon:  { name: "Lagoon",        base: "#031420", blobs: ["#00b4d8", "#48cae4", "#0062a8", "#90e0ef", "#2ec4b6"], accent: "#93e6f2", text: "#eefbff" },
    ember:   { name: "Ember",         base: "#170704", blobs: ["#ff5e1a", "#ff9f1c", "#c1121f", "#ffbf69", "#7a1f0b"], accent: "#ffb36b", text: "#fff4ea" },
    nebula:  { name: "Nebula",        base: "#0a0620", blobs: ["#6a1fb0", "#3a0ca3", "#f72585", "#4cc9f0", "#7b2cbf"], accent: "#c9b0ff", text: "#f3eeff" },
    citrus:  { name: "Citrus",        base: "#0e1405", blobs: ["#b8d400", "#ffc300", "#2fcf7a", "#ff8c00", "#6fa81e"], accent: "#e6f06a", text: "#f8fbe8" },
    bloom:   { name: "Midnight bloom", base: "#0b0a1f", blobs: ["#ff7eb6", "#7f5af0", "#2cb1bc", "#ffb3c6", "#3b1f7a"], accent: "#ffa8cb", text: "#f7f2ff" },
    rose:    { name: "Rose",          base: "#1d0c10", blobs: ["#f08aad", "#d9777e", "#a0607a", "#ffc2a1", "#8e44c9"], accent: "#f7b9c8", text: "#fff2f4" },
    mist:    { name: "Forest mist",   base: "#05120b", blobs: ["#2d6a4f", "#52b788", "#95d5b2", "#1b4332", "#c5b358"], accent: "#a8e6c0", text: "#eef8f1" },
    sunset:  { name: "Sunset",        base: "#1a0a1e", blobs: ["#ff6b6b", "#ffa94d", "#b44dff", "#ff4d8d", "#ffd166"], accent: "#ffc078", text: "#fff5ec" },
    glacier: { name: "Glacier",       base: "#07121e", blobs: ["#8fd0d3", "#3f78a0", "#d8f3f5", "#5fa8d3", "#1d3557"], accent: "#c7e8f5", text: "#f0f9ff" },
    peach:   { name: "Peach",         base: "#1c0f0a", blobs: ["#ffa48f", "#e5898d", "#ffcdb2", "#f4845f", "#6d597a"], accent: "#ffc4ae", text: "#fff5f0" },
  };
  // Light mode versions are derived: pastel fields over a pale base, deep text in the same hue.
  function liveLook(key, mode) {
    const L = LIVE[key];
    if (mode !== "light") return { base: L.base, blobs: L.blobs, ui: { accent: L.accent, text: L.text, bg1: L.base, bg2: shade(L.blobs[0], .2, .6) } };
    const blobs = L.blobs.map((c) => shade(c, .74, .85));
    return { base: shade(L.blobs[0], .95, .5), blobs, ui: { accent: shade(L.accent, .36, .7), text: shade(L.accent, .15, .35), bg1: shade(L.blobs[0], .95, .5), bg2: shade(L.blobs[1], .86, .6) } };
  }

  const DEFAULTS = {
    theme: { preset: "graphite", accent: THEMES.graphite.accent, text: THEMES.graphite.text, bg1: THEMES.graphite.bg1, bg2: THEMES.graphite.bg2, font: THEMES.graphite.font, blur: 14 },
    clock: { style: "digital", size: 100, seconds: true, progress: true, font: "", weight: "", color: "", colorCustom: "#ffffff", spacing: 0, live: false, tz: "", h24: null,
      bar: { style: "line", position: "under", thickness: 4, width: 100, color: "accent", custom: "#ffffff", track: 20, direction: "fill" } },
    bg: { type: "gradient", id: "", url: "", dim: 35, volume: 40, muted: true, live: "aurora", liveDim: 12, liveSpeed: 1 },
    scenes: DEFAULT_SCENES,
    durations: { focus: 25, short: 5, long: 15, interval: 4 },
    behavior: { autoStart: false, chime: true, notify: false, strict: false, strictNudge: true, sound: "chime", volume: 70, warn: false, title: true, countUp: false },
    timer: { mode: "focus", remaining: null, endAt: null, completed: 0 },
    task: "",
    taskTodo: "",   // id of the linked to-do, if the task came from the list
    habit: { id: "", name: "", task: "", todo: "" }, // the habit being timed, and the task to go back to after it
  };

  // ---------- State ----------
  const clone = (o) => JSON.parse(JSON.stringify(o));
  // Saved settings over the defaults, with anything impossible put right
  function readState(raw) {
    const s = store.like(DEFAULTS, raw);
    const range = (o, k, lo, hi, def) => { o[k] = o[k] >= lo && o[k] <= hi ? Math.round(o[k]) : def; };
    range(s.durations, "focus", 1, 240, 25); range(s.durations, "short", 1, 120, 5); range(s.durations, "long", 1, 120, 15); range(s.durations, "interval", 2, 10, 4);
    for (const k of ["accent", "text", "bg1", "bg2"]) if (!/^#[0-9a-f]{6}$/i.test(s.theme[k])) s.theme[k] = DEFAULTS.theme[k];
    s.scenes = s.scenes.filter((x) => store.isObj(x) && ((x.type === "youtube" && typeof x.id === "string") || (x.type === "image" && typeof x.url === "string")));
    const t = s.timer;
    if (!["focus", "short", "long"].includes(t.mode)) Object.assign(t, { mode: "focus", remaining: null, endAt: null });
    if (!(t.remaining > 0)) t.remaining = null;
    if (!(t.endAt > 0)) t.endAt = null;
    if (t.up !== true) delete t.up;
    if (!(typeof t.stopped === "number" && t.stopped > 0 && t.stopped < 8e15)) delete t.stopped;
    return s;
  }
  // Fonts that were dropped, and what replaces them (saved state, old theme links, My themes)
  const FONT_MAP = { "Space Grotesk": "Geist", "Playfair Display": "Manrope", "Bebas Neue": "JetBrains Mono" };
  const fixFont = (f) => FONT_MAP[f] || f;
  // Fonts: only download the ones on screen (UI, theme, clock, quote); all of them once Settings opens for the previews
  const FONT_SPECS = { "Inter": "Inter:wght@100..900", "JetBrains Mono": "JetBrains+Mono:wght@100..800", "Geist": "Geist:wght@100..900", "Geist Mono": "Geist+Mono:wght@100..900",
    "Manrope": "Manrope:wght@200..800", "Plus Jakarta Sans": "Plus+Jakarta+Sans:wght@200..800", "IBM Plex Mono": "IBM+Plex+Mono:wght@300;400;500;600;700" };
  const fontsLoaded = new Set();
  function loadFonts(names) {
    const add = [...new Set(names.map((n) => String(n || "").split(",")[0].replace(/["']/g, "").trim()))].filter((n) => FONT_SPECS[n] && !fontsLoaded.has(n));
    if (!add.length) return;
    add.forEach((n) => fontsLoaded.add(n));
    document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href: `https://fonts.googleapis.com/css2?${add.map((n) => "family=" + FONT_SPECS[n]).join("&")}&display=swap` }));
  }
  function syncFonts() {
    const k = state.clock || {}, q = document.querySelector(".quote");
    loadFonts(["Geist", fixFont(state.theme?.font), k.font, k.style === "mono" ? "JetBrains Mono" : "", k.style === "words" ? "Manrope" : "", q && q.classList.contains("quote-mono") ? "JetBrains Mono" : ""]);
  }
  window.syncFonts = () => syncFonts();
  // Font lists: every name is written in its own font, and so is the closed box
  function showFonts() {
    for (const sel of [$("#c-font"), $("#clock-font")]) {
      for (const o of sel.options) o.style.fontFamily = `"${o.value || state.theme.font}", Geist, sans-serif`;
      sel.style.fontFamily = sel.selectedOptions[0]?.style.fontFamily || "";
    }
  }
  // Fetch them as the mouse gets there, so the names don't change shape after the list opens
  for (const id of ["#c-font", "#clock-font"]) for (const ev of ["pointerenter", "focus"]) $(id).addEventListener(ev, () => { loadFonts(Object.keys(FONT_SPECS)); Object.keys(FONT_SPECS).forEach((n) => document.fonts?.load(`14px "${n}"`).catch(() => {})); }, { once: true });
  let state;
  const FRESH = !localStorage.getItem(STORE_KEY); // first visit on this browser
  // someone brand new gets the quick setup (welcome.js), not someone who only reset their settings or opened a theme link
  const NEWCOMER = FRESH && !location.hash && !Object.keys(localStorage).some((k) => k.startsWith("focus-timer:"));
  state = readState(store.read(STORE_KEY) || {});
  // Geist is the default font now: move a saved Inter theme over once
  if (!state.geistDefault) { if (state.theme.font === "Inter") state.theme.font = "Geist"; state.geistDefault = true; }
  // Sakura was a moving background for a short while (v155): whoever picked it gets the still theme
  if (state.bg.live === "sakura") {
    if (state.bg.type === "live") { state.bg.type = "gradient"; const { group, name, ...look } = THEMES.sakura; Object.assign(state.theme, look, state.theme.mode === "light" ? ALT.sakura : {}, { preset: "sakura" }); }
    state.bg.live = "aurora";
  }
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));
  state.theme.font = fixFont(state.theme.font); state.clock.font = fixFont(state.clock.font);

  // ---------- Helpers ----------
  const pad = (n) => String(n).padStart(2, "0");
  let toastTimer;
  window.toast = (m, action) => toast(m, action);
  function toast(msg, action) { // action: { label, run } adds a button and keeps the message up longer
    const t = $("#toast"), hide = () => t.classList.remove("show", "act");
    t.textContent = msg; t.classList.add("show"); t.classList.toggle("act", !!action);
    if (action) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = action.label; b.onclick = () => { clearTimeout(toastTimer); hide(); action.run(); };
      t.append(b);
    }
    clearTimeout(toastTimer); toastTimer = setTimeout(hide, action ? 7000 : 2200);
  }
  const b64encode = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const b64decode = (str) => JSON.parse(decodeURIComponent(escape(atob(str.replace(/-/g, "+").replace(/_/g, "/")))));
  const isHex = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);

  function parseYouTube(input) {
    if (!input) return null;
    const s = input.trim();
    if (/^[\w-]{11}$/.test(s) && /[A-Z0-9]/.test(s)) return { id: s, start: 0 }; // a bare video id, not a word like "hello-world"
    let u;
    try { u = new URL(s.startsWith("http") ? s : "https://" + s); } catch { return null; }
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, "");
    let id = null;
    if (host === "youtu.be") id = u.pathname.slice(1, 12);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.searchParams.get("v")) id = u.searchParams.get("v");
      else {
        const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/);
        if (m) id = m[2];
      }
    }
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    const t = u.searchParams.get("t") || u.searchParams.get("start") || "0";
    let start = 0;
    const hms = t.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/);
    if (hms) start = (+hms[1] || 0) * 3600 + (+hms[2] || 0) * 60 + (+hms[3] || 0);
    return { id, start };
  }

  // ---------- Theme ----------
  function lum(hex) {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  const isLight = (hex) => lum(hex) > 0.4;
  function mixHex(a, b) {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    const m = (sh) => Math.round((((x >> sh) & 255) + ((y >> sh) & 255)) / 2);
    return "#" + [16, 8, 0].map((sh) => m(sh).toString(16).padStart(2, "0")).join("");
  }
  // ---------- Light / dark ----------
  const nativeMode = (t) => (isLight(mixHex(t.bg1, t.bg2)) ? "light" : "dark");
  function variant(key, mode) {
    const t = THEMES[key];
    const base = { accent: t.accent, text: t.text, bg1: t.bg1, bg2: t.bg2 };
    return nativeMode(t) === mode ? base : ALT[key] || base;
  }
  // custom colors: flip lightness, keep hue and saturation
  function hexToHsl(hex) {
    const n = parseInt(hex.slice(1), 16); let r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    return [h, s, l];
  }
  function hslToHex(h, s, l) {
    const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return "#" + [0, 8, 4].map((n) => f(n).toString(16).padStart(2, "0")).join("");
  }
  function shade(hex, l, sMax = 1) { const [h, s0] = hexToHsl(hex); return hslToHex(h, Math.min(s0, sMax), l); }
  function flipCustom(t, mode) {
    const set = (hex, l, sMax = 1) => { const [h, s] = hexToHsl(hex); return hslToHex(h, Math.min(s, sMax), l); };
    const [, , al] = hexToHsl(t.accent);
    return mode === "light"
      ? { bg1: set(t.bg1, .95, .35), bg2: set(t.bg2, .87, .35), text: set(t.text, .14, .3), accent: set(t.accent, Math.min(al, .42)) }
      : { bg1: set(t.bg1, .08, .3), bg2: set(t.bg2, .19, .35), text: set(t.text, .93, .25), accent: set(t.accent, Math.max(al, .68)) };
  }
  function setMode2(mode) {
    const t = state.theme;
    t.mode = mode;
    const lk = /^live-/.test(t.preset || "") && LIVE[t.preset.slice(5)] ? t.preset.slice(5) : "";
    const colors = lk ? liveLook(lk, mode).ui : THEMES[t.preset] ? variant(t.preset, mode) : nativeMode(t) === mode ? {} : flipCustom(t, mode);
    Object.assign(t, colors);
    save(); applyTheme(); renderPresets(); renderClock();
    if (state.bg.type === "live") applyBackground();
  }
  // Fjord took in Paper and Dune took in Ember (v166): whoever has one of the two on gets its new colors
  if (["fjord", "dune"].includes(state.theme.preset)) Object.assign(state.theme, variant(state.theme.preset, state.theme.mode || nativeMode(state.theme)));
  window.addEventListener("toggle-light", () => setMode2(nativeMode(state.theme) === "light" ? "dark" : "light"));

  const root = document.documentElement;
  window.addEventListener("overlay-change", () => { if (!document.body.classList.contains("overlay-open")) renderClock(); });
  function syncThemeColor() { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = state.theme.bg1 || "#141414"; }
  // button shape, remembered per theme (each preset, live gradient and your own colors can have its own)
  const SHAPES = ["pill", "squircle", "ink"];
  const themeKey = () => state.theme.preset || "custom";
  // one button shape for every theme (it used to be saved per theme): keep whatever the current theme showed
  if (!SHAPES.includes(state.shape)) {
    const old = (state.shapes || {})[themeKey()];
    state.shape = SHAPES.includes(old) ? old : SHAPES.includes(state.shapeDefault) ? state.shapeDefault : FRESH ? "ink" : "pill";
    save();
  }
  const shapeNow = () => state.shape;
  function setShape(v) {
    if (!SHAPES.includes(v)) return;
    state.shape = v; save(); applyTheme();
  }
  let favTimer = 0;
  function applyTheme() {
    setTimeout(syncThemeColor); setTimeout(syncFonts);
    const t = state.theme;
    root.style.setProperty("--accent", t.accent);
    root.style.setProperty("--on-accent", isLight(t.accent) ? "#111" : "#fff");
    root.style.setProperty("--on-text", isLight(t.text) ? "#111" : "#fff");
    document.body.classList.toggle("light", isLight(t.text) === false && isLight(mixHex(t.bg1, t.bg2)));
    root.style.setProperty("--text", t.text);
    root.style.setProperty("--bg1", t.bg1);
    root.style.setProperty("--bg2", t.bg2);
    root.style.setProperty("--font", `"${t.font}"`);
    root.style.setProperty("--blur", t.blur + "px");
    root.style.setProperty("--dim", dimFor());
    root.style.setProperty("--clock-scale", state.clock.size / 100);
    const shp = shapeNow();
    document.body.dataset.shape = shp;
    $$("#shape-pick [data-shape]").forEach((b) => { b.classList.toggle("active", b.dataset.shape === shp); b.setAttribute("aria-pressed", b.dataset.shape === shp); });
    $("#c-accent").value = t.accent; $("#c-text").value = t.text;
    $("#c-bg1").value = t.bg1; $("#c-bg2").value = t.bg2;
    $("#c-font").value = t.font; showFonts(); $("#c-blur").value = t.blur;
    requestAnimationFrame(() => placePill());
    $$(".preset").forEach((p) => p.classList.toggle("active", p.dataset.preset === t.preset));
    markLib();
    clearTimeout(favTimer);
    if (builtStyle) favTimer = setTimeout(() => drawFavicon(isRunning() ? progress() : null, isRunning()), 60);
    const lightNow = nativeMode(t) === "light";
    const mb = $("#mode-btn");
    if (mb) { mb.innerHTML = icon(lightNow ? "moon" : "sun"); mb.title = lightNow ? "Dark mode (L)" : "Light mode (L)"; }
  }

  function setStill(key) {
    const m = state.theme.mode || nativeMode(state.theme);
    state.theme = { ...state.theme, font: THEMES[key].font, ...variant(key, m), preset: key, mode: m };
    if (state.bg.type === "live") state.bg.type = "gradient"; // live gradients bring their own colors
    save(); applyTheme(); applyBackground(); renderClock();
  }
  function renderPresets() {
    const grid = $("#theme-presets");
    grid.innerHTML = "";
    const mode = state.theme.mode || nativeMode(state.theme);
    for (const [key, t0] of Object.entries(THEMES)) {
      if (t0.group !== "Calm" && state.theme.preset !== key) continue;
      const t = { ...t0, ...variant(key, mode) };
      const b = document.createElement("button");
      b.className = "preset"; b.dataset.preset = key;
      b.style.background = `linear-gradient(135deg, ${t.bg1}, ${t.bg2})`;
      b.style.setProperty("--sw", t.accent);
      b.style.color = t.text; b.style.fontFamily = `"${t.font}", sans-serif`;
      b.textContent = t.name;
      b.onclick = () => setStill(key);
      grid.appendChild(b);
    }
  }

  function bindThemeInputs() {
    const map = { "c-accent": "accent", "c-text": "text", "c-bg1": "bg1", "c-bg2": "bg2", "c-font": "font" };
    for (const [id, key] of Object.entries(map)) {
      $("#" + id).addEventListener("input", (e) => { state.theme[key] = e.target.value; state.theme.preset = "custom"; save(); applyTheme(); });
    }
    $("#c-blur").addEventListener("input", (e) => { state.theme.blur = +e.target.value; save(); applyTheme(); });
    $("#shape-pick").addEventListener("click", (e) => { const b = e.target.closest("[data-shape]"); if (b) setShape(b.dataset.shape); });
  }

  // ---------- Share / import ----------
  function themePayload() {
    return {
      v: 1,
      theme: { accent: state.theme.accent, text: state.theme.text, bg1: state.theme.bg1, bg2: state.theme.bg2, font: state.theme.font, blur: state.theme.blur },
      clock: { style: state.clock.style, size: state.clock.size, progress: state.clock.progress, bar: state.clock.bar, font: state.clock.font, weight: state.clock.weight, color: state.clock.color, colorCustom: state.clock.colorCustom, spacing: state.clock.spacing },
      bg: state.bg.type === "gradient" ? { type: "gradient" } : state.bg.type === "live" ? { type: "live", live: state.bg.live, dim: state.bg.liveDim } : { type: state.bg.type, id: state.bg.id, url: state.bg.url, start: state.bg.start || 0, dim: state.bg.dim },
    };
  }
  const linkFor = (payload) => location.origin + location.pathname + "#theme=" + b64encode(payload);
  function themeLink() {
    const p = themePayload();
    const mine = lib.find((x) => samePayload(x.p, p));
    if (mine) p.name = mine.name;
    return linkFor(p);
  }

  function importPayload(p) {
    if (!p || typeof p !== "object") throw new Error("bad");
    if (p.theme && p.theme.font) p.theme.font = fixFont(p.theme.font);
    if (p.clock && p.clock.font) p.clock.font = fixFont(p.clock.font);
    if (p.theme) {
      const t = {};
      for (const k of ["accent", "text", "bg1", "bg2"]) if (isHex(p.theme[k])) t[k] = p.theme[k];
      if (typeof p.theme.font === "string" && $(`#c-font option[value="${CSS.escape(p.theme.font)}"]`)) t.font = p.theme.font;
      if (Number.isFinite(p.theme.blur)) t.blur = Math.max(0, Math.min(30, p.theme.blur));
      state.theme = { ...state.theme, ...t, preset: "custom" };
    }
    if (p.clock) {
      if (CLOCK_STYLES.some((c) => c.id === p.clock.style)) state.clock.style = p.clock.style;
      if (Number.isFinite(p.clock.size)) state.clock.size = Math.max(50, Math.min(160, p.clock.size));
      if (typeof p.clock.progress === "boolean") state.clock.progress = p.clock.progress;
      if (p.clock.font === "" || $(`#clock-font option[value="${CSS.escape(String(p.clock.font || ""))}"]`)) state.clock.font = p.clock.font || "";
      if (["", "300", "400", "600", "800"].includes(String(p.clock.weight ?? ""))) state.clock.weight = String(p.clock.weight ?? "");
      if (["", "accent", "custom"].includes(p.clock.color ?? "")) state.clock.color = p.clock.color ?? "";
      if (isHex(p.clock.colorCustom)) state.clock.colorCustom = p.clock.colorCustom;
      if (Number.isFinite(p.clock.spacing)) state.clock.spacing = Math.max(-8, Math.min(20, p.clock.spacing));
      if (p.clock.bar && typeof p.clock.bar === "object") state.clock.bar = sanitizeBar({ ...state.clock.bar, ...p.clock.bar });
    }
    if (p.bg) {
      if (p.bg.type === "youtube" && /^[\w-]{11}$/.test(p.bg.id || "")) setYouTube(p.bg.id, Math.max(0, +p.bg.start || 0), null, false);
      else if (p.bg.type === "image" && /^https?:\/\//.test(p.bg.url || "")) setImage(p.bg.url, false);
      else if (p.bg.type === "gradient") { state.bg.type = "gradient"; }
      else if (p.bg.type === "live" && LIVE[p.bg.live]) { state.bg.type = "live"; state.bg.live = p.bg.live; }
      if (Number.isFinite(p.bg.dim)) state.bg[p.bg.type === "live" ? "liveDim" : "dim"] = Math.max(0, Math.min(85, p.bg.dim));
    }
    save(); applyAll();
  }

  function importFromText(text) {
    const s = (text || "").trim();
    if (!s) return "Paste a link first.";
    const m = s.match(/#theme=([\w-]+)/) || (/^[\w-]{20,}$/.test(s) ? [null, s] : null);
    if (m) {
      try {
        const p = b64decode(m[1]); importPayload(p);
        const n = lib.length, e = addToLibrary(p);
        return lib.length > n ? `ok:Theme imported and saved to My themes as "${e.name}".` : `ok:Theme applied. It's already in My themes as "${e.name}".`;
      }
      catch { return "That theme link looks broken."; }
    }
    const yt = parseYouTube(s);
    if (yt) { setYouTube(yt.id, yt.start); return "ok:YouTube scene added and set as background."; }
    return "Couldn't read that. Paste a theme link from this app or a YouTube link.";
  }


  // ---------- My themes (saved library) ----------
  // Saved looks live in their own key so they survive "reset all" of the main state
  // and ride along in the full backup (every focus-timer:* key).
  const LIB_KEY = "focus-timer:themes:v1";
  const loadLib = () => store.like([], store.read(LIB_KEY) ?? []).filter((x) => store.isObj(x) && typeof x.id === "string" && store.isObj(x.p));
  let lib = loadLib();
  store.onOtherTab(LIB_KEY, () => { lib = loadLib(); renderLibrary(); });
  const saveLib = () => localStorage.setItem(LIB_KEY, JSON.stringify(lib));
  function stripName(p) { const { name, ...rest } = p || {}; return rest; }
  function samePayload(a, b) { return JSON.stringify(stripName(a)) === JSON.stringify(stripName(b)); }
  // Highlight the saved theme that matches what's on screen (DOM only, safe to call any time).
  function markLib() {
    const key = JSON.stringify(stripName(themePayload()));
    $$(".my-theme").forEach((el) => el.classList.toggle("active", el.dataset.key === key));
  }
  const cleanName = (n) => String(n || "").replace(/\s+/g, " ").trim().slice(0, 40);
  function nextName(base) {
    let i = 1;
    while (lib.some((x) => x.name === `${base} ${i}`)) i++;
    return `${base} ${i}`;
  }
  // Add a payload (as stored in links); returns the existing entry if the same look is already saved.
  function addToLibrary(p, fallbackBase = "Imported theme") {
    // store what the app actually applied, so the tile matches what you see
    const applied = themePayload();
    const existing = lib.find((x) => samePayload(x.p, applied));
    if (existing) { renderLibrary(); return existing; }
    const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: cleanName(p && p.name) || nextName(fallbackBase), p: applied, at: Date.now() };
    lib.unshift(entry); saveLib(); renderLibrary();
    return entry;
  }

  let renamingId = null;
  function renderLibrary() {
    const grid = $("#my-themes");
    if (!grid) return;
    const cur = themePayload();
    grid.innerHTML = "";
    $("#my-themes-empty").hidden = lib.length > 0;
    for (const entry of lib) {
      const t = entry.p.theme || {};
      const tile = document.createElement("div");
      tile.className = "my-theme";
      tile.dataset.key = JSON.stringify(stripName(entry.p));
      tile.classList.toggle("active", samePayload(entry.p, cur));
      const b = document.createElement("button");
      b.className = "preset";
      b.style.background = `linear-gradient(135deg, ${isHex(t.bg1) ? t.bg1 : "#222"}, ${isHex(t.bg2) ? t.bg2 : "#444"})`;
      b.style.setProperty("--sw", isHex(t.accent) ? t.accent : "#fff");
      b.style.color = isHex(t.text) ? t.text : "#fff";
      if (typeof t.font === "string") b.style.fontFamily = `"${fixFont(t.font)}", sans-serif`;
      b.title = "Use this theme";
      if (renamingId === entry.id) {
        const inp = document.createElement("input");
        inp.className = "my-theme-name-input"; inp.value = entry.name; inp.maxLength = 40;
        inp.setAttribute("aria-label", "Theme name");
        const done = (keep) => {
          if (renamingId !== entry.id) return;
          renamingId = null;
          if (keep) { const n = cleanName(inp.value); if (n) { entry.name = n; saveLib(); } }
          renderLibrary();
        };
        inp.onkeydown = (e) => {
          e.stopPropagation();
          if (e.key === "Enter") done(true);
          else if (e.key === "Escape") done(false);
        };
        inp.onblur = () => done(true);
        inp.onclick = (e) => e.stopPropagation();
        b.appendChild(inp);
        requestAnimationFrame(() => { inp.focus(); inp.select(); });
      } else {
        const span = document.createElement("span"); span.className = "my-theme-name"; span.textContent = entry.name;
        b.appendChild(span);
      }
      b.onclick = () => {
        if (renamingId === entry.id) return;
        try { importPayload(entry.p); renderPresets(); renderLibrary(); }
        catch { toast("This saved theme couldn't be loaded"); }
      };
      const acts = document.createElement("div");
      acts.className = "my-theme-actions";
      const act = (ic, label, fn) => {
        const a = document.createElement("button");
        a.type = "button"; a.className = "my-theme-act"; a.title = label; a.setAttribute("aria-label", label);
        a.innerHTML = icon(ic);
        a.onclick = (e) => { e.stopPropagation(); fn(a); };
        acts.appendChild(a);
        return a;
      };
      act("edit", "Rename", () => { renamingId = entry.id; renderLibrary(); });
      act("link", "Copy theme link", async () => {
        const link = linkFor({ ...entry.p, name: entry.name });
        try { await navigator.clipboard.writeText(link); toast("Theme link copied"); }
        catch { $("#import-theme-input").value = link; toast("Copy the link from the box below"); }
      });
      act("trash", "Delete", (a) => {
        if (!a.classList.contains("confirm")) {
          a.classList.add("confirm"); a.title = "Click again to delete";
          tile.classList.add("confirming");
          setTimeout(() => { a.classList.remove("confirm"); tile.classList.remove("confirming"); a.title = "Delete"; }, 2500);
          return;
        }
        lib = lib.filter((x) => x.id !== entry.id); saveLib(); renderLibrary();
        toast(`Deleted "${entry.name}"`);
      });
      tile.append(b, acts);
      grid.appendChild(tile);
    }
  }
  function saveCurrentTheme() {
    const cur = themePayload();
    const existing = lib.find((x) => samePayload(x.p, cur));
    if (existing) { toast(`Already saved as "${existing.name}"`); return; }
    const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: nextName("My theme"), p: cur, at: Date.now() };
    lib.unshift(entry); saveLib();
    renamingId = entry.id; // let them name it straight away
    renderLibrary();
  }

  // ---------- Background ----------
  let ytPlayer = null, ytApiReady = false, ytPending = null;
  window.onYouTubeIframeAPIReady = () => { ytApiReady = true; if (ytPending) { const p = ytPending; ytPending = null; loadYT(p.id, p.start); } };
  function ensureYTApi() {
    if (document.getElementById("yt-api")) return;
    const s = document.createElement("script");
    s.id = "yt-api"; s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  }

  function loadYT(id, start = 0) {
    if (!ytApiReady) { ytPending = { id, start }; ensureYTApi(); return; }
    const host = $("#bg-video");
    if (ytPlayer && ytPlayer.loadVideoById) {
      ytPlayer.loadVideoById({ videoId: id, startSeconds: start });
      applyMute();
      return;
    }
    if (!$("#yt-player")) host.innerHTML = '<div id="yt-player"></div>';
    ytPlayer = new YT.Player("yt-player", {
      videoId: id,
      playerVars: { autoplay: 1, mute: 1, controls: 0, loop: 1, playlist: id, playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0, start, origin: location.origin },
      events: {
        onReady: (e) => { e.target.mute(); e.target.setVolume(state.bg.volume); applyMute(); e.target.playVideo(); setTimeout(() => host.classList.add("on"), 2500); },
        onStateChange: (e) => {
          if (e.data === YT.PlayerState.PLAYING) host.classList.add("on");
          if (e.data === YT.PlayerState.ENDED) { e.target.seekTo(state.bg.start || 0); e.target.playVideo(); }
        },
        onError: () => toast("That video can't be embedded. Try another one."),
      },
    });
  }

  function stopYT() {
    $("#bg-video").classList.remove("on");
    if (ytPlayer && ytPlayer.destroy) { ytPlayer.destroy(); }
    ytPlayer = null;
    $("#bg-video").innerHTML = '<div id="yt-player"></div>';
  }

  function applyMute() {
    if (!ytPlayer || !ytPlayer.mute) return;
    if (state.bg.muted) ytPlayer.mute(); else { ytPlayer.unMute(); ytPlayer.setVolume(state.bg.volume); }
    $("#sound-btn").innerHTML = icon(state.bg.muted ? "muted" : "sound");
  }

  // the New Year animation brings its own song: a background video with sound waits
  window.hushVideo = (on) => { if (on) ytPlayer?.mute?.(); else applyMute(); };

  function setYouTube(id, start = 0, title = null, apply = true) {
    state.bg = { ...state.bg, type: "youtube", id, start, url: "" };
    if (!state.scenes.some((s) => s.type === "youtube" && s.id === id)) {
      const scene = { type: "youtube", id, start, title: title || "YouTube video" };
      state.scenes.unshift(scene);
      fetchTitle(scene);
    }
    save();
    if (apply) applyBackground();
  }
  function setImage(url, apply = true) {
    state.bg = { ...state.bg, type: "image", url, id: "" };
    if (!state.scenes.some((s) => s.type === "image" && s.url === url)) state.scenes.unshift({ type: "image", url, title: "Image" });
    save();
    if (apply) applyBackground();
  }

  async function fetchTitle(scene) {
    try {
      const r = await fetch(`https://noembed.com/embed?url=${encodeURIComponent("https://www.youtube.com/watch?v=" + scene.id)}`);
      const j = await r.json();
      if (j.title) { scene.title = j.title; save(); renderScenes(); }
    } catch { /* title is optional */ }
  }

  let currentVideo = null;
  function applyBackground() {
    const img = $("#bg-image");
    const bg = state.bg;
    $("#sound-btn").hidden = bg.type !== "youtube";
    if (bg.type === "youtube" && bg.id) {
      img.classList.remove("on");
      if (currentVideo !== bg.id) { currentVideo = bg.id; loadYT(bg.id, bg.start || 0); }
    } else {
      if (currentVideo) { stopYT(); currentVideo = null; }
      if (bg.type === "image" && bg.url) { img.style.backgroundImage = `url("${bg.url.replace(/"/g, "%22")}")`; img.classList.add("on"); }
      else img.classList.remove("on");
    }
    renderLive();
    root.style.setProperty("--dim", dimFor());
    $("#bg-dim-range").value = bg.type === "live" ? bg.liveDim : bg.dim; $("#yt-volume").value = bg.volume;
    renderScenes(); renderLiveList();
  }
  function dimFor() { const b = state.bg; return b.type === "gradient" ? 0 : b.type === "live" ? b.liveDim / 100 : b.dim / 100; }

  const LIVE_SPOTS = [[18, 22, 78], [82, 18, 70], [70, 80, 84], [22, 84, 66], [50, 50, 58]]; // x%, y%, size vmax
  function liveLayers(look) {
    return look.blobs.map((c, i) => `<i style="--c:${c};--x:${LIVE_SPOTS[i][0]}%;--y:${LIVE_SPOTS[i][1]}%;--s:${LIVE_SPOTS[i][2]}vmax"></i>`).join("");
  }
  let liveShown = "";
  function renderLive() {
    setTimeout(startMotion);
    if (state.bg.type === "live" && !LIVE[state.bg.live]) state.bg.live = LIVE[String(state.bg.live).replace(/^w-/, "")] ? String(state.bg.live).replace(/^w-/, "") : "aurora"; // wave backgrounds were removed
    const el = $("#bg-live"), on = state.bg.type === "live" && LIVE[state.bg.live];
    document.body.classList.toggle("live-bg", !!on);
    el.classList.toggle("on", !!on);
    root.style.setProperty("--live-speed", state.bg.liveSpeed || 1);
    if (!on) return;
    const mode = nativeMode(state.theme), sig = state.bg.live + mode;
    if (sig === liveShown) return;
    liveShown = sig;
    const look = liveLook(state.bg.live, mode);
    el.style.setProperty("--live-base", look.base);
    motion.look = look; motion.light = mode === "light";
    if (!motion.cv) { motion.cv = document.createElement("canvas"); motion.cv.className = "live-canvas"; el.appendChild(motion.cv); motion.g = document.createElement("canvas"); }
    $(".live-swirl", el).innerHTML = "";
    drawLive();
    startMotion();
  }
  // ---- Background motion, driven from here instead of CSS ----
  // Same paths, timing curves and durations as the CSS keyframes, but the screen is only updated
  // 15 times a second (live gradient, on a canvas) and 4 times a second (the slow background zoom). Everything frosted
  // on top has to be re-blurred whenever the background moves, so this is most of the app's drawing work.
  const BLOB_KF = [ // seconds at speed 1, then [x vmax, y vmax, scaleX, scaleY] at 0%, 50%, 100%; played back and forth
    [26, [0, 0, 1, 1], [14, 9, 1.2, .9], [22, -6, .9, 1.15]],
    [31, [0, 0, 1, 1], [-18, 12, .85, 1.1], [-8, 24, 1.2, 1.2]],
    [23, [0, 0, 1.1, 1.1], [-12, -16, .9, 1.2], [10, -20, 1.25, .95]],
    [35, [0, 0, .95, .95], [20, -10, 1.15, .9], [6, -22, 1.05, 1.05]],
    [19, [0, 0, 1, 1], [10, 14, 1.3, 1], [-14, 6, .8, 1.1]],
  ];
  // CSS ease-in-out = cubic-bezier(.42, 0, .58, 1), solved exactly
  function easeInOut(x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bx = (t) => 3 * (1 - t) * (1 - t) * t * .42 + 3 * (1 - t) * t * t * .58 + t * t * t;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (bx(t) < x) lo = t; else hi = t; }
    return 3 * (1 - t) * t * t + t * t * t; // y control points are 0 and 1
  }
  const pingPong = (time, dur) => { let u = (time % (dur * 2)) / dur; return u > 1 ? 2 - u : u; };
  const motion = { t0: performance.now(), blobTimer: 0, zoomTimer: 0, reduce: matchMedia("(prefers-reduced-motion: reduce)").matches };
  document.body.classList.add("js-motion");
  // Locked to the screen's refresh: a new position every 3rd frame on a 60Hz screen (20 a second),
  // always evenly spaced, so the motion never stutters.
  // The live gradient is painted on one small canvas (1/8 of the screen, smoothly scaled up): the same five
  // color fields, spots, paths, timing and blending as the old CSS layers, but one cheap layer instead of
  // five huge blended ones, redrawn 15 times a second in step with the screen.
  const rgbaOf = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function drawLive() {
    const look = motion.look, cv = motion.cv; if (!look || !cv) return;
    const W = innerWidth, H = innerHeight, w = Math.max(32, Math.ceil(W / 8)), h = Math.max(18, Math.ceil(H / 8));
    if (cv.width !== w || cv.height !== h) { cv.width = motion.g.width = w; cv.height = motion.g.height = h; }
    const f = w / W, vm = Math.max(W, H) / 100;
    const sec = (performance.now() - motion.t0) / 1000, sp = state.bg.liveSpeed || 1;
    const rot = motion.reduce ? 0 : ((sec / (140 * sp)) % 1) * Math.PI * 2, cs = Math.cos(rot), sn = Math.sin(rot);
    const g = motion.g.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = motion.light ? "multiply" : "screen";
    // each color field's gradient only depends on its color and size, so it's made once and reused
    const fkey = look.blobs.join() + w + "x" + W + "x" + H;
    if (motion.fkey !== fkey) {
      motion.fkey = fkey;
      motion.fields = look.blobs.map((c, i) => {
        const R = (LIVE_SPOTS[i][2] * vm / 2) * Math.SQRT2 * f, gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
        gr.addColorStop(0, rgbaOf(c, 1)); gr.addColorStop(.3, rgbaOf(c, .6)); gr.addColorStop(.52, rgbaOf(c, .18)); gr.addColorStop(.7, rgbaOf(c, 0)); gr.addColorStop(1, rgbaOf(c, 0));
        return { R, gr };
      });
    }
    look.blobs.forEach((c, i) => {
      const [dur, k0, k1, k2] = BLOB_KF[i], [px, py] = LIVE_SPOTS[i], { R, gr } = motion.fields[i];
      let k = k0;
      if (!motion.reduce) {
        const u = pingPong(sec, dur * sp);
        const [a, b, e] = u < .5 ? [k0, k1, easeInOut(u * 2)] : [k1, k2, easeInOut(u * 2 - 1)];
        k = a.map((v, j) => v + (b[j] - v) * e);
      }
      // spot inside the rotating field (150% of the screen, centered), then rotated around the screen's center
      const lx = -0.25 * W + (px / 100) * 1.5 * W + k[0] * vm - W / 2, ly = -0.25 * H + (py / 100) * 1.5 * H + k[1] * vm - H / 2;
      const x = W / 2 + lx * cs - ly * sn, y = H / 2 + lx * sn + ly * cs;
      g.setTransform(1, 0, 0, 1, 0, 0); g.translate(x * f, y * f); g.rotate(rot); g.scale(k[2], k[3]);
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * .7, 0, Math.PI * 2); g.fill();
    });
    const ctx = cv.getContext("2d");
    ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = look.base; ctx.fillRect(0, 0, w, h); ctx.drawImage(motion.g, 0, 0);
  }
  addEventListener("resize", () => { if ($("#bg-live").classList.contains("on")) drawLive(); });
  function blobFrame(now) {
    motion.blobTimer = 0;
    const el = $("#bg-live");
    if (!el.classList.contains("on") || motion.reduce) return;
    // 15 redraws a second; 6 while the window isn't focused (it's moving very slowly, you won't see the difference)
    const gap = 1000 / (motion.away ? 6 : 15) - 4;
    if (document.body.classList.contains("overlay-open")) return nextBlob(100); // covered by a sheet: just look again soon
    if (now - (motion.lastBlob || 0) < gap) return nextBlob(0);
    motion.lastBlob = now; drawLive();
    nextBlob(gap - 16);
  }
  // Rest between redraws, then line up with the screen's refresh again for the exact frame
  function nextBlob(wait) {
    if (wait <= 0) { motion.blobTimer = requestAnimationFrame(blobFrame); return; }
    motion.blobWait = setTimeout(() => { motion.blobWait = 0; nextBlob(0); }, wait);
  }
  function zoomFrame() {
    motion.zoomTimer = 0;
    const g = $("#bg-gradient"), body = document.body;
    if (!body.classList.contains("live-bg") && !body.classList.contains("lite") && !body.classList.contains("overlay-open") && !body.classList.contains("gliding") && !document.hidden) {
      const sec = (performance.now() - motion.t0) / 1000;
      g.style.transform = `scale(${(1 + .06 * easeInOut(pingPong(sec, 40))).toFixed(5)})`;
    }
    motion.zoomTimer = setTimeout(zoomFrame, 250);
  }
  function startMotion() {
    if (!motion.blobTimer && !motion.blobWait) { motion.lastBlob = 0; motion.blobTimer = requestAnimationFrame(blobFrame); }
    if (!motion.zoomTimer) zoomFrame();
  }
  // window hidden or minimized: everything stops (a muted video background pauses too); unfocused: the background eases off
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearTimeout(motion.zoomTimer); motion.zoomTimer = 0; cancelAnimationFrame(motion.blobTimer); clearTimeout(motion.blobWait); motion.blobTimer = motion.blobWait = 0; }
    else startMotion();
    if (ytPlayer && ytPlayer.pauseVideo && state.bg.type === "youtube" && state.bg.muted) { try { document.hidden ? ytPlayer.pauseVideo() : ytPlayer.playVideo(); } catch {} }
  });
  motion.away = !document.hasFocus();
  addEventListener("blur", () => (motion.away = true));
  addEventListener("focus", () => (motion.away = false));

  const liveFill = (look) => look.blobs.map((c, i) => `radial-gradient(circle at ${LIVE_SPOTS[i][0]}% ${LIVE_SPOTS[i][1]}%, ${c} 0%, transparent ${i === 4 ? 45 : 62}%)`).join(",") + "," + look.base;
  function renderLiveList() {
    const list = $("#live-list"); if (!list) return;
    if (!$("#panel").classList.contains("open")) { list.dataset.stale = "1"; return; } // built when Settings opens
    delete list.dataset.stale;
    const mode = nativeMode(state.theme);
    list.innerHTML = "";
    for (const [key, L] of Object.entries(LIVE)) {
      const look = liveLook(key, mode);
      const b = document.createElement("button");
      b.className = "live-tile"; b.title = L.name;
      b.classList.toggle("active", state.bg.type === "live" && state.bg.live === key);
      b.style.background = liveFill(look);
      b.style.color = look.ui.text;
      const span = document.createElement("span"); span.textContent = L.name; b.appendChild(span);
      b.onclick = () => setLive(key);
      list.appendChild(b);
    }
  }
  // Simple settings: one big preview, arrows and dots for every theme and moving background
  let lookKind = "", lookAt = {}; // which list is showing, and the last look seen in each
  function renderLook(kind = lookKind) {
    const big = $(".look-big"), live = state.bg.type === "live", mode = state.theme.mode || nativeMode(state.theme);
    const keys = { still: Object.keys(THEMES).filter((k) => THEMES[k].group === "Calm" || state.theme.preset === k), live: Object.keys(LIVE) };
    const now = live ? state.bg.live : state.theme.preset, isNow = keys[live ? "live" : "still"].includes(now);
    if (isNow) lookAt[live ? "live" : "still"] = now;
    lookKind = kind = kind || (live ? "live" : "still");
    const list = keys[kind], at = list.includes(lookAt[kind]) ? lookAt[kind] : list[0], used = isNow && (kind === "live") === live;
    const use = (k) => { lookAt[kind] = k; (kind === "live" ? setLive : setStill)(k); renderPresets(); renderLook(kind); };
    const paint = (k) => { if (kind === "still") { const t = variant(k, mode); return [`linear-gradient(135deg, ${t.bg1}, ${t.bg2})`, t.text, t.accent, t.bg2]; } const L = liveLook(k, mode); return [liveFill(L), L.ui.text, L.ui.accent, L.blobs[0]]; };
    const [fill, ink] = paint(at);
    big.style.background = fill; big.style.color = ink; big.title = used ? "" : "Use this look"; big.classList.toggle("off", !used);
    big.textContent = `${state.durations.focus}:00`; big.onclick = () => use(at);
    $(".look-name span").textContent = (kind === "live" ? LIVE : THEMES)[at].name;
    $$(".look-name button").forEach((b, i) => (b.onclick = () => use(list[(list.indexOf(at) + (i ? 1 : -1) + list.length) % list.length])));
    $$(".look-kind button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.kind === kind);
      // switching keeps a video, picture or your own colors until you pick a look
      b.onclick = () => { if (b.dataset.kind === lookKind) return; const to = b.dataset.kind, safe = isNow && ["live", "gradient"].includes(state.bg.type); lookKind = to; if (safe) { const k = keys[to].includes(lookAt[to]) ? lookAt[to] : keys[to][0]; lookAt[to] = k; (to === "live" ? setLive : setStill)(k); renderPresets(); } renderLook(to); };
    });
    const dots = $(".look-dots"), want = kind + mode + list.join();
    if (dots.dataset.of !== want) {
      dots.dataset.of = want; dots.className = "look-dots " + kind; dots.textContent = "";
      for (const k of list) {
        const b = document.createElement("button"), [, , x, y] = paint(k), name = (kind === "live" ? LIVE : THEMES)[k].name;
        b.type = "button"; b.dataset.key = k; b.title = name; b.setAttribute("aria-label", name); b.style.setProperty("--x", x); b.style.setProperty("--y", y); dots.append(b);
      }
    }
    for (const b of dots.children) { b.setAttribute("aria-pressed", used && b.dataset.key === at); b.onclick = () => use(b.dataset.key); }
  }
  function setLive(key) {
    const mode = state.theme.mode || nativeMode(state.theme);
    state.bg = { ...state.bg, type: "live", live: key };
    state.theme = { ...state.theme, ...liveLook(key, mode).ui, preset: "live-" + key, mode };
    save(); applyTheme(); applyBackground(); renderPresets(); renderClock();
  }

  function renderScenes() {
    const list = $("#scene-list");
    list.innerHTML = "";
    if (!state.scenes.length) { list.innerHTML = '<p class="hint">No scenes yet. Paste a YouTube link above.</p>'; return; }
    state.scenes.forEach((s, i) => {
      const b = document.createElement("button");
      b.className = "scene";
      const active = (s.type === "youtube" && state.bg.type === "youtube" && state.bg.id === s.id) || (s.type === "image" && state.bg.type === "image" && state.bg.url === s.url);
      b.classList.toggle("active", active);
      const thumb = s.type === "youtube" ? `https://i.ytimg.com/vi/${s.id}/hqdefault.jpg` : s.url;
      b.style.backgroundImage = `url("${thumb.replace(/"/g, "%22")}")`;
      const label = document.createElement("span"); label.textContent = s.title || ""; b.appendChild(label);
      const del = document.createElement("i"); del.className = "del"; del.innerHTML = icon("close"); del.title = "Remove";
      del.onclick = (e) => {
        e.stopPropagation();
        state.scenes.splice(i, 1);
        if (active) state.bg.type = "gradient";
        save(); applyBackground();
      };
      b.appendChild(del);
      b.onclick = () => { s.type === "youtube" ? setYouTube(s.id, s.start || 0) : setImage(s.url); };
      list.appendChild(b);
    });
  }

  // ---------- Clock rendering ----------
  const NUM = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
  const TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
  function words(n) {
    if (n < 20) return NUM[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + NUM[n % 10] : "");
    return Math.floor(n / 100) + " hundred" + (n % 100 ? " " + words(n % 100) : "");
  }

  function fmt(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const mm = h ? `${h}:${pad(m)}` : pad(m);
    if (state.clock.seconds) return `${mm}:${pad(r)}`;
    const up = Math.ceil(s / 60); // whole minutes, rounded up before splitting so it never reads "1:60"
    return up >= 60 ? `${Math.floor(up / 60)}:${pad(up % 60)}` : String(up);
  }

  // ---------- Progress bar ----------
  const BAR_STYLES = ["line", "gradient"];
  const BAR_POS = ["under", "top", "bottom"];
  function sanitizeBar(b) {
    const n = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d);
    return {
      style: BAR_STYLES.includes(b.style) ? b.style : "line",
      position: BAR_POS.includes(b.position) ? b.position : "under",
      thickness: n(b.thickness, 1, 24, 4),
      width: n(b.width, 20, 100, 100),
      color: ["accent", "text", "custom"].includes(b.color) ? b.color : "accent",
      custom: isHex(b.custom) ? b.custom : "#ffffff",
      track: n(b.track, 0, 60, 20),
      direction: b.direction === "drain" ? "drain" : "fill",
    };
  }
  function buildBar() {
    $("#pbar")?.remove();
    const st = state.clock.style, b = (state.clock.bar = sanitizeBar(state.clock.bar || {}));
    if (!state.clock.progress) return;
    if (b.position === "under" && (st === "ring" || st === "analog")) return; // those styles show progress themselves
    const el = document.createElement("div");
    el.id = "pbar";
    el.className = `pbar pbar-${b.style} pbar-${b.position}`;
    el.innerHTML = "<i></i>";
    const color = b.color === "custom" ? b.custom : b.color === "text" ? "var(--text)" : "var(--accent)";
    el.style.setProperty("--pb-h", b.thickness + "px");
    el.style.setProperty("--pb-w", b.width + "%");
    el.style.setProperty("--pb-color", color);
    el.style.setProperty("--pb-track", b.track / 100);
    (b.position === "under" ? $("#clock") : document.body).appendChild(el);
  }
  function renderBarSettings() {
    const b = (state.clock.bar = sanitizeBar(state.clock.bar || {}));
    $("#clock-progress").checked = state.clock.progress;
    $("#pb-style").value = b.style; $("#pb-pos").value = b.position;
    $("#pb-h").value = b.thickness; $("#pb-w").value = b.width;
    $("#pb-color").value = b.color; $("#pb-custom").value = b.custom; $("#pb-custom").disabled = b.color !== "custom";
    $("#pb-track").value = b.track; $("#pb-dir").value = b.direction;
    $("#pb-options").classList.toggle("off", !state.clock.progress);
    $("#pb-w").disabled = b.position !== "under";
  }

  // A long time ("4:00:00", a live clock with seconds) or a big face can be more than a small window holds:
  // then the clock is drawn just small enough to fit. The size picked in Settings isn't changed.
  function fitClock() {
    const c = $("#clock"), t = $(".time", c), box = $(".center"), root = document.documentElement;
    if (!t) return;
    c.style.removeProperty("--clock-scale");
    const cs = getComputedStyle(box), room = box.getBoundingClientRect(), b = c.getBoundingClientRect();
    const width = Math.max(b.width, t.getBoundingClientRect().width, t.scrollWidth);
    // with widgets or the quote beside it, a small window's width is shared: about a third for the clock, more as the window grows
    const share = document.body.classList.contains("pw-beside") ? Math.min(1, .36 + Math.max(0, innerWidth - 1366) * .64 / 734) : 1;
    let k = Math.min(1, share * innerWidth / width, ((room.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * .99) / width);
    if (innerHeight > 560 && !document.body.classList.contains("pw-stacked")) { // lower windows scroll instead
      const kids = [...box.children].filter((e) => e.offsetParent && e.getBoundingClientRect().height).map((e) => e.getBoundingClientRect());
      const over = Math.max(...kids.map((r) => r.bottom)) - Math.min(...kids.map((r) => r.top)) - (Math.min(room.height, innerHeight - room.top) - parseFloat(cs.paddingBottom)); // a clock that is too tall stretches the box past the window
      if (over > 0) k = Math.min(k, Math.max(.5, (b.height - over) / b.height));
    }
    if (k < 1) c.style.setProperty("--clock-scale", (state.clock.size / 100) * k);
  }
  let fitRaf = 0;
  window.fitClock = fitClock;
  const fitSoon = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitClock); };
  addEventListener("resize", fitSoon);
  document.fonts?.ready.then(fitSoon);
  function syncClockInputs() {
    const k = state.clock;
    $("#clock-font").value = k.font; showFonts(); $("#clock-weight").value = k.weight; $("#clock-color").value = k.color;
    $("#clock-color-custom").value = k.colorCustom; $("#clock-color-custom").disabled = k.color !== "custom";
    $("#clock-spacing").value = k.spacing;
  }

  function applyClockLook() {
    syncClockInputs();
    fitSoon();
    setTimeout(syncFonts);
    const c = $("#clock"), k = state.clock;
    const set = (n, v) => (v === "" || v == null ? c.style.removeProperty(n) : c.style.setProperty(n, v));
    set("--clock-font", k.font ? `"${k.font}"` : "");
    set("--clock-weight", k.weight);
    set("--clock-color", k.color === "accent" ? "var(--accent)" : k.color === "custom" ? k.colorCustom : "");
    set("--clock-spacing", k.spacing ? k.spacing / 100 + "em" : "");
    c.classList.toggle("has-font", !!k.font);
    c.classList.toggle("has-weight", !!k.weight);
    c.classList.toggle("has-color", !!k.color);
    c.classList.toggle("has-spacing", !!k.spacing);
  }

  let builtStyle = null, builtLive = false;
  function buildClock() {
    const c = $("#clock");
    const st = state.clock.style, live = !!state.clock.live;
    c.className = "clock style-" + st + (live ? " live" : ""); setTimeout(syncFonts);
    document.body.classList.toggle("live-clock", live);
    applyClockLook();
    builtStyle = st; builtLive = live;
    if (live && st === "analog") {
      let ticks = "";
      for (let i = 0; i < 12; i++) ticks += `<div class="tick" style="transform:rotate(${i * 30}deg)"></div>`;
      c.innerHTML = `<div class="dial">${ticks}<div class="hand lh-h"></div><div class="hand lh-m"></div><div class="hand lh-s"></div><div class="hub"></div></div><div class="time"></div>`;
    } else if (st === "ring") {
      c.innerHTML = `<div class="ring-wrap"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="45" fill="none" stroke-width="3"/><circle class="prog" cx="50" cy="50" r="45" fill="none" stroke-width="3.5" stroke-dasharray="282.74" stroke-dashoffset="0"/></svg><div class="time"></div></div>`;
    } else if (st === "analog") {
      let ticks = "";
      for (let i = 0; i < 12; i++) ticks += `<div class="tick" style="transform:rotate(${i * 30}deg)"></div>`;
      c.innerHTML = `<div class="dial"><div class="wedge"></div>${ticks}<div class="hand"></div><div class="hub"></div></div><div class="time"></div>`;
    } else {
      c.innerHTML = `<div class="time"></div>`;
    }
    buildBar();
    renderClock();
  }

  // The timer ticks 4 times a second but the screen rarely changes, and every change makes the browser lay out
  // and redraw the glass around it: only touch the page when there's something new to show.
  function setHTML(el, html) { if (el.shownHTML !== html) { el.shownHTML = html; el.innerHTML = html; } }
  function setTitle(v) { if (document.title !== v) document.title = v; }
  // Slow progress (bar, ring, hand) moves by a fraction of a pixel per tick. `len` gives the length of its whole path
  // in screen pixels: when a tick moves less than `min` pixels, it waits until they add up and is then set directly.
  // Faster moves and jumps (reset, switching modes) glide with their CSS transition.
  function setProgress(el, frac, len, min, apply) {
    const last = el.shownFrac, seen = el.seenFrac; el.seenFrac = frac;
    if (last === frac) return;
    const L = last == null ? 0 : len(), now = performance.now(), slow = L > 0 && Math.abs(frac - seen) * L < min;
    if (slow) {
      if (now < el.glideEnd) return; // let a jump finish gliding first
      if (Math.abs(frac - last) * L < min && frac > 0 && frac < 1) return;
    } else el.glideEnd = now + 900;
    el.shownFrac = frac;
    el.style.transition = slow ? "none" : "";
    apply(frac);
  }
  const screenPx = (el) => el.getBoundingClientRect().width * (window.devicePixelRatio || 1);

  // Centers the digits by eye, not by box: letter spacing also adds a gap after the last digit, and a "1" has empty
  // space on its left. Only the first digit is looked at, so the clock never wobbles while it counts.
  const ONE_GAP = { "Manrope": .05, "Geist": .027, "Inter": .02 }; // half of that empty space, in em (measured)
  function centerDigits(t, st) {
    const k = state.clock, on = st !== "card" && st !== "words", one = on && t.textContent.trim()[0] === "1";
    const font = k.font || (st === "mono" ? "JetBrains Mono" : state.theme.font), key = [st, one, font, k.spacing].join();
    if (t.centeredFor === key) return;
    t.centeredFor = key;
    const cs = getComputedStyle(t), gap = (parseFloat(cs.letterSpacing) || 0) / parseFloat(cs.fontSize);
    t.style.translate = on ? `${(gap / 2 - (one ? ONE_GAP[font] ?? .006 : 0)).toFixed(4)}em` : "";
  }

  function renderClock() {
    if (builtStyle !== state.clock.style || builtLive !== !!state.clock.live) return buildClock();
    const total = sessionLen();
    const left = currentRemaining();
    const frac = progress(), up = isUp();
    const shown = up ? Math.floor((total - left) / (state.clock.seconds ? 1 : 60) + .01) * (state.clock.seconds ? 1 : 60) : left;
    const c = $("#clock"), t = $(".time", c);
    const st = state.clock.style;
    const text = fmt(shown);
    const held = document.body.classList.contains("overlay-open");

    let len = text.length;
    c.classList.toggle("hours", len > 5); // 1:00:00 needs smaller digits inside the ring
    if (held) { /* covered by a sheet: just the tab title, favicon and alerts below */ }
    else if (state.clock.live) len = renderLiveFace(c, t, st);
    else if (st === "card") {
      cardsInto(t, text, "");
    } else if (st === "words") {
      const mins = up ? Math.floor(shown / 60) : Math.ceil(left / 60);
      setHTML(t, up
        ? (shown < 1 ? "<b>no</b> limit" : shown < 60 ? `<b>${words(shown)}</b> second${shown === 1 ? "" : "s"} in` : `<b>${words(mins)}</b> minute${mins === 1 ? "" : "s"} in`)
        : left <= 60 && left > 0
        ? `<b>${words(Math.ceil(left))}</b> second${Math.ceil(left) === 1 ? "" : "s"} left`
        : `<b>${words(mins)}</b> minute${mins === 1 ? "" : "s"} left`);
    } else {
      setHTML(t, text);
    }
    if (!held) centerDigits(t, st);
    if (held || state.clock.live) { /* the live clock draws its own ring and hands */ }
    else if (st === "ring") { const el = $(".prog", c); setProgress(el, frac, () => screenPx(el.ownerSVGElement) * .9 * Math.PI, .25, (f) => (el.style.strokeDashoffset = 282.74 * (1 - f))); }
    if (st === "analog" && !state.clock.live && !held) {
      const hand = $(".hand", c), wedge = $(".wedge", c);
      setProgress(hand, frac, () => screenPx($(".dial", c)) * Math.PI, .25, (f) => {
        wedge.style.background = `conic-gradient(var(--accent) ${f * 360}deg, transparent 0)`;
        wedge.style.opacity = .55;
        hand.style.transform = `rotate(${f * 360}deg)`;
      });
    }
    const pb = $("#pbar");
    if (pb && pb.classList.contains("pbar-steps")) {
      // one block per minute (capped so long sessions stay readable)
      const n = up ? 12 : Math.max(2, Math.min(60, state.durations[timer.mode]));
      if (pb.dataset.n != n) {
        pb.dataset.n = n;
        const g = `repeating-linear-gradient(90deg, #000 0 calc(${100 / n}% - 2px), transparent calc(${100 / n}% - 2px) ${100 / n}%)`;
        pb.style.setProperty("--pb-steps", g);
      }
    }
    const fill = $("#pbar i");
    if (fill && !held) setProgress(fill, up || state.clock.bar.direction === "drain" ? frac : 1 - frac, () => screenPx(pb), 1, (f) => (fill.style.width = f * 100 + "%"));

    const label = { focus: "Focus", short: "Short break", long: "Long break" }[timer.mode];
    setTitle(state.clock.live && !isRunning() ? `${liveParts().text} · ${tzLabel()}` : state.behavior.title ? `${fmt(shown)} · ${label}` : "Focus timer");
    if (!held) renderLiveBar(`${fmt(shown)} ${up ? "in" : "left"}`, label);
    if (!held && c.fitFor !== st + len) { c.fitFor = st + len; fitClock(); }
    drawFavicon(frac, isRunning());
    // heads-up a minute before the end
    if (isRunning() && state.behavior.warn && !up && total > 120 && left <= 60 && left > 1 && !timer.warned) {
      timer.warned = true; save();
      chime("tick"); toast("1 minute left");
      notify("1 minute left", label + " ends soon.");
    }
  }

  // ---------- Live clock: the current time (any time zone) in the chosen clock style ----------
  const TZ_POPULAR = ["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "America/Toronto", "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin", "Africa/Lagos", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Shanghai", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland", "UTC"];
  const formatters = {};
  const formatter = (locale, opts) => (formatters[locale + JSON.stringify(opts)] ??= new Intl.DateTimeFormat(locale, opts));
  let tzHere = "", tzAsked = 0; // looked up again once a minute, in case the computer changes time zone
  const localTz = () => { if (!tzHere || Date.now() - tzAsked > 60000) { tzHere = Intl.DateTimeFormat().resolvedOptions().timeZone; tzAsked = Date.now(); } return tzHere; };
  const tzOk = {};
  const validTz = (z) => { if (!(z in tzOk)) { try { new Intl.DateTimeFormat(undefined, { timeZone: z }); tzOk[z] = true; } catch { tzOk[z] = false; } } return tzOk[z]; };
  const tzOf = () => (state.clock.tz && validTz(state.clock.tz) ? state.clock.tz : localTz());
  const cityOf = (z) => (z === "UTC" ? "UTC" : z.split("/").pop().replace(/_/g, " "));
  const tzLabel = () => (state.clock.tz ? cityOf(state.clock.tz) : "Local time");
  function offsetOf(z) {
    try { return formatter("en-US", { timeZone: z, timeZoneName: "shortOffset" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName").value.replace("GMT", "UTC"); }
    catch { return ""; }
  }
  function liveParts() {
    const tz = tzOf(), now = new Date();
    const g = (o) => formatter("en-US", { timeZone: tz, ...o }).formatToParts(now);
    const p24 = g({ hour: "numeric", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    const v = (parts, t) => +parts.find((x) => x.type === t).value;
    const H = v(p24, "hour") % 24, M = v(p24, "minute"), S = v(p24, "second");
    const h24 = state.clock.h24 ?? !/[ap]m/i.test(formatter(undefined, { hour: "numeric" }).format(now));
    const h = h24 ? H : (H % 12 || 12), ap = H < 12 ? "AM" : "PM";
    const text = (h24 ? pad(h) : String(h)) + ":" + pad(M) + (state.clock.seconds ? ":" + pad(S) : "");
    return { H, M, S, h, ap, h24, text };
  }
  function renderLiveFace(c, t, st) {
    const L = liveParts();
    const amp = L.h24 ? "" : `<span class="ampm">${L.ap}</span>`;
    if (st === "card") cardsInto(t, L.text, amp);
    else if (st === "words") {
      const hw = words(L.h24 ? L.H : L.h);
      setHTML(t, (L.M === 0 ? `<b>${hw}</b> o'clock` : `<b>${hw}</b> ${L.M < 10 ? "oh " : ""}${words(L.M)}`) + (L.h24 ? "" : ` <span class="ampm">${L.ap.toLowerCase()}</span>`));
    } else if (st === "analog") {
      setHTML(t, L.text + (L.h24 ? "" : " " + L.ap));
      const hh = $(".lh-h", c), mm = $(".lh-m", c), ss = $(".lh-s", c);
      if (hh) { hh.style.transform = `rotate(${(L.H % 12) * 30 + L.M * .5}deg)`; mm.style.transform = `rotate(${L.M * 6 + L.S * .1}deg)`; ss.style.transform = `rotate(${L.S * 6}deg)`; ss.hidden = !state.clock.seconds; }
    } else {
      setHTML(t, L.text + amp);
    }
    if (st === "ring") $(".prog", c).style.strokeDashoffset = 282.74 * (1 - (L.M * 60 + L.S) / 3600); // ring fills over the hour
    return L.text.length;
  }
  // under the live clock: which zone, and the timer if it's running
  function renderLiveBar(time, label) {
    let bar = $("#live-bar");
    if (!state.clock.live) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      bar = document.createElement("div"); bar.id = "live-bar"; bar.className = "live-bar";
      bar.innerHTML = `<button class="lb-zone" type="button" title="Change time zone"></button><button class="lb-timer" type="button" title="Back to the timer (C)"></button>`;
      $("#clock").after(bar);
      $(".lb-zone", bar).onclick = () => { openPanel(true); $('.set-mode [data-setmode="advanced"]').click(); $('.tab[data-tab="clock"]')?.click(); setTimeout(() => $("#live-tz")?.focus(), 250); };
      $(".lb-timer", bar).onclick = () => setLiveClock(false);
    }
    bar.hidden = false;
    const z = tzOf();
    const say = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    say($(".lb-zone", bar), `${tzLabel()} · ${offsetOf(z)}`);
    say($(".lb-timer", bar), isRunning() ? `${label} · ${time}` : "Back to timer");
  }
  let liveTick = null;
  function setLiveClock(on) {
    state.clock.live = !!on; save();
    clearTimeout(liveTick);
    const tick = () => { if (!state.clock.live) return; if (!isRunning()) renderClock(); liveTick = setTimeout(tick, 1000 - (Date.now() % 1000) + 5); };
    buildClock();
    if (on) tick();
    window.dispatchEvent(new Event("live-clock"));
    const cb = $("#live-on"); if (cb) cb.checked = !!on;
    $("#live-opts")?.classList.toggle("off", !on);
  }
  const whenIdle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300));
  function bindLiveClock() {
    const sel = $("#live-tz");
    if (sel) whenIdle(() => {
      const opt = (z) => `<option value="${z}">${cityOf(z)} (${offsetOf(z)})</option>`;
      const full = (z) => `<option value="${z}">${z.replace(/_/g, " ")} (${offsetOf(z)})</option>`;
      const saved = state.clock.tz && validTz(state.clock.tz) ? state.clock.tz : "";
      const extra = saved && !TZ_POPULAR.includes(saved) ? saved : "";
      sel.innerHTML = `<option value="">Local time (${cityOf(localTz())})</option><optgroup label="Popular">${TZ_POPULAR.map(opt).join("")}</optgroup><optgroup label="All time zones">${extra ? full(extra) : ""}</optgroup>`;
      sel.value = saved;
      let filled = false;
      const fill = () => {
        if (filled) return; filled = true;
        const all = (Intl.supportedValuesOf?.("timeZone") || TZ_POPULAR).filter((z) => !TZ_POPULAR.includes(z));
        const v = sel.value;
        sel.lastElementChild.innerHTML = (extra && !all.includes(extra) ? full(extra) : "") + all.map(full).join("");
        sel.value = v;
      };
      for (const ev of ["pointerdown", "focus", "keydown"]) sel.addEventListener(ev, fill);
      sel.onchange = () => { state.clock.tz = sel.value; save(); renderClock(); };
    });
    const h = $("#live-24");
    if (h) { h.value = state.clock.h24 == null ? "" : state.clock.h24 ? "24" : "12"; h.onchange = () => { state.clock.h24 = h.value === "" ? null : h.value === "24"; save(); renderClock(); }; }
    const on = $("#live-on"); if (on) on.onchange = () => setLiveClock(on.checked);
    setLiveClock(state.clock.live);
  }

  // Flip cards: a real split-flap. The top half falls forward off the hinge with the old digit on its
  // front, and lands as the bottom half with the new one. Each half carries its own see-through card, so
  // what's behind the falling flap is clipped along its edge instead of being covered.
  function cardsInto(t, text, extra) {
    const shape = text.replace(/[^:]/g, "0") + "|" + extra;
    if (t.dataset.shape !== shape) {
      t.dataset.shape = shape;
      t.innerHTML = text.split("").map((ch) => ch === ":" ? `<span class="sep">:</span>` : `<span class="cell"><span class="d">${ch}</span></span>`).join("") + extra;
      return;
    }
    const cells = [...t.querySelectorAll(".cell")], digits = text.replace(/:/g, "");
    let order = 0;
    for (let i = cells.length - 1; i >= 0; i--) { // the last digit leads, the rest ripple after it
      const c = cells[i], from = c.dataset.to || c.firstChild.textContent, to = digits[i];
      if (from === to) continue;
      c.dataset.to = to;
      if (document.hidden || !c.animate) { stopFlip(c); continue; }
      flipCard(c, flipPath(c.dataset.now || c.firstChild.textContent, to), order++ * 45);
    }
  }
  // one step for a normal tick; a bigger jump rattles through a few digits on the way, like the real thing
  function flipPath(from, to) {
    const a = +from, b = +to;
    if (!(a >= 0 && b >= 0)) return [from, to];
    const down = (a - b + 10) % 10, up = (b - a + 10) % 10, dir = down <= up ? -1 : 1, n = Math.min(down, up);
    if (n <= 1 || (a === 0 && b === 5) || (a === 5 && b === 0)) return [from, to]; // 00 to 59 and back is just a tick
    const mid = n === 2 ? 1 : 2, path = [from];
    for (let k = mid; k > 0; k--) path.push(String((b - dir * k + 10) % 10));
    return path.concat(to);
  }
  const FLIP = (() => { // the flap's angle over time, and where its free edge sits (perspective included)
    const N = 14, P = 4.2, fall = [], land = []; // P: viewing distance in half-card heights
    const edge = (deg) => { const r = deg * Math.PI / 180; return Math.max(0, Math.min(1, Math.cos(r) * P / (P - Math.sin(r)))); };
    for (let i = 0; i <= N; i++) { const p = i / N, d = 90 * p * p; fall.push({ d, e: edge(d) }); }
    for (let i = 0; i <= N; i++) { // drops the rest of the way, taps the bottom, lifts a touch and settles
      const p = i / N, d = p < .5 ? 90 * (1 - Math.pow(p / .5, 1.5)) : 11 * Math.sin((p - .5) / .5 * Math.PI) * (1 - (p - .5));
      land.push({ d, e: edge(d) });
    }
    return { fall, land, P };
  })();
  function stopFlip(c) {
    clearTimeout(c.flipT); (c.flipA || []).forEach((a) => a.cancel()); c.flipA = null;
    c.querySelectorAll(".hf").forEach((h) => h.remove());
    c.classList.remove("flipping");
    if (c.dataset.to) c.firstChild.textContent = c.dataset.to;
    delete c.dataset.to; delete c.dataset.now;
  }
  function flipCard(c, path, delay) {
    const to = path[path.length - 1];
    stopFlip(c); c.dataset.to = to; c.dataset.now = path[0]; c.firstChild.textContent = to;
    const half = (cls, ch) => { const h = document.createElement("span"); h.className = "hf " + cls; h.setAttribute("aria-hidden", "true"); h.innerHTML = `<span class="hd"></span><i></i>`; h.firstChild.textContent = ch; c.appendChild(h); return h; };
    const top = half("top", path[0]), bot = half("bot", path[0]), fa = half("top fall", path[0]), fb = half("bot land", path[0]);
    const hh = c.clientHeight / 2; c.style.setProperty("--flip-p", hh * FLIP.P + "px");
    c.classList.add("flipping"); fa.style.visibility = fb.style.visibility = "hidden";
    const set = (h, ch) => { h.firstChild.textContent = ch; };
    const step = (k) => {
      if (k >= path.length - 1) return stopFlip(c);
      const last = k === path.length - 2, A = path.length > 2 && !last ? 85 : 210, B = last ? 330 : 70;
      const old = path[k], nu = path[k + 1];
      c.dataset.now = nu;
      set(top, nu); set(bot, old); set(fa, old); set(fb, nu);
      fa.style.visibility = ""; fb.style.visibility = "hidden";
      const pct = (v) => (v * 100).toFixed(2) + "%", o = { duration: A, fill: "both" };
      c.flipA = [
        fa.animate(FLIP.fall.map((f) => ({ transform: `rotateX(${-f.d}deg)`, filter: `brightness(${(1 - f.d / 90 * .24).toFixed(3)})` })), o),
        top.animate(FLIP.fall.map((f) => ({ clipPath: `inset(0 0 ${pct(f.e)} 0)` })), o),
        bot.animate(FLIP.fall.map((f) => ({ filter: `brightness(${(1 - Math.pow(f.d / 90, 2) * .2).toFixed(3)})` })), o),
        fa.lastChild.animate(FLIP.fall.map((f) => ({ opacity: Math.sin(f.d * Math.PI / 180) })), o),
      ];
      c.flipA[0].onfinish = () => {
        fa.style.visibility = "hidden"; fb.style.visibility = "";
        const q = { duration: B, fill: "both" }; let land;
        c.flipA.push(
          land = fb.animate(FLIP.land.map((f) => ({ transform: `rotateX(${f.d}deg)`, filter: `brightness(${(1 + Math.sin(f.d * Math.PI / 180) * .28).toFixed(3)})` })), q),
          bot.animate(FLIP.land.map((f) => ({ clipPath: `inset(${pct(f.e)} 0 0 0)`, filter: "brightness(.8)" })), q),
          fb.lastChild.animate(FLIP.land.map((f) => ({ opacity: Math.sin(f.d * Math.PI / 180) })), q));
        land.onfinish = () => { const done = c.flipA; if (last) return stopFlip(c); step(k + 1); done.forEach((x) => x.cancel()); };
      };
    };
    if (delay) c.flipT = setTimeout(step, delay, 0); else step(0);
  }

  function renderClockStyles() {
    const g = $("#clock-styles");
    g.innerHTML = "";
    for (const s of CLOCK_STYLES) {
      if ((s.id === "outline" || s.id === "glow") && state.clock.style !== s.id) continue; // retired, kept only for whoever still uses them
      const b = document.createElement("button");
      b.className = "style-opt" + (state.clock.style === s.id ? " active" : "");
      b.innerHTML = `<div class="pv">${s.pv}</div><div>${s.name}</div>`;
      b.onclick = () => {
        state.clock.style = s.id; save(); renderClockStyles(); buildClock();
        if (s.id === "card") $$("#clock .cell").forEach((c, i) => { const n = +c.textContent; flipCard(c, [2, 1, 0].map((k) => String((n + k) % 10)), 120 + i * 70); }); // show it off
      };
      g.appendChild(b);
    }
    $("#clock-size").value = state.clock.size;
    $("#clock-seconds").checked = state.clock.seconds;
    renderBarSettings();
  }

  // ---------- Draggable liquid glass pill ----------
  // The solid highlight is the active button's own background (always visible).
  // A separate pill appears only while dragging (clear glass) and while snapping back.
  let suppressClick = false, snapTimer = null;
  const pillEl = () => $("#mode-pill");
  function setPill(x, w) {
    const pill = pillEl();
    pill.style.setProperty("--x", x + "px");
    pill.style.setProperty("--w", w + "px");
  }
  // At rest the active mode is a plain solid highlight (clicks just switch).
  // Grab and drag the highlight and it becomes a clear crystal that follows on a spring:
  // it stretches with speed, squashes when it stops, and wobbles into place when you let go.
  const navEl = () => $("#modes");
  const modeBtns = () => $$(".mode", navEl());
  function prepLens() {
    const spans = $$("#lens span");
    modeBtns().forEach((b, i) => {
      const sp = spans[i]; if (!sp) return;
      sp.style.width = b.offsetWidth + "px"; sp.style.padding = "0"; sp.style.textAlign = "center";
      sp.style.fontSize = getComputedStyle(b).fontSize;
    });
    $("#lens").style.paddingLeft = modeBtns()[0].offsetLeft + "px";
    $("#lens").style.gap = getComputedStyle(navEl()).columnGap; // same spacing as the real labels, so nothing shifts at the hand-off
  }
  // width of the lens at a given center: blends between the widths of the neighbouring modes
  function widthAt(center) {
    const b = modeBtns();
    let w = b[0].offsetWidth;
    for (let i = 0; i < b.length - 1; i++) {
      const c1 = b[i].offsetLeft + b[i].offsetWidth / 2, c2 = b[i + 1].offsetLeft + b[i + 1].offsetWidth / 2;
      if (center <= c1) { w = b[i].offsetWidth; break; }
      if (center <= c2) { const t = (center - c1) / (c2 - c1); w = b[i].offsetWidth + (b[i + 1].offsetWidth - b[i].offsetWidth) * t; break; }
      w = b[i + 1].offsetWidth;
    }
    return w;
  }
  function renderLens(center, w, sx, sy) {
    const x = center - w / 2;
    const pill = pillEl();
    pill.style.setProperty("--x", x + "px");
    pill.style.setProperty("--w", w + "px");
    pill.style.setProperty("--sx", sx.toFixed(4));
    pill.style.setProperty("--sy", sy.toFixed(4));
    // hide the real labels under the crystal; the magnified copy inside it takes their place
    const pad = document.body.dataset.shape === "ink" ? 18 : 8; // how far the glass reaches past the label
    const half = (w / 2 + pad) * sx - 1, L = center - half, R = center + half;
    modeBtns().forEach((btn) => {
      const l = L - btn.offsetLeft, r = R - btn.offsetLeft;
      btn.style.webkitMaskImage = btn.style.maskImage =
        `linear-gradient(90deg, #000 ${l}px, transparent ${l}px, transparent ${r}px, #000 ${r}px)`;
    });
  }
  const clearMasks = () => modeBtns().forEach((btn) => (btn.style.webkitMaskImage = btn.style.maskImage = ""));
  // Safari can't bend what's behind an element, only the element itself. So there the glass bends its own copy of the labels.
  function carryLabels() {
    const pill = pillEl(), warp = document.createElement("span"), cut = document.createElement("span");
    warp.className = "warp"; cut.className = "cut"; warp.append(cut); cut.append($("#lens")); // cut keeps the filter to the glass
    pill.insertBefore(warp, $(".bend", pill));
    navEl().classList.add("carry");
  }
  function placePill() { /* nothing to place at rest: the solid highlight is the .active button */ }

  // Displacement map for a glass bubble: the middle is clear and gently magnified,
  // toward the rim the background is pulled inward and bent, like looking through a lens.
  // The maps take a while to draw, so each one waits for its own idle moment instead of freezing the page together.
  function buildRefraction(done) {
    const later = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 30));
    const LENS = [["lens-refract", 48, 2], ["lens-refract-sq", 40, 4]];
    const GLASS = [["glass", 33, 2.3, .045], ["glass-sq", 28, 4, .045]];
    const MENU = [["glass-menu", 17, 3.4, 166, 50, 8.5, 12], ["glass-tab", 17, 3.4, 82, 58, 5, 8], ["glass-dock", 13, 3.4, 158, 34, 6.7, 9.5]];
    if (!canRefract) LENS.length = 0;
    const maps = {}, jobs = [
      ...GLASS.map(([id, r, p]) => () => (maps[id] = glassMap(r, p))),
      ...LENS.map(([id, r, p]) => () => (maps[id] = refractionMap(r, p))),
      ...MENU.map(([id, r, p, w, h, f, deep]) => () => (maps[id] = menuMap(r, p, w, h, f, deep))),
    ];
    const next = () => { jobs.shift()(); if (jobs.length) later(next); else { addFilters(maps, LENS, GLASS, MENU); done(); } };
    next();
  }
  // Chrome measures how far a filter bends by the element's width in both directions, Safari by its height going up and down
  const tall = (w, h) => (canRefract ? 1 : w / h);
  function addFilters(maps, LENS, GLASS, MENU) {
    // bends the see-through copy. The page color goes under it so red, green and blue split like they do in Chrome,
    // then only the parts the copy covers are kept, so the real page still shows around them
    const copyFilter = ([id, , , c0]) => `<filter id="${id}" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
      <feImage href="${maps[id]}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/><feFlood class="page-color" result="page"/>
      ${[[0.36 - c0, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0", "r"], [0.36, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0", "g"], [0.36 + c0, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0", "b"]].map(([k, m, c]) =>
        `<feDisplacementMap in="SourceGraphic" in2="map" scale="${k * tall(116, 66)}" xChannelSelector="R" yChannelSelector="G" result="${c}0"/><feComposite in2="page" operator="over"/><feColorMatrix values="${m}  0 0 0 1 0" result="${c}"/>`).join("")}
      <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen" result="split"/>
      <feMerge result="any"><feMergeNode in="r0"/><feMergeNode in="g0"/><feMergeNode in="b0"/></feMerge>
      <feComposite in="split" in2="any" operator="in"/><feGaussianBlur stdDeviation="0.0045" result="bent"/>
      <feColorMatrix in="map" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="rim"/>
      <feComposite in="bent" in2="rim" operator="in" result="a"/><feComposite in="SourceGraphic" in2="rim" operator="out" result="b2"/>
      <feComposite in="a" in2="b2" operator="arithmetic" k2="1" k3="1"/>
    </filter>`;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.setAttribute("aria-hidden", "true");
    svg.style.position = "absolute";
    // pill lens (round ends) and squircle lens (smooth, squarer corners): same glass, different outline
    svg.innerHTML = LENS.map(([id]) => `<filter id="${id}" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
      <feImage href="${maps[id]}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="0.32" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`).join("") +
    // the glass while you drag: red, green and blue bend by slightly different amounts, so color only
    // shows where something actually crosses the rim
    // (kept to the rim by the map's blue channel, so the middle stays pixel-sharp)
    GLASS.map(canRefract ? ([id, , , c0]) => `<filter id="${id}" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
      <feImage href="${maps[id]}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>
      ${[[0.36 - c0, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0", "r"], [0.36, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0", "g"], [0.36 + c0, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0", "b"]].map(([k, m, c]) =>
        `<feDisplacementMap in="SourceGraphic" in2="map" scale="${k}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${m}  0 0 0 1 0" result="${c}"/>`).join("")}
      <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/><feGaussianBlur stdDeviation="0.0045" result="bent"/>
      <feColorMatrix in="map" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="rim"/>
      <feComposite in="bent" in2="rim" operator="in"/><feBlend in2="SourceGraphic"/>
    </filter>` : copyFilter).join("") +
    // the settings menu: bends a white copy of the labels on a clear background (the panel is see-through,
    // so there's nothing solid behind it to bend). In light mode the last step turns white into ink.
    MENU.map(([id, , , w, h]) => {
      const map = maps[id], k = 34 / w * tall(w, h);
      return ["", "-light"].map((v) => `<filter id="${id}${v}" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
      <feImage href="${map}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>
      ${[[.92, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0", "r"], [1, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0", "g"], [1.08, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0", "b"]].map(([m, c, n]) =>
        `<feDisplacementMap in="SourceGraphic" in2="map" scale="${k * m}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${c}  0 0 0 1 0" result="${n}"/>`).join("")}
      <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/><feGaussianBlur stdDeviation="0.003" result="bent"/>
      <feColorMatrix in="map" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="rim"/>
      <feComposite in="bent" in2="rim" operator="in" result="a"/><feComposite in="SourceGraphic" in2="rim" operator="out" result="b2"/>
      <feComposite in="a" in2="b2" operator="arithmetic" k2="1" k3="1"/>${v ? `<feColorMatrix values="-.88 0 0 0 1  0 -.88 0 0 1  0 0 -.88 0 1  0 0 0 1 0"/>` : ""}
    </filter>`).join("");
    }).join("");
    document.body.appendChild(svg);
  }
  // The glass is the same on all four sides: work out the top left quarter and mirror it into the others
  function eachQuarter(d, W, H, at) {
    const put = (i, j, mx, my, rim) => { const o = (j * W + i) * 4; d[o] = 128 + mx * 127; d[o + 1] = 128 + my * 127; d[o + 2] = rim; d[o + 3] = 255; };
    for (let j = 0; j < H / 2; j++) for (let i = 0; i < W / 2; i++) at(i, j, (mx, my, rim) => {
      const I = W - 1 - i, J = H - 1 - j;
      put(i, j, mx, my, rim); put(I, j, -mx, my, rim); put(i, J, mx, -my, rim); put(I, J, -mx, -my, rim);
    });
  }
  // Where each point of the drag glass looks. The middle looks straight through. Just inside the rim it looks
  // slightly outward, so the bar's own edge shows up inside the glass; right at the rim it folds back inward,
  // which smears and mirrors whatever is close to it.
  function glassMap(r, pw) {
    const w = 116, h = 66, S = 3, W = w * S, H = h * S; // the glass at its usual size
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), img = ctx.createImageData(W, H), d = img.data;
    const sdf = (x, y) => {
      const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
      return Math.pow(Math.pow(Math.max(qx, 0), pw) + Math.pow(Math.max(qy, 0), pw), 1 / pw) + Math.min(Math.max(qx, qy), 0) - r;
    };
    eachQuarter(d, W, H, (i, j, out3) => {
      const x = (i + .5) / S, y = (j + .5) / S, dist = Math.max(0, -sdf(x, y));
      if (dist >= 22) return out3(0, 0, 0); // the middle looks straight through
      const nx = sdf(x + .5, y) - sdf(x - .5, y), ny = sdf(x, y + .5) - sdf(x, y - .5), nl = Math.hypot(nx, ny) || 1;
      const side = (nx / nl) ** 6;   // 1 at the left and right ends, 0 along the top and bottom
      const fold = side * 12.5 * Math.pow(Math.max(0, 1 - dist / 13), 1.35)          // ends: letters stretch into the rim
        + (1 - side) * (canRefract ? 6 : 5.2) * Math.pow(Math.max(0, 1 - dist / 7), 1.4);                 // top and bottom: a slim fold
      const lip = (1 - side) * (dist < 20 ? 4 * Math.pow(Math.sin(Math.PI * dist / 20), 2) : 0); // the bar's edge, seen inside
      const m = (lip - fold) / 17;
      const mx = (nx / nl) * m / tall(w, h), my = (ny / nl) * m;
      out3(mx, my, 255 * Math.max(0, Math.min(1, (18 - dist) / 3)));
    });
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }
  // The settings menu's glass moves up and down, so words cross its long edges: the bend is even all the way round.
  function menuMap(r, pw, w, h, f, deep) {
    const S = 3, W = w * S, H = h * S, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), img = ctx.createImageData(W, H), d = img.data;
    const sdf = (x, y) => {
      const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
      return Math.pow(Math.pow(Math.max(qx, 0), pw) + Math.pow(Math.max(qy, 0), pw), 1 / pw) + Math.min(Math.max(qx, qy), 0) - r;
    };
    eachQuarter(d, W, H, (i, j, out3) => {
      const x = (i + .5) / S, y = (j + .5) / S, dist = Math.max(0, -sdf(x, y));
      if (dist >= deep + 1) return out3(0, 0, 0);
      const nx = sdf(x + .5, y) - sdf(x - .5, y), ny = sdf(x, y + .5) - sdf(x, y - .5), nl = Math.hypot(nx, ny) || 1;
      const m = -f * Math.pow(Math.max(0, 1 - dist / deep), 1.3) / 17;
      out3((nx / nl) * m / tall(w, h), (ny / nl) * m, 255 * Math.max(0, Math.min(1, (deep + 1 - dist) / 3)));
    });
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }
  function refractionMap(r, pw) {
    const W = 240, H = 96, cx = W / 2, cy = H / 2;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), img = ctx.createImageData(W, H), d = img.data;
    const sdf = (x, y) => {
      const qx = Math.abs(x - cx) - (W / 2 - r), qy = Math.abs(y - cy) - (H / 2 - r);
      const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
      return Math.pow(Math.pow(ax, pw) + Math.pow(ay, pw), 1 / pw) + Math.min(Math.max(qx, qy), 0) - r;
    };
    const edge = H * 0.42;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dist = sdf(x + .5, y + .5);
      let ox = 0, oy = 0;
      if (dist < 0) {
        // outward normal from the shape's gradient
        const nx = sdf(x + 1.5, y + .5) - sdf(x - .5, y + .5), ny = sdf(x + .5, y + 1.5) - sdf(x + .5, y - .5);
        const nl = Math.hypot(nx, ny) || 1;
        const t = Math.max(0, Math.min(1, 1 + dist / edge)); // 0 in the core, 1 at the rim
        const m = t * t * t;                                   // bends hard only near the rim
        ox = (nx / nl) * m; oy = (ny / nl) * m;          // the rim shows a wider, squeezed view, like a real bubble
        // gentle magnification across the whole bubble
        ox -= ((x - cx) / (W / 2)) * 0.12; oy -= ((y - cy) / (H / 2)) * 0.12;
      }
      const i = (y * W + x) * 4;
      d[i] = 128 + ox * 127; d[i + 1] = 128 + oy * 127; d[i + 2] = 128; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }
  // only Chromium browsers draw SVG filters behind an element; Safari (every iPhone browser) bends a copy instead (carryLabels), Firefox keeps plain clear glass
  const canRefract = /Chrome\/|Chromium\/|Edg\//.test(navigator.userAgent);
  const canBend = canRefract || /AppleWebKit\//.test(navigator.userAgent);

  // The same glass for the settings menu and the to-do menu's tabs: grab the highlighted one and slide it to another.
  // Works down the side (wide panel) and across the top (small windows).
  // PAD: how far the glass reaches past the tab, R: its corners, DIP: how much the words shrink halfway between two tabs
  function bindTabGlass(nav, sel, PAD = 5, R = 17, DIP = .19) {
    const tabs = $$(sel, nav);
    const g = document.createElement("span"); g.className = "tab-glass"; g.setAttribute("aria-hidden", "true");
    g.innerHTML = `<span class="lens"><span class="warp"><span class="cut"><span class="in"></span></span></span></span><span class="edge"></span>`;
    nav.append(g); g.classList.toggle("refract", canRefract);
    const lens = $(".in", g);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let drag = null, raf = 0, landT = 0, pos = 0, vel = 0, target = 0, down = true;
    const mid = (t) => down ? t.offsetTop + t.offsetHeight / 2 : t.offsetLeft + t.offsetWidth / 2;
    const near = (p) => tabs.reduce((a, b) => Math.abs(mid(b) - p) < Math.abs(mid(a) - p) ? b : a);
    // a copy of the labels rides inside the glass, a touch bigger; the real ones are cut out where the glass is
    const copy = () => {
      lens.innerHTML = "";
      for (const t of tabs) {
        const c = document.createElement("span"), cs = getComputedStyle(t);
        c.innerHTML = t.innerHTML;
        for (const k of ["flexDirection", "gap", "padding", "fontSize", "fontWeight", "fontFamily", "letterSpacing", "lineHeight", "alignItems", "justifyContent"]) c.style[k] = cs[k];
        Object.assign(c.style, { left: t.offsetLeft + "px", top: t.offsetTop + "px", width: t.offsetWidth + "px", height: t.offsetHeight + "px" });
        lens.append(c);
      }
    };
    const cutOut = (x, y, w, h) => {
      const r = Math.min(R, h / 2, w / 2);
      for (const t of tabs) {
        const l = x - t.offsetLeft, o = y - t.offsetTop;
        if (o > t.offsetHeight || o + h < 0 || l > t.offsetWidth || l + w < 0) { t.style.clipPath = ""; continue; }
        t.style.clipPath = `path(evenodd, "M-20 -20H600V200H-20Z M${l + r} ${o}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z")`;
      }
    };
    const place = (p, on, t = near(p)) => {
      const pad = on ? PAD : 0, w = t.offsetWidth + pad * 2, h = t.offsetHeight + pad * 2;
      g.style.width = w + "px"; g.style.height = h + "px";
      const x = down ? t.offsetLeft - pad : p - w / 2, y = down ? p - h / 2 : t.offsetTop - pad;
      // bigger over a word; between two words it takes in a little more, so neither disappears
      const off = Math.min(1, Math.abs(p - mid(t)) / ((down ? t.offsetHeight : t.offsetWidth) / 2)), scale = on ? 1.07 - DIP * off * off * (3 - 2 * off) : 1;
      g.style.transform = `translate(${x}px, ${y}px)`;
      lens.style.transformOrigin = `${x + w / 2}px ${y + h / 2}px`;
      lens.style.transform = `translate(${-x}px, ${-y}px) scale(${scale})`;
      if (on) cutOut(x, y, w, h);
    };
    const step = () => { vel = (vel + (target - pos) * .3) * .42; pos += vel; place(pos, true); raf = requestAnimationFrame(step); };
    nav.addEventListener("pointerdown", (e) => {
      const act = e.target.closest(sel + ".active");
      if (!act || e.button > 0) return;
      down = getComputedStyle(nav).flexDirection === "column";
      drag = { id: e.pointerId, from: down ? e.clientY : e.clientX, c0: mid(act), moved: false };
    });
    nav.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const box = nav.getBoundingClientRect(), z = box.width / (nav.offsetWidth || 1) || 1; // CSS zoom on big screens
      const d = ((down ? e.clientY : e.clientX) - drag.from) / z;
      if (!drag.moved && Math.abs(d) < 4) return;
      const lo = mid(tabs[0]), hi = mid(tabs[tabs.length - 1]);
      let t = drag.c0 + d;
      if (t < lo) t = lo - Math.sqrt(lo - t) * 1.1; else if (t > hi) t = hi + Math.sqrt(t - hi) * 1.1; // rubber past the ends
      if (!drag.moved) {
        drag.moved = true; nav.setPointerCapture(e.pointerId);
        clearTimeout(landT); cancelAnimationFrame(raf); copy(); nav.classList.toggle("down", down);
        nav.classList.remove("landing"); pos = drag.c0; vel = 0; place(pos, false); void g.offsetWidth;
        nav.classList.add("jelly");
        if (!reduce) raf = requestAnimationFrame(step);
      }
      target = t;
      if (reduce) place(pos = t, true);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null;
      if (!moved) return;
      cancelAnimationFrame(raf);
      const to = near(target); // where the pointer let go, not where the glass has got to
      nav.classList.add("landing"); place(mid(to), false, to); tabs.forEach((x) => (x.style.clipPath = "")); // the glass shrinks onto the highlight and melts into it
      if (!to.classList.contains("active")) to.click();
      landT = setTimeout(() => { nav.classList.remove("jelly", "landing"); }, 340);
    };
    nav.addEventListener("pointerup", end);
    nav.addEventListener("pointercancel", end);
  }

  function bindPillDrag() {
    const nav = navEl();
    if (canBend) (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => buildRefraction(() => {
      if (canRefract) nav.classList.add("refract"); else { carryLabels(); $$(".tab-glass").forEach((g) => g.classList.add("refract")); }
    }), { timeout: 2500 });
    $("#lens").innerHTML = modeBtns().map((b) => `<span>${b.textContent}</span>`).join("");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // spring state (all in px inside the bar)
    const sp = { x: 0, v: 0, w: 0, target: 0, grab: 0, raf: 0, active: false, released: false, best: null };
    let drag = null;
    const bounds = () => { const b = modeBtns(); return [b[0].offsetLeft + b[0].offsetWidth / 2, b[b.length - 1].offsetLeft + b[b.length - 1].offsetWidth / 2]; };

    function step() {
      // position: follows the pointer (or the chosen mode after release) and stops without bouncing
      const k = 0.3, d = 0.42;
      sp.v = (sp.v + (sp.target - sp.x) * k) * d;
      sp.x += sp.v;
      // swells out of the highlight when picked up, then holds its shape; speed only leans it a touch wider
      sp.grab += (1 - sp.grab) * 0.26;
      const stretch = Math.min(0.02, Math.abs(sp.v) * 0.001);
      sp.w += (widthAt(sp.x) - sp.w) * 0.2;
      renderLens(sp.x, sp.w, .9 + sp.grab * .1 + stretch, .82 + sp.grab * .18 - stretch * .5);
      const settled = sp.released && ((performance.now() - sp.relT > 240 && Math.abs(sp.target - sp.x) < 3) || Math.abs(sp.target - sp.x) < 0.8 && Math.abs(sp.v) < 0.25);
      if (settled) return land();
      sp.raf = requestAnimationFrame(step);
    }
    // The newly picked name turns bold, which slides all the names over a little: aim the shrinking glass at where
    // the line really is, and stay with it while the names settle
    function centerOnLine() {
      const act = $(".mode.active", nav), pill = pillEl();
      const z = pill.getBoundingClientRect().width / (parseFloat(pill.style.getPropertyValue("--w")) + 36) || 1; // CSS zoom on big and small screens (the glass is 36px wider than the name)
      const spot = () => { const n = nav.getBoundingClientRect(), r = act.getBoundingClientRect(); return [(r.left - n.left) / z, r.width / z]; };
      const [x0, w] = spot();
      pill.style.setProperty("--land-x", x0 - nav.clientLeft - parseFloat(pill.style.getPropertyValue("--x")) + "px");
      pill.style.setProperty("--land-w", w + "px");
      const follow = () => {
        if (!nav.classList.contains("ink-land")) { pill.style.translate = ""; return; }
        pill.style.translate = spot()[0] - x0 + "px";
        requestAnimationFrame(follow);
      };
      requestAnimationFrame(follow);
    }
    function land() {
      cancelAnimationFrame(sp.raf); sp.active = false;
      renderLens(sp.target, widthAt(sp.target), 1, 1);
      // Ink: the glass shrinks to a small capsule over the underline, then fades out. Squircle: it drops into the slot and fills with the highlight.
      const cls = document.body.dataset.shape === "ink" ? "ink-land" : "fit-land";
      // short and calm, so it also plays with reduced motion on
      if (cls === "ink-land") { clearMasks(); centerOnLine(); }
      nav.classList.add(cls);
      setTimeout(() => { if (sp.active) return; nav.classList.remove("jelly", cls); clearMasks(); }, cls === "ink-land" ? 560 : 480);
    }

    nav.addEventListener("pointerdown", (e) => {
      const act = e.target.closest(".mode.active");
      if (!act || e.button > 0) return;
      drag = { startX: e.clientX, c0: act.offsetLeft + act.offsetWidth / 2, moved: false, id: e.pointerId };
      nav.setPointerCapture(e.pointerId);
    });
    nav.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const z = nav.getBoundingClientRect().width / (nav.offsetWidth || 1) || 1; // CSS zoom on big screens
      const dx = (e.clientX - drag.startX) / z;
      if (!drag.moved && Math.abs(dx) < 4) return;
      const [lo, hi] = bounds();
      // past the ends it resists like stretched rubber
      let t = drag.c0 + dx;
      if (t < lo) t = lo - Math.sqrt(lo - t) * 1.3; else if (t > hi) t = hi + Math.sqrt(t - hi) * 1.3;
      if (!drag.moved) {
        drag.moved = true;
        cancelAnimationFrame(sp.raf);
        prepLens();
        nav.classList.remove("landing", "ink-land", "fit-land"); nav.classList.add("jelly");
        Object.assign(sp, { x: drag.c0, v: 0, w: widthAt(drag.c0), grab: 0, released: false, active: true });
        if (reduce) { sp.x = t; }
        sp.raf = requestAnimationFrame(step);
      }
      sp.target = t;
      if (reduce) { sp.x = t; sp.v = 0; }
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      if (!moved) return;
      suppressClick = true; setTimeout(() => (suppressClick = false), 0);
      let best = null, bestD = Infinity; // nearest to the pointer: after a quick flick the glass is still catching up
      for (const b of modeBtns()) { const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - sp.target); if (d < bestD) { bestD = d; best = b; } }
      if (best.dataset.mode !== timer.mode) {
        if (strictBlocks("switch modes")) best = modeBtns().find((b) => b.dataset.mode === timer.mode) || best;
        else switchMode(best.dataset.mode);
      }
      sp.target = best.offsetLeft + best.offsetWidth / 2;
      sp.released = true; sp.relT = performance.now();
      if (reduce) { sp.x = sp.target; sp.v = 0; }
    };
    nav.addEventListener("pointerup", end);
    nav.addEventListener("pointercancel", end);
  }

  // ---------- Timer ----------
  const timer = state.timer;
  let tickHandle = null;
  const isRunning = () => !!timer.endAt;
  // Seconds in the session on the clock. It is fixed when the session starts, so changing
  // the lengths in Settings halfway doesn't change what gets logged.
  const sessionLen = () => (timer.len || planned(timer.mode)) * 60;
  // "No limit" counts up from 0:00 until you stop. Underneath it is a 4 hour session that shows the time done
  // instead of the time left, so pausing, laps, refreshing and several tabs work the same, and a forgotten one ends.
  const OPEN_LEN = 240;
  const planned = (mode) => (mode === "focus" && state.behavior.countUp ? OPEN_LEN : state.durations[mode]);
  const isUp = () => timer.mode === "focus" && !!(timer.len ? timer.up : state.behavior.countUp);
  // how full the ring, hand and tab icon are: what's left of the session, or the current hour when counting up
  const progress = () => {
    const total = sessionLen(), left = currentRemaining();
    return isUp() ? ((total - left) / 3600) % 1 : total ? Math.max(0, Math.min(1, left / total)) : 0;
  };
  function currentRemaining() {
    if (timer.endAt) return Math.max(0, (timer.endAt - Date.now()) / 1000);
    if (timer.remaining == null) timer.remaining = planned(timer.mode) * 60;
    return timer.remaining;
  }

  // ---------- Strict mode ----------
  // During a running focus session: no pausing, skipping, resetting or switching modes.
  // Pressing pause twice within 4 seconds gives up the session (it is not counted).
  const strictLocked = () => state.behavior.strict && isRunning() && timer.mode === "focus" && !isUp(); // counting up has no end to wait for
  function strictBlocks(what) {
    if (!strictLocked()) return false;
    toast(`Strict mode is on. You can't ${what} until this focus session ends.`);
    return true;
  }
  let giveUpArmed = 0;
  function strictPause() {
    if (Date.now() - giveUpArmed < 4000) {
      giveUpArmed = 0;
      window.dispatchEvent(new CustomEvent("focus-abandoned", { detail: { minutes: Math.round((sessionLen() - currentRemaining()) / 60) } }));
      timer.endAt = null; timer.remaining = planned("focus") * 60; timer.lapped = 0; timer.len = 0;
      dropHabit(true);
      save(); stopLoop(); renderControls(); renderClock();
      toast("Session given up. It won't count toward your stats.");
      return;
    }
    giveUpArmed = Date.now();
    toast("Strict mode is on. Press pause again to give up this session.");
  }
  let awaySince = 0, awayNote = null, leaves = 0;
  document.addEventListener("visibilitychange", () => {
    if (!strictLocked() || !state.behavior.strictNudge) return;
    if (document.hidden) {
      awaySince = Date.now(); leaves++;
      clearTimeout(awayNote);
      awayNote = setTimeout(() => {
        if (document.hidden && "Notification" in window && Notification.permission === "granted")
          new Notification("Your focus session is still running", { body: "Come back and finish it." });
      }, 15000);
    } else {
      clearTimeout(awayNote);
      const s = Math.round((Date.now() - awaySince) / 1000);
      if (s >= 3) toast(`You were away for ${s < 60 ? s + "s" : Math.round(s / 60) + " min"}. Back to it.`);
    }
  });

  function start() {
    if (isRunning()) return;
    if (!timer.len) { timer.up = isUp(); timer.len = planned(timer.mode); }
    timer.tab = TAB;
    if (timer.mode === "focus" && currentRemaining() >= sessionLen() - 1) leaves = 0;
    timer.endAt = Date.now() + currentRemaining() * 1000;
    timer.remaining = null;
    save(); loop(); renderControls();
    if (state.behavior.notify && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
  }
  function pause() {
    if (!isRunning()) return;
    if (strictLocked()) return strictPause();
    timer.remaining = currentRemaining();
    timer.endAt = null; timer.stopped = Date.now();
    save(); stopLoop(); renderControls(); renderClock();
  }
  function reset() {
    if (strictBlocks("reset")) return;
    countEarly();
    timer.warned = false;
    timer.endAt = null; timer.remaining = planned(timer.mode) * 60; timer.lapped = 0; timer.len = 0;
    save(); stopLoop(); renderControls(); renderClock();
  }
  // Stopping a focus session before the end still counts the minutes done, dated to when they were done.
  // Giving up in strict mode is the exception: that session doesn't count.
  function countEarly() {
    if (timer.mode !== "focus" || !timer.len) return; // no length yet: nothing was started, so a new length has nothing to save
    if (undone() >= 1) logTime(Math.round(undone()), { at: lastAt(), leaves, early: true });
    dropHabit(true);
  }
  const undone = () => (sessionLen() - currentRemaining()) / 60 - (timer.lapped || 0); // minutes of this session that aren't logged yet
  const lastAt = () => (isRunning() ? Math.min(Date.now(), timer.endAt) : timer.stopped || Date.now());
  // where minutes go: to focus, or to the habit being timed (stats.js keeps those apart, so the goal, streak and charts stay about focus)
  function logTime(minutes, more, lap = false) {
    const h = state.habit;
    if (h.id) window.dispatchEvent(new CustomEvent("habit-time", { detail: { minutes, id: h.id, name: h.name, lap, ...more } }));
    else window.dispatchEvent(new CustomEvent(lap ? "focus-lap" : "focus-complete", { detail: { minutes, task: state.task.trim(), todoId: state.taskTodo || "", ...more } }));
  }

  // ---------- Timing a habit ----------
  // It takes the task's place for one session. After that the task from before comes back, so the next session isn't counted as the habit.
  function putTask(text, todo) { state.task = text; state.taskTodo = todo; $("#task-input").value = text; }
  function takeHabit(id, name) {
    if (state.habit.id === id) return;
    bankSession();
    const { task, todo } = state.habit.id ? state.habit : { task: state.task, todo: state.taskTodo };
    state.habit = { id, name, task, todo };
    putTask(name, ""); save(); window.dispatchEvent(new Event("habit-now"));
  }
  function dropHabit(back) {
    const { id, task, todo } = state.habit;
    if (!id) return;
    state.habit = { id: "", name: "", task: "", todo: "" };
    if (back) putTask(task, todo);
    save(); window.dispatchEvent(new Event("habit-now"));
  }
  // switching between a habit and a task halfway: what's done so far stays with the one it was done on
  function bankSession() {
    if (timer.mode !== "focus" || !timer.len || undone() < 1) return;
    const minutes = Math.round(undone()), at = lastAt();
    timer.lapped = (timer.lapped || 0) + minutes;
    logTime(minutes, { at, leaves, early: true });
  }
  // { id, name }: make a habit the task, or with go, start or pause it. No id: back to the task from before
  window.addEventListener("time-habit", (e) => {
    const { id = "", name = "", go } = e.detail || {};
    if (!id) { if (state.habit.id) { bankSession(); dropHabit(true); } return; }
    if (!go) return takeHabit(id, name);
    if (state.habit.id === id && timer.mode === "focus") return isRunning() ? pause() : start();
    if (strictBlocks("switch")) return;
    countEarly(); setMode("focus"); takeHabit(id, name); start();
  });
  // the focus session going on now (or paused): its to-do and the whole minutes that aren't logged yet
  window.liveFocus = () => {
    const on = timer.mode === "focus" && !!timer.len;
    return { todo: state.taskTodo || "", habit: state.habit.id, name: state.habit.name, on, running: on && isRunning(), min: on ? Math.max(0, Math.floor((sessionLen() - currentRemaining()) / 60 + .001) - (timer.lapped || 0)) : 0 };
  };
  function switchMode(mode) { countEarly(); setMode(mode); }
  // Lap: log the part of the focus session done so far (e.g. before switching subjects)
  // and keep the clock running. The rest of the session is logged when it ends.
  function lap() {
    if (timer.mode !== "focus") return;
    const done = undone();
    if (done < 1) { toast("Too short to lap. Give it at least a minute."); return; }
    const minutes = Math.round(done);
    timer.lapped = (timer.lapped || 0) + minutes; save();
    logTime(minutes, {}, true);
  }
  function setMode(mode, autostart = false) {
    timer.warned = false;
    timer.mode = mode; timer.endAt = null; timer.remaining = planned(mode) * 60; timer.lapped = 0; timer.len = 0;
    stopLoop(); save();
    $$(".mode").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
    placePill();
    renderClock(); renderControls();
    if (autostart) start();
  }
  function nextMode() {
    if (timer.mode === "focus") {
      timer.completed++;
      return timer.completed % state.durations.interval === 0 ? "long" : "short";
    }
    return "focus";
  }
  function finish() {
    // the same timer open in another tab may have finished it a moment ago: take over what it saved, so it counts once
    const saved = !store.full && store.read(STORE_KEY)?.timer;
    if (saved && saved.endAt !== timer.endAt) return adopt(localStorage.getItem(STORE_KEY));
    const was = timer.mode, at = Math.min(Date.now(), timer.endAt || Date.now());
    const late = Date.now() - at > 120e3; // it ended while the app was closed or the computer slept: don't roll into the next one
    const habit = was === "focus" ? state.habit.name : "";
    if (was === "focus") logTime(Math.max(0, sessionLen() / 60 - (timer.lapped || 0)), { at, leaves, strict: !!state.behavior.strict });
    dropHabit(true);
    if (state.behavior.chime) chime();
    notify(habit ? `Done: ${habit}` : was === "focus" ? "Focus session done" : "Break's over", was === "focus" ? "Nice work. Take a break." : "Time to focus again.");
    window.dispatchEvent(new Event("session-end"));
    const next = nextMode();
    renderSessions();
    setMode(next, state.behavior.autoStart && !late);
    toast(habit ? `Done: ${habit}. Take a break.` : was === "focus" ? "Session done. Take a break." : "Break's over.");
  }
  // With the app open in two tabs, the one that started the timer ends it. The others wait a moment for that,
  // and only end it themselves if that tab is gone.
  const TAB = sessionStorage.getItem("focus-timer:tab") || Math.random().toString(36).slice(2);
  sessionStorage.setItem("focus-timer:tab", TAB);
  let dueFor = 0, dueAt = 0;
  // Two tabs reaching the end together take turns, and the lock is held until the others have heard about it
  function endOnce() {
    const end = timer.endAt;
    if ((timer.tab === TAB && Date.now() - end < 900) || !navigator.locks) return finish();
    dueAt = Date.now() + 1500;
    navigator.locks.request("focus-timer:end", { ifAvailable: true }, (lock) => {
      if (!lock || timer.endAt !== end) return;
      finish();
      return new Promise((done) => setTimeout(done, 800));
    }).catch(() => { if (timer.endAt === end) finish(); });
  }
  // Another tab changed something: show it here too
  function adopt(raw) {
    if (raw == null) return location.reload(); // reset or erased there
    let n; try { n = readState(JSON.parse(raw)); } catch { return; }
    const look = (s) => JSON.stringify([s.theme, s.clock, s.bg, s.scenes, s.shape]), changed = look(n) !== look(state);
    const mine = state.timer, lengths = JSON.stringify(n.durations) !== JSON.stringify(state.durations);
    for (const k of Object.keys(mine)) if (!(k in n.timer)) delete mine[k];
    n.timer = Object.assign(mine, n.timer); // the timer object is shared around, so it is updated in place
    for (const k of Object.keys(state)) if (!(k in n)) delete state[k];
    Object.assign(state, n);
    if (lengths) for (const [id, key] of [["#d-focus", "focus"], ["#d-short", "short"], ["#d-long", "long"], ["#d-interval", "interval"]]) $(id).value = state.durations[key];
    if (document.activeElement !== $("#task-input")) $("#task-input").value = state.task;
    if (changed) { applyAll(); renderPresets(); }
    $$(".mode").forEach((b) => b.classList.toggle("active", b.dataset.mode === timer.mode));
    placePill(); renderSessions(); renderClock(); renderControls();
    if (isRunning()) loop(); else stopLoop();
  }
  store.onOtherTab(STORE_KEY, adopt);
  function loop() {
    stopLoop();
    const tick = () => {
      if (currentRemaining() <= 0) {
        if (dueFor !== timer.endAt) { dueFor = timer.endAt; dueAt = Date.now() + (timer.tab === TAB ? 0 : 1000 + Math.random() * 1500); }
        if (Date.now() >= dueAt) { endOnce(); return; }
      }
      renderClock();
    };
    tick();
    tickHandle = setInterval(tick, 250);
  }
  function stopLoop() { clearInterval(tickHandle); tickHandle = null; }

  // ---------- Keep the screen on while the timer runs ----------
  let awake = null, asking = false;
  async function keepAwake() {
    if (!navigator.wakeLock || asking) return;
    if (!isRunning()) { awake?.release().catch(() => {}); awake = null; return; }
    if (awake || document.hidden) return; // the browser drops it when the tab is hidden: asked again on the way back
    asking = true;
    try {
      const w = await navigator.wakeLock.request("screen");
      awake = w; w.addEventListener("release", () => { if (awake === w) awake = null; });
    } catch { /* low battery or not allowed: the screen just follows the device's own settings */ }
    asking = false;
    if (!isRunning()) keepAwake(); // stopped while it was asking
  }
  document.addEventListener("visibilitychange", keepAwake);

  function renderControls() {
    const b = $("#start-btn");
    b.textContent = isRunning() ? "Pause" : (currentRemaining() < sessionLen() ? "Resume" : "Start");
    b.classList.toggle("running", isRunning());
    window.dispatchEvent(new CustomEvent("timer-state", { detail: { running: isRunning(), mode: timer.mode } }));
    keepAwake();
    const lock = strictLocked(), open = isUp() && (isRunning() || currentRemaining() < sessionLen());
    $("#skip-btn").title = open ? "Done: save it and take a break (S)" : "Skip (S)";
    $("#reset-btn").title = open ? "Stop and save (R)" : "Reset (R)";
    b.classList.toggle("locked", lock);
    b.title = lock ? "Strict mode: press twice to give up" : "Start / pause (Space)";
    $("#reset-btn").classList.toggle("locked", lock);
    $("#skip-btn").classList.toggle("locked", lock);
    $("#lap-btn").hidden = !(timer.mode === "focus" && (isRunning() || currentRemaining() < sessionLen()));
    $("#modes").classList.toggle("locked", lock);
    const strict = !!state.behavior.strict; // hides the widgets, see pagewidgets.js
    if (document.body.classList.contains("strict") !== strict) { document.body.classList.toggle("strict", strict); window.dispatchEvent(new Event("strict-changed")); }
    const zenOn = localStorage.getItem("focus-timer:zen") !== "off";
    document.body.classList.toggle("zen", zenOn && isRunning() && !$("#panel").classList.contains("open"));
  }
  function renderSessions() {
    const n = state.durations.interval;
    const done = timer.completed % n;
    $("#sessions").innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i < done ? "done" : ""}"></span>`).join("");
  }

  let audioCtx;
  const SOUNDS = {
    chime:   { type: "sine",     notes: [[660, 0], [880, .25], [990, .5]], len: .8 },
    bell:    { type: "sine",     notes: [[523.25, 0], [1046.5, 0], [1568, 0], [523.25, 1.1], [1046.5, 1.1]], len: 1.8 },
    digital: { type: "square",   notes: [[1760, 0], [1760, .16], [1760, .32], [1760, .7], [1760, .86], [1760, 1.02]], len: .1 },
    soft:    { type: "triangle", notes: [[440, 0], [554.37, .35], [659.25, .7]], len: 1.2 },
    tick:    { type: "sine",     notes: [[880, 0], [880, .3]], len: .25 },
  };
  function chime(kind = state.behavior.sound) {
    try {
      const snd = SOUNDS[kind] || SOUNDS.chime;
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const vol = Math.max(0.0002, (state.behavior.volume ?? 70) / 100 * (snd.type === "square" ? .08 : .3));
      const t0 = audioCtx.currentTime + .02;
      for (const [f, d] of snd.notes) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = snd.type; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(vol, t0 + d + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + snd.len);
        o.connect(g).connect(audioCtx.destination);
        o.start(t0 + d); o.stop(t0 + d + snd.len + .05);
      }
    } catch { /* audio not available */ }
  }
  function notify(title, body) {
    if (!state.behavior.notify || !("Notification" in window) || Notification.permission !== "granted") return;
    try { new Notification(title, { body, tag: "focus-timer", icon: favicon.toDataURL?.() }); } catch { /* ignore */ }
  }

  // Favicon that shows the session's progress as a ring while the timer runs
  const favicon = document.createElement("canvas");
  favicon.width = favicon.height = 64;
  let favLink = null, lastFav = "";
  // ---------- Logo shapes: outline + filled right half, shared by the header logo, the picker and the favicon ----------
  const LOGOS = {
    circle:   { name: "Circle",   o: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z", h: "M12 3a9 9 0 0 1 0 18z" },
    square:   { name: "Square",   p: "M12 3.5H16a4.5 4.5 0 0 1 4.5 4.5v8a4.5 4.5 0 0 1-4.5 4.5H8a4.5 4.5 0 0 1-4.5-4.5V8A4.5 4.5 0 0 1 8 3.5z", o: "M8 3.5h8a4.5 4.5 0 0 1 4.5 4.5v8a4.5 4.5 0 0 1-4.5 4.5h-8a4.5 4.5 0 0 1-4.5-4.5v-8a4.5 4.5 0 0 1 4.5-4.5z", h: "M12 3.5h4a4.5 4.5 0 0 1 4.5 4.5v8a4.5 4.5 0 0 1-4.5 4.5h-4z" },
    triangle: { name: "Triangle", o: "M12 3.5L21 19.5H3z", h: "M12 3.5L21 19.5H12z" },
    hexagon:  { name: "Hexagon",  o: "M12 3L19.8 7.5V16.5L12 21L4.2 16.5V7.5z", h: "M12 3L19.8 7.5V16.5L12 21z" },
    diamond:  { name: "Diamond",  o: "M12 2.5L21.5 12L12 21.5L2.5 12z", h: "M12 2.5L21.5 12L12 21.5z" },
  };
  const lenCache = {};
  const shapeLen = (d) => lenCache[d] ??= (() => { const e = document.createElementNS("http://www.w3.org/2000/svg", "path"); e.setAttribute("d", d); return e.getTotalLength() || 60; })();
  const logoKey = () => { const k = localStorage.getItem("focus-timer:logo"); return LOGOS[k] ? k : "circle"; };
  window.currentLogo = () => LOGOS[logoKey()]; // the recap picture draws the same mark
  window.themeLooks = () => Object.keys(THEMES).filter((k) => THEMES[k].group !== "Retired").map((k) => ({ key: k, name: THEMES[k].name, calm: THEMES[k].group === "Calm", ...variant(k, state.theme.mode || nativeMode(state.theme)) })); // for it to be saved in another theme
  // the GitHub heatmap animates the same blobs when a live gradient is on
  window.liveInfo = () => {
    if (state.bg.type !== "live" || !LIVE[state.bg.live]) return null;
    const look = liveLook(state.bg.live, nativeMode(state.theme));
    return { id: state.bg.live, base: look.base, blobs: look.blobs, speed: state.bg.liveSpeed || 1, dim: state.bg.liveDim || 0 };
  };
  const logoSVG = (k, cls = "logo") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path class="lo" d="${LOGOS[k].o}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path class="lh" d="${LOGOS[k].h}" fill="currentColor"/></svg>`;
  function applyLogo() {
    const k = logoKey(), old = $(".brand .logo");
    if (old) old.outerHTML = logoSVG(k);
    document.body.dataset.logo = k;
    $$("#logo-pick button").forEach((b) => { b.classList.toggle("active", b.dataset.logo === k); b.setAttribute("aria-pressed", b.dataset.logo === k); });
    lastFav = null; drawFavicon(isRunning() ? progress() : null, isRunning());
  }
  function bindLogoPicker() {
    const box = $("#logo-pick");
    if (box) {
      box.innerHTML = Object.entries(LOGOS).map(([k, l]) => `<button type="button" data-logo="${k}" title="${l.name}" aria-label="${l.name}">${logoSVG(k, "")}</button>`).join("");
      box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; localStorage.setItem("focus-timer:logo", b.dataset.logo); applyLogo(); };
    }
    applyLogo();
  }

  function drawFavicon(frac, running) {
    if (!state.behavior.title) frac = null;
    const t = state.theme, accent = t.accent, bg = t.bg1;
    const shape = logoKey();
    const key = (frac == null || !running ? "idle" : Math.round(frac * 60) + timer.mode) + accent + bg + shape;
    if (key === lastFav) return;
    lastFav = key;
    const c = favicon.getContext("2d");
    c.clearRect(0, 0, 64, 64);
    // theme background tile so the accent always has contrast in the browser tab
    c.fillStyle = bg; c.beginPath();
    if (c.roundRect) c.roundRect(0, 0, 64, 64, 16); else c.rect(0, 0, 64, 64);
    c.fill();
    c.lineWidth = 7; c.lineCap = "round";
    if (key.startsWith("idle")) { // same mark as the logo: a ring with its right half filled
      const L = LOGOS[shape], k = 19 / 9;
      c.save(); c.translate(32 - 12 * k, 32 - 12 * k); c.scale(k, k);
      c.lineWidth = 3.2; c.lineJoin = "round"; c.strokeStyle = c.fillStyle = accent;
      c.stroke(new Path2D(L.o)); c.fill(new Path2D(L.h)); c.restore();
    } else { // progress traced around the chosen shape's outline, clockwise from the top
      const L = LOGOS[shape], d = L.p || L.o, k = 20 / 9, path = new Path2D(d), len = shapeLen(d);
      c.save(); c.translate(32 - 12 * k, 32 - 12 * k); c.scale(k, k);
      c.lineWidth = 7 / k; c.lineJoin = "round"; c.lineCap = "round"; c.strokeStyle = accent;
      c.globalAlpha = 0.3; c.stroke(path); c.globalAlpha = 1;
      const done = len * (1 - frac);
      if (done > 0.01) { c.setLineDash([done, len + 1]); c.stroke(path); }
      c.restore();
    }
    if (!favLink) favLink = document.querySelector("link[rel~=icon]") || document.head.appendChild(Object.assign(document.createElement("link"), { rel: "icon" }));
    favLink.type = "image/png";
    favLink.href = favicon.toDataURL("image/png");
  }

  // ---------- Panel & inputs ----------
  // While a side menu slides, skip the drawing work nobody can see, so it stays smooth on built-in graphics too (see body.gliding)
  let glideEnd = 0;
  window.menuGlide = () => {
    const photo = ["#bg-image", "#bg-video"].some((s) => $(s).classList.contains("on"));
    document.body.classList.add("gliding"); document.body.classList.toggle("glide-soft", !photo); clearTimeout(glideEnd);
    glideEnd = setTimeout(() => document.body.classList.remove("gliding", "glide-soft"), 500);
  };

  function openPanel(open) {
    const p = $("#panel"), was = p.classList.contains("open");
    p.classList.toggle("open", open ?? !was);
    if (p.classList.contains("open") !== was) window.menuGlide();
    p.setAttribute("aria-hidden", !p.classList.contains("open"));
    if (p.classList.contains("open")) lookKind = "", setTimeout(() => loadFonts(Object.keys(FONT_SPECS)), 500); // for the previews; after the slide, so it doesn't stutter
    if (p.classList.contains("open") && $("#live-list")?.dataset.stale) renderLiveList();
    renderControls();
  }

  // Options few people touch wait behind a "More" at the end of their section
  function bindRare() {
    for (const sec of $$(".set-group:has(.rare)")) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "set-more"; b.innerHTML = `<span>More</span>${icon("chevron")}`;
      const show = (on) => { sec.classList.toggle("more", on); b.setAttribute("aria-expanded", on); b.firstChild.textContent = on ? "Less" : "More"; };
      b.onclick = () => show(!sec.classList.contains("more"));
      show(false);
      $$(".rare", sec).at(-1).after(b);
      sec.showRare = () => show(true);
    }
  }

  // Search over every option in the advanced settings; picking a result opens its tab and points it out.
  // Other words people might use, by control id or section title
  const FIND_WORDS = {
    "Durations (minutes)": "length time session preset 25 50 90 pomodoro", "d-focus": "length time session minutes", "d-interval": "sessions rounds", "auto-start": "automatic", "note-ask": "notes",
    "goal-h": "target", "goal-show": "streak", "chime": "mute alarm noise", "alert-sound": "alarm bell chime", "alert-vol": "loud quiet sound", "notify": "popup alert", "strict": "lock block focus", "strict-nudge": "distraction leave",
    "Time style": "clock face look flip ring analog digital words", "clock-size": "bigger smaller time", "clock-font": "typeface numbers", "clock-weight": "bold thin", "clock-color": "custom time", "pb-color": "custom", "pb-h": "height thin thick", "pb-w": "length", "pb-dir": "fill drain countdown", "live-on": "time of day current", "live-tz": "country city", "live-24": "12 24 hour am pm",
    "Presets": "theme colors dark light", "c-bg1": "background color", "c-bg2": "background color", "c-font": "typeface text", "shape-pick": "shape pill squircle ink rounded", "c-blur": "glass", "My themes": "saved save", "Share / import theme": "link copy friend",
    "Live gradients": "moving background wallpaper animated", "live-speed": "speed animation", "bg-dim-range": "dark brightness", "yt-volume": "sound music", "YouTube background": "video link", "Your scenes": "saved videos", "Image background": "photo picture wallpaper link",
    "q-show": "quote", "q-sets": "gita kobe", "q-every": "how often change", "Your own quotes": "add write custom", "logo-pick": "icon", "dock-pick": "calendar tabs layout left list", "ui-task": "task", "ui-zen": "clean minimal focus", "ui-opacity": "transparent faint",
    "Google Calendar": "events", "Sync devices": "phone chromebook computer share data", "GitHub profile": "heatmap readme", "Backup": "export import save file data", "Start fresh": "reset erase delete clear", "App": "install desktop",
  };
  function bindFind() {
    const input = $("#set-find"), out = $("#set-results"), panel = $("#panel");
    const shut = (el, top) => { for (; el && el !== top; el = el.parentElement) if (el.hidden) return true; return false; };
    const words = (el) => [...el.childNodes].map((n) => (n.nodeType === 3 || n.matches?.("span:not(.stepper, .seg)") ? n.textContent : "")).join(" ").replace(/\s+/g, " ").trim();
    let hits = [], at = 0;
    const index = () => $$(".tab-body", panel).flatMap((body) => {
      const tab = $(`.tab[data-tab="${body.dataset.body}"]`), name = tab.textContent.trim(), gone = (el) => getComputedStyle(el).display === "none";
      if (gone(tab)) return []; // phones leave some out
      return $$(".set-group", body).filter((g) => !shut(g, body) && !gone(g)).flatMap((g) => {
        const title = $("h3", g).textContent, open = g.classList.contains("more");
        g.classList.add("more"); // count the tucked ones in
        const shown = $$(".row, .q-sets-row", g).filter((r) => !shut(r, g) && !gone(r));
        g.classList.toggle("more", open);
        const rows = shown.map((r) => {
          const id = $$("input, select, [id]", r).map((x) => x.id).find((x) => FIND_WORDS[x]);
          return { tab, el: r, name: words(r), where: title === name ? name : `${name} \u00b7 ${title.replace(" (minutes)", "")}`, also: FIND_WORDS[id] || "" };
        });
        const inside = $$(".preset, .live-tile, .style-opt, .row-btns .btn", g).map((x) => x.textContent).join(" ");
        return [{ tab, el: g, name: title.replace(" (minutes)", ""), where: name, also: `${FIND_WORDS[title] || ""} ${inside}` }, ...rows];
      });
    }).concat([
      { name: "Light or dark mode", where: "Press L", also: "night day theme bright", run: () => $("#mode-btn").click() },
      { name: "Keyboard shortcuts", where: "Press ?", also: "keys hotkeys", run: () => { openPanel(false); $("#help-btn").click(); } },
    ]);
    const clear = () => { input.value = ""; hits = []; out.hidden = true; out.textContent = ""; panel.classList.remove("finding"); };
    const mark = () => $$(".set-hit", out).forEach((b, i) => { b.classList.toggle("at", i === at); if (i === at) b.scrollIntoView({ block: "nearest" }); });
    const go = (h) => {
      clear();
      if (h.run) return h.run();
      h.tab.click();
      if (h.el.closest(".rare")) h.el.closest(".set-group").showRare();
      h.el.scrollIntoView({ block: h.el.offsetHeight > 300 ? "start" : "center" });
      h.el.classList.remove("found"); void h.el.offsetWidth; h.el.classList.add("found");
      h.el.addEventListener("animationend", () => h.el.classList.remove("found"), { once: true });
      $("input, select, button, textarea", h.el)?.focus({ preventScroll: true });
    };
    const find = () => {
      const q = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      if (!q.length) return clear();
      const score = (h) => {
        const name = h.name.toLowerCase(), all = `${name} ${h.where} ${h.also}`.toLowerCase().split(/[^a-z0-9]+/);
        if (!q.every((w) => all.some((x) => x.startsWith(w)) || (w.length > 2 && name.includes(w)))) return 0;
        return name.startsWith(q.join(" ")) ? 4 : q.every((w) => name.includes(w)) ? 3 : 1;
      };
      hits = index().map((h, i) => ({ ...h, i, s: score(h) })).filter((h) => h.s).sort((x, y) => y.s - x.s || x.i - y.i).slice(0, 10);
      at = 0; out.textContent = ""; out.hidden = false; panel.classList.add("finding");
      if (!hits.length) { const p = document.createElement("p"); p.className = "hint"; p.textContent = `Nothing called "${input.value.trim()}".`; out.append(p); return; }
      hits.forEach((h, i) => {
        const b = document.createElement("button"), n = document.createElement("span"), w = document.createElement("small");
        b.type = "button"; b.className = "set-hit"; n.textContent = h.name; w.textContent = h.where;
        b.append(n, w); b.onclick = () => go(h); b.onpointermove = () => { if (at !== i) { at = i; $$(".set-hit", out).forEach((x, k) => x.classList.toggle("at", k === i)); } };
        out.append(b);
      });
      mark();
    };
    input.oninput = find;
    input.onkeydown = (e) => {
      if (e.key === "Escape" && input.value) { e.stopPropagation(); clear(); }
      else if (e.key === "Enter" && hits[at]) { e.preventDefault(); go(hits[at]); }
      else if (/^Arrow(Up|Down)$/.test(e.key) && hits.length) { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; mark(); }
    };
    return clear;
  }

  function bindUI() {
    $("#start-btn").onclick = () => (isRunning() ? pause() : start());
    $("#reset-btn").onclick = reset;
    $("#lap-btn").onclick = lap;
    $("#skip-btn").onclick = () => { if (strictBlocks("skip")) return; countEarly(); setMode(nextMode()); renderSessions(); };
    $$(".mode").forEach((b) => (b.onclick = () => { if (suppressClick || b.dataset.mode === timer.mode || strictBlocks("switch modes")) return; switchMode(b.dataset.mode); }));
    bindPillDrag();
    bindTabGlass($("#panel .tabs"), ".tab"); bindTabGlass($("#w-tabs"), ".dtab", 0, 13, .1);
    bindRare();
    const clearFind = bindFind();
    bindLiveClock();
    bindLogoPicker();
    $("#settings-btn").onclick = () => openPanel();
    $("#mode-btn").onclick = () => window.dispatchEvent(new Event("toggle-light"));
    $("#close-panel").onclick = () => openPanel(false);
    $("#sound-btn").onclick = () => { state.bg.muted = !state.bg.muted; save(); applyMute(); };

    $$(".tab").forEach((t) => (t.onclick = () => {
      clearFind();
      $$(".tab").forEach((x) => x.classList.toggle("active", x === t));
      $$(".tab-body").forEach((b) => (b.hidden = b.dataset.body !== t.dataset.tab));
    }));

    // Simple = one small page of the essentials; Advanced = every option, in the wide panel.
    // The simple page borrows the real controls from the tabs, so there is only ever one of each.
    const slots = $$("[data-slot]").map((slot) => {
      const el = $(slot.dataset.slot), home = document.createComment(""); el.before(home);
      return { slot, el, home };
    });
    const syncSimple = () => {
      $$(".s-tile").forEach((t) => { const on = $("#" + t.dataset.for).checked; t.classList.toggle("on", on); t.setAttribute("aria-pressed", on); });
      $("#s-quotes").hidden = !$("#q-show").checked;
      renderLook();
    };
    // Grow or shrink the settings panel from `from` to `to` pixels wide by sliding layers only (see .panel.growing)
    const SLIDE = { duration: 450, easing: "cubic-bezier(.32,.72,0,1)", fill: "both" };
    let growing = null;
    const growPanel = (p, from, to) => {
      const cs = getComputedStyle(p), full = Math.max(from, to), a = full - from, b = full - to;
      const look = { background: cs.background, backdropFilter: cs.backdropFilter, webkitBackdropFilter: cs.backdropFilter }, line = { border: cs.border, boxShadow: cs.boxShadow }, round = { borderRadius: cs.borderRadius };
      const g = document.createElement("div"); g.className = "panel-glass"; g.setAttribute("aria-hidden", "true"); g.style.setProperty("--full", full + "px");
      g.innerHTML = `<span class="fill"><i></i></span><span class="left"><i></i></span><span class="right"><i></i></span>`;
      const [fill, left, right] = $$("i", g);
      Object.assign(fill.parentNode.style, round); Object.assign(fill.style, look, round);
      for (const el of [left, right]) Object.assign(el.style, line, round);
      const x = $("#close-panel"), xr = x.getBoundingClientRect(), pr = p.getBoundingClientRect(), patch = document.createElement("i"); // behind the close button
      Object.assign(patch.style, { right: pr.right - xr.right + "px", top: xr.top - pr.top + "px", width: xr.width + "px", height: xr.height + "px", background: cs.background, borderRadius: getComputedStyle(x).borderRadius });
      g.append(patch);
      p.prepend(g); p.style.width = full + "px"; p.classList.add("growing");
      const slide = (el, s) => el.animate([{ transform: `translateX(${s * a}px)` }, { transform: `translateX(${s * b}px)` }], SLIDE);
      // the content's window slides with the glass, and the content slides back by as much, so it stays put
      const anims = [slide(fill, 1), slide(left, 1), slide($("#panel-wide"), 1), slide($(".panel-clip", p), 1), slide($(".panel-in", p), -1)];
      const stop = () => { if (growing?.g !== g) return; growing = null; anims.forEach((x) => x.cancel()); g.remove(); p.classList.remove("growing"); p.style.width = ""; };
      growing = { g, stop, width: () => p.getBoundingClientRect().right - fill.getBoundingClientRect().left };
      anims[0].onfinish = stop;
    };
    addEventListener("resize", () => growing?.stop());
    const tiny = matchMedia("(max-width: 520px) and (pointer: fine)"); // the narrowest split screens only get the short Simple page (see "Tiny windows" in style.css)
    const savedMode = () => (localStorage.getItem("focus-timer:settings-mode") === "advanced" ? "advanced" : "simple");
    const setPanelMode = (m, remember = true) => {
      if (tiny.matches) { m = "simple"; remember = false; }
      const simple = m === "simple", p = $("#panel");
      clearFind();
      if (remember) localStorage.setItem("focus-timer:settings-mode", m);
      // the glass grows or shrinks (growPanel); the title rides along with its left edge
      const head = p.matches(".open") && innerWidth > 820 && p.classList.contains("simple") !== simple ? [...$(".panel-head", p).children].filter((el) => !el.matches(".set-find")) : [];
      const was = head.map((el) => el.getBoundingClientRect()), from = growing ? growing.width() : p.offsetWidth;
      growing?.stop();
      head.forEach((el) => el.getAnimations().forEach((x) => x.id === "ride" && x.cancel()));
      p.classList.toggle("simple", simple); p.classList.toggle("wide", !simple);
      for (const s of slots) simple ? s.slot.append(s.el) : s.home.after(s.el);
      $$(".set-mode button").forEach((b) => { b.classList.toggle("active", b.dataset.setmode === m); b.setAttribute("aria-pressed", b.dataset.setmode === m); });
      const w = $("#panel-wide"); w.setAttribute("aria-pressed", !simple); w.title = simple ? "All settings" : "Simple settings";
      syncSimple();
      const now = head.map((el) => el.getBoundingClientRect());
      if (head.length) growPanel(p, from, p.offsetWidth);
      now.forEach((r, i) => head[i].animate(
        [{ transform: `translate(${was[i].left - r.left}px, ${was[i].top - r.top}px)` }, { transform: "none" }],
        { id: "ride", duration: 450, easing: "cubic-bezier(.32,.72,0,1)" }));
    };
    $$("[data-setmode]").forEach((b) => (b.onclick = () => setPanelMode(b.dataset.setmode)));
    $$("[data-goto]").forEach((b) => (b.onclick = () => { setPanelMode("advanced"); $(`.tab[data-tab="${b.dataset.goto}"]`).click(); }));
    $("#panel-wide").onclick = () => setPanelMode($("#panel").classList.contains("simple") ? "advanced" : "simple");
    $$(".s-tile").forEach((t) => (t.onclick = () => $("#" + t.dataset.for).click()));
    for (const ev of ["click", "change", "keyup"]) document.addEventListener(ev, () => { if ($("#panel").matches(".open.simple")) setTimeout(syncSimple, 0); });
    setPanelMode(savedMode(), false);
    tiny.addEventListener("change", () => setPanelMode(savedMode(), false));
    localStorage.removeItem("focus-timer:settings-wide");

    const task = $("#task-input");
    task.value = state.task;
    task.oninput = () => {
      if (state.habit.id) { bankSession(); dropHabit(false); }
      state.task = task.value;
      if (state.taskTodo && !task.dataset.linking) { state.taskTodo = ""; window.dispatchEvent(new Event("task-unlinked")); }
      save();
    };
    // the to-do list links a task: { id, text }
    window.addEventListener("link-todo", (e) => {
      const { id = "", text = "" } = e.detail || {};
      if (state.habit.id) { bankSession(); dropHabit(false); }
      task.dataset.linking = "1"; task.value = text; state.task = text; delete task.dataset.linking;
      state.taskTodo = id; save();
    });

    // Clock tab
    $("#clock-size").oninput = (e) => { state.clock.size = +e.target.value; root.style.setProperty("--clock-scale", state.clock.size / 100); save(); fitClock(); };
    $("#clock-seconds").onchange = (e) => { state.clock.seconds = e.target.checked; save(); renderClock(); };
    $("#clock-progress").onchange = (e) => { state.clock.progress = e.target.checked; save(); renderBarSettings(); buildClock(); };
    const lookInputs = { "clock-font": "font", "clock-weight": "weight", "clock-color": "color", "clock-color-custom": "colorCustom", "clock-spacing": "spacing" };
    for (const [id, key] of Object.entries(lookInputs)) {
      $("#" + id).addEventListener("input", (e) => {
        state.clock[key] = e.target.type === "range" ? +e.target.value : e.target.value;
        $("#clock-color-custom").disabled = state.clock.color !== "custom";
        save(); applyClockLook();
      });
    }
    const barInputs = { "pb-style": "style", "pb-pos": "position", "pb-h": "thickness", "pb-w": "width", "pb-color": "color", "pb-custom": "custom", "pb-track": "track", "pb-dir": "direction" };
    for (const [id, key] of Object.entries(barInputs)) {
      $("#" + id).addEventListener("input", (e) => {
        state.clock.bar[key] = e.target.type === "range" ? +e.target.value : e.target.value;
        save(); renderBarSettings(); buildBar(); renderClock();
      });
    }

    // Background tab
    $("#yt-add").onclick = () => {
      const yt = parseYouTube($("#yt-input").value);
      const msg = $("#yt-msg");
      if (!yt) { msg.textContent = "That doesn't look like a YouTube link."; msg.className = "hint err"; return; }
      setYouTube(yt.id, yt.start);
      msg.textContent = "Added. It may take a second to start."; msg.className = "hint ok";
      $("#yt-input").value = "";
    };
    $("#yt-input").onkeydown = (e) => { if (e.key === "Enter") $("#yt-add").click(); };
    $("#img-add").onclick = () => {
      const url = $("#img-input").value.trim();
      if (!/^https?:\/\//.test(url)) return toast("Paste an image URL starting with http.");
      setImage(url); $("#img-input").value = "";
    };
    $("#bg-clear").onclick = () => { state.bg.type = "gradient"; save(); applyBackground(); };
    $("#bg-dim-range").oninput = (e) => { state.bg[state.bg.type === "live" ? "liveDim" : "dim"] = +e.target.value; root.style.setProperty("--dim", dimFor()); save(); };
    $("#live-speed").value = state.bg.liveSpeed || 1;
    $("#live-speed").onchange = (e) => { state.bg.liveSpeed = +e.target.value; save(); root.style.setProperty("--live-speed", state.bg.liveSpeed); };
    $("#yt-volume").oninput = (e) => { state.bg.volume = +e.target.value; save(); if (ytPlayer?.setVolume) ytPlayer.setVolume(state.bg.volume); };

    // Theme share / import
    $("#copy-theme-link").onclick = async () => {
      const link = themeLink();
      try { await navigator.clipboard.writeText(link); toast("Theme link copied"); }
      catch { $("#import-theme-input").value = link; toast("Copy the link from the box below"); }
    };
    const doImport = () => {
      const r = importFromText($("#import-theme-input").value);
      const msg = $("#import-msg");
      const ok = r.startsWith("ok:");
      msg.textContent = ok ? r.slice(3) : r; msg.className = "hint " + (ok ? "ok" : "err");
      if (ok) $("#import-theme-input").value = "";
    };
    $("#import-theme-btn").onclick = doImport;
    $("#save-theme-btn").onclick = saveCurrentTheme;
    // any change in settings (colors, clock, background) may match or unmatch a saved theme
    ["input", "change", "click"].forEach((ev) => $("#panel").addEventListener(ev, () => setTimeout(markLib, 0)));
    $("#import-theme-input").onkeydown = (e) => { if (e.key === "Enter") doImport(); };

    // Timer tab
    const durMap = { "d-focus": "focus", "d-short": "short", "d-long": "long", "d-interval": "interval" };
    for (const [id, key] of Object.entries(durMap)) {
      const el = $("#" + id);
      el.value = state.durations[key];
      el.onchange = () => {
        const v = Math.max(+el.min, Math.min(+el.max, Math.round(+el.value) || DEFAULTS.durations[key]));
        el.value = v; state.durations[key] = v; if (key === "focus") state.behavior.countUp = false; save();
        if (key === "interval") renderSessions();
        else if (key === timer.mode && !isRunning()) reset();
      };
    }
    const setDur = (key, v) => {
      const el = $("#d-" + key);
      el.value = v; el.onchange(); markPreset();
    };
    $$("[data-step]").forEach((b) => (b.onclick = () => {
      const [key, d] = b.dataset.step.split(",");
      setDur(key, state.durations[key] + +d);
    }));
    const markPreset = () => {
      const now = [state.durations.focus, state.durations.short, state.durations.long].join(",");
      $$("[data-dur]").forEach((b) => b.classList.toggle("active", b.dataset.dur === now && !state.behavior.countUp));
      window.sessionLengths = now;
      window.dispatchEvent(new Event("durations-changed"));
    };
    $$("[data-dur]").forEach((b) => (b.onclick = () => {
      const [f, sh, l] = b.dataset.dur.split(",").map(Number);
      setDur("focus", f); setDur("short", sh); setDur("long", l);
      toast(`Timer set to ${f} / ${sh} / ${l} minutes`);
    }));
    $$("#d-focus, #d-short, #d-long").forEach((el) => { const f = el.onchange; el.onchange = () => { f(); markPreset(); }; });
    markPreset();
    window.noLimit = () => state.behavior.countUp;
    window.setNoLimit = () => { state.behavior.countUp = true; save(); if (timer.mode === "focus" && !isRunning()) reset(); markPreset(); };

    // ---------- Click the time to change it ----------
    let editing = null;
    // "40", "1:30", "1h 30m", "1.5h" or "25:00", in minutes. null when it isn't a time.
    function parseLen(v) {
      v = v.trim().toLowerCase().replace(",", ".");
      let m = v.match(/^(\d+):(\d{1,2})(:\d{1,2})?$/);
      if (m) return m[3] || +m[1] <= 4 ? +m[1] * 60 + +m[2] : +m[1];
      m = v.match(/^(?:(\d*\.?\d+)\s*h[a-z]*)?\s*(?:(\d*\.?\d+)\s*(?:m[a-z]*)?)?$/);
      return m && (m[1] || m[2]) ? Math.round((+m[1] || 0) * 60 + (+m[2] || 0)) : null;
    }
    function editTime() {
      if (editing || state.clock.live) return;
      if (isRunning()) return toast("Pause the timer first to change its time");
      const c = $("#clock"), t = $(".time", c), row = $(".task"), mode = timer.mode, el = $("#d-" + mode), cs = getComputedStyle(t);
      const box = document.createElement("input"), hint = document.createElement("div");
      const from = mode === "focus" && state.behavior.countUp ? "" : String(state.durations[mode]);
      box.className = "time-edit"; box.type = "text"; box.inputMode = "numeric"; box.autocomplete = "off"; box.maxLength = 8;
      box.value = from; box.placeholder = state.durations[mode]; box.setAttribute("aria-label", "Minutes");
      box.style.setProperty("font-size", cs.fontSize, "important"); // phones set every text box to 16px
      for (const k of ["fontFamily", "fontWeight", "letterSpacing", "color", "webkitTextStroke", "textShadow"]) box.style[k] = cs[k];
      box.style.top = t.offsetTop + t.offsetHeight / 2 + "px"; box.style.left = t.offsetLeft + t.offsetWidth / 2 + "px";
      hint.className = "time-hint"; hint.append("Minutes");
      const done = (use) => {
        if (!editing) return;
        editing = null; box.onblur = null;
        c.classList.remove("editing"); row.classList.remove("timing"); box.remove(); hint.remove();
        const v = use && box.value.trim() && box.value !== from ? parseLen(box.value) : null;
        if (v) {
          if (v > +el.max) toast(`${+el.max / 60} hours is the longest`);
          setDur(mode, Math.max(1, v));
        } else if (use && box.value.trim() && box.value !== from) toast("Type the minutes, like 40 or 1:30");
      };
      if (mode === "focus") {
        const b = document.createElement("button"), up = state.behavior.countUp;
        b.type = "button"; b.textContent = up ? `Back to ${state.durations.focus} min` : "No limit, count up";
        b.onpointerdown = (e) => e.preventDefault(); // keeps the box from closing before the click lands
        b.onclick = () => { done(false); up ? setDur("focus", state.durations.focus) : window.setNoLimit(); };
        hint.append(b);
      }
      box.onkeydown = (e) => {
        if (e.key === "Enter") { e.preventDefault(); done(true); }
        else if (e.key === "Escape") { e.stopPropagation(); done(false); }
        else if (e.key === "Tab" && $("button", hint)) { e.preventDefault(); box.onblur = null; const b = $("button", hint); b.onblur = () => done(false); b.focus(); }
      };
      box.onblur = () => done(true);
      editing = box; c.classList.add("editing"); row.classList.add("timing");
      t.parentNode.append(box); row.append(hint);
      box.focus({ preventScroll: true }); box.select();
    }
    $("#clock").addEventListener("click", (e) => { if (!e.target.closest("#pbar, .time-edit")) editTime(); });
    window.addEventListener("edit-time", editTime);

    const behMap = { "auto-start": "autoStart", chime: "chime", notify: "notify", strict: "strict", "strict-nudge": "strictNudge", "alert-warn": "warn", "alert-title": "title" };
    function askNotify() {
      const msg = $("#notify-msg");
      const show = (t, cls = "") => { msg.textContent = t; msg.className = "hint " + cls; msg.hidden = !t; };
      if (!("Notification" in window)) return show("This browser doesn't support desktop notifications.", "err");
      if (Notification.permission === "denied") return show("Notifications are blocked for this site. Allow them in your browser's site settings (the icon left of the address), then try again.", "err");
      if (Notification.permission === "granted") return show("");
      Notification.requestPermission().then((p) => show(p === "granted" ? "Notifications are on." : "Notifications weren't allowed.", p === "granted" ? "ok" : "err"));
    }
    $("#alert-sound").value = state.behavior.sound;
    $("#alert-sound").onchange = (e) => { state.behavior.sound = e.target.value; save(); chime(); };
    $("#alert-vol").value = state.behavior.volume;
    $("#alert-vol").onchange = (e) => { state.behavior.volume = +e.target.value; save(); chime(); };
    $("#alert-test").onclick = () => {
      chime();
      if (state.behavior.notify) { askNotify(); notify("Test alert", "This is how a session-end alert looks."); }
      toast("Test alert");
    };
    for (const [id, key] of Object.entries(behMap)) {
      const el = $("#" + id);
      el.checked = state.behavior[key];
      el.onchange = () => {
        state.behavior[key] = el.checked; save();
        if (key === "notify" && el.checked) askNotify();
        if (key === "title") renderClock();
        if (key === "strict") { $("#strict-nudge-row").classList.toggle("off", !el.checked); renderControls(); }
      };
    }
    $("#strict-nudge-row").classList.toggle("off", !state.behavior.strict);
    $("#reset-all").onclick = () => { localStorage.removeItem(STORE_KEY); location.hash = ""; location.reload(); };

    // Keyboard shortcuts (the list is shown in the help overlay, key "?")
    // A button clicked with the mouse keeps the focus, and Space should still start the timer then
    let tabbed = false;
    document.addEventListener("pointerdown", () => (tabbed = false), true);
    document.addEventListener("keydown", (e) => { if (e.key === "Tab") tabbed = true; }, true);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { openPanel(false); window.dispatchEvent(new Event("close-overlays")); if (e.target.matches("input, select, textarea")) e.target.blur(); return; }
      if (e.target.matches("input, select, textarea, [contenteditable]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.repeat) { if (e.code === "Space") e.preventDefault(); return; } // holding a key counts once
      if (e.code === "Space" && tabbed && e.target.matches("button, a")) return; // reached with Tab: Space presses it
      const fire = (name) => window.dispatchEvent(new Event(name));
      if (e.code === "Space") { e.preventDefault(); isRunning() ? pause() : start(); }
      else if (k === "r") reset();
      else if (k === "e") { e.preventDefault(); fire("edit-time"); }
      else if (k === "j") lap();
      else if (k === "s" || k === "n") $("#skip-btn").click();
      else if (k === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
      else if (k === "m" && state.bg.type === "youtube") $("#sound-btn").click();
      else if (k === "t") fire("toggle-dock");
      else if (k === "," ) openPanel();
      else if (k === "1" || k === "2" || k === "3") { const m = ["focus", "short", "long"][+k - 1]; if (m !== timer.mode && !strictBlocks("switch modes")) switchMode(m); }
      else if (k === "q") fire("next-quote");
      else if (k === "o") fire("plan-tomorrow");
      else if (k === "w") fire("toggle-widgets");
      else if (k === "h") fire("toggle-stats");
      else if (k === "l") fire("toggle-light");
      else if (k === "c") setLiveClock(!state.clock.live);
      else if (k === "?" || k === "/") fire("toggle-help");
      else if (k === "Escape") { openPanel(false); fire("close-overlays"); }
      else return;
    });
  }

  function applyAll() {
    applyTheme();
    renderClockStyles();
    buildClock();
    applyBackground();
    renderLibrary();
  }

  // ---------- Boot ----------
  renderPresets();
  bindThemeInputs();
  bindUI();
  // first visit: start on Moss instead of plain grey; saved setups are never touched
  if (FRESH) setStill("moss");
  if (NEWCOMER) window.newcomer = { setTheme: setStill };
  // iPhone home-screen app: some iOS versions keep a black strip behind their clock and don't let the page under it.
  // Then the background fades into that strip instead of being cut off (see .ios-strip).
  if (navigator.standalone) {
    const probe = document.body.appendChild(Object.assign(document.createElement("i"), { style: "position:fixed;top:0;width:0;height:var(--sa-t);visibility:hidden" }));
    const check = () => document.body.classList.toggle("ios-strip", innerHeight > innerWidth && screen.height - innerHeight > 15 && probe.offsetHeight < 1);
    addEventListener("resize", check); check();
  }
  // ---------- Installable app ----------
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
    // The page opens from the saved copy. If a newer version was found while it opened, switch to it at once,
    // but only when nothing has been touched and no timer is running. Otherwise it's used the next time you open the app.
    let touched = false;
    for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => (touched = true), { capture: true, once: true });
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data !== "new-version" || touched || isRunning() || performance.now() > 10000) return;
      if (Date.now() - (+sessionStorage.getItem("focus-timer:updated") || 0) < 60000) return; // never twice in a row
      sessionStorage.setItem("focus-timer:updated", Date.now());
      location.reload();
    });
    navigator.serviceWorker.startMessages();
    navigator.serviceWorker.controller?.postMessage(document.querySelector('script[src^="app.js"]').getAttribute("src")); // in case the news came before this page was listening
  }
  (function installApp() {
    const box = $("#install-box"), btn = $("#install-btn"), text = $("#install-text");
    if (!box) return;
    let prompt = null;
    const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const show = () => {
      if (standalone()) { box.hidden = true; return; }
      box.hidden = !prompt;
    };
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); prompt = e; show(); });
    addEventListener("appinstalled", () => { prompt = null; box.hidden = true; toast("Installed. Open Focus from your apps or taskbar."); });
    btn.onclick = async () => { if (!prompt) return; prompt.prompt(); const r = await prompt.userChoice.catch(() => null); if (r?.outcome === "accepted") prompt = null; show(); };
    show();
  })();
  (function slowDeviceCheck() {
    // A slow device can't keep the screen smooth: then skip work nobody can see (nothing looks different).
    localStorage.removeItem("focus-timer:effects");
    const weak = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
    if (weak) return document.body.classList.add("lite");
    function sample() {
      if (document.hidden || document.body.classList.contains("lite")) return;
      let n = 0; const t0 = performance.now();
      const f = (t) => {
        if (document.hidden) return;
        n++;
        if (t - t0 < 2000) return requestAnimationFrame(f);
        if (n / ((t - t0) / 1000) < 40) document.body.classList.add("lite");
      };
      requestAnimationFrame(f);
    }
    setTimeout(sample, 2500); setTimeout(sample, 30000);
  })();

  // Theme link in the URL (#theme=...) or ?yt=<link>
  const hashMatch = location.hash.match(/#theme=([\w-]+)/);
  if (hashMatch) {
    try { const p = b64decode(hashMatch[1]); importPayload(p); const e = addToLibrary(p); setTimeout(() => toast(`Theme saved to My themes: ${e.name}`), 300); }
    catch { toast("That theme link looks broken"); }
    history.replaceState(null, "", location.pathname + location.search);
  }
  const ytParam = new URLSearchParams(location.search).get("yt");
  if (ytParam) { const yt = parseYouTube(ytParam); if (yt) setYouTube(yt.id, yt.start, null, false); }

  applyAll();
  $$(".mode").forEach((b) => b.classList.toggle("active", b.dataset.mode === timer.mode));
  placePill();
  renderSessions();
  renderControls();
  // wait for the other scripts: a session that ended while the app was closed is logged by them
  if (isRunning()) addEventListener("DOMContentLoaded", loop);
  window.refreshControls = renderControls;
})();
