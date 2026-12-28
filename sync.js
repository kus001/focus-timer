/* Device sync: keeps sessions, to-dos, goals, notes, habits, the countdown, your own quotes and saved themes the
   same on every device, through one unlisted gist (focus-timer-sync.json) on your GitHub. The look, widget
   layout and the running timer stay per device.

   How it merges: everything is a small record with the time it last changed. The newest change of each record wins,
   and something deleted leaves a dated marker, so an old copy on another device can't bring it back. Nothing is ever
   removed just because it is missing. That also means two devices saving at once can't lose anything for good: the
   next sync puts back whatever is missing. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const KEY = "focus-timer:sync:v1", FILE = "focus-timer-sync.json";
  const S = "focus-timer:stats:v1", W = "focus-timer:widgets:v1", P = "focus-timer:page-widgets:v1", X = "focus-timer:extras:v1", L = "focus-timer:themes:v1", H = "focus-timer:hackatime:v1";
  const LOG_MAX = 5000, GONE_DAYS = 400;
  const { isObj } = store, gh = window.github;

  // seen: { record id: [changed at, hash] }, or [deleted at] once it's gone. Absent until this device has joined.
  const load = () => store.like({ on: false, gistId: "", at: 0, raw: "", device: "", clock: 0 }, store.read(KEY) || {});
  let writing = false;
  const put = (k, v) => { writing = true; try { localStorage.setItem(k, JSON.stringify(v)); } finally { writing = false; } };
  const save = (cfg) => put(KEY, cfg);

  // ---------- Records ----------
  // the same thing always gives the same text: keys sorted, empty fields left out
  const tidy = (v) => (Array.isArray(v) ? v.map(tidy) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] != null && v[k] !== "" && v[k] !== false && v[k] !== 0).map((k) => [k, tidy(v[k])])) : v);
  const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
  const hash = (v) => { const s = JSON.stringify(v); let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const kind = (id) => id.slice(0, id.indexOf(":"));
  // the app itself drops these after a while, so they simply expire: habit ticks, planned days, reached goals
  const KEEP = { d: 400, n: 7, k: 28 }; // habit ticks last over a year, for the recaps
  const stale = (id) => { const days = KEEP[kind(id)]; return !!days && id.slice(2, 12) < ymd(Date.now() - days * 864e5); };
  const same = (s) => String(s || "").trim().toLowerCase();

  // Everything here as records, plus which parts could be read. A part that is missing or damaged is skipped,
  // never taken as "all deleted". Each saved key is only taken apart again when its text changed.
  const TAKE = {
    [S](s, add, parts) {
      if (Array.isArray(s?.log)) { parts.add("s"); for (const e of s.log.slice(-LOG_MAX)) if (isObj(e) && e.t > 0) add("s:" + e.t, e); }
      if (Array.isArray(s?.habitLog)) { parts.add("b"); for (const e of s.habitLog.slice(-LOG_MAX)) if (isObj(e) && e.t > 0) add("b:" + e.t, e); }
      if (Array.isArray(s?.weekGoals)) { parts.add("g"); for (const g of s.weekGoals) if (isObj(g) && g.id) add("g:" + g.id, g); }
      if (Array.isArray(s?.exams)) { parts.add("e"); for (const x of s.exams) if (isObj(x) && x.id) add("e:" + x.id, x); }
      if (isObj(s?.dayGoals)) for (const [d, h] of Object.entries(s.dayGoals)) add("n:" + d, { h: h || "none" });
      if (!s) return {};
      if (s.goal != null) add("x:goal", { h: s.goal || "none", hide: s.goalShow === false });
      if (s.goalHit) add("x:hit", { d: s.goalHit });
      if (isObj(s.weekGoalHit)) for (const k of Object.keys(s.weekGoalHit)) add("k:" + k, { y: 1 });
      return { full: (s.log?.length || 0) >= LOG_MAX, first: s.log?.[0]?.t || 0 };
    },
    [W](w, add, parts) {
      if (!Array.isArray(w?.todos)) return;
      parts.add("t");
      const list = w.todos.filter((t) => isObj(t) && t.id);
      for (const t of list) add("t:" + t.id, t);
      if (list.length) add("x:order", { ids: list.map((t) => t.id) });
      if (isObj(w.subj?.colors) && Object.keys(w.subj.colors).length) add("x:subjects", { colors: Object.fromEntries(Object.entries(w.subj.colors).map(([k, i]) => [k, i + 1])), off: [].concat(w.subj.off || []) }); // counted from 1: zeros are left out
    },
    [P](p, add, parts) {
      if (!isObj(p?.data)) return;
      const { note, countdown, habits } = p.data;
      if (note?.text != null) add("x:note", { text: note.text });
      if (countdown?.date) add("x:countdown", { name: countdown.name, date: countdown.date, exam: countdown.exam });
      if (habits?.items) {
        parts.add("h"); add("x:habits", { ids: habits.items.map((h) => h.id) });
        for (const h of habits.items) add("h:" + h.id, h);
      }
      for (const [d, ids] of Object.entries(habits?.done || {})) for (const id of Array.isArray(ids) ? ids : []) add(`d:${d}|${id}`, { y: 1 });
      if (habits?.done) parts.add("d");
    },
    [X](x, add) { if (x?.custom != null) add("x:quotes", { text: x.custom }); },
    [H](h, add) { if (h?.user != null) add("x:hackatime", { user: h.user || "none" }); }, // only whose hours: each device reads them itself
    [L](l, add, parts, raw) { if (Array.isArray(l)) { parts.add("l"); for (const e of l) if (isObj(e) && e.id) raw("l:" + e.id, sorted(e)); } }, // a theme keeps its zeros: they mean something
  };
  const took = {}; // key -> what it held last time, already taken apart
  function collect() {
    const recs = new Map(), hashes = new Map(), parts = new Set(); let info = {};
    for (const k in TAKE) {
      const raw = localStorage.getItem(k), day = ymd(Date.now()); // some records expire with the date
      if (took[k]?.raw !== raw || took[k].day !== day) {
        const c = (took[k] = { raw, day, recs: [], parts: new Set() }), set = (id, v) => { if (!stale(id)) c.recs.push([id, v, hash(v)]); };
        c.info = TAKE[k](store.read(k), (id, v) => set(id, tidy(v)), c.parts, set);
      }
      for (const [id, v, h] of took[k].recs) { recs.set(id, v); hashes.set(id, h); }
      for (const x of took[k].parts) parts.add(x);
      info = { ...info, ...took[k].info };
    }
    return { recs, hashes, parts, ...info };
  }

  // Dates whatever changed here since the last look. Runs right after each change, so an edit made offline keeps its real time.
  function stamp(cfg, now = collect()) {
    if (!cfg.seen) return false;
    let any = false;
    const t = (cfg.clock = Math.max(Date.now(), cfg.clock + 1)), seen = cfg.seen;
    // A repeating to-do's copy for a new day appears by itself on every device, so it must not beat one that was already worked on
    // elsewhere: it counts as made when its day began. The copy it replaced counts as removed right after what was last known of it.
    const base = (id) => id.split("~")[0], fresh = (id, v) => !seen[id] && id.includes("~") && !v.done && !v.sessions && !v.mins, dawn = new Date().setHours(0, 0, 0, 0);
    const reps = new Set([...now.recs.keys()].filter((id) => kind(id) === "t" && id.includes("~")).map(base));
    for (const [id, v] of now.recs) { const h = now.hashes.get(id); if (seen[id]?.[1] !== h) { seen[id] = [kind(id) === "t" && fresh(id, v) ? dawn : t, h]; any = true; } }
    for (const id in seen) {
      if (stale(id)) { delete seen[id]; continue; }
      if (seen[id].length < 2 || now.recs.has(id) || !now.parts.has(kind(id))) continue;
      if (kind(id) === "s" && now.full && +id.slice(2) < now.first) { delete seen[id]; continue; } // only the oldest sessions making room
      seen[id] = [kind(id) === "t" && reps.has(base(id)) ? seen[id][0] + 1 : t]; any = true;
    }
    return any;
  }

  // This device's records in the shared form: { id: [at, value] } or [at] for deleted
  const share = (cfg, now) => Object.fromEntries(Object.entries(cfg.seen).map(([id, e]) => [id, e.length < 2 ? e : [e[0], now.recs.get(id)]]).filter(([, e]) => e.length < 2 || e[1] !== undefined));

  // The newer one wins. Same time: deleted wins, then whichever reads later, so every device picks the same one.
  function newer(a, b, id) {
    if (!a || !b) return a || b;
    if (id === "x:hit" && a[1]?.d !== b[1]?.d) return a[1]?.d > b[1]?.d ? a : b; // the last day the goal was reached only moves forward
    if (a[0] !== b[0]) return a[0] > b[0] ? a : b;
    if (a.length < 2 || b.length < 2) return a.length < 2 ? a : b;
    return JSON.stringify(a[1]) >= JSON.stringify(b[1]) ? a : b;
  }
  function mergeRecs(a, b) {
    const out = {};
    for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) out[id] = newer(a[id], b[id], id);
    // old markers and the oldest sessions past the limit go
    const old = Date.now() - GONE_DAYS * 864e5;
    for (const id in out) if (stale(id) || (out[id].length < 2 && out[id][0] < old)) delete out[id];
    const live = Object.keys(out).filter((id) => kind(id) === "s" && out[id].length > 1);
    if (live.length > LOG_MAX) for (const id of live.sort((x, y) => x.slice(2) - y.slice(2)).slice(0, live.length - LOG_MAX)) delete out[id];
    return out;
  }

  // The first time on a device, both sides may already have things. Keep both, without doubles.
  function join(cfg, now, theirs) {
    const t = (cfg.clock = Math.max(Date.now(), cfg.clock + 1)), mine = {}, moved = {}, habit = {};
    const live = (k) => Object.entries(theirs).filter(([id, e]) => kind(id) === k && e.length > 1);
    const w = store.read(W), linked = store.read("focus-timer:v1")?.taskTodo || "";
    // day totals older than the session log exist only as totals
    if (isObj(w?.focusLog)) {
      const logged = {};
      for (const [id, v] of now.recs) if (kind(id) === "s") { const d = ymd(+id.slice(2)); logged[d] = (logged[d] || 0) + (v.min || 0); }
      for (const [d, m] of Object.entries(w.focusLog)) if (store.isDay(d) && m - (logged[d] || 0) >= 1) now.recs.set("m:" + d, { m: Math.round(m - (logged[d] || 0)) });
    }
    for (const [id, v] of now.recs) {
      const r = theirs[id], k = kind(id), other = r?.[1];
      if (!r) {
        const twin = k === "t" && !v.done && id !== "t:" + linked && live("t").find(([, e]) => !e[1].done && same(e[1].text) === same(v.text));
        if (twin) { moved[id.slice(2)] = twin[0].slice(2); continue; }
        if (k === "g" && live("g").some(([, e]) => same(e[1].subject) === same(v.subject))) continue;
        if (k === "e" && live("e").some(([, e]) => same(e[1].name) === same(v.name) && e[1].date === v.date)) continue;
        const twinHabit = k === "h" && live("h").find(([, e]) => same(e[1].text) === same(v.text));
        if (twinHabit) { habit[id.slice(2)] = twinHabit[0].slice(2); continue; }
        if (k === "l" && live("l").some(([, e]) => JSON.stringify(e[1].p) === JSON.stringify(v.p))) continue;
        if (id === "x:goal" && v.h === 2 && !v.hide) { mine[id] = [0, v]; continue; } // the untouched default must not beat a goal set elsewhere
        mine[id] = [t, v]; continue;
      }
      if (!other) { mine[id] = [t, v]; continue; } // deleted there long ago, but it's here now: keep it
      let m = other;
      if (k === "s") m = JSON.stringify(v).length > JSON.stringify(other).length ? v : other;
      else if (k === "t") m = tidy({ ...v, ...other, done: !!(v.done || other.done), sessions: Math.max(v.sessions || 0, other.sessions || 0), mins: Math.max(v.mins || 0, other.mins || 0) });
      else if (k === "m") m = { m: Math.max(v.m, other.m) };
      else if (id === "x:note" && same(v.text) !== same(other.text)) m = { text: other.text && v.text ? `${other.text}\n\n${v.text}` : other.text || v.text };
      else if (id === "x:quotes") m = { text: [...new Set([...(other.text || "").split("\n"), ...(v.text || "").split("\n")].map((l) => l.trim()).filter(Boolean))].join("\n") };
      else if (id === "x:order" || id === "x:habits") m = { ids: [...new Set([...(other.ids || []), ...(v.ids || [])])] };
      else if (id === "x:goal" && r[0] === 0) m = v;
      else if (id === "x:hackatime" && other.user === "none") m = v;
      if (k !== "l") m = tidy(m);
      mine[id] = hash(m) === hash(other) ? r : [t, m];
    }
    for (const id in mine) if (kind(id) === "b" && habit[mine[id][1].id]) mine[id] = [mine[id][0], { ...mine[id][1], id: habit[mine[id][1].id] }];
    // sessions that pointed at a double follow the to-do that stays
    for (const id in mine) if (kind(id) === "s" && moved[mine[id][1].todo]) mine[id] = [mine[id][0], { ...mine[id][1], todo: moved[mine[id][1].todo] }];
    return mine;
  }

  // ---------- Writing the result into the app ----------
  // Only parts that differ are written. The app's own "another tab saved this" code then picks them up.
  function apply(all, now) {
    const has = (id) => all[id]?.length > 1, val = (id) => all[id]?.[1], of = (k) => Object.keys(all).filter((id) => kind(id) === k && has(id));
    const changed = (k) => { const a = of(k); return a.length !== [...now.recs.keys()].filter((id) => kind(id) === k).length || a.some((id) => !now.recs.has(id) || hash(val(id)) !== now.hashes.get(id)); };
    const differs = (id) => has(id) && (!now.recs.has(id) || hash(val(id)) !== now.hashes.get(id));
    const clone = (v) => structuredClone(v), out = {}, added = { s: 0, t: 0 };
    let less = {}; // days that went down, for the GitHub heatmap
    const part = (k, empty) => (out[k] ??= store.read(k) ?? empty);
    const inOrder = (ids, order) => { const at = new Map((order || []).map((id, i) => [id, i])); return [...ids].sort((a, b) => (at.get(a) ?? 1e9) - (at.get(b) ?? 1e9) || (a < b ? -1 : 1)); };

    if (changed("s")) {
      const s = part(S, {}), w = part(W, {}), days = isObj(w.focusLog) ? w.focusLog : {}, before = {};
      const old = new Map((Array.isArray(s.log) ? s.log : []).map((e) => ["s:" + e.t, e]));
      const move = (e, sign) => { const d = ymd(e.t); before[d] ??= days[d] || 0; days[d] = Math.max(0, (days[d] || 0) + sign * (e.min || 0)); if (days[d] < .01) delete days[d]; };
      s.log = of("s").map((id) => {
        const e = old.get(id), v = val(id);
        if (e && hash(tidy(e)) === hash(v)) return e;
        if (e) move(e, -1); else added.s++;
        const n = { min: 0, task: "", todo: "", leaves: 0, subject: "", ...clone(v), t: +id.slice(2) }; move(n, 1); return n;
      }).sort((a, b) => a.t - b.t);
      for (const [id, e] of old) if (all[id]?.length === 1) move(e, -1);
      w.focusLog = days;
      less = Object.fromEntries(Object.entries(before).filter(([d, m]) => (days[d] || 0) < m));
    }
    if (of("m").some((id) => (now.old.get(id) || 0) !== val(id).m)) {
      const w = part(W, {}); w.focusLog = isObj(w.focusLog) ? w.focusLog : {};
      for (const id of of("m")) { const d = id.slice(2), more = val(id).m - (now.old.get(id) || 0); if (more) w.focusLog[d] = Math.max(0, (w.focusLog[d] || 0) + more); }
    }
    if (changed("t") || differs("x:order")) {
      const w = part(W, {}), old = new Map((Array.isArray(w.todos) ? w.todos : []).map((t) => ["t:" + t.id, t]));
      w.todos = inOrder(of("t").map((id) => id.slice(2)), val("x:order")?.ids).map((i) => {
        const id = "t:" + i, t = old.get(id);
        if (t && hash(tidy(t)) === hash(val(id))) return t;
        if (!t) added.t++;
        return { done: false, date: "", subject: "", ...clone(val(id)), id: i };
      });
    }
    if (differs("x:subjects")) { const v = val("x:subjects"); part(W, {}).subj = { colors: Object.fromEntries(Object.entries(v.colors || {}).map(([k, i]) => [k, i - 1])), off: v.off || [] }; }
    if (changed("b")) part(S, {}).habitLog = of("b").map((id) => ({ min: 0, id: "", name: "", ...clone(val(id)), t: +id.slice(2) })).sort((a, b) => a.t - b.t);
    if (changed("g")) part(S, {}).weekGoals = of("g").sort().map((id) => clone(val(id)));
    if (changed("e")) part(S, {}).exams = of("e").sort().map((id) => clone(val(id)));
    for (const id of of("n")) if (differs(id)) (part(S, {}).dayGoals ??= {})[id.slice(2)] = +val(id).h || 0;
    if (differs("x:goal")) Object.assign(part(S, {}), { goal: +val("x:goal").h || 0, goalShow: !val("x:goal").hide });
    if (differs("x:hit")) part(S, {}).goalHit = val("x:hit").d;
    for (const id of of("k")) if (differs(id)) (part(S, {}).weekGoalHit ??= {})[id.slice(2)] = true;

    const widget = (k) => { const p = part(P, {}); p.on ??= {}; p.data ??= {}; return (p.data[k] ??= {}); };
    if (differs("x:note")) widget("note").text = val("x:note").text || "";
    if (differs("x:countdown")) Object.assign(widget("countdown"), { name: val("x:countdown").name || "", date: val("x:countdown").date || "", exam: val("x:countdown").exam || "" });
    if (changed("h") || differs("x:habits")) widget("habits").items = inOrder(of("h").map((id) => id.slice(2)), val("x:habits")?.ids).map((i) => ({ ...clone(val("h:" + i)), id: i }));
    if (changed("d")) {
      const done = {};
      for (const id of of("d")) { const [d, h] = id.slice(2).split("|"); (done[d] ??= []).push(h); }
      widget("habits").done = done;
    }
    if (differs("x:quotes")) part(X, {}).custom = val("x:quotes").text || "";
    if (differs("x:hackatime")) part(H, {}).user = val("x:hackatime").user === "none" ? "" : String(val("x:hackatime").user || "");
    if (changed("l")) out[L] = of("l").map((id) => clone(val(id))).sort((a, b) => (b.at || 0) - (a.at || 0));

    const keys = Object.keys(out).filter((k) => JSON.stringify(out[k]) !== localStorage.getItem(k));
    if (keys.length) { // never change things under someone's hands
      if (busy()) throw Object.assign(new Error(), { wait: true });
      if (!document.hidden && field()) { field().blur(); throw Object.assign(new Error(), { wait: true }); }
      if (Object.keys(less).length) setTimeout(() => dispatchEvent(new CustomEvent("focus-lowered", { detail: less })), 0);
    }
    for (const k of keys) put(k, out[k]);
    for (const k of keys) dispatchEvent(new StorageEvent("storage", { key: k, newValue: localStorage.getItem(k), storageArea: localStorage }));
    return added;
  }

  // ---------- Talking to GitHub ----------
  const read = (f) => { try { const j = JSON.parse(f); return j?.app === "focus-timer" && isObj(j.recs) ? j.recs : null; } catch { return null; } };
  const clean = (recs) => Object.fromEntries(Object.entries(recs).filter(([id, e]) => id.includes(":") && Array.isArray(e) && e[0] >= 0 && (e.length < 2 || isObj(e[1]))));
  async function fileOf(gist) {
    const f = gist?.files?.[FILE];
    if (!f) return {};
    const recs = read(f.truncated ? await (await fetch(f.raw_url)).text() : f.content);
    if (!recs) throw new Error("The synced copy can't be read. Nothing was changed.");
    return clean(recs);
  }
  // Every device looks for the same gist: the oldest one that has our file
  async function findGist(id) {
    if (id) { try { return await gh.api("/gists/" + id, { cache: "no-cache" }); } catch (e) { if (e.status !== 404) throw e; } }
    const hits = [];
    for (let page = 1; page <= 10; page++) {
      const list = await gh.api(`/gists?per_page=100&page=${page}`, { cache: "no-store" });
      hits.push(...list.filter((g) => g.files?.[FILE]));
      if (list.length < 100) break;
    }
    hits.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    return hits[0] ? gh.api("/gists/" + hits[0].id, { cache: "no-cache" }) : null;
  }
  const pack = (recs) => ({ description: "Focus timer sync data", files: { [FILE]: { content: JSON.stringify({ app: "focus-timer", version: 1, recs }) } } });
  const text = (recs) => JSON.stringify(Object.keys(recs).sort().map((id) => [id, recs[id]]));

  // Someone typing or dragging: wait, so nothing changes under their hands
  let typed = 0, held = false;
  addEventListener("input", () => (typed = Date.now()), true);
  addEventListener("pointerdown", () => (held = true), true);
  for (const ev of ["pointerup", "pointercancel", "blur"]) addEventListener(ev, () => (held = false), true);
  const field = () => { const a = document.activeElement; return a?.matches?.("textarea, input:not([type=checkbox], [type=range], [type=radio])") && !a.closest("#panel, .task") ? a : null; };
  const busy = () => !document.hidden && (held || (field() && Date.now() - typed < 60000));

  let running = false, again = false, timer = 0, message = "", bad = "", dirty = true;
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  const locked = (fn) => (navigator.locks ? navigator.locks.request("focus-timer-sync", fn) : fn());

  async function sync() {
    clearTimeout(timer); timer = 0;
    if (!load().on || !gh.token()) return render();
    if (running) { again = true; return; }
    running = true; render();
    try { await locked(round); message = bad = ""; }
    catch (e) {
      dirty = true; // what we have here may not have been sent
      if (e.wait) { bad = message = ""; later(6000); }
      else {
        bad = e.status === 401 || ((e.status === 403 || e.status === 404) && !e.limited) ? "key" : "yes";
        message = navigator.onLine === false || e instanceof TypeError ? "Offline. It will sync when you're back." : e.message || "Sync failed.";
        if (bad !== "key") later(60000);
      }
    } finally { running = false; render(); if (again) { again = false; if (bad !== "key") later(1000); } }
  }

  // between frames, so a sync never makes the page stutter
  const calm = () => new Promise((done) => (document.hidden || !window.requestIdleCallback ? done() : requestIdleCallback(done, { timeout: 400 })));
  async function round() {
    let gist = await findGist(load().gistId), created = false;
    if (!gist) { gist = await gh.api("/gists", { method: "POST", body: JSON.stringify({ ...pack({}), public: false }) }); created = true; }
    if (created) { const first = await findGist(""); if (first && first.id !== gist.id) gist = first; } // two devices starting at once settle on one
    const rawOf = (g) => g.files?.[FILE]?.raw_url || "";
    if (!dirty && load().seen && load().raw && load().raw === rawOf(gist)) return done(rawOf(gist));
    dirty = false; await calm();
    let theirs = await fileOf(gist), there = text(theirs); // there: what the gist holds right now
    for (let turn = 0; turn < 4; turn++) {
      await calm();
      const all = settle(theirs, gist.id);
      await calm();
      if (!all || text(all) === there) break;
      const read = gist.history?.[0]?.version;
      const res = await gh.api("/gists/" + gist.id, { method: "PATCH", body: JSON.stringify(pack(all)) });
      there = text(all);
      // another device saved between our read and our write: fold its copy in and save again
      const under = res.history?.[1]?.version;
      if (!read || !under || under === read) { gist = res; break; }
      const mid = await gh.api(`/gists/${gist.id}/${under}`);
      theirs = mergeRecs(all, await fileOf(mid)); gist = res;
      if (text(theirs) === there) break;
    }
    done(rawOf(gist));
  }
  function done(raw) { const cfg = load(); if (cfg.on) { cfg.at = Date.now(); cfg.raw = raw; save(cfg); } }

  // One step with no waiting in it: date local changes, merge, write. Returns what the gist should hold.
  function settle(theirs, gistId) {
    const cfg = load(); if (!cfg.on) return null;
    const joining = !cfg.seen, now = collect();
    for (const e of Object.values(theirs)) if (e[0] > cfg.clock) cfg.clock = e[0];
    let mine;
    if (joining) mine = join(cfg, now, theirs);
    else { stamp(cfg, now); for (const id in cfg.seen) if (kind(id) === "m") now.recs.set(id, { m: cfg.extra?.[id] || 0 }); mine = share(cfg, now); }
    now.old = new Map([...now.recs].filter(([id]) => kind(id) === "m").map(([id, v]) => [id, v.m])); // extra minutes already counted here
    for (const id of now.old.keys()) now.recs.delete(id);
    const all = mergeRecs(mine, theirs), got = apply(all, now);
    // remember the result as this device now has it
    const after = collect(); cfg.seen = {}; cfg.extra = {};
    for (const [id, e] of Object.entries(all)) {
      if (e.length < 2) { if (!after.recs.has(id)) cfg.seen[id] = e; }
      else if (kind(id) === "m") { cfg.extra[id] = e[1].m; cfg.seen[id] = [e[0], hash(e[1])]; }
      else if (after.recs.has(id)) cfg.seen[id] = [e[0], after.hashes.get(id)]; // as it reads here, so only a real change counts as one
      else if (!after.parts.has(kind(id))) cfg.seen[id] = [e[0], hash(e[1])];
    }
    cfg.gistId = gistId; save(cfg);
    if (joining && (got.s || got.t)) window.toast?.(`Synced: added ${[got.s && `${got.s} session${got.s === 1 ? "" : "s"}`, got.t && `${got.t} to-do${got.t === 1 ? "" : "s"}`].filter(Boolean).join(" and ")}`);
    return all;
  }
  window.syncParts = { collect, stamp, mergeRecs, settle }; // for the tests

  // ---------- When ----------
  const WATCH = new Set([S, W, P, X, L, H]);
  let soon = 0, unsent = false;
  store.onSave = (k) => {
    if (writing || !WATCH.has(k)) return;
    unsent ||= dirty; dirty = true; // counts at once, in case the page is closed or synced before the look below
    clearTimeout(soon); soon = setTimeout(() => {
      const was = unsent; unsent = false;
      const cfg = load(); if (!cfg.seen) return; // off for now: still keep the dates right
      if (!stamp(cfg)) { dirty = was; return; } // a view setting, not something to share
      save(cfg); if (bad !== "key") later(3000);
    }, 400);
  };
  const look = (gap) => { const c = load(); if (c.on && gh.token() && bad !== "key" && Date.now() - c.at > gap) sync(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (dirty) sync(); } else look(10000); });
  addEventListener("focus", () => look(10000));
  addEventListener("online", () => look(0));
  setInterval(() => { if (!document.hidden) look(55000); }, 60000);
  setTimeout(() => look(0), 1500);

  // ---------- Settings ----------
  const on = $("#sync-on"), box = $("#sync-box"), key = $("#sync-key");
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; };
  // the key's name on GitHub has to be new each time, so it says which device it's for
  const device = () => { const u = navigator.userAgent; return (/iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /CrOS/.test(u) ? "Chromebook" : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "Mac" : "device") + " " + Math.random().toString(36).slice(2, 5); };
  function render() {
    const cfg = load(), has = !!gh.token();
    on.checked = cfg.on; box.hidden = !cfg.on; $("#erase-synced").hidden = !cfg.on;
    const ask = !has || bad === "key";
    $("#sync-steps").hidden = !ask; $("#sync-now").hidden = ask;
    $("#sync-now").disabled = running;
    const s = $("#sync-status"); s.className = "hint" + (bad ? " err" : "");
    s.textContent = bad === "key" ? "That key doesn't work. Make a new one and paste it here." : message || (running ? "Syncing…" : !has ? "" : cfg.at ? "Synced " + ago(cfg.at) : "Not synced yet");
    s.hidden = !s.textContent;
  }
  $("#sync-get").href = "https://github.com/settings/tokens/new?scopes=gist&description=" + encodeURIComponent("Focus timer " + device());
  on.onchange = () => { const cfg = load(); cfg.on = on.checked; cfg.raw = ""; save(cfg); message = bad = ""; render(); if (cfg.on) sync(); };
  key.onchange = () => { const v = key.value.trim(); key.value = ""; if (!v) return; message = "Checking the key…"; bad = ""; render(); gh.addToken(v).then((no) => { if (no) { message = no; bad = "yes"; render(); } }); }; // the github-key event below starts the sync
  $("#sync-now").onclick = () => { message = bad = ""; sync(); };
  addEventListener("github-key", () => { bad = message = ""; render(); if (load().on && gh.token()) sync(); });
  store.onOtherTab(KEY, render);
  setInterval(() => { if (!document.hidden && !box.hidden) render(); }, 60000);
  render();
})();
