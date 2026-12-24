/* GitHub profile heatmap: saves your focus minutes per day and the current theme colors
   to a public gist (focus-timer-heatmap.json). A GitHub Action in your profile repo reads
   that gist every 2 hours and draws the heatmap SVG in your README.
   Needs a GitHub token that can only write gists. The token is stored under its own key
   (not focus-timer:*), so it never ends up in a backup file. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const KEY = "focus-timer:ghsync:v1", TOKEN_KEY = "ft-gh-token";
  const FILE = "focus-timer-heatmap.json", API = "https://api.github.com";
  let cfg; try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cfg = {}; }
  cfg = store.like({ on: false, gistId: "", lastSync: 0, lastTheme: "", fix: {} }, cfg);
  const save = () => localStorage.setItem(KEY, JSON.stringify(cfg));
  const token = () => (localStorage.getItem(TOKEN_KEY) || "").trim();

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const focusLog = () => { try { return JSON.parse(localStorage.getItem("focus-timer:widgets:v1"))?.focusLog || {}; } catch { return {}; } };

  function theme() {
    const cs = getComputedStyle(document.documentElement), v = (n) => cs.getPropertyValue(n).trim();
    return { bg1: v("--bg1"), bg2: v("--bg2"), accent: v("--accent"), text: v("--text"), light: document.body.classList.contains("light"), live: window.liveInfo?.() || null, logo: (({ o, h }) => ({ o, h }))(window.currentLogo?.() || {}) };
  }

  // shared with sync.js: one key for both
  function setToken(v) { if (v) localStorage.setItem(TOKEN_KEY, v); else localStorage.removeItem(TOKEN_KEY); window.dispatchEvent(new Event("github-key")); }
  // A key pasted here may only save gists. One that can also reach repositories is turned away, so a leaked key can never touch the code.
  // Returns what's wrong with it, or "" once it's saved. Offline, or a key that doesn't list its powers: the first sync decides.
  async function addToken(v) {
    let powers = null;
    try { powers = (await fetch(API + "/gists?per_page=1", { headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + v }, cache: "no-store" })).headers.get("x-oauth-scopes"); } catch { /* offline */ }
    if ((powers || "").split(",").some((p) => p.trim() && p.trim() !== "gist")) return "That key can do more than save gists, so it wasn't kept. Delete it on GitHub and make one with only gist ticked.";
    setToken(v); return "";
  }
  window.github = { api: gh, token, setToken, addToken };
  async function gh(path, opts = {}) {
    const r = await fetch(API + path, {
      ...opts,
      headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token(), "Content-Type": "application/json" },
    });
    if (r.status === 401) throw Object.assign(new Error("GitHub didn't accept the token."), { status: 401 });
    if (r.status === 403 || r.status === 404) throw Object.assign(new Error("The token can't write gists. Make one with the gist scope."), { status: r.status, limited: r.headers.has("retry-after") || r.headers.get("x-ratelimit-remaining") === "0" });
    if (!r.ok) throw new Error("GitHub said " + r.status);
    return r.json();
  }

  // find the gist on any device, so a Chromebook and a PC share one
  async function findGist() {
    if (cfg.gistId) { try { return await gh("/gists/" + cfg.gistId); } catch (e) { if (e.status !== 404) throw e; } }
    for (let page = 1; page <= 5; page++) {
      const list = await gh(`/gists?per_page=100&page=${page}`);
      const g = list.find((x) => x.files && x.files[FILE]);
      if (g) return gh("/gists/" + g.id);
      if (list.length < 100) break;
    }
    return null;
  }

  let syncing = false, again = false;
  async function sync() {
    if (!cfg.on || !token()) return;
    if (syncing) { again = true; return; }
    syncing = true; status("Syncing…");
    try {
      const gist = await findGist();
      let old = {};
      const f = gist?.files?.[FILE];
      if (f) {
        try { old = JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content); } catch { old = {}; }
      }
      // keep the higher number for each day, so two devices don't overwrite each other
      const days = { ...(old.days || {}) }, cut = ymd(new Date(Date.now() - 400 * 864e5));
      // unless a day was corrected here: then this device's old number makes way for the new one
      const fix = { ...cfg.fix };
      for (const d in fix) if ((days[d] || 0) <= fix[d]) delete days[d];
      for (const [d, m] of Object.entries(focusLog())) if (m > 0) days[d] = Math.max(days[d] || 0, Math.round(m));
      for (const d of Object.keys(days)) if (d < cut) delete days[d];
      const now = new Date(), th = theme();
      const data = { app: "focus-timer", version: 1, updated: now.toISOString(), today: ymd(now), tzOffset: -now.getTimezoneOffset(), theme: th, days };
      const payload = { description: "Focus timer heatmap data", files: { [FILE]: { content: JSON.stringify(data, null, 1) } } };
      const res = gist ? await gh("/gists/" + gist.id, { method: "PATCH", body: JSON.stringify(payload) })
        : await gh("/gists", { method: "POST", body: JSON.stringify({ ...payload, public: true }) });
      for (const d in fix) if (cfg.fix[d] === fix[d]) delete cfg.fix[d];
      cfg.gistId = res.id; cfg.lastSync = Date.now(); cfg.lastTheme = JSON.stringify(th); save();
      status("");
    } catch (e) { status(e.message || "Sync failed.", "err"); }
    finally { syncing = false; if (again) { again = false; sync(); } }
  }

  let timer = 0;
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  window.addEventListener("session-logged", () => later(3000));
  window.addEventListener("focus-amended", (e) => {
    const { from, to } = e.detail, day = (x) => x && ymd(new Date(x.t));
    if (from) { const d = day(from), before = Math.round((focusLog()[d] || 0) + from.min - (day(to) === d ? to.min : 0)); cfg.fix[d] = Math.max(cfg.fix[d] || 0, before); save(); }
    later(3000);
  });
  window.addEventListener("focus-lowered", (e) => { for (const [d, m] of Object.entries(e.detail)) cfg.fix[d] = Math.max(cfg.fix[d] || 0, Math.round(m)); save(); later(3000); });
  window.addEventListener("github-key", () => { lastMsg = ""; render(); });
  // follow the theme: colors live on :root, light/dark on body
  const themeChanged = () => { if (cfg.on && token() && JSON.stringify(theme()) !== cfg.lastTheme) later(8000); };
  new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  new MutationObserver(themeChanged).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  // catch up on open if it's been a while
  if (cfg.on && token() && Date.now() - cfg.lastSync > 3600e3) setTimeout(sync, 5000);

  // ---------- settings ----------
  const on = $("#gh-on"), boxEl = $("#gh-box"), tok = $("#gh-token");
  let lastMsg = "", lastKind = "";
  function status(m, kind) { lastMsg = m; lastKind = kind || ""; render(); }
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; };
  function render() {
    if (!on) return;
    on.checked = cfg.on; boxEl.hidden = !cfg.on;
    const has = !!token();
    $("#gh-token-row").hidden = has; $("#gh-new").hidden = has; $("#gh-sync").hidden = !has; $("#gh-out").hidden = !has;
    const s = $("#gh-status");
    s.className = "hint" + (lastKind ? " " + lastKind : "");
    s.textContent = lastMsg || (!has ? "Paste a GitHub token that only has the gist scope."
      : cfg.lastSync ? "Synced " + ago(cfg.lastSync) : "Not synced yet");
  }
  if (on) {
    on.onchange = () => { cfg.on = on.checked; save(); lastMsg = ""; render(); if (cfg.on) sync(); };
    tok.onchange = () => { const v = tok.value.trim(); tok.value = ""; if (v) { status("Checking the key…"); addToken(v).then((no) => (no ? status(no, "err") : sync())); } };
    $("#gh-sync").onclick = () => { lastMsg = ""; sync(); };
    $("#gh-out").onclick = () => { if (!store.read("focus-timer:sync:v1")?.on) setToken(""); else cfg.on = false; // device sync still needs the key
      cfg.gistId = ""; cfg.lastSync = 0; save(); lastMsg = ""; render(); };
    setInterval(render, 60000);
    render();
  }
})();
