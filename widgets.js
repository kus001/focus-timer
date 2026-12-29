/* Side dock: to-do list + calendar. Saved in localStorage. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = "focus-timer:widgets:v1";

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => ymd(new Date());
  const dayAfter = (d = new Date()) => ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)); // not +24h: clock changes make days 23 or 25 hours long
  const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const EST_MAX = 6000; // a to-do's optional time, in minutes
  const LIST_MIN = 104; // the to-do list is never dragged shorter than about three to-dos
  const EMPTY = {
    open: false,               // closed on a first visit so the timer sits centered; the menu button opens it
    collapsed: { todo: false, cal: false },
    layout: "tabs",            // the menu shows to-do or calendar, one at a time, or "both" together (settings: To-do menu)
    tab: "todo",
    calView: "month",          // the calendar shows a month or just a week
    listH: 0,                  // the to-do list's height once dragged; 0 = as tall as fits
    todos: [],
    focusLog: {},              // { "2026-12-06": minutes }
    doneLog: {},               // { "2026-12-06": finished to-dos deleted since }, so recaps still count them
    subj: { colors: {}, off: [] }, // each subject's own color (a place in SUBJ_COLORS), and the ones taken off the list
  };
  const REPS = { day: "Daily", wd: "Weekdays", week: "Weekly" };
  function load() {
    const d = store.like(EMPTY, store.read(KEY) || {});
    d.todos = d.todos.filter((t) => store.isObj(t) && (t.text || t.text === 0)).map((t) => ({ ...t, id: String(t.id || uid()), text: String(t.text), done: !!t.done, date: store.isDay(t.date) ? t.date : "", subject: typeof t.subject === "string" ? t.subject : "", est: t.est > 0 ? Math.min(EST_MAX, Math.round(t.est)) : undefined, rep: REPS[t.rep] ? t.rep : undefined }));
    d.focusLog = Object.fromEntries(Object.entries(d.focusLog).filter(([k, m]) => store.isDay(k) && m > 0).map(([k, m]) => [k, +m]));
    if (d.tab !== "cal") d.tab = "todo";
    if (d.layout !== "both") d.layout = "tabs";
    if (d.calView !== "week") d.calView = "month";
    delete d.tabs; // before v207, when together was the default
    d.listH = d.listH > 0 ? Math.max(LIST_MIN, d.listH) : 0;
    const taken = new Set();
    d.subj = { colors: Object.fromEntries(Object.entries(d.subj.colors).filter(([, i]) => Number.isInteger(i) && i >= 0 && !taken.has(i) && taken.add(i))), off: d.subj.off.map(String) };
    return { ...d, calMonth: null /* "2026-12" */, selected: todayStr() }; // the calendar always opens on today
  }
  let w = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(w));

  // ---------- Dock open / collapse ----------
  const dock = $("#dock");
  // When the widgets are taller than the screen the dock itself must catch touches, or it can't be scrolled
  function markDockScroll() { fitDock(); dock.classList.toggle("scrolls", dock.scrollHeight > dock.clientHeight + 2); }
  // One scrollbar, never two: the to-do list takes the room the calendar leaves and scrolls by itself.
  // With too little room for that, nothing inside is capped and the whole dock scrolls as one page ("flow").
  function fitDock() {
    const todo = $("#w-todo"), ul = $("#todo-list");
    if (todo.classList.contains("tab-off")) return void dock.classList.add("flow"); // the calendar tab scrolls as one page
    if (!dock.clientHeight || todo.classList.contains("collapsed")) return;
    ul.style.setProperty("--list-h", w.listH ? w.listH + "px" : "none");
    if (shown.late || shown.later || shown.done) { $("#list-grip").hidden = true; return void dock.classList.add("flow"); } // a part below the list is open: all of it scrolls together
    const others = [...dock.children].filter((c) => c !== todo && c.offsetHeight);
    const gap = parseFloat(getComputedStyle(dock).rowGap) || 0;
    const room = dock.clientHeight - (todo.offsetHeight - ul.offsetHeight) - others.reduce((sum, c) => sum + c.offsetHeight + gap, 0);
    const need = Math.min(170, w.listH || 170);
    dock.classList.toggle("flow", room < need + (dock.classList.contains("flow") ? 20 : 0)); // the extra 20 stops it flipping back and forth
    listMax = Math.min(ul.scrollHeight, Math.floor(room));
    const grip = $("#list-grip");
    grip.hidden = dock.classList.contains("flow") || listMax < LIST_MIN + 12; // nothing to resize
    grip.setAttribute("aria-valuemin", LIST_MIN); grip.setAttribute("aria-valuemax", Math.max(LIST_MIN, listMax)); grip.setAttribute("aria-valuenow", ul.offsetHeight);
  }
  // Drag the bottom edge of the to-do card: from LIST_MIN up to the height it has on its own
  let listMax = 0;
  function setListH(h) { w.listH = h >= listMax - 4 ? 0 : Math.max(LIST_MIN, Math.round(h)); fitDock(); }
  {
    const grip = $("#list-grip"), ul = $("#todo-list");
    let from = null; // { y, h, k }: k = screen pixels per CSS pixel (the menu is zoomed on big screens)
    grip.onpointerdown = (e) => {
      if (e.button) return;
      e.preventDefault(); grip.setPointerCapture(e.pointerId); grip.classList.add("on");
      from = { y: e.clientY, h: ul.offsetHeight, k: ul.getBoundingClientRect().height / ul.offsetHeight || 1 };
    };
    grip.onpointermove = (e) => { if (from) setListH(from.h + (e.clientY - from.y) / from.k); };
    grip.onpointerup = grip.onpointercancel = () => { if (!from) return; from = null; grip.classList.remove("on"); save(); };
    grip.ondblclick = () => { w.listH = 0; fitDock(); save(); };
    grip.onkeydown = (e) => {
      const step = { ArrowUp: -34, ArrowDown: 34 }[e.key];
      if (!step) return;
      e.preventDefault(); e.stopPropagation(); setListH(ul.offsetHeight + step); save();
    };
  }
  addEventListener("resize", () => markDockScroll());
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => markDockScroll()); ro.observe(dock); [...dock.children].forEach((c) => ro.observe(c)); }
  const tiny = matchMedia("(max-width: 520px) and (pointer: fine)"); // the narrowest split screens: only the to-dos, no calendar or filters
  tiny.addEventListener("change", () => { applyDock(); renderTodos(); });
  function applyDock() {
    dock.classList.toggle("open", w.open);
    requestAnimationFrame(markDockScroll);
    document.body.classList.toggle("dock-open", w.open);
    window.dispatchEvent(new Event("dock-changed"));
    for (const k of ["todo", "cal"]) {
      const sec = k === "todo" ? $("#w-todo") : $("#w-cal");
      sec.classList.toggle("collapsed", w.collapsed[k] && w.layout !== "tabs" && !tiny.matches);
      sec.classList.toggle("tab-off", tiny.matches ? k !== "todo" : w.layout === "tabs" && w.tab !== k);
    }
    dock.classList.toggle("tabbed", w.layout === "tabs" && !tiny.matches);
    for (const [sel, on] of [["#w-tabs [data-dock]", w.tab], ["#dock-pick [data-layout]", w.layout]]) $$(sel).forEach((b) => { const is = (b.dataset.dock || b.dataset.layout) === on; b.classList.toggle("active", is); b.setAttribute("aria-pressed", is); });
  }
  const showTab = (k) => { if (w.tab === k) return; w.tab = k; dock.scrollTop = 0; save(); applyDock(); };
  $$("#w-tabs [data-dock]").forEach((b) => (b.onclick = () => showTab(b.dataset.dock)));
  $$("#dock-pick [data-layout]").forEach((b) => (b.onclick = () => { w.layout = b.dataset.layout; dock.scrollTop = 0; save(); applyDock(); renderCalendar(); }));
  const setDock = (open) => { w.open = open; save(); window.menuGlide(); applyDock(); if (!open) setTimeout(() => { if (!w.open) foldAll(); }, 500); };
  const toggleDock = () => setDock(!w.open);
  $("#dock-btn").onclick = toggleDock;
  window.addEventListener("toggle-dock", toggleDock);
  // On small screens the dock covers the timer, so a tap outside it closes it
  document.addEventListener("pointerdown", (e) => {
    if (!w.open || innerWidth >= 1000 || dock.contains(e.target) || e.target.closest("#dock-btn, .overlay, .panel, .toast, #task-menu, #subj-menu")) return;
    setDock(false);
  });
  $$(".w-toggle").forEach((b) => (b.onclick = () => { w.collapsed[b.dataset.w] = !w.collapsed[b.dataset.w]; save(); applyDock(); }));

  // ---------- To-do ----------
  const list = $("#todo-list");
  const fmtDate = (s) => {
    if (!s) return "";
    const t = todayStr();
    const tm = dayAfter();
    if (s === t) return "Today";
    if (s === tm) return "Tomorrow";
    if (dayAfter(parseYmd(s)) === t) return "Yesterday";
    return parseYmd(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  // The list is for today only. Tomorrow and later, earlier days and finished ones each wait behind one line (or the ring) until opened.
  // A to-do without a day is for today; one whose day is over is left over, unless it's being worked on past midnight.
  const shown = { late: false, later: false, done: false };
  const gone = new Set(); // just ticked: these stay for a moment, crossed out, then leave together
  const inList = (x) => !x.done || gone.has(x.id);
  const isLater = (x) => !!x.date && x.date > todayStr();
  const todayTodos = () => w.todos.filter((x) => inList(x) && !isLater(x) && !over(x, true));
  const laterTodos = () => w.todos.filter((x) => inList(x) && isLater(x)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  function over(x, asOpen = false) {
    const t = todayStr();
    if (x.done && !asOpen) return !!x.doneOn && x.doneOn < t;
    return !!x.date && x.date < t && !(window.liveFocus?.().running && x.id === linkedId());
  }

  // ---------- Repeats ----------
  // Every day has its own copy, so its time and its tick start fresh. The copy's id comes from its day: two devices make the same one.
  function nextRep(t, from) {
    const d = parseYmd(t.date), day = d.getDay();
    do d.setDate(d.getDate() + 1); while (ymd(d) < from || (t.rep === "wd" && d.getDay() % 6 === 0) || (t.rep === "week" && d.getDay() !== day));
    return ymd(d);
  }
  const copyFor = (t, date) => ({ id: `${t.id.split("~")[0]}~${date}`, text: t.text, done: false, date, subject: t.subject, ...(t.est ? { est: t.est } : {}), rep: t.rep });
  // when the day of a repeating one is over its next copy takes its place; a finished one stays under Done
  function rollRepeats() {
    const t = todayStr(), was = linkedId(), out = []; let relink = null, any = false;
    const have = new Set(w.todos.map((x) => x.id));
    for (const x of w.todos) {
      if (!x.rep || !x.date || x.date >= t) { out.push(x); continue; }
      any = true;
      const next = copyFor(x, nextRep(x, t));
      if (!have.has(next.id)) { have.add(next.id); out.push(next); }
      if (x.id === was && next.date === t) relink = next.id;
      if (x.done) { delete x.rep; out.push(x); }
    }
    if (!any) return;
    w.todos = out; save();
    if (relink) setTimeout(() => { const n = w.todos.find((x) => x.id === relink); if (n && !n.done && linkedId() === was) linkTodo(n); }, 0);
  }
  // for the date popup (pickers.js)
  const repeatOf = (get, set) => ({ list: [["", "Once"], ...Object.entries(REPS)], get, set });
  const repText = (x) => (x.rep === "week" ? `Every ${parseYmd(x.date).toLocaleDateString(undefined, { weekday: "long" })}` : x.rep === "wd" ? "Every weekday" : "Every day");

  // Subjects: type "#name" in a task ("Essay #english"); it becomes a colored subject chip
  // No two subjects share a color. These are picked to look as different as possible, the clearest ones first.
  const SUBJ_COLORS = ["#7aa2f7", "#8cc265", "#b392f0", "#ef7f8f", "#d9b75c", "#4fc1d6", "#f98a32", "#ee8fd6", "#48987c", "#d75746", "#c4e057", "#b07a00",
    "#c159ab", "#0091c8", "#5fe3bd", "#8471e2", "#dec8e5", "#86e2f2", "#5f9915", "#8d809c", "#f1a996", "#9d9a7a", "#aac6af", "#bea1b6"];
  // Colors used to follow from the name alone, from a list of 8: a subject keeps that one if it's still free
  const OLD_PLACE = [0, 1, 2, 3, 4, null, null, 5];
  const oldColor = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0) % 8; };
  const logged = () => { const s = store.read("focus-timer:stats:v1") || {}; return { log: [].concat(s.log || []).filter(store.isObj), plans: [...[].concat(s.weekGoals || []), ...[].concat(s.exams || [])].filter(store.isObj) }; };
  const subjOf = (e) => String(e.subject || subjects.parse(e.task || "").subject || "");
  // Gives every subject in use a color of its own, the most used first. A color stays once it is given.
  function giveColors() {
    const { log, plans } = logged(), n = {}, count = (name, k) => { name = String(name || "").toLowerCase(); if (name) n[name] = (n[name] || 0) + k; };
    for (const t of w.todos) count(t.subject, 1);
    for (const e of log) count(subjOf(e), 1);
    for (const g of plans) count(g.subject || g.name, 1);
    if (window.coding.on()) count(window.coding.subject, 1);
    const map = w.subj.colors, missing = Object.keys(n).filter((k) => !Object.hasOwn(map, k)).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1));
    if (!missing.length) return;
    if (Object.keys(map).length + missing.length > SUBJ_COLORS.length) for (const k in map) if (!Object.hasOwn(n, k)) delete map[k]; // make room
    for (const k of missing) map[k] = nextColor(k);
    save();
  }
  function nextColor(name) {
    const used = new Set(Object.values(w.subj.colors)), old = OLD_PLACE[oldColor(name)]; let i = 0;
    if (old != null && !used.has(old)) return old;
    while (used.has(i)) i++;
    return i;
  }
  const colorAt = (i) => SUBJ_COLORS[i] || `hsl(${Math.round(i * 137.5) % 360} ${i % 2 ? 45 : 70}% ${i % 3 ? 66 : 54}%)`;
  const subjects = {
    parse(text) {
      let subject = "";
      const clean = String(text).replace(/(^|\s)#([\p{L}\p{N}_-]{1,24})/gu, (m, sp, tag) => { if (!subject) subject = tag.toLowerCase(); return sp; }).replace(/\s{2,}/g, " ").trim();
      return { text: clean, subject };
    },
    color(name) {
      const k = String(name).toLowerCase(), map = w.subj.colors;
      if (!Object.hasOwn(map, k)) giveColors();
      return colorAt(Object.hasOwn(map, k) ? map[k] : nextColor(k)); // not in use yet, like a name being typed: the color it would get
    },
    isOff: (name) => w.subj.off.includes(String(name).toLowerCase()),
  };
  window.subjects = subjects;

  // doneOn: the day it was finished, for the ring on the to-do widget
  function setDone(t, on) { t.done = on; if (on) t.doneOn = todayStr(); else delete t.doneOn; }
  // without a day picked it's for today
  function addTodo(text, date = "", subject = "", rep = "") {
    const parsed = subjects.parse(text.trim());
    text = parsed.text || parsed.subject;
    if (!text) return;
    const timed = endTime(text);
    w.todos.push({ id: uid(), text: timed.text, done: false, date: date || todayStr(), subject: parsed.subject || subject || "", ...(timed.est ? { est: timed.est } : {}), ...(rep ? { rep } : {}) });
    save(); renderAll();
  }

  // ---------- Optional time: "24m / 1h" on a to-do ----------
  const TIME = "(?:(\\d+(?:\\.\\d+)?) ?(?:h|hrs?|hours?)(?: ?(\\d{1,2}) ?(?:m|mins?|minutes?)?)?|(\\d{1,3}) ?(?:m|mins?|minutes?))";
  const timeOf = (m) => Math.min(EST_MAX, Math.round(m[3] ? +m[3] : +m[1] * 60 + (+m[2] || 0)));
  // A length at the very end of a new to-do becomes its time: "math 1h", "read for 45 min". Ranges like "1-2 hrs" and "swim 100 m" stay in the name.
  function endTime(text) {
    const m = text.match(new RegExp(`\\s${TIME}$`, "i")), name = m && text.slice(0, m.index).replace(/\s+for$/i, "").trim();
    return !name || /\d m$/i.test(text) || /(^|\s)(to|or|at|in)$|[-\u2013+x]$/i.test(name) || timeOf(m) < 1 ? { text } : { text: name, est: timeOf(m) };
  }
  // what's typed in the time box: "1h 20m", "45 min", "1:30", or just a number (up to 9 is hours, the rest minutes)
  function readTime(v) {
    v = v.trim();
    const m = v.match(new RegExp(`^${TIME}$`, "i")), c = v.match(/^(\d+):(\d\d)$/), n = /^\d+(\.\d+)?$/.test(v) ? +v : 0;
    return Math.min(EST_MAX, m ? timeOf(m) : c ? +c[1] * 60 + +c[2] : Math.round(n < 10 ? n * 60 : n));
  }
  // Time done out of the time set, for one day only: today, or the day it was finished.
  // One left over from an earlier date keeps that day's minutes until it's worked on again.
  function timeLeft(t) {
    if (!t.est) return null;
    const on = (day) => window.todoMins?.(t.id, day) || 0, live = window.liveFocus?.(), today = todayStr();
    const now = on(today) + (live?.todo === t.id ? live.min : 0);
    const done = Math.round(t.done && t.doneOn ? on(t.doneOn) : now || !t.date || t.date >= today ? now : on(t.date));
    return { text: done ? `${fmtMins(done)} / ${fmtMins(t.est)}` : fmtMins(t.est), pct: Math.min(100, (done / t.est) * 100), met: done >= t.est };
  }
  function paintTime(el, t) {
    const x = timeLeft(t); if (!x) return;
    if (el.textContent !== x.text) el.textContent = x.text;
    el.style.setProperty("--p", x.pct.toFixed(1) + "%"); el.classList.toggle("met", x.met);
  }
  // while the timer runs, only the few characters that changed are written, once a minute
  let liveWas = "";
  function followLive() {
    const l = window.liveFocus?.(), now = todayStr() + (l ? l.todo + l.min : "");
    if (now === liveWas) return;
    liveWas = now;
    for (const el of $$("[data-est]")) { const t = w.todos.find((x) => x.id === el.dataset.est); if (t) paintTime(el, t); }
    renderLink();
  }
  setInterval(followLive, 2000);
  // the session log (stats.js) loads after this file and can change from another device
  addEventListener("focus-stats", () => { liveWas = null; followLive(); });
  addEventListener("DOMContentLoaded", followLive);
  function openTime(anchor, item) {
    openPop(anchor, (menu) => {
      menu.innerHTML = `<div class="task-menu-head">How long?</div><div class="est-opts"></div>`;
      const set = (m) => { closeSubj(); if (m) item.est = m; else delete item.est; save(); renderAll(); };
      for (const m of [15, 30, 45, 60, 90, 120]) { const b = document.createElement("button"); b.type = "button"; b.textContent = fmtMins(m); b.className = m === item.est ? "on" : ""; b.onclick = () => set(m); $(".est-opts", menu).append(b); }
      if (item.est) { const b = document.createElement("button"); b.type = "button"; b.className = "task-opt plain"; b.innerHTML = `<span class="name">No time</span>`; b.onclick = () => set(0); menu.append(b); }
      const f = document.createElement("form"); f.className = "subj-new"; f.autocomplete = "off";
      f.innerHTML = `${icon("clock")}<input type="text" maxlength="12" placeholder="Other, like 1h 20m" aria-label="Other time" />`;
      f.onsubmit = (e) => { e.preventDefault(); const m = readTime(f.querySelector("input").value); if (m) set(m); else f.querySelector("input").select(); };
      menu.append(f);
    });
  }

  // ---------- Subject picker: click instead of typing #name ----------
  function knownSubjects() {
    const n = {};
    for (const t of w.todos) if (t.subject) n[t.subject] = (n[t.subject] || 0) + 1;
    for (const e of logged().log) { const sj = subjOf(e); if (sj && !subjects.isOff(sj)) n[sj] = (n[sj] || 0) + 1; }
    return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
  }
  // Takes a subject off the list and off its to-dos. Time already logged keeps it, and using the name again brings it back.
  function removeSubj(name) {
    const had = w.todos.filter((t) => t.subject === name).map((t) => t.id), key = name.toLowerCase();
    for (const t of w.todos) if (t.subject === name) t.subject = "";
    if (!subjects.isOff(key)) w.subj.off.push(key);
    if (newSubj === name) { newSubj = ""; paintSubjBtn(); }
    save(); renderAll();
    window.toast?.(`Removed ${name}`, { label: "Undo", run() {
      w.subj.off = w.subj.off.filter((x) => x !== key);
      for (const t of w.todos) if (had.includes(t.id) && !t.subject) t.subject = name;
      save(); renderAll();
    } });
  }
  function backOn(name) { // used again
    const key = String(name || "").toLowerCase();
    if (key && subjects.isOff(key)) { w.subj.off = w.subj.off.filter((x) => x !== key); save(); }
  }
  window.addEventListener("session-logged", (e) => backOn(e.detail.entry.subject));
  const subjMenu = document.createElement("div");
  subjMenu.id = "subj-menu"; subjMenu.className = "task-menu subj-menu"; subjMenu.hidden = true;
  subjMenu.setAttribute("role", "menu");
  document.body.appendChild(subjMenu);
  let subjAnchor = null;
  function closeSubj() { subjMenu.hidden = true; subjAnchor?.classList.remove("open"); subjAnchor = null; }
  function openPop(anchor, fill) {
    if (subjAnchor === anchor) return closeSubj();
    closeSubj(); subjAnchor = anchor; anchor.classList.add("open");
    fill(subjMenu);
    subjMenu.hidden = false;
    const r = anchor.getBoundingClientRect(), mw = subjMenu.offsetWidth, mh = subjMenu.offsetHeight;
    subjMenu.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.left)) + "px";
    subjMenu.style.top = (r.bottom + 6 + mh > innerHeight - 8 && r.top - 6 - mh > 8 ? r.top - 6 - mh : r.bottom + 6) + "px";
  }
  function openSubj(anchor, current, onPick) { openPop(anchor, () => fillSubj(current, onPick)); if (subjAnchor && !knownSubjects().length && !current) subjMenu.querySelector("input").focus(); }
  function fillSubj(current, onPick) {
    const opt = (name, label, extra = "") => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "task-opt" + (name === current ? " on" : "") + extra; b.setAttribute("role", "menuitem");
      b.innerHTML = name ? `<i class="sdot" style="--c:${subjects.color(name)}"></i>` : `<i class="sdot none"></i>`;
      const t = document.createElement("span"); t.className = "name"; t.textContent = label; b.append(t);
      if (name === current) b.insertAdjacentHTML("beforeend", icon("check"));
      b.onclick = () => { closeSubj(); onPick(name); };
      return b;
    };
    subjMenu.innerHTML = `<div class="task-menu-head">Subject</div>`;
    const list = knownSubjects();
    if (current && !list.includes(current)) list.unshift(current);
    for (const n of list) {
      const row = document.createElement("div"), x = document.createElement("button"); row.className = "subj-row";
      x.type = "button"; x.className = "subj-del"; x.innerHTML = icon("close"); x.title = "Remove"; x.setAttribute("aria-label", `Remove ${n}`);
      x.onclick = () => {
        const at = list.indexOf(n), wasOn = n === current;
        removeSubj(n);
        if (wasOn) { closeSubj(); return onPick(""); }
        if (subjMenu.hidden) return;
        fillSubj(current, onPick); // stays open, so several can go in a row
        (subjMenu.querySelectorAll(".subj-del")[Math.min(at, list.length - 2)] || subjMenu.querySelector("input")).focus({ preventScroll: true });
      };
      row.append(opt(n, n), x); subjMenu.append(row);
    }
    subjMenu.append(opt("", "No subject", " plain"));
    const f = document.createElement("form"); f.className = "subj-new"; f.autocomplete = "off";
    f.innerHTML = `${icon("plus")}<input type="text" maxlength="24" placeholder="New subject" aria-label="New subject" />`;
    f.onsubmit = (e) => {
      e.preventDefault();
      const v = f.querySelector("input").value.trim().replace(/^#/, "").replace(/\s+/g, "-").toLowerCase();
      if (v) { closeSubj(); onPick(v); }
    };
    subjMenu.append(f);
  }
  subjects.pick = openSubj;
  document.addEventListener("pointerdown", (e) => { if (!subjMenu.hidden && !subjMenu.contains(e.target) && !subjAnchor?.contains(e.target)) closeSubj(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !subjMenu.hidden) { e.stopPropagation(); closeSubj(); } }, true);
  window.addEventListener("resize", closeSubj);
  document.getElementById("dock")?.addEventListener("scroll", closeSubj, { passive: true });

  // the add form's subject button
  let newSubj = "";
  const subjBtn = $("#todo-subj");
  function paintSubjBtn() {
    subjBtn.classList.toggle("set", !!newSubj);
    subjBtn.style.setProperty("--c", newSubj ? subjects.color(newSubj) : "currentColor");
    subjBtn.innerHTML = newSubj ? `<i class="sdot"></i><span>${newSubj.replace(/[&<>"]/g, "")}</span>` : icon("tag");
    subjBtn.title = newSubj ? `Subject: ${newSubj}` : "Subject (optional)";
  }
  subjBtn.onclick = () => openSubj(subjBtn, newSubj, (v) => { newSubj = v; paintSubjBtn(); $("#todo-new").focus(); });
  paintSubjBtn();

  const TODO_LISTS = () => [["late", $("#todo-late")], ["later", $("#todo-later")], ["done", $("#todo-done")]];
  let drawing = false;
  // a name being typed survives its list being drawn again
  function keepTyping(box) {
    const f = document.activeElement;
    if (!f?.matches?.(".todo-text") || !box.contains(f)) return () => {};
    const id = f.closest(".todo").dataset.id, v = f.value, a = f.selectionStart, b = f.selectionEnd;
    return () => {
      const li = $$(".todo", box).find((el) => el.dataset.id === id); if (!li) return;
      const n = $(".todo-text", li); n.value = v; n.oninput(); n.focus({ preventScroll: true }); n.setSelectionRange(a, b);
    };
  }
  function renderTodos() {
    const t = todayStr(), tm = dayAfter(), today = todayTodos(), later = laterTodos(), late = lateTodos();
    const done = w.todos.filter((x) => x.done && !gone.has(x.id)).sort((a, b) => ((a.doneOn || "") < (b.doneOn || "") ? 1 : (a.doneOn || "") > (b.doneOn || "") ? -1 : 0));
    const left = today.filter((x) => !x.done).length, ticked = w.todos.filter((x) => x.done && x.doneOn === t).length; // counted like the widget's ring
    if (!late.length) shown.late = false;
    if (!later.length) shown.later = false;
    if (!done.length) shown.done = false;
    const back = keepTyping($("#w-todo"));
    drawing = true;

    const spot = $("#todo-ring"), ringOn = document.activeElement?.parentElement === spot;
    if (window.todoRing && (left + ticked || done.length)) {
      const ring = window.todoRing(left, ticked, () => fold("done"), "");
      ring.disabled = !done.length;
      ring.setAttribute("aria-label", `${ring.title}${done.length ? `. ${shown.done ? "Hide" : "Show"} finished ones` : ""}`);
      if (done.length) { ring.title += `. Click to ${shown.done ? "hide" : "see"} finished ones`; ring.setAttribute("aria-expanded", shown.done); }
      spot.replaceChildren(ring); if (ringOn) ring.focus({ preventScroll: true });
    } else spot.replaceChildren();

    list.replaceChildren(...today.map((x) => todoRow(x, t)));
    if (!today.length) list.innerHTML = `<li class="empty">${ticked || +w.doneLog[t] ? "All done for today." : "Nothing for today yet."}</li>`;

    const lateEl = $("#todo-late"); lateEl.hidden = !late.length;
    $(".fold-btn span", lateEl).textContent = `${late.length} from ${late.length === 1 ? "an earlier day" : "earlier days"}`;
    $("ul", lateEl).replaceChildren(...(shown.late ? late.map((x) => todoRow(x, t)) : []));

    const next = later.filter((x) => x.date === tm), after = later.filter((x) => x.date !== tm), laterEl = $("#todo-later"), rows = [];
    laterEl.hidden = !later.length && tiny.matches;
    laterEl.classList.toggle("none", !later.length); // nothing yet: the line is just "Plan tomorrow"
    $(".fold-btn span", laterEl).textContent = [next.length && `${next.length} tomorrow`, after.length && `${after.length} later`].filter(Boolean).join(" \u00b7 ");
    if (shown.later) for (const [name, part] of [["Tomorrow", next], ["Later", after]]) {
      if (part.length && part.length < later.length) { const h = document.createElement("li"); h.className = "sec"; h.textContent = name; rows.push(h); }
      rows.push(...part.map((x) => todoRow(x, t)));
    }
    $("ul", laterEl).replaceChildren(...rows);

    const doneEl = $("#todo-done"); doneEl.hidden = !shown.done;
    $(".fold-t", doneEl).textContent = `${done.length} finished`;
    $("ul", doneEl).replaceChildren(...(shown.done ? done.map((x) => todoRow(x, t)) : []));

    for (const [k, el] of TODO_LISTS()) { el.classList.toggle("open", shown[k]); $(".fold-btn", el)?.setAttribute("aria-expanded", shown[k]); }
    drawing = false;
    back();
  }
  // Opens or closes one of the parts under the list. The line you clicked stays where it is on the screen.
  function fold(k) {
    const el = $(`#todo-${k}`), line = k === "done" ? $("#todo-ring") : $(".fold-line", el), y = () => line.getBoundingClientRect().top, was = y();
    shown[k] = !shown[k]; renderTodos(); markDockScroll();
    const z = dock.getBoundingClientRect().height / dock.offsetHeight || 1;
    dock.scrollTop += (y() - was) / z;
    if (!shown[k]) return;
    const box = dock.getBoundingClientRect(), r = el.getBoundingClientRect(), down = Math.min(r.bottom - box.bottom, r.top - box.top);
    if (down > 0) dock.scrollTo({ top: dock.scrollTop + down / z, behavior: "smooth" });
  }
  function foldAll() { setEdit(null); if (shown.late || shown.later || shown.done) { shown.late = shown.later = shown.done = false; dock.scrollTop = 0; renderTodos(); markDockScroll(); } }
  $("#todo-late .fold-btn").onclick = () => fold("late");
  $("#todo-later .fold-btn").onclick = () => fold("later");
  addEventListener("DOMContentLoaded", () => { renderTodos(); renderCalendar(); }); // the ring and the exams come from files that load after this

  // Redrawing the list between a press and its click would lose the click
  let pressed = false;
  addEventListener("pointerdown", () => { pressed = true; }, true);
  for (const e of ["pointerup", "pointercancel", "dragend"]) addEventListener(e, () => setTimeout(() => { pressed = false; }, 0), true);
  const afterPress = (fn) => (pressed ? setTimeout(() => afterPress(fn), 40) : fn());

  // Ticked ones leave together, a moment after the last tick, so nothing moves while several are checked off
  let goneTimer = 0;
  function tick(item, on, li) {
    setDone(item, on);
    if (on && !li.closest("#todo-done")) gone.add(item.id); else gone.delete(item.id);
    save(); renderAll();
    clearTimeout(goneTimer); if (gone.size) goneTimer = setTimeout(() => afterPress(leave), 900);
  }
  function leave() {
    if ($(".dragging", dock)) return void (goneTimer = setTimeout(leave, 400));
    const rows = $$("#w-todo .todo").filter((el) => gone.has(el.dataset.id) && el.offsetHeight);
    const end = () => { if (!gone.size) return; gone.clear(); renderTodos(); renderDay(); };
    if (!rows.length || !w.open) return end();
    for (const el of rows) {
      el.style.overflow = "hidden";
      el.animate([{ height: el.offsetHeight + "px", opacity: 1 }, { height: el.offsetHeight + "px", opacity: 0, offset: .4 }, { height: 0, minHeight: 0, paddingTop: 0, paddingBottom: 0, opacity: 0 }], { duration: 260, easing: "ease", fill: "forwards" });
    }
    goneTimer = setTimeout(() => afterPress(end), 260);
  }

  // Click a to-do to change it: its subject, time and day show under the name until you click somewhere else
  let editId = null, editCal = false, unsaid = false;
  function setEdit(id, inCal = false) {
    if (editId === id && editCal === inCal) return;
    editId = id; editCal = inCal;
    for (const el of $$(".todo", dock)) el.classList.toggle("editing", !!id && el.dataset.id === id && !!el.closest("#w-cal") === inCal);
    if (!id && unsaid) afterPress(() => { if (unsaid) { unsaid = false; renderAll(); } });
  }
  const outside = (e) => {
    const id = editId;
    if (!id || e.target.closest?.(".todo.editing") || e.target.closest?.("#subj-menu, .pick")) return;
    afterPress(() => { if (editId === id) setEdit(null); }); // the row gets smaller: not before the click has landed
  };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("focusin", outside, true);

  // Unfinished ones from earlier days: one tap brings them all into today, with a few seconds to take it back
  const lateTodos = () => w.todos.filter((x) => inList(x) && over(x, true));
  $("#todo-late .late-move").onclick = () => {
    const t = todayStr(), was = lateTodos().filter((x) => !x.done).map((x) => [x.id, x.date]);
    if (!was.length) return;
    const all = () => was.map(([id, date]) => [w.todos.find((x) => x.id === id), date]).filter(([x]) => x);
    for (const [x] of all()) x.date = t;
    save(); renderAll();
    window.toast?.(`Moved ${was.length === 1 ? `"${shortName(all()[0][0])}"` : `${was.length} to-dos`} to today`, { label: "Undo", run() {
      for (const [x, date] of all()) if (x.date === t) x.date = date; // unless it was changed since
      save(); renderAll();
    } });
  };

  const shortName = (x) => (x.text.length > 32 ? x.text.slice(0, 31).trim() + "\u2026" : x.text);
  // Remove to-dos, with a few seconds to take it back. They return to their old places, even if the list has changed since.
  // Clearing finished ones doesn't end a repeat: its next copy stays. Deleting one does.
  function dropTodos(items, keepOn = false) {
    if (!items.length) return;
    const next = keepOn ? items.filter((x) => x.rep && x.date).map((x) => copyFor(x, nextRep(x, dayAfter()))).filter((n) => !w.todos.some((y) => y.id === n.id)) : [];
    const before = w.todos.map((x) => x.id), ids = new Set(items.map((x) => x.id));
    w.todos = [...w.todos.filter((x) => !ids.has(x.id)), ...next];
    const tally = (x, n) => { if (x.done && x.doneOn) w.doneLog[x.doneOn] = Math.max(0, (+w.doneLog[x.doneOn] || 0) + n); };
    for (const x of items) tally(x, 1);
    save(); renderAll();
    window.toast?.(items.length === 1 ? `Deleted "${shortName(items[0])}"${items[0].rep && !keepOn ? ". It won't repeat" : ""}` : `Deleted ${items.length} to-dos`, { label: "Undo", run() {
      w.todos = w.todos.filter((y) => !next.some((n) => n.id === y.id && !y.done));
      for (const x of items) {
        if (w.todos.some((y) => y.id === x.id)) continue;
        let i = -1; // right after the closest one above it that is still there
        for (let k = before.indexOf(x.id) - 1; k >= 0 && i < 0; k--) i = w.todos.findIndex((y) => y.id === before[k]);
        w.todos.splice(i + 1, 0, x); tally(x, -1);
      }
      save(); renderAll();
    } });
  }

  function todoRow(item, t, inCal = false) {
    const li = document.createElement("li");
    li.className = "todo" + (item.done ? " done" : "") + (item.id === editId && editCal === inCal ? " editing" : "");
    li.draggable = true;
    if (item.subject) li.style.setProperty("--c", subjects.color(item.subject));
    li.dataset.id = item.id;

    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = item.done; cb.title = "Mark done";
    cb.setAttribute("aria-label", `Done: ${item.text}`);
    cb.onchange = () => tick(item, cb.checked, li);

    // the name wraps instead of being cut off: a hidden copy of the text (.todo-name::after) sizes the field
    const name = document.createElement("span"), txt = document.createElement("textarea");
    name.className = "todo-name"; name.dataset.v = item.text; name.append(txt);
    txt.className = "todo-text"; txt.rows = 1; txt.value = item.text; txt.maxLength = 140; txt.spellcheck = false; txt.setAttribute("aria-label", "To-do");
    txt.oninput = () => { if (/[\r\n]/.test(txt.value)) txt.value = txt.value.replace(/[\r\n]+/g, " "); name.dataset.v = txt.value; };
    txt.onfocus = () => setEdit(item.id, inCal);
    txt.onblur = () => {
      if (drawing || txt.value === item.text) return;
      const pr = subjects.parse(txt.value.trim()), v = pr.text || pr.subject;
      if (pr.subject) item.subject = pr.subject;
      if (!v) return dropTodos([item]);
      const timed = endTime(v); if (timed.est) item.est = timed.est;
      item.text = timed.text; save();
      if (editId === item.id) unsaid = true; else afterPress(renderAll); // still being changed: drawn again when that's done
    };
    txt.onkeydown = (e) => { if (e.key === "Escape") { txt.value = item.text; txt.oninput(); } if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); txt.blur(); setEdit(null); } };

    const date = document.createElement("label");
    const on = !inCal && item.done && !gone.has(item.id) ? item.doneOn || "" : item.date, soon = (parseYmd(on || t) - parseYmd(t)) / 864e5;
    date.className = "chip" + (!on ? " empty" : inCal || on === t || on === dayAfter() ? " plain" : ""); // plain: the list it's in already says the day
    date.title = item.rep ? repText(item) : "Day";
    const dlabel = document.createElement("span"); if (on) { const d = document.createElement("span"); d.className = "d"; d.textContent = soon > 1 && soon < 7 ? parseYmd(on).toLocaleDateString(undefined, { weekday: "long" }) : fmtDate(on); dlabel.append(d); } else dlabel.innerHTML = icon("calendar");
    if (item.rep) dlabel.insertAdjacentHTML("beforeend", icon("repeat"));
    const dinput = document.createElement("input"); dinput.type = "date"; dinput.value = item.date || "";
    dinput.dataset.clear = "No day";
    dinput.onchange = () => { item.date = dinput.value; if (!item.date) delete item.rep; save(); renderAll(); };
    dinput.repeat = repeatOf(() => item.rep || "", (v) => { if (v) { item.rep = v; if (!item.date || item.date < t) item.date = t; } else delete item.rep; save(); renderAll(); });
    date.append(dlabel, dinput);

    const focusBtn = document.createElement("button");
    focusBtn.className = "mini"; focusBtn.innerHTML = icon("play"); focusBtn.title = "Focus on this";
    focusBtn.onclick = () => { linkTodo(item); flash($("#task-input")); };
    if (item.id === linkedId()) focusBtn.classList.add("on");

    const del = document.createElement("button");
    del.className = "mini del"; del.innerHTML = icon("close"); del.title = "Delete";
    del.onclick = () => dropTodos([item]);

    const meta = document.createElement("span");
    meta.className = "todo-meta";
    if (item.sessions) { meta.textContent = `${item.sessions}\u00d7 \u00b7 ${fmtMins(item.mins || 0)}`; meta.title = `${item.sessions} focus session${item.sessions > 1 ? "s" : ""}, ${fmtMins(item.mins || 0)} total`; }
    else meta.hidden = true;

    const subj = document.createElement("button");
    subj.type = "button"; subj.className = "subj";
    if (item.subject) { subj.textContent = item.subject; subj.style.setProperty("--c", subjects.color(item.subject)); subj.title = `Subject: ${item.subject}. Click to change`; }
    else { subj.classList.add("empty"); subj.innerHTML = icon("tag"); subj.title = "Add a subject"; }
    subj.onclick = () => openSubj(subj, item.subject || "", (v) => { item.subject = v; save(); renderAll(); });

    const time = document.createElement("button");
    time.type = "button";
    if (item.est) { time.className = "chip time"; time.dataset.est = item.id; paintTime(time, item); time.title = "Counts one day at a time. Click to change"; }
    else { time.className = "subj empty"; time.innerHTML = icon("clock"); time.title = "Add a time"; time.setAttribute("aria-label", "Add a time"); }
    time.onclick = () => openTime(time, item);

    // under the name: what is set. What isn't, and the delete button, only show while the to-do is being changed
    const body = document.createElement("div"), tags = document.createElement("span"), acts = document.createElement("span");
    body.className = "todo-body"; tags.className = "todo-tags"; acts.className = "todo-acts";
    if (item.rep) { date.classList.add("rep"); if (date.matches(".plain")) dlabel.insertAdjacentHTML("afterbegin", `<span class="r">${REPS[item.rep] || ""}</span>`); } // "Daily" instead of its day
    tags.append(subj, time, date, meta);
    const spent = inCal && !item.est ? Math.round(window.todoMins?.(item.id, w.selected) || 0) : 0;
    if (spent) { const m = document.createElement("span"); m.className = "spent set"; m.textContent = fmtMins(spent); time.after(m); }
    for (const x of [subj, time, date]) if (!x.matches(".empty, .plain:not(.rep)")) x.classList.add("set");
    tags.classList.toggle("bare", !$(".set", tags));
    acts.append(focusBtn, del); if (item.done) focusBtn.hidden = true;
    body.append(name, tags);
    li.append(body, acts, cb);

    // Drag to reorder
    li.addEventListener("dragstart", (e) => { if (e.target.matches("input, textarea")) return e.preventDefault(); li.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
    li.addEventListener("dragend", () => {
      li.classList.remove("dragging");
      // tasks hidden by the filter keep their places; the ones shown are reordered around them
      const order = $$(".todo", li.parentElement).map((el) => w.todos.find((x) => x.id === el.dataset.id)).filter(Boolean);
      const shown = new Set(order);
      w.todos = w.todos.map((x) => (shown.has(x) ? order.shift() : x));
      save(); renderCalendar();
    });
    return li;
  }

  dock.addEventListener("dragover", (e) => {
    const dragging = $(".dragging", dock), ul = dragging?.parentElement;
    if (!dragging || !ul.contains(e.target)) return;
    e.preventDefault();
    const day = (el) => w.todos.find((x) => x.id === el.dataset.id)?.date || "", same = $$(".todo:not(.dragging)", ul).filter((el) => ul === list || day(el) === day(dragging)); // later ones stay sorted by day
    const after = same.find((el) => { const r = el.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    after ? ul.insertBefore(dragging, after) : same[same.length - 1]?.after(dragging);
  });

  function flash(el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }

  $("#todo-form").onsubmit = (e) => {
    e.preventDefault();
    const text = $("#todo-new").value, away = dateIn.value > todayStr();
    if (!text.trim()) return $("#todo-new").focus();
    addTodo(text, dateIn.value, newSubj, newRep);
    $("#todo-new").value = ""; dateIn.value = newRep = ""; paintDate();
    if (away && !shown.later) flash($("#todo-later .fold-btn")); // it went behind that line
    if (!away) list.scrollTop = list.scrollHeight;
  };
  // the subject and day buttons only show while something is being added
  {
    const f = $("#todo-form"), busy = () => f.contains(document.activeElement) || $("#todo-new").value || newSubj || dateIn.value || newRep || $(".open, .picking", f);
    const look = () => setTimeout(() => f.classList.toggle("on", !!busy()), 200);
    f.addEventListener("focusin", () => f.classList.add("on"));
    f.addEventListener("focusout", look); document.addEventListener("pointerup", () => { if (f.classList.contains("on")) look(); });
  }
  const dateIn = $("#todo-date"); let newRep = "";
  function paintDate() {
    dateIn.classList.toggle("set", !!(dateIn.value || newRep));
    dateIn.title = newRep ? repText({ rep: newRep, date: dateIn.value || todayStr() }) : dateIn.value ? fmtDate(dateIn.value) : "Day. Today if you don't pick one";
  }
  dateIn.onchange = paintDate;
  dateIn.repeat = repeatOf(() => newRep, (v) => { newRep = v; paintDate(); $("#todo-new").focus(); });
  $("#todo-clear").onclick = () => dropTodos(w.todos.filter((x) => x.done), true);

  // ---------- Calendar ----------
  function monthDate() {
    if (w.calMonth) { const [y, m] = w.calMonth.split("-").map(Number); return new Date(y, m - 1, 1); }
    const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1);
  }
  const monthOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  // picks a day, and the month it's in
  function goDay(d) { w.selected = ymd(d); w.calMonth = monthOf(d); save(); renderCalendar(); }
  function step(n) {
    if (w.calView === "week") { const d = parseYmd(w.selected); return goDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * n)); }
    const d = monthDate(); w.calMonth = monthOf(new Date(d.getFullYear(), d.getMonth() + n, 1)); save(); renderCalendar();
  }
  $("#cal-prev").onclick = () => step(-1);
  $("#cal-next").onclick = () => step(1);
  let dayOpen = false; // a day's own to-dos show once you click it, and hide when you click it again
  $("#cal-today").onclick = () => { dayOpen = false; goDay(new Date()); };
  $$(".cal-as").forEach((b) => (b.onclick = () => {
    if (w.calView === b.dataset.view) return;
    w.calView = b.dataset.view;
    const m = monthDate(), d = parseYmd(w.selected);
    goDay(w.calView === "week" && monthOf(d) !== monthOf(m) ? m : d); // a week of the month you were looking at
  }));

  // Everything on one day: its to-dos, and what was worked on without a to-do there (sessions, timed habits, coding).
  // One without a day shows on the day it was finished.
  const CODING = window.coding.subject;
  const dayOf = (x) => x.date || (x.done ? x.doneOn || "" : "");
  const focusOn = (s) => Math.max(w.focusLog[s] || 0, window.coding.minutes(s));
  function dayItems(s, tasks) {
    const own = new Set(tasks.map((x) => x.id)), all = window.didOn?.(s) || [], code = window.coding.minutes(s);
    const rest = (w.focusLog[s] || 0) - all.reduce((a, x) => a + (x.habit ? 0 : x.min), 0); // from before sessions were kept one by one
    const did = all.filter((x) => !own.has(x.todo) && x.min >= 1);
    if (rest >= 5) did.push({ name: "", subject: "", min: rest });
    if (code >= 1) did.push({ name: "", subject: CODING, min: code });
    return did;
  }

  // Little bars, all the same size, in their subject's color. Ahead and today a finished one fades; on days that are over
  // it's the other way around: what you did stays bright. A busy day gets one bar per subject.
  const BARS = 5;
  function dayBars(tasks, due, did, past) {
    const color = (name) => (name ? subjects.color(name) : "");
    let bars = [...due.map((x) => ({ c: x.color })), ...tasks.map((x) => ({ c: color(x.subject), faint: past ? !x.done : x.done }))];
    for (const x of did) {
      const c = color(x.subject), same = c && bars.filter((y) => y.c === c);
      if (!same.length) bars.push({ c, faint: !past }); else if (past) for (const y of same) y.faint = false; // that subject has its bar already
    }
    if (bars.length > BARS) {
      const by = new Map();
      for (const x of bars) by.set(x.c, by.has(x.c) ? by.get(x.c) && !!x.faint : !!x.faint);
      bars = [...by].map(([c, faint]) => ({ c, faint })).slice(0, BARS);
    }
    const box = document.createElement("i"); box.className = "day-bars";
    for (const x of bars) { const u = document.createElement("u"); if (x.c) u.style.setProperty("--c", x.c); if (x.faint) u.className = "faint"; box.append(u); }
    return box;
  }
  // for the hover: "math 1h 20m", the longest first
  function bySubject(did) {
    const by = {};
    for (const x of did) if (x.subject || x.habit) { const k = x.subject || x.name; (by[k] ??= { m: 0, c: x.subject ? subjects.color(x.subject) : "" }).m += x.min; }
    return Object.entries(by).sort((a, b) => b[1].m - a[1].m).slice(0, 5).map(([k, x]) => [`${k} ${fmtMins(Math.round(x.m))}`, x.c || "var(--none)"]);
  }
  const dayLetter = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
  function renderCalendar() {
    const t = todayStr(), week = w.calView === "week", sel = parseYmd(w.selected), first = week ? new Date(sel.getFullYear(), sel.getMonth(), 1) : monthDate();
    // the year only when it isn't this one, so it fits beside the arrows
    $("#cal-title").textContent = first.toLocaleDateString(undefined, first.getFullYear() === new Date().getFullYear() ? { month: "long" } : { month: "short", year: "numeric" });
    for (const b of $$(".cal-as")) { const on = b.dataset.view === w.calView; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); }
    $("#cal-prev").title = `Previous ${w.calView}`; $("#cal-next").title = `Next ${w.calView}`;
    $("#cal-today").hidden = w.selected === t && monthOf(first) === monthOf(new Date());
    const grid = $("#cal-grid"), focused = grid.contains(document.activeElement) && document.activeElement.dataset.d;
    grid.classList.toggle("week", week);
    grid.innerHTML = "";
    // weekday headers, starting Sunday
    const base = new Date(2023, 0, 1); // a Sunday
    for (let i = 0; i < 7; i++) {
      const h = document.createElement("div"); h.className = "dow";
      h.textContent = dayLetter.format(new Date(base.getFullYear(), 0, 1 + i));
      grid.appendChild(h);
    }
    const start = week ? new Date(sel) : new Date(first); start.setDate(start.getDate() - start.getDay());
    const byDate = {};
    for (const x of w.todos) if (dayOf(x)) (byDate[dayOf(x)] ||= []).push(x);
    const exams = {};
    for (const x of window.exams?.list() || []) (exams[x.date] ||= []).push(x);
    const cells = week ? 7 : Math.ceil((first.getDay() + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7) * 7; // no empty last row
    for (let i = 0; i < cells; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const s = ymd(d);
      const b = document.createElement("button");
      b.className = "day"; b.dataset.d = s;
      if (!week && d.getMonth() !== first.getMonth()) b.classList.add("other");
      if (s < t) b.classList.add("past");
      if (s === t) { b.classList.add("today"); b.setAttribute("aria-current", "date"); }
      if (s === w.selected) b.classList.add("sel");
      const num = document.createElement("span"); num.textContent = d.getDate(); b.append(num);
      const tasks = byDate[s] || [], due = exams[s] || [];
      const mins = focusOn(s), did = s <= t ? dayItems(s, tasks) : [];
      const day = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
      b.setAttribute("aria-label", day);
      if (tasks.length || due.length || did.length) b.append(dayBars(tasks, due, did, s < t));
      if (tasks.length || mins || due.length || did.length) {
        // the bars in words, on hover and for screen readers
        const done = tasks.filter((x) => x.done).length, n = tasks.length;
        const todos = `${n} to-do${n > 1 ? "s" : ""}${done === n ? (n > 1 ? ", all done" : ", done") : done ? `, ${done} done` : ""}`;
        const say = [...due.map((x) => [x.name, x.color]), n ? [todos] : null, mins ? [`${fmtMins(Math.round(mins))} focus`] : null, ...bySubject(did)].filter(Boolean);
        b.dataset.tip = `<b>${esc(day)}</b>` + say.map(([text, c]) => `<br>${c ? `<i class="sdot" style="--c:${esc(c)}"></i>` : ""}${esc(text)}`).join("");
        b.setAttribute("aria-label", `${day}: ${say.map((x) => x[0]).join(", ")}`);
      }
      b.onclick = () => { dayOpen = !(dayOpen && w.selected === s); goDay(d); };
      grid.appendChild(b);
    }
    if (focused) ($(`[data-d="${focused}"]`, grid) || $(".sel", grid))?.focus({ preventScroll: true });
    renderDay();
  }

  // The day you clicked: its exams and to-dos, the same rows as in the to-do list
  const calDay = $("#cal-day"), calNew = $("#cal-new");
  function renderDay() {
    const s = w.selected, t = todayStr();
    calDay.hidden = !dayOpen && w.layout !== "tabs"; // its own tab has the room to always show it
    const mins = focusOn(s);
    $(".day-head strong", calDay).textContent = s === t ? "Today" : s === dayAfter() ? "Tomorrow" : parseYmd(s).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
    $(".focus-stat", calDay).textContent = mins ? `${fmtMins(Math.round(mins))} focused` : "";
    calNew.placeholder = s === t ? "Add a to-do" : `Add for ${s === dayAfter() ? "tomorrow" : parseYmd(s).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
    calNew.setAttribute("aria-label", calNew.placeholder);
    const plain = (name, info, color) => { // a row without a circle: an exam, or something you worked on
      const li = document.createElement("li"), n = document.createElement("span"), i = document.createElement("small"), body = document.createElement("div");
      li.className = "todo plain"; if (color) li.style.setProperty("--c", color);
      body.className = "todo-body"; n.textContent = name; i.textContent = info;
      body.append(n, i); li.append(body); return li;
    };
    const rows = (window.exams?.list() || []).filter((x) => x.date === s).map((x) => plain(x.name, x.line, x.color));
    // finished ones go last, a moment after they're ticked
    const end = (x) => x.done && !gone.has(x.id), tasks = w.todos.filter((x) => dayOf(x) === s);
    rows.push(...[...tasks.filter((x) => !end(x)), ...tasks.filter(end)].map((x) => todoRow(x, t, true)));
    if (s <= t) for (const x of dayItems(s, tasks)) {
      const time = fmtMins(Math.round(x.min)), name = x.name || x.subject || "Focus";
      rows.push(plain(name, x.name && x.subject ? `${x.subject} \u00b7 ${time}` : time, x.subject ? subjects.color(x.subject) : ""));
    }
    if (!rows.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = s < t ? "Nothing on this day." : "Nothing planned."; rows.push(li); }
    const back = keepTyping(calDay);
    drawing = true; $(".day-tasks", calDay).replaceChildren(...rows); drawing = false;
    back();
  }
  $(".day-view-btn", calDay).onclick = () => window.openDayView?.(w.selected);
  $("form", calDay).onsubmit = (e) => {
    e.preventDefault();
    if (calNew.value.trim()) { addTodo(calNew.value, w.selected); calNew.value = ""; }
    calNew.focus();
  };

  const fmtMins = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + "m" : ""}`.trim() : `${m}m`);

  const addFocus = (e, lap) => {
    const s = ymd(new Date(e.detail?.at || Date.now())), mins = e.detail?.minutes || 0;
    if (!mins && !lap) return;
    w.focusLog[s] = (w.focusLog[s] || 0) + mins;
    const t = e.detail?.todoId && w.todos.find((x) => x.id === e.detail.todoId);
    if (t) { if (!lap) t.sessions = (t.sessions || 0) + 1; t.mins = (t.mins || 0) + mins; }
    save(); renderAll();
    liveWas = null; setTimeout(followLive, 0); // the timer clears its own count right after this
  };
  window.addEventListener("focus-complete", (e) => addFocus(e, false));
  window.addEventListener("focus-lap", (e) => addFocus(e, true));
  // a session was changed or deleted in Stats: move its minutes along
  window.addEventListener("focus-amended", (e) => {
    const shift = (x, sign) => {
      if (!x) return;
      const s = ymd(new Date(x.t)), m = (w.focusLog[s] || 0) + sign * x.min;
      if (m > .01) w.focusLog[s] = m; else delete w.focusLog[s];
      const t = x.todo && w.todos.find((y) => y.id === x.todo);
      if (t) { if (!x.lap) t.sessions = Math.max(0, (t.sessions || 0) + sign); t.mins = Math.max(0, (t.mins || 0) + sign * x.min); }
    };
    shift(e.detail.from, -1); shift(e.detail.to, 1);
    save(); renderAll();
  });

  // ---------- To-do sessions: link the timer's task to a to-do ----------
  const linkedId = () => { try { return JSON.parse(localStorage.getItem("focus-timer:v1"))?.taskTodo || ""; } catch { return ""; } };
  const linkedHabit = () => window.liveFocus?.().habit || "";
  function linkTodo(item) {
    window.dispatchEvent(new CustomEvent("link-todo", { detail: { id: item.id, text: item.text } }));
    closeMenu(); renderAll();
  }
  const menu = $("#task-menu"), pick = $("#task-pick");
  function closeMenu() { menu.hidden = true; pick.classList.remove("open"); }
  function openMenu() {
    const t = todayStr();
    const open = w.todos.filter((x) => !x.done && !over(x))
      .sort((a, b) => (a.date && a.date <= t ? 0 : 1) - (b.date && b.date <= t ? 0 : 1));
    const typed = $("#task-input").value.trim();
    const id = linkedId();
    menu.innerHTML = "";
    const exams = (window.exams?.list() || []).slice(0, 4);
    if (exams.length) menu.insertAdjacentHTML("beforeend", `<div class="task-menu-head">Exams</div>`);
    for (const x of exams) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "task-opt" + (!id && typed === x.name ? " on" : "");
      const dot = document.createElement("i"); dot.className = "sdot"; dot.style.background = x.color;
      const name = document.createElement("span"); name.className = "name"; name.textContent = x.name;
      const info = document.createElement("span"); info.className = "info"; info.textContent = x.line;
      b.append(dot, name, info);
      b.onclick = () => { window.exams.study(x.id); closeMenu(); renderAll(); };
      menu.append(b);
    }
    const head = document.createElement("div");
    head.className = "task-menu-head"; head.textContent = open.length ? "Focus on a to-do" : "Your to-do list is empty";
    menu.append(head);
    for (const item of open) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "task-opt" + (item.id === id ? " on" : "");
      const name = document.createElement("span"); name.className = "name"; name.textContent = item.text;
      const info = document.createElement("span"); info.className = "info";
      info.textContent = item.sessions ? `${item.sessions}\u00d7` : item.date ? fmtDate(item.date) : "";
      b.append(name, info);
      b.onclick = () => linkTodo(item);
      menu.append(b);
    }
    if (typed && !linkedHabit() && !open.some((x) => x.text === typed) && !exams.some((x) => x.name === typed)) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "task-opt add";
      b.innerHTML = icon("plus");
      const name = document.createElement("span"); name.className = "name"; name.textContent = `Add \u201c${typed}\u201d to the list`;
      b.append(name);
      b.onclick = () => { addTodo(typed); linkTodo(w.todos[w.todos.length - 1]); };
      menu.append(b);
    }
    const habits = window.habitList?.() || [], timing = linkedHabit();
    if (habits.length) menu.insertAdjacentHTML("beforeend", `<div class="task-menu-head or">Or a habit</div>`);
    for (const h of habits) {
      const b = document.createElement("button"), name = document.createElement("span"), info = document.createElement("span"), day = new Date(), today = window.habitTime.since(h.id, day.setHours(0, 0, 0, 0));
      day.setDate(day.getDate() - 1); const before = window.habitTime.on(h.id, ymd(day));
      b.type = "button"; b.className = "task-opt" + (h.id === timing ? " on" : "");
      name.className = "name"; name.textContent = h.name;
      info.className = "info"; info.textContent = today >= 1 ? `${fmtMins(today)} today` : before >= 1 ? `${fmtMins(before)} yesterday` : "";
      b.append(name, info);
      b.onclick = () => { window.dispatchEvent(new CustomEvent("time-habit", { detail: h })); closeMenu(); renderAll(); };
      menu.append(b);
    }
    if (timing) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "task-opt unlink"; b.textContent = "Stop counting it as a habit";
      b.onclick = () => { window.dispatchEvent(new Event("time-habit")); closeMenu(); renderAll(); };
      menu.append(b);
    }
    if (id) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "task-opt unlink";
      b.textContent = "Unlink from the list";
      b.onclick = () => { window.dispatchEvent(new CustomEvent("link-todo", { detail: { id: "", text: $("#task-input").value } })); closeMenu(); renderAll(); };
      menu.append(b);
    }
    menu.hidden = false; pick.classList.add("open");
    fitMenu();
  }
  // Keep the list inside the screen: it scrolls instead of running off the bottom.
  function fitMenu() {
    if (menu.hidden) return;
    menu.style.maxHeight = "";
    const r = menu.getBoundingClientRect(), vh = window.visualViewport ? visualViewport.height : innerHeight;
    menu.style.maxHeight = Math.max(140, Math.floor(vh - r.top - 14)) + "px";
  }
  addEventListener("resize", fitMenu);
  pick.onclick = (e) => { e.stopPropagation(); menu.hidden ? openMenu() : closeMenu(); };
  document.addEventListener("pointerdown", (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== pick && !pick.contains(e.target)) closeMenu(); });
  window.addEventListener("close-overlays", closeMenu);
  function renderLink() {
    const id = linkedId(), t = id && w.todos.find((x) => x.id === id);
    const el = $("#task-link");
    pick.classList.toggle("on", !!t);
    pick.title = !t ? "Pick from your to-do list" : t.sessions ? `Linked to your to-do list: ${t.sessions} session${t.sessions > 1 ? "s" : ""}, ${fmtMins(t.mins || 0)}` : "Linked to your to-do list";
    if (!t) { el.hidden = true; return; }
    el.hidden = false;
    const time = timeLeft(t);
    el.textContent = time ? `From your list \u00b7 ${time.text}` : t.sessions ? `From your list \u00b7 ${t.sessions} session${t.sessions > 1 ? "s" : ""}, ${fmtMins(t.mins || 0)}` : "From your list \u00b7 no sessions yet";
  }
  window.addEventListener("task-unlinked", () => renderAll());
  for (const ev of ["exams-changed", "coding-changed"]) window.addEventListener(ev, () => renderCalendar());
  let didWas = "";
  window.addEventListener("focus-stats", () => { const k = window.didOn.key(); if (k !== didWas) { didWas = k; afterPress(renderCalendar); } }); // a session was added or changed
  window.todoStore = {
    get todos() { return w.todos; },
    // unfinished ones from days that are over
    get late() { return lateTodos().filter((x) => !x.done).length; },
    // still to do: dated ones first, soonest on top; the rest keep their order
    next() { const open = w.todos.filter((t) => !t.done && !over(t)); return [...open.filter((t) => t.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), ...open.filter((t) => !t.date)]; },
    get linked() { return linkedId(); },
    toggle(id) { const t = w.todos.find((x) => x.id === id); if (t) { setDone(t, !t.done); save(); renderAll(); } },
    link(id) { const t = w.todos.find((x) => x.id === id); if (t) linkTodo(t); },
    add: (text) => addTodo(text),
    // fills an element with a to-do's time and keeps it up to date
    time(el, t) { el.dataset.est = t.id; paintTime(el, t); return el; },
    show: () => showTab("todo"),
  };

  function renderAll() { for (const t of w.todos) if (w.subj.off.length) backOn(t.subject); renderTodos(); renderCalendar(); renderLink(); if (planEl && !planEl.hidden) renderPlan(); window.dispatchEvent(new Event("todos-changed")); }

  // ---------- Plan tomorrow: pick tomorrow's to-dos and a focus target, all saved as you go ----------
  var planEl = null, planMoved = "";
  const tomorrowStr = () => dayAfter();
  const planned = () => { const tm = tomorrowStr(); return w.todos.some((x) => !x.done && x.date === tm) || window.dayGoal?.planned(tm); };
  function openPlan() {
    if (!window.sheet) return;
    if (!planEl) {
      planEl = window.sheet.overlay("plan", "Plan tomorrow");
      planEl.classList.add("plan");
      planEl.addEventListener("click", onPlanClick);
      planEl.addEventListener("submit", onPlanAdd);
    }
    if (!planEl.hidden) return window.sheet.close(planEl);
    hideNudge(); planMoved = "";
    renderPlan(); window.sheet.open(planEl);
    setTimeout(() => $(".pl-add input", planEl)?.focus({ preventScroll: true }), 60);
  }
  let plSubj = "";
  function renderPlan() {
    const tm = tomorrowStr(), t = todayStr(), d = parseYmd(tm);
    const hrs = window.dayGoal ? window.dayGoal.get(tm) : 0;
    const mine = w.todos.filter((x) => !x.done && x.date === tm);
    const daily = w.todos.filter((x) => x.rep && x.date && x.date < tm && nextRep(x, tm) === tm);
    const total = mine.length + daily.length;
    const pool = w.todos.filter((x) => !x.done && x.date !== tm && !x.rep)
      .sort((a, b) => (a.date && a.date <= t ? 0 : 1) - (b.date && b.date <= t ? 0 : 1));
    const chip = (x) => x.subject ? `<span class="subj" style="--c:${subjects.color(x.subject)}">${esc(x.subject)}</span>` : "";
    const row = (x, on) => `<li${x.id === planMoved ? ' class="moved"' : ""}><button type="button" class="pl-row${on ? " on" : ""}" data-id="${esc(x.id)}" title="${on ? "Take off tomorrow" : "Do this tomorrow"}">
        <i class="pl-check">${on ? icon("check") : icon("plus")}</i><span class="name">${esc(x.text)}</span>${chip(x)}${!on && x.date && x.date <= t ? `<span class="pl-carry">${x.date < t ? "Overdue" : "Today"}</span>` : ""}</button></li>`;
    $(".sheet-body", planEl).innerHTML = `
      <p class="pl-date">${d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
      <div class="pl-target"><span>Focus target</span>
        <span class="pl-step"><button type="button" data-h="-0.5" aria-label="Less">\u2212</button><b>${hrs ? fmtMins(Math.round(hrs * 60)) : "None"}</b><button type="button" data-h="0.5" aria-label="More">+</button></span></div>
      <section class="pl-sec"><h3>Tomorrow <small>${total ? `${total} task${total === 1 ? "" : "s"}` : ""}</small></h3>
        <ul class="pl-list">${mine.map((x) => row(x, true)).join("") + daily.map((x) => `<li><span class="pl-row rep" title="${repText(x)}"><i class="pl-check">${icon("repeat")}</i><span class="name">${esc(x.text)}</span>${chip(x)}</span></li>`).join("") || `<li class="pl-empty">Tap tasks below, or add new ones.</li>`}</ul>
        <form class="pl-add" autocomplete="off"><input type="text" maxlength="140" placeholder="Add a task for tomorrow" aria-label="Add a task for tomorrow" />
          <button type="button" class="subj-btn pl-subj${plSubj ? " set" : ""}" style="--c:${plSubj ? subjects.color(plSubj) : "currentColor"}" title="Subject">${plSubj ? `<i class="sdot"></i><span>${esc(plSubj)}</span>` : icon("tag")}</button>
          <button type="submit" class="add-btn" title="Add">${icon("plus")}</button></form></section>
      ${pool.length ? `<section class="pl-sec"><h3>From your list</h3><ul class="pl-list">${pool.map((x) => row(x, false)).join("")}</ul></section>` : ""}
      <div class="pl-foot"><span>${total} task${total === 1 ? "" : "s"}${hrs ? ` \u00b7 ${fmtMins(Math.round(hrs * 60))} of focus` : ""}</span><button type="button" class="btn primary pl-done">Done</button></div>`;
  }
  function markPlanned() { w.plannedFor = tomorrowStr(); }
  function onPlanClick(e) {
    const r = e.target.closest(".pl-row");
    if (r) {
      const item = w.todos.find((x) => x.id === r.dataset.id); if (!item) return;
      const tm = tomorrowStr();
      if (item.date === tm) { item.date = item.planPrev || ""; delete item.planPrev; }
      else { item.planPrev = item.date || ""; item.date = tm; }
      planMoved = item.id; markPlanned(); save(); renderAll();
      return;
    }
    const st = e.target.closest(".pl-step [data-h]");
    if (st && window.dayGoal) { const tm = tomorrowStr(); window.dayGoal.set(tm, window.dayGoal.get(tm) + +st.dataset.h); markPlanned(); save(); renderPlan(); return; }
    const sb = e.target.closest(".pl-subj");
    if (sb) { openSubj(sb, plSubj, (v) => { plSubj = v; renderPlan(); $(".pl-add input", planEl).focus(); }); return; }
    if (e.target.closest(".pl-done")) window.sheet.close(planEl);
  }
  function onPlanAdd(e) {
    if (!e.target.matches(".pl-add")) return;
    e.preventDefault();
    const inp = $("input", e.target); if (!inp.value.trim()) return;
    addTodo(inp.value, tomorrowStr(), plSubj);
    planMoved = w.todos[w.todos.length - 1]?.id || ""; markPlanned(); save(); renderAll();
    $(".pl-add input", planEl)?.focus();
  }
  $("#plan-btn").onclick = openPlan;
  window.addEventListener("plan-tomorrow", openPlan);

  // evening nudge: once a day after 6 PM, only if tomorrow isn't planned yet and nothing else is going on
  const nudge = document.createElement("div");
  nudge.className = "plan-nudge"; nudge.hidden = true;
  nudge.innerHTML = `<span class="pn-ic">${icon("calendar")}</span><span class="pn-t"><b>Wrap up the day</b><small>Plan tomorrow in a minute</small></span><button type="button" class="btn primary pn-go">Plan</button><button type="button" class="btn ghost pn-no">Not today</button>`;
  document.body.appendChild(nudge);
  function hideNudge() { if (nudge.hidden) return; nudge.classList.remove("show"); setTimeout(() => (nudge.hidden = true), 250); }
  $(".pn-go", nudge).onclick = () => { w.planNudged = todayStr(); save(); openPlan(); };
  $(".pn-no", nudge).onclick = () => { w.planNudged = todayStr(); save(); hideNudge(); };
  function maybeNudge() {
    const t = todayStr();
    if (w.planNudged === t || new Date().getHours() < 18 || planned()) return;
    if (!w.todos.length && !Object.keys(w.focusLog).length) return; // not used yet: keep the first look clean
    if ($("#start-btn")?.classList.contains("running") || document.body.classList.contains("overlay-open") || !$(".note-card")?.hidden) return;
    w.planNudged = t; save();
    nudge.hidden = false; requestAnimationFrame(() => nudge.classList.add("show"));
    setTimeout(hideNudge, 20000);
  }
  setTimeout(maybeNudge, 4000); setInterval(maybeNudge, 5 * 60e3);
  window.addEventListener("session-logged", () => setTimeout(maybeNudge, 9000));

  // the next morning: show today's plan right away
  (function greetPlan() {
    const t = todayStr();
    if (w.plannedFor !== t || w.planGreeted === t) return;
    w.planGreeted = t; save();
    const n = w.todos.filter((x) => !x.done && x.date === t).length, h = window.dayGoal?.get(t);
    setTimeout(() => window.toast?.(`Today's plan: ${n} task${n === 1 ? "" : "s"}${h ? ` \u00b7 ${fmtMins(Math.round(h * 60))} of focus` : ""}`), 1500);
  })();

  // Refresh "today" if the page stays open past midnight
  let lastDay = todayStr();
  setInterval(() => { if (todayStr() !== lastDay) { if (w.selected === lastDay) { w.selected = todayStr(); w.calMonth = null; } lastDay = todayStr(); rollRepeats(); renderAll(); } }, 60000);

  store.onOtherTab(KEY, () => {
    const { open, collapsed, listH, selected, calMonth, tab } = w; // each tab keeps its own view
    w = { ...load(), open, collapsed, listH, selected, calMonth, tab };
    rollRepeats(); applyDock(); renderAll();
  });

  // left open last time: it's just there, only opening it slides
  dock.style.transition = "none"; applyDock(); dock.getBoundingClientRect(); dock.style.transition = "";
  rollRepeats(); renderAll();
})();
