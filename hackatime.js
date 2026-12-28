/* Hackatime: your coding time, counted next to your focus time. Off until you type your Hackatime name in
   Settings > Extras. Read straight from Hackatime's public numbers, no key needed.
   A day counts the longer of the two, focus or coding, never both added up: the timer often runs while you code.
   The hours are kept here, so everything still shows when Hackatime is down. They are never saved as sessions. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const KEY = "focus-timer:hackatime:v1", API = "https://hackatime.hackclub.com/api/v1/users/", DAY = 864e5, SUBJECT = "coding";
  const pad = (n) => String(n).padStart(2, "0"), ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  // days: { "2026-12-13": { 9: seconds coded from 9 to 10, ... } }, of: whose they are, full: when all of them were last read
  function load() {
    const d = store.like({ user: "", of: "", at: 0, full: 0, days: {} }, store.read(KEY) || {});
    d.days = Object.fromEntries(Object.entries(d.days).filter(([k, v]) => store.isDay(k) && store.isObj(v))
      .map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([h, s]) => h >= 0 && h < 24 && s > 0).map(([h, s]) => [h, +s]))]));
    return d;
  }
  let st = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const mine = () => (st.user && st.of === st.user ? st.days : {});
  const minutes = (day) => Math.floor(Object.values(mine()[day] || {}).reduce((a, s) => a + s, 0) / 60);

  window.coding = {
    subject: SUBJECT,
    on: () => Object.keys(mine()).length > 0,
    minutes,
    // minutes per day, with coding where it's the longer one
    add(days) { const out = { ...days }; for (const k in mine()) { const m = minutes(k); if (m > (out[k] || 0)) out[k] = m; } return out; },
    // what coding adds on top of those days, an entry per hour, in the shape of a session
    entries(days, from = 0) {
      const out = [];
      for (const [k, hours] of Object.entries(mine())) {
        const coded = minutes(k), more = coded - (days[k] || 0); if (more <= 0) continue;
        const [y, m, d] = k.split("-").map(Number), all = Object.values(hours).reduce((a, s) => a + s, 0);
        for (const [h, s] of Object.entries(hours)) { const min = (more * s) / all, t = new Date(y, m - 1, d, +h).getTime() + min * 6e4 - 1e3; if (t >= from) out.push({ t, min, task: "", subject: SUBJECT, coding: true }); }
      }
      return out;
    },
  };
  const changed = () => dispatchEvent(new Event("coding-changed"));

  // time per day and hour, on this device's clock
  function split(spans) {
    const out = {};
    for (const x of spans) {
      let a = x?.start_time * 1000; const end = a + x?.duration * 1000; if (!(end > a)) continue;
      while (a < end) {
        const d = new Date(a), next = Math.min(end, a + 36e5 - (d.getMinutes() * 6e4 + d.getSeconds() * 1e3 + d.getMilliseconds()));
        const day = (out[ymd(d)] ??= {}); day[d.getHours()] = (day[d.getHours()] || 0) + (next - a) / 1000; a = next;
      }
    }
    for (const day of Object.values(out)) for (const h in day) day[h] = Math.round(day[h] * 10) / 10;
    return out;
  }

  let busy = false, message = "", bad = false;
  async function pull(all) {
    const user = st.user;
    if (!user || busy) return;
    busy = true;
    try {
      const now = Date.now(), whole = all || st.of !== user || now - st.full > DAY / 2; // otherwise only the last few days can have changed
      const range = (from) => `start_date=${from}&end_date=${ymd(new Date(now + 2 * DAY))}`, since = ymd(new Date(now - 3 * DAY));
      const r = await fetch(`${API}${encodeURIComponent(user)}/heartbeats/spans?${range(whole ? "2000-01-01" : ymd(new Date(now - 5 * DAY)))}`);
      if (r.status === 404) throw Object.assign(new Error("Nobody on Hackatime has that name."), { told: true });
      if (r.status === 401 || r.status === 403) throw Object.assign(new Error("Your Hackatime is private, so it can't be read."), { told: true });
      const { spans } = await r.json();
      if (!r.ok || !Array.isArray(spans)) throw new Error();
      if (st.user !== user) return; // the name was changed meanwhile
      const got = split(spans), was = JSON.stringify(mine());
      st.days = whole ? got : { ...Object.fromEntries(Object.entries(st.days).filter(([k]) => k < since)), ...Object.fromEntries(Object.entries(got).filter(([k]) => k >= since)) };
      st.of = user; st.at = now; if (whole) st.full = now;
      save(); message = ""; bad = false;
      if (JSON.stringify(mine()) !== was) changed();
    } catch (e) {
      message = e.told ? e.message : st.of === st.user && st.at ? "Can't reach Hackatime right now. Your last numbers stay." : "Can't reach Hackatime right now."; bad = true;
    } finally { busy = false; render(); if (st.user !== user) pull(); }
  }
  const catchUp = () => { if (!document.hidden && Date.now() - st.at > 5e5) pull(); };
  setTimeout(catchUp, 3000); setInterval(catchUp, 6e5);
  document.addEventListener("visibilitychange", catchUp);

  // ---------- settings ----------
  const input = $("#ht-user");
  function render() {
    if (document.activeElement !== input) input.value = st.user;
    const days = Object.keys(mine()).length, hours = Math.floor(Object.values(mine()).reduce((a, d) => a + Object.values(d).reduce((x, s) => x + s, 0), 0) / 3600), s = $("#ht-status");
    s.hidden = !st.user; s.className = "hint" + (bad ? " err" : "");
    s.textContent = message || (st.of !== st.user ? "Getting your hours…" : days ? `${hours}h of coding on ${days} day${days === 1 ? "" : "s"}` : "No coding time yet");
  }
  input.onchange = () => {
    const v = input.value.trim().replace(/^@/, "").slice(0, 80); if (v === st.user) return render();
    st.user = v; if (st.of !== v) { st.of = ""; st.days = {}; st.at = st.full = 0; }
    save(); message = ""; bad = false; render(); changed(); pull(true);
  };
  store.onOtherTab(KEY, () => { const was = JSON.stringify(mine()), user = st.user; st = load(); if (st.user !== user) { message = ""; bad = false; pull(); } if (JSON.stringify(mine()) !== was) changed(); render(); });
  render();
})();
