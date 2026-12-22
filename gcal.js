/* Google Calendar sync: every finished focus session and lap becomes an event in a
   "Focus sessions" calendar that this app creates (scope: calendar.app.created, so it
   can't see or change any of your other calendars). Title = what you worked on,
   time = when it ran, description = subject + your jot note.
   Sessions are queued in localStorage and sent whenever a Google token is available.
   Google only hands out a token after a click, so a session that ends while signed out
   is sent the next time you press Start or Sync now. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const KEY = "focus-timer:gcal:v1", YT_KEY = "focus-timer:ytlib:v1";
  const SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
  const API = "https://www.googleapis.com/calendar/v3/";
  let cfg; try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cfg = {}; }
  cfg = store.like({ on: false, connected: false, calId: "", queue: [] }, cfg);
  const save = () => localStorage.setItem(KEY, JSON.stringify(cfg));
  store.onOtherTab(KEY, () => { if (!syncing) { cfg = store.like(cfg, store.read(KEY) || {}); render(); } });
  // one client ID for every Google feature (shared with the YouTube playlist picker)
  const ytCfg = () => { try { return JSON.parse(localStorage.getItem(YT_KEY)) || {}; } catch { return {}; } };
  const clientId = () => String(ytCfg().clientId || "").trim();
  const setClientId = (v) => { const m = $("#mu-gid"); if (m) { m.value = v; m.dispatchEvent(new Event("change")); } else { const c = ytCfg(); c.clientId = v; localStorage.setItem(YT_KEY, JSON.stringify(c)); } };

  let token = null, tokenExp = 0, tokenClient = null, syncing = false, afterToken = null;
  try { const t = JSON.parse(sessionStorage.getItem(KEY + ":token")); if (t && t.exp > Date.now() + 60000) { token = t.token; tokenExp = t.exp; } } catch { /* none */ }
  const haveToken = () => token && Date.now() < tokenExp - 30000;

  // ---------- queue sessions ----------
  const titleOf = (entry, text) => (clean(text) || (entry.subject ? "#" + entry.subject : "Focus session")) + (entry.lap ? " (lap)" : "");
  const clean = (t) => (window.subjects ? window.subjects.parse(t || "").text : t || "").trim();
  window.addEventListener("session-logged", (e) => {
    if (!cfg.on) return;
    const { entry, taskText } = e.detail || {}; if (!entry || !entry.min) return;
    const end = entry.t, start = end - entry.min * 60000;
    cfg.queue.push({ t: entry.t, start, end, title: titleOf(entry, taskText), subject: entry.subject || "", note: entry.note || "", eventId: "", dirty: true });
    if (cfg.queue.length > 300) cfg.queue = cfg.queue.slice(-300);
    save(); sync(); render();
  });
  window.addEventListener("session-note", (e) => {
    const q = cfg.queue.find((x) => x.t === e.detail?.t); if (!q) return;
    q.note = e.detail.note; q.dirty = true; save(); sync(); render();
  });
  // a session was changed or deleted in Stats: its event follows, while it's still in the queue (3 days)
  let removed = null;
  window.addEventListener("focus-amended", (e) => {
    const { from, to, entry } = e.detail;
    let q = cfg.queue.find((x) => x.t === (from || to).t);
    if (!from && removed?.t === to.t) { if (q) q.gone = false; else cfg.queue.push((q = { ...removed, eventId: "", gone: false })); }
    if (!q) return;
    if (to) {
      const todo = to.todo && window.todoStore?.todos.find((t) => t.id === to.todo);
      Object.assign(q, { t: to.t, start: to.t - to.min * 60000, end: to.t, title: titleOf(entry, todo ? todo.text : entry.task), subject: entry.subject || "", note: entry.note || "", dirty: true });
    } else { removed = { ...q }; q.gone = q.dirty = true; }
    save(); sync(); render();
  });
  // pressing Start is a click, so Google allows a quick silent token refresh then
  window.addEventListener("timer-state", (e) => {
    if (e.detail?.running && cfg.on && cfg.connected && pending() && !haveToken()) getToken(false, sync);
  });
  const pending = () => cfg.queue.filter((q) => q.dirty).length;

  // ---------- auth ----------
  const loadGis = () => new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error("Couldn't load Google sign-in. Check your connection or ad blocker."));
    document.head.appendChild(s);
  });
  async function getToken(consent, then) {
    if (!clientId()) { status("Add your Google client ID first.", "err"); return; }
    try {
      await loadGis();
      tokenClient = tokenClient || google.accounts.oauth2.initTokenClient({
        client_id: clientId(), scope: SCOPE,
        callback: (r) => {
          if (r.error) { status(r.error_description || "Google sign-in was cancelled.", "err"); return; }
          token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
          sessionStorage.setItem(KEY + ":token", JSON.stringify({ token, exp: tokenExp }));
          cfg.connected = true; save(); render();
          const f = afterToken; afterToken = null; f && f();
        },
        error_callback: (e) => status(e?.type === "popup_closed" ? "The Google window was closed." : e?.type === "popup_failed_to_open" ? "Your browser blocked the Google window. Allow pop-ups for this site." : "Google sign-in didn't finish.", "err"),
      });
      afterToken = then || null;
      tokenClient.requestAccessToken(consent ? { prompt: "consent" } : { prompt: "" });
    } catch (err) { status(err.message, "err"); }
  }

  async function api(method, path, body) {
    const r = await fetch(API + path, { method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401) { token = null; sessionStorage.removeItem(KEY + ":token"); throw Object.assign(new Error("Google sign-in expired."), { auth: true }); }
    if (r.status === 404) throw Object.assign(new Error("not found"), { missing: true });
    if (!r.ok) {
      let why = ""; try { why = (await r.json())?.error?.errors?.[0]?.reason || ""; } catch { /* ignore */ }
      throw Object.assign(new Error(why === "accessNotConfigured" ? "Turn on the Google Calendar API in your Google Cloud project." : "Google Calendar didn't answer. It'll try again later."), { status: r.status });
    }
    return r.status === 204 ? null : r.json();
  }
  async function ensureCalendar() {
    if (cfg.calId) return cfg.calId;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const cal = await api("POST", "calendars", { summary: "Focus sessions", description: "Added by the focus timer.", timeZone: tz });
    cfg.calId = cal.id; save(); return cfg.calId;
  }
  const eventBody = (q) => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const lines = [];
    if (q.subject) lines.push("Subject: #" + q.subject);
    lines.push(`Focused ${Math.round((q.end - q.start) / 60000)} min`);
    if (q.note) lines.push("", q.note);
    return { summary: q.title, description: lines.join("\n"), start: { dateTime: new Date(q.start).toISOString(), timeZone: tz }, end: { dateTime: new Date(q.end).toISOString(), timeZone: tz }, transparency: "transparent" };
  };

  async function sync() {
    if (syncing || !cfg.on || !cfg.connected || !pending()) return;
    if (!haveToken()) { render(); return; }
    syncing = true;
    try {
      const cal = await ensureCalendar();
      for (const q of cfg.queue.filter((x) => x.dirty)) {
        q.dirty = false; // set back if it fails; a change made meanwhile marks it again
        try {
          if (q.gone) { if (q.eventId) await api("DELETE", `calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(q.eventId)}`); q.eventId = ""; save(); continue; }
          const ev = q.eventId ? await api("PATCH", `calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(q.eventId)}`, eventBody(q))
            : await api("POST", `calendars/${encodeURIComponent(cal)}/events`, eventBody(q));
          q.eventId = ev.id; save();
        } catch (err) {
          if (q.gone && (err.missing || err.status === 410)) { q.eventId = ""; save(); continue; } // already deleted over there
          q.dirty = true;
          if (err.missing) { if (q.eventId) { q.eventId = ""; } else { cfg.calId = ""; } save(); throw new Error("The Focus sessions calendar was removed. Press Sync now to make a new one."); }
          throw err;
        }
      }
      cfg.queue = cfg.queue.filter((q) => q.dirty || (!q.gone && Date.now() - q.t < 3 * 864e5)); // keep recent ones so late notes can still be added
      save(); status("");
    } catch (err) { status(err.message, "err"); }
    finally { syncing = false; render(); }
  }

  // ---------- settings ----------
  const on = $("#gc-on"), boxEl = $("#gc-box"), gid = $("#gc-gid");
  let lastMsg = "", lastKind = "";
  function status(m, kind) { lastMsg = m; lastKind = kind || ""; render(); }
  function render() {
    if (!on) return;
    on.checked = cfg.on; boxEl.hidden = !cfg.on;
    gid.value = clientId(); $("#gc-gid-row").hidden = !!clientId() && cfg.connected;
    $("#gc-connect").hidden = cfg.connected; $("#gc-sync").hidden = !cfg.connected; $("#gc-out").hidden = !cfg.connected;
    const n = pending();
    const s = $("#gc-status");
    s.className = "hint" + (lastKind ? " " + lastKind : "");
    s.textContent = lastMsg || (!clientId() ? "Paste your Google client ID, then connect."
      : !cfg.connected ? ""
      : n ? `${n} waiting to sync`
      : "Connected");
  }
  if (on) {
    on.onchange = () => { cfg.on = on.checked; save(); lastMsg = ""; render(); };
    gid.onchange = () => { setClientId(gid.value.trim()); tokenClient = null; lastMsg = ""; render(); };
    $("#gc-connect").onclick = () => { lastMsg = ""; getToken(true, () => { status(""); ensureCalendar().then(sync).catch((e) => status(e.message, "err")); }); };
    $("#gc-sync").onclick = () => { lastMsg = ""; haveToken() ? sync() : getToken(false, sync); };
    $("#gc-out").onclick = () => {
      if (token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token, () => {});
      token = null; sessionStorage.removeItem(KEY + ":token"); cfg.connected = false; save(); lastMsg = ""; render();
    };
    $("#mu-gid")?.addEventListener("change", () => { tokenClient = null; render(); });
    render();
  }
})();
