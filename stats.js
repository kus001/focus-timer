/* Stats page, streaks and the keyboard-shortcut help. Saved in localStorage. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = "focus-timer:stats:v1";

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  // date labels: building a formatter is slow, using one is fast, so each kind is built once
  const formatters = {};
  const fmtDate = (d, opts) => (formatters[JSON.stringify(opts)] ??= new Intl.DateTimeFormat(undefined, opts)).format(d);
  const fmtMins = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? " " + (m % 60) + "m" : ""}` : `${m}m`; };
  const hourLabel = (h) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function load() {
    const d = store.like({ log: [], habitLog: [], abandoned: 0, range: 7, goal: 2, goalShow: true, goalHit: "", weekGoals: [], exams: [], dayGoals: {}, weekGoalHit: {} }, store.read(KEY) || {});
    d.log = d.log.filter((e) => store.isObj(e) && e.t > 0 && e.t < 8e15 && e.min >= 0).map((e) => { e.t = +e.t; e.min = +e.min; if ("leaves" in e) e.leaves = +e.leaves || 0; for (const k of ["task", "subject", "note"]) if (k in e && typeof e[k] !== "string") e[k] = String(e[k] ?? ""); return e; });
    d.habitLog = d.habitLog.filter((e) => store.isObj(e) && e.t > 0 && e.t < 8e15 && e.min > 0 && e.id).map((e) => ({ t: +e.t, min: +e.min, id: String(e.id), name: String(e.name ?? "") }));
    d.weekGoals = d.weekGoals.filter((g) => store.isObj(g) && g.hours > 0).map((g) => ({ ...g, id: String(g.id), subject: String(g.subject || ""), hours: +g.hours }));
    d.exams = d.exams.filter((x) => store.isObj(x) && x.id && store.isDay(x.date) && x.hours > 0).map((x) => ({ id: String(x.id), name: String(x.name || "Exam"), subject: String(x.subject || ""), date: x.date, hours: +x.hours, from: store.isDay(x.from) ? x.from : ymd(new Date()) }));
    return d;
  }
  let st = load();
  let saves = 0;
  const save = () => { saves++; localStorage.setItem(KEY, JSON.stringify(st)); };
  // minutes logged on one to-do on one day; the sums are only redone after the log changes
  let sums = null, sumsOf = "";
  window.todoMins = (id, day) => {
    const now = `${saves}:${st.log.length}`;
    if (!sums || sumsOf !== now || sums.log !== st.log) {
      sumsOf = now; sums = new Map(); sums.log = st.log;
      for (const e of st.log) if (e.todo) { const k = e.todo + " " + ymd(new Date(e.t)); sums.set(k, (sums.get(k) || 0) + e.min); }
    }
    return sums.get(`${id} ${day}`) || 0;
  };
  // what was worked on that day, for the calendar in the menu: { name, subject, min, todo, habit }, sessions of the same thing added up
  let did = null, didOf = "";
  const didKey = () => `${saves}:${st.log.length}:${st.habitLog.length}`;
  window.didOn = (day) => {
    if (!did || didOf !== didKey() || did.log !== st.log) {
      didOf = didKey(); did = new Map(); did.log = st.log;
      const names = Object.fromEntries((window.todoStore?.todos || []).map((t) => [t.id, t.text]));
      for (const e of [...st.log, ...st.habitLog]) {
        if (!(e.min > 0)) continue;
        const hab = isHab(e), subject = hab ? "" : SUBJ(e), task = hab ? e.name || "Habit" : taskName(e, names), name = task === "Untitled" ? "" : task, k = ymd(new Date(e.t));
        if (!did.has(k)) did.set(k, new Map());
        const g = did.get(k), id = JSON.stringify([hab, e.todo || name.toLowerCase(), subject.toLowerCase()]), x = g.get(id);
        if (x) x.min += e.min; else g.set(id, { name, subject, min: e.min, todo: e.todo || "", habit: hab });
      }
    }
    return [...(did.get(day)?.values() || [])];
  };
  window.didOn.key = didKey;

  // Every finished focus session: end time, minutes, task, linked to-do
  function logFocus(e, lap) {
    const d = e.detail || {};
    if (!d.minutes && !lap) return; // a session that was fully lapped already
    const todo = d.todoId && (window.todoStore?.todos || []).find((t) => t.id === d.todoId);
    const subject = (todo && todo.subject) || window.subjects?.parse(d.task || "").subject || examNamed(d.task)?.subject || "";
    const entry = { t: d.at || Date.now(), min: d.minutes || 0, task: d.task || "", todo: d.todoId || "", leaves: d.leaves || 0, subject };
    if (lap) entry.lap = true;
    const due = todaysExams();
    st.log.push(entry);
    for (const x of todaysExams()) if (!x.today && due.find((y) => y.id === x.id)?.today) setTimeout(() => window.toast?.(x.done >= x.target ? `${x.name}: all ${fmtMins(x.target)} done` : `${x.name}: done for today`), 900);
    window.dispatchEvent(new CustomEvent("session-logged", { detail: { entry, taskText: todo ? todo.text : d.task || "" } }));
    if (st.log.length > 5000) st.log = st.log.slice(-5000);
    save(); renderBadge(); if (isOpen("stats")) renderStats();
    if (lap || st.askNote !== false) askNote(entry, todo ? todo.text : d.task, lap, d.early);
    else if (d.early) window.toast?.(`${fmtMins(entry.min)} saved to your stats`);
    setTimeout(renderGoal, 0); // the calendar adds today's minutes in the same event
  }
  window.addEventListener("focus-complete", (e) => logFocus(e, false));
  window.addEventListener("focus-lap", (e) => logFocus(e, true));
  // Time on a habit has its own log: { t, min, id, name }. Nothing about focus counts it.
  const isHab = (e) => "id" in e;
  window.addEventListener("habit-time", (e) => {
    const { minutes, at, id, name, early, lap } = e.detail;
    if (!(minutes > 0)) return;
    const entry = { t: at || Date.now(), min: minutes, id, name };
    restore(entry);
    const day = ymd(new Date(entry.t));
    window.dispatchEvent(new CustomEvent("habit-logged", { detail: { id, day, done: (!early && !lap) || window.habitTime.on(id, day) >= 5 } }));
    window.toast?.(`${fmtMins(minutes)} on ${name}`);
    if (isOpen("stats")) renderStats();
  });
  window.habitTime = {
    // minutes on one habit since a moment, the session going on now included
    since(id, from) {
      const l = window.liveFocus?.();
      return st.habitLog.reduce((a, e) => a + (e.id === id && e.t >= from ? e.min : 0), l?.habit === id ? l.min : 0);
    },
    on: (id, day) => st.habitLog.reduce((a, e) => a + (e.id === id && ymd(new Date(e.t)) === day ? e.min : 0), 0),
    sessions: (from, to = Infinity) => st.habitLog.filter((e) => e.t >= from && e.t < to),
  };
  // the line under the timer and the habits widget follow a habit being timed, once a minute
  let habitWas = "";
  function followHabit() {
    const l = window.liveFocus?.(), now = l?.habit ? JSON.stringify([l.habit, l.name, l.min, l.on, l.running]) : "";
    if (now !== habitWas) { habitWas = now; renderBadge(); }
  }
  setInterval(followHabit, 2000);
  for (const ev of ["timer-state", "habit-now"]) window.addEventListener(ev, () => setTimeout(followHabit, 0));
  // Change or delete a logged session (day view). The calendar, to-dos, Google Calendar and GitHub follow along.
  let amends = 0;
  const glimpse = (e) => ({ t: e.t, min: e.min, todo: e.todo || "", lap: !!e.lap });
  function amend(entry, change) {
    if (isHab(entry)) {
      const e = st.habitLog.find((x) => x.t === entry.t); if (!e) return null;
      st.habitLog.splice(st.habitLog.indexOf(e), 1);
      if (change) restore(Object.assign(e, change)); else { save(); renderBadge(); }
      return e;
    }
    const i = st.log.findIndex((x) => x.t === entry.t && x.min === entry.min), e = st.log[i];
    if (!e) return null;
    const from = glimpse(e);
    if (change) {
      Object.assign(e, change);
      while (st.log.some((x) => x !== e && x.t === e.t)) e.t--; // the end time is what identifies a session
    } else st.log.splice(i, 1);
    amended(from, change ? e : null);
    return e;
  }
  function restore(e) {
    if (!isHab(e)) { st.log.push(e); return amended(null, e); }
    while (st.habitLog.some((x) => x.t === e.t)) e.t--;
    st.habitLog.push(e); st.habitLog.sort((a, b) => a.t - b.t);
    if (st.habitLog.length > 5000) st.habitLog = st.habitLog.slice(-5000);
    save(); renderBadge();
  }
  function amended(from, e) {
    st.log.sort((a, b) => a.t - b.t); amends++; save();
    window.dispatchEvent(new CustomEvent("focus-amended", { detail: { from, to: e && glimpse(e), entry: e } }));
    renderBadge();
  }
  window.addEventListener("focus-abandoned", () => { st.abandoned++; save(); });

  // Minutes per day. The calendar has kept a per-day total since before this page existed,
  // so it is the source for day totals; the session log adds hours and tasks.
  function focusDays() {
    const out = {};
    for (const s of st.log) { const k = ymd(new Date(s.t)); out[k] = (out[k] || 0) + s.min; }
    try {
      const fl = JSON.parse(localStorage.getItem("focus-timer:widgets:v1"))?.focusLog || {};
      for (const [k, v] of Object.entries(fl)) out[k] = Math.max(out[k] || 0, v);
    } catch { /* ignore */ }
    return out;
  }
  // with coding time from Hackatime: a day is the longer of the two
  const dayTotals = () => window.coding.add(focusDays());
  // sessions, plus what coding adds to them ({ coding: true }). Only for sums: coding is never a session of its own.
  const withCoding = (from = 0) => [...st.log.filter((e) => e.t >= from), ...window.coding.entries(focusDays(), from)];
  // All coding in some days, also while the timer ran on something else. For lists and goals, where parts don't have to add up.
  function codingIn(from, to = addDays(new Date(), 1)) {
    const by = {}; let all = 0;
    for (const e of st.log) if (e.t >= +from && e.t < +to && SUBJ(e).toLowerCase() === window.coding.subject) { const k = ymd(new Date(e.t)); by[k] = (by[k] || 0) + e.min; }
    for (let d = new Date(from); d < to; d = addDays(d, 1)) all += Math.max(by[ymd(d)] || 0, window.coding.minutes(ymd(d)));
    return all;
  }
  window.addEventListener("coding-changed", () => { renderBadge(); if (isOpen("stats") && !dragW) renderStats(); if (!dayEl.hidden && !dvEdit && !dvAdd) renderDayView(); });

  function streaks(days) {
    const has = (d) => (days[ymd(d)] || 0) > 0;
    const today = new Date();
    let cur = 0, d = has(today) ? today : addDays(today, -1);
    while (has(d)) { cur++; d = addDays(d, -1); }
    const keys = Object.keys(days).filter((k) => days[k] > 0).sort();
    let best = 0, run = 0, prev = null;
    for (const k of keys) {
      const [y, m, dd] = k.split("-").map(Number);
      const date = new Date(y, m - 1, dd);
      run = prev && ymd(addDays(prev, 1)) === k ? run + 1 : 1;
      best = Math.max(best, run); prev = date;
    }
    return { cur, best: Math.max(best, cur), today: has(today) };
  }

  // ---------- Streak: a quiet note next to today's progress under the timer ----------
  function renderBadge() {
    const { cur, today: doneToday } = streaks(dayTotals());
    const s = $("#goal-streak");
    s.hidden = cur < 2;
    s.textContent = `${cur} days in a row`;
    s.classList.toggle("pending", !doneToday);
    s.title = doneToday ? "" : "Focus today to keep it going";
    $("#stats-btn").title = cur ? `Stats (H) · ${cur} days in a row` : "Stats (H)";
    renderGoal();
  }

  // ---------- Overlays ----------
  function overlay(id, title, extraHead = "") {
    let o = document.getElementById(id);
    if (o) return o;
    o = document.createElement("div");
    o.id = id; o.className = "overlay"; o.hidden = true;
    o.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${title}">
      <header class="sheet-head"><h2>${title}</h2>${extraHead}<button class="icon-btn sheet-close" title="Close (Esc)">${icon("close")}</button></header>
      <div class="sheet-body"></div></div>`;
    o.addEventListener("pointerdown", (e) => { if (e.target === o) close(o); });
    $(".sheet-close", o).onclick = () => close(o);
    document.body.appendChild(o);
    return o;
  }
  window.sheet = { overlay: (...a) => overlay(...a), open: (o) => open(o), close: (o) => close(o) };
  const isOpen = (k) => { const o = document.getElementById(k === "stats" ? "stats" : "help"); return o && !o.hidden; };
  // while a full-screen sheet covers the page, the background holds still (it's blurred and dimmed behind it anyway)
  const markOverlay = () => {
    const on = !!document.querySelector(".overlay:not([hidden])");
    if (document.body.classList.contains("overlay-open") === on) return;
    document.body.classList.toggle("overlay-open", on);
    window.dispatchEvent(new Event("overlay-change"));
  };
  function open(o) { document.querySelectorAll(".overlay").forEach((x) => (x.hidden = x !== o)); o.hidden = false; markOverlay(); }
  function close(o) { const was = !o.hidden; o.hidden = true; hideTip(); markOverlay(); if (was) o.afterClose?.(); }
  window.addEventListener("close-overlays", () => document.querySelectorAll(".overlay").forEach(close));

  // ---------- Tooltip ----------
  const tip = document.createElement("div");
  tip.className = "chart-tip"; tip.hidden = true;
  document.body.appendChild(tip);
  function hideTip() { tip.hidden = true; }
  document.addEventListener("pointerover", (e) => {
    const t = e.target.closest?.("[data-tip]");
    if (!t || (e.pointerType === "touch" && t.matches(".day"))) return hideTip(); // a tap on a calendar day already lists it below
    tip.innerHTML = t.dataset.tip;
    tip.hidden = false;
    const r = t.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    tip.style.top = (r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8) + "px";
  });

  // ---------- Quick note after a focus session ----------
  const SUBJ = (e) => e.subject || window.subjects?.parse(e.task || "").subject || "";
  const taskName = (e, names) => { const n = (e.todo && names[e.todo]) || e.task || ""; return (window.subjects ? window.subjects.parse(n).text : n) || "Untitled"; };
  // It takes the place of the focus line, with the next to-dos under Start
  const noteCard = $(".note-card"), noteNext = $(".note-next"), noteIn = $("input", noteCard);
  let noteFor = null, noteTimer = 0, noteAt = 0;
  // the break is a good moment to pick what comes after it
  function renderNext(show) {
    const exam = show && todaysExams().find((x) => x.today);
    const next = show ? [...(exam ? [exam] : []), ...window.todoStore.next()].slice(0, 3) : [];
    noteNext.hidden = !next.length; $$("button", noteNext).forEach((b) => b.remove());
    for (const t of next) {
      const b = document.createElement("button"), name = t === exam ? t.name : t.text, sj = t.subject;
      b.type = "button"; b.append(name); b.title = t === exam ? `${name}, ${t.line}` : name;
      if (sj) b.style.setProperty("--c", window.subjects.color(sj));
      b.onclick = () => { keepNote(); if (t === exam) studyFor(t.id); else if (window.todoStore.linked !== t.id) window.todoStore.link(t.id); };
      noteNext.append(b);
    }
  }
  function askNote(entry, task, lap, early) {
    noteFor = entry;
    const name = window.subjects ? window.subjects.parse(task || "").text : task;
    noteIn.placeholder = `${lap ? "Lap, " : ""}${fmtMins(entry.min)} saved. ${early ? "Where did you leave off?" : "What did you get done?"}`;
    noteIn.title = name ? `${fmtMins(entry.min)} on ${name}` : "";
    noteIn.value = ""; noteAt = Date.now();
    renderNext(!lap);
    noteCard.hidden = false; document.body.classList.add("noting"); requestAnimationFrame(() => noteCard.classList.add("show"));
    if (lap) setTimeout(() => noteIn.focus({ preventScroll: true }), 60);
    clearTimeout(noteTimer); noteTimer = setTimeout(hideNote, 120000);
  }
  window.addEventListener("close-overlays", () => { if (!noteCard.hidden && !document.body.classList.contains("overlay-open")) hideNote(); }); // Escape
  function hideNote() {
    if (noteCard.contains(document.activeElement)) document.activeElement.blur();
    noteCard.classList.remove("show"); noteCard.hidden = true; noteNext.hidden = true;
    document.body.classList.remove("noting"); clearTimeout(noteTimer); noteFor = null;
  }
  function keepNote() { // saves what was typed, if anything
    const v = noteIn.value.trim();
    if (noteFor && v) { noteFor.note = v; save(); window.dispatchEvent(new CustomEvent("session-note", { detail: { t: noteFor.t, note: v } })); window.toast?.("Note saved"); if (isOpen("stats")) renderStats(); }
    hideNote();
  }
  noteCard.onsubmit = (e) => { e.preventDefault(); keepNote(); };
  $(".note-skip", noteCard).onclick = hideNote;
  noteIn.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); hideNote(); } });
  window.addEventListener("timer-state", (e) => {
    if (!e.detail?.running || document.activeElement === noteIn) return;
    if (e.detail.mode !== "focus" && Date.now() - noteAt < 1500) return; // the break started by itself: leave the card up
    hideNote();
  });
  { const ask = $("#note-ask"); if (ask) { ask.checked = st.askNote !== false; ask.onchange = () => { st.askNote = ask.checked; save(); }; } }

  // ---------- Weekly goals: hours per subject (or all focus) each week, Monday to Sunday ----------
  let wgPick = "", wgHours = 5; // what the add-goal form has picked
  let wgOpen = false; // add-goal form shown (hidden by default to keep Stats minimal)
  const weekStartOf = (d = new Date()) => { const m = addDays(d, -((d.getDay() + 6) % 7)); m.setHours(0, 0, 0, 0); return m; };
  function knownSubjects() {
    const set = new Set();
    (window.todoStore?.todos || []).forEach((t) => t.subject && set.add(t.subject));
    const since = Date.now() - 90 * 864e5;
    st.log.forEach((e) => { if (e.t > since) { const s = SUBJ(e); if (s && !window.subjects.isOff(s)) set.add(s); } });
    st.weekGoals.forEach((g) => g.subject && set.add(g.subject));
    st.exams.forEach((x) => x.subject && set.add(x.subject));
    return [...set].sort();
  }
  function goalProgress(g, now = new Date()) {
    const mon = weekStartOf(now), end = addDays(mon, 7);
    let mins = 0;
    if (!g.subject) { const days = dayTotals(); for (let i = 0; i < 7; i++) mins += days[ymd(addDays(mon, i))] || 0; }
    else if (g.subject.toLowerCase() === window.coding.subject) mins = codingIn(mon, end);
    else for (const e of st.log) if (e.t >= mon.getTime() && e.t < end.getTime() && SUBJ(e).toLowerCase() === g.subject.toLowerCase()) mins += e.min;
    const target = g.hours * 60, frac = Math.min(1, (now - mon) / (7 * 864e5));
    const dayIdx = (now.getDay() + 6) % 7, daysLeft = 7 - dayIdx; // today counts
    const expected = target * frac, left = Math.max(0, target - mins);
    const status = mins >= target ? "done" : mins - expected >= 30 ? "ahead" : mins - expected >= -20 ? "track" : "behind";
    return { mins, target, pct: Math.min(100, (mins / target) * 100), pace: frac * 100, expected, left, daysLeft, perDay: left / daysLeft, status, key: ymd(mon) + "|" + g.id };
  }
  const goalName = (g) => (g.subject || "All focus");
  const goalColor = (g) => (g.subject ? window.subjects.color(g.subject) : "var(--accent)");
  // a little note when a goal is reached this week
  window.addEventListener("session-logged", () => setTimeout(() => {
    st.weekGoalHit = st.weekGoalHit || {};
    for (const g of st.weekGoals) {
      const p = goalProgress(g);
      if (p.status === "done" && !st.weekGoalHit[p.key]) {
        st.weekGoalHit[p.key] = true;
        for (const k of Object.keys(st.weekGoalHit)) if (k.split("|")[0] < ymd(addDays(weekStartOf(), -28))) delete st.weekGoalHit[k];
        save(); window.toast?.(`Weekly goal reached: ${goalName(g)}, ${fmtMins(p.target)}`);
      }
    }
  }, 50));
  // ---------- Exams: hours to study by a date, shared out over the days that are left ----------
  // Any session on the exam's subject counts. Two exams on one subject: the sooner one fills up first.
  let exForm = null; // the exam being added or changed in Stats
  const midnight = (day) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
  const daysUntil = (day) => Math.round((midnight(day) - midnight(ymd(new Date()))) / 864e5);
  const perDay = (mins, days) => Math.min(mins, Math.ceil(mins / Math.max(1, days) / 5) * 5);
  const inDays = (n) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);
  function examPlans() {
    const today = ymd(new Date());
    const list = st.exams.map((x) => ({ ...x, target: x.hours * 60, done: 0, doneToday: 0 })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (list.length) for (const e of st.log) {
      const sj = SUBJ(e).toLowerCase(); if (!sj || !list.some((x) => x.subject === sj)) continue;
      const day = ymd(new Date(e.t)), fits = list.filter((x) => x.subject === sj && x.from <= day && day <= x.date);
      let left = e.min;
      fits.forEach((x, i) => {
        const take = i === fits.length - 1 ? left : Math.min(left, Math.max(0, x.target - x.done));
        x.done += take; left -= take; if (day === today) x.doneToday += take;
      });
    }
    for (const x of list) {
      x.days = daysUntil(x.date); x.pct = Math.min(100, (x.done / x.target) * 100); x.color = window.subjects.color(x.subject || x.name);
      // today's part is worked out from what was left this morning, so it doesn't move while you study
      x.share = x.days > 0 ? perDay(Math.max(0, x.target - x.done + x.doneToday), x.days) : 0;
      x.today = Math.max(0, x.share - x.doneToday);
      x.line = x.done >= x.target ? `All ${fmtMins(x.target)} done` : x.days <= 0 ? "Good luck" : x.today < 1 ? "Done for today" : `${fmtMins(x.today)} ${x.doneToday >= 1 ? "left " : ""}today`;
    }
    return list;
  }
  const todaysExams = () => examPlans().filter((x) => x.days >= 0);
  const examNamed = (text) => { const n = String(text || "").trim().toLowerCase(), t = ymd(new Date()); return n && st.exams.find((x) => x.date >= t && x.name.toLowerCase() === n); };
  // "Chemistry final" belongs to chem if that's a subject already, or becomes chemistry
  function guessSubject(name) {
    const { text, subject } = window.subjects.parse(name); if (subject) return subject;
    const words = text.toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter((x) => x && !/^(the|my|in|for|of|exams?|finals?|midterms?|tests?|quiz|\d+)$/.test(x));
    const near = (a, b) => a === b || (Math.min(a.length, b.length) > 2 && (a.startsWith(b) || b.startsWith(a)));
    return knownSubjects().find((k) => words.some((x) => near(x, k.toLowerCase()))) || (words[0] || text.toLowerCase().split(/\s+/)[0] || "").slice(0, 24);
  }
  function saveExam({ id, name, subject, date, hours }) {
    const clean = window.subjects.parse(name).text.slice(0, 40) || "Exam";
    const next = { name: clean, subject: (subject || guessSubject(name)).toLowerCase(), date, hours: Math.max(.5, Math.min(500, Math.round(hours * 2) / 2)) };
    let x = st.exams.find((y) => y.id === id);
    if (x) Object.assign(x, next); else st.exams.push((x = { id: Date.now().toString(36), ...next, from: ymd(new Date()) }));
    examsChanged(); return x;
  }
  function removeExam(id) { st.exams = st.exams.filter((x) => x.id !== id); examsChanged(); }
  function examsChanged() { save(); renderGoals(); renderBadge(); window.dispatchEvent(new Event("exams-changed")); }
  function studyFor(id) { const x = st.exams.find((y) => y.id === id); if (x) window.dispatchEvent(new CustomEvent("link-todo", { detail: { id: "", text: x.name } })); }
  window.exams = { list: todaysExams, get: (id) => examPlans().find((x) => x.id === id), save: saveExam, remove: removeExam, study: studyFor, guess: guessSubject };
  function examRows() {
    return todaysExams().map((x) => `<li class="wg ex" data-id="${esc(x.id)}" style="--c:${x.color}">
        <div class="wg-top"><span class="wg-name" title="Counts time on ${esc(x.subject)}"><i class="sdot"></i>${esc(x.name)}</span><span class="wg-chip">${inDays(x.days)}</span>
          <span class="wg-val"><b>${fmtMins(x.done)}</b> of ${fmtMins(x.target)}</span>
          <button class="wg-del ex-edit" type="button" title="Change" aria-label="Change ${esc(x.name)}">${icon("edit")}</button></div>
        <div class="wg-bar"><i style="width:${x.pct}%"></i></div>
        <div class="wg-sub ex-sub"><span>${x.line}</span>${x.today >= 1 ? `<button type="button" class="ex-study">Study this</button>` : ""}</div></li>`).join("");
  }
  const exSubject = () => exForm.subject || (exForm.name.trim() ? guessSubject(exForm.name) : "");
  const exHint = () => { const n = store.isDay(exForm.date) ? daysUntil(exForm.date) : 0; return n > 0 && exForm.hours > 0 ? `About ${fmtMins(perDay(exForm.hours * 60, n))} a day` : ""; };
  const exSubjBtn = () => { const sj = exSubject(); return `<button type="button" class="subj-btn ex-subj${sj ? " set" : ""}" style="--c:${sj ? window.subjects.color(sj) : "currentColor"}" title="Time on this subject counts">${sj ? `<i class="sdot"></i><span>${esc(sj)}</span>` : `<span>Subject</span>`}</button>`; };
  const examForm = () => `<form class="wg-add ex-add" autocomplete="off">
        <div class="wg-add-row"><input class="ex-name" type="text" maxlength="40" required placeholder="Exam, like chem final" aria-label="Exam" value="${esc(exForm.name)}" /><input class="ex-date" type="date" required min="${ymd(new Date())}" aria-label="Date" value="${exForm.date}" /></div>
        <div class="wg-add-row"><span class="wg-stepper"><button type="button" class="ex-step" data-d="-1" aria-label="Less">−</button><input class="wg-h ex-h" type="number" min="0.5" max="500" step="0.5" value="${exForm.hours}" aria-label="Hours to study" /><button type="button" class="ex-step" data-d="1" aria-label="More">+</button></span><span class="wg-unit">hours to study</span>${exSubjBtn()}</div>
        <div class="wg-add-row"><span class="wg-unit ex-hint">${exHint()}</span>${exForm.id ? `<button class="btn ex-del" type="button">Remove</button>` : ""}<button class="btn ex-cancel" type="button">Cancel</button><button class="btn primary" type="submit">${exForm.id ? "Save" : "Add exam"}</button></div>
      </form>`;
  function exRefresh() { // while typing: only the parts that follow from what's typed
    $(".ex-hint", statsEl).textContent = exHint();
    const old = $(".ex-subj", statsEl); if (!old.classList.contains("open")) old.outerHTML = exSubjBtn();
  }
  function openExam(x) {
    exForm = { id: "", name: "", subject: "", date: "", hours: 10, ...x }; wgOpen = false; renderGoals();
    const f = $(".ex-name", statsEl); f.scrollIntoView({ block: "nearest" }); f.focus(); if (!x) f.select();
  }
  function submitExam() {
    if (!exForm.name.trim() || !store.isDay(exForm.date) || !(exForm.hours > 0)) return;
    const x = { ...exForm }; exForm = null; saveExam(x);
  }
  function renderGoals() { const el = document.getElementById("week-goals"); if (el) el.outerHTML = goalsHtml(); }
  function goalsHtml() {
    const now = new Date(), mon = weekStartOf(now), sun = addDays(mon, 6);
    const range = `${fmtDate(mon, { month: "short", day: "numeric" })} to ${fmtDate(sun, { month: "short", day: "numeric" })}`;
    const dl = 7 - ((now.getDay() + 6) % 7);
    const subs = knownSubjects();
    const used = new Set(st.weekGoals.map((g) => (g.subject || "").toLowerCase()));
    const free = subs.filter((s) => !used.has(s.toLowerCase()));
    const choices = [...(used.has("") ? [] : [""]), ...free, "__new"];
    if (!choices.includes(wgPick)) wgPick = choices[0];
    const chip = (v) => v === "__new"
      ? `<button type="button" class="wg-chip-pick new${wgPick === v ? " on" : ""}" data-v="__new" aria-pressed="${wgPick === v}">${icon("plus")}New subject</button>`
      : `<button type="button" class="wg-chip-pick${wgPick === v ? " on" : ""}" data-v="${esc(v)}" aria-pressed="${wgPick === v}" style="--c:${v ? window.subjects.color(v) : "var(--accent)"}"><i class="sdot"></i>${v ? esc(v) : "All focus"}</button>`;
    const rows = st.weekGoals.map((g) => {
      const p = goalProgress(g, now);
      const chip = p.status === "done" ? `<span class="wg-chip done">${icon("check")}Done</span>`
        : p.status === "ahead" ? `<span class="wg-chip ahead">Ahead ${fmtMins(p.mins - p.expected)}</span>`
        : p.status === "track" ? `<span class="wg-chip track">On track</span>`
        : `<span class="wg-chip behind">${fmtMins(p.expected - p.mins)} behind</span>`;
      const sub = p.status === "done" ? (p.mins > p.target ? `${fmtMins(p.mins - p.target)} over your goal` : "Goal reached")
        : `${fmtMins(p.left)} to go · about ${fmtMins(Math.ceil(p.perDay / 5) * 5)} a day for ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}`;
      return `<li class="wg ${p.status}" data-id="${esc(g.id)}" style="--c:${goalColor(g)}">
        <div class="wg-top"><span class="wg-name"><i class="sdot"></i>${esc(goalName(g))}</span>${chip}
          <span class="wg-val"><b>${fmtMins(p.mins)}</b> of <input class="wg-hours" type="number" min="0.5" max="100" step="0.5" value="${g.hours}" aria-label="Weekly hours for ${esc(goalName(g))}" /><span class="wg-h-unit">h</span></span>
          <button class="wg-del" type="button" title="Remove goal" aria-label="Remove goal">${icon("close")}</button></div>
        <div class="wg-bar"><i style="width:${p.pct}%"></i>${p.status !== "done" ? `<b class="wg-pace" style="left:${p.pace}%" title="Where you'd be at an even pace"></b>` : ""}</div>
        <div class="wg-sub">${sub}</div></li>`;
    }).join("");
    const exams = examRows(), open = wgOpen || !!exForm; // a form gets the card to itself
    return `<section class="card sw goals" id="week-goals" data-w="goals">
      <h3><span title="This week: ${range}, ${dl} day${dl === 1 ? "" : "s"} left">Goals and exams</span><span class="wg-opens"><button type="button" class="wg-open" aria-expanded="${wgOpen}">${icon("plus")}Add goal</button><button type="button" class="wg-open ex-open" aria-expanded="${!!exForm}">${icon("plus")}Add exam</button></span></h3>
      <div class="sw-body">
      ${open || exams || st.weekGoals.length ? "" : `<p class="wg-none">Set weekly hours for a subject, or add an exam and see how much to study each day.</p>`}
      ${st.weekGoals.length && !open ? `<ul class="wg-list">${rows}</ul>` : ""}
      ${exams && !open ? `<h4 class="wg-h4">Exams</h4><ul class="wg-list">${exams}</ul>` : ""}
      ${exForm ? examForm() : ""}
      <form class="wg-add" autocomplete="off"${wgOpen ? "" : " hidden"}>
        <div class="wg-chips" role="group" aria-label="Goal for">${choices.map(chip).join("")}</div>
        <div class="wg-add-row">
          <input class="wg-new" type="text" placeholder="Subject name, like math" maxlength="24"${wgPick === "__new" ? "" : " hidden"} aria-label="New subject" />
          <span class="wg-stepper"><button type="button" class="wg-step" data-d="-0.5" aria-label="Less">−</button><input class="wg-h" type="number" min="0.5" max="100" step="0.5" value="${wgHours}" aria-label="Hours per week" /><button type="button" class="wg-step" data-d="0.5" aria-label="More">+</button></span>
          <span class="wg-unit">hours a week</span>
          <button class="btn btn-ic wg-submit" type="submit">${icon("plus")}Add goal</button>
        </div>
      </form>
      </div>
    </section>`;
  }

  // ---------- Stats page ----------
  const statsEl = overlay("stats", "Stats", `<button class="recap-btn dv-add-btn" id="add-session" type="button" title="Add a session you did without the timer">${icon("plus")}<span>Add session</span></button><button class="recap-btn" id="recap-btn" type="button">Recaps</button><div class="seg" id="stats-mode"><button data-m="simple">Simple</button><button data-m="detailed">Detailed</button></div><div class="seg" id="stats-range"><button data-r="7">7 days</button><button data-r="30">30 days</button></div>`);
  statsEl.classList.add("stats");

  // ---------- Widgets: drag a title to rearrange; the order is remembered ----------
  const SW_ALL = ["sum", "day", "goals", "hours", "streak", "subjects", "tasks", "habits", "notes"];
  const swOrder = () => { const o = (Array.isArray(st.statsOrder) ? st.statsOrder : []).filter((k) => SW_ALL.includes(k)); return [...new Set([...o, ...SW_ALL])]; };
  const statsMode = () => (st.statsMode === "detailed" ? "detailed" : "simple");
  const SW_SIMPLE = ["sum", "goals", "day"];
  // Nine places fill three rows. With both habits and notes there is one card more, so the last row holds four narrower ones.
  function spread(grid) {
    const pairs = [...grid.children].filter((c) => !c.matches(".sw-day")); pairs.forEach((c, i) => c.classList.toggle("lone", pairs.length % 2 === 1 && i === pairs.length - 1)); // two columns, one left over: it takes the row
    const full = grid.children.length === SW_ALL.length; grid.classList.toggle("four", full);
    if (!full) return;
    const day = $(".sw-day", grid), rest = [...grid.children].filter((c) => c !== day), low = [...grid.children].indexOf(day) > 4; // low: the chart itself is in the last row
    day.classList.toggle("narrow", low); rest.forEach((c, i) => c.classList.toggle("narrow", i >= (low ? 6 : 4)));
  }
  let dragW = null, flipUntil = 0;
  const flip = (grid, change) => {
    const kids = [...grid.children], before = new Map(kids.map((k) => [k, k.getBoundingClientRect()]));
    change();
    for (const k of kids) {
      const a = before.get(k), b = k.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) k.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    flipUntil = performance.now() + 240;
  };
  statsEl.addEventListener("pointerdown", (e) => {
    const h = e.target.closest(".sw > h3");
    if (h && statsMode() === "detailed" && !e.target.closest("button, input, .seg")) h.parentElement.draggable = true;
  });
  statsEl.addEventListener("pointerup", () => $$(".sw[draggable=true]", statsEl).forEach((c) => { if (c !== dragW) c.draggable = false; }));
  statsEl.addEventListener("dragstart", (e) => {
    const c = e.target.closest && e.target.closest(".sw"); if (!c || !c.draggable) return;
    dragW = c; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.dataset.w);
    hideTip(); requestAnimationFrame(() => c.classList.add("dragging")); statsEl.classList.add("sw-moving");
  });
  statsEl.addEventListener("dragover", (e) => {
    if (!dragW) return; e.preventDefault(); e.dataTransfer.dropEffect = "move";
    const over = e.target.closest(".sw"); if (!over || over === dragW || performance.now() < flipUntil) return;
    const grid = dragW.parentElement, kids = [...grid.children], a = kids.indexOf(dragW), b = kids.indexOf(over);
    flip(grid, () => { grid.insertBefore(dragW, a < b ? over.nextSibling : over); spread(grid); });
  });
  statsEl.addEventListener("drop", (e) => { if (dragW) e.preventDefault(); });
  statsEl.addEventListener("dragend", () => {
    if (!dragW) return;
    dragW.classList.remove("dragging"); dragW.draggable = false; statsEl.classList.remove("sw-moving");
    st.statsOrder = [...dragW.parentElement.children].map((c) => c.dataset.w); save(); dragW = null;
  });
  statsEl.addEventListener("click", (e) => {
    const dvb = e.target.closest(".dv-switch [data-dv]");
    if (dvb) {
      const v = dvb.dataset.dv, stage = $(".dv-stage", statsEl); if (!stage || stage.dataset.v === v) return;
      st.dayView = v; save(); stage.dataset.v = v;
      $$(".dv-switch [data-dv]", statsEl).forEach((b) => { b.classList.toggle("active", b === dvb); b.setAttribute("aria-pressed", b === dvb); });
      return;
    }
    const pick = e.target.closest(".wg-chip-pick");
    if (pick) {
      wgPick = pick.dataset.v;
      $$(".wg-chip-pick", statsEl).forEach((b) => { b.classList.toggle("on", b === pick); b.setAttribute("aria-pressed", b === pick); });
      const nw = $(".wg-new", statsEl); nw.hidden = wgPick !== "__new"; if (!nw.hidden) nw.focus();
      return;
    }
    const step = e.target.closest(".wg-step");
    if (step) {
      const inp = $(".wg-h", statsEl); wgHours = Math.min(100, Math.max(0.5, Math.round((+inp.value + +step.dataset.d) * 2) / 2)); inp.value = wgHours;
      return;
    }
    if (e.target.closest(".ex-open")) { if (!exForm) return openExam(); exForm = null; return renderGoals(); }
    if (e.target.closest(".wg-open")) { wgOpen = !wgOpen; exForm = null; renderGoals(); return; }
    const del = e.target.closest(".wg:not(.ex) .wg-del"); if (!del) return;
    const id = del.closest(".wg").dataset.id;
    st.weekGoals = st.weekGoals.filter((g) => g.id !== id); save(); renderGoals();
  });
  statsEl.addEventListener("change", (e) => {
    if (e.target.matches(".wg-hours")) {
      const g = st.weekGoals.find((x) => x.id === e.target.closest(".wg").dataset.id), v = Math.round(+e.target.value * 2) / 2;
      if (g && v > 0) { g.hours = Math.min(100, v); save(); }
      renderGoals();
    } else if (e.target.matches(".wg-h:not(.ex-h)")) wgHours = Math.min(100, Math.max(0.5, Math.round(+e.target.value * 2) / 2)) || 5;
  });
  statsEl.addEventListener("keydown", (e) => { if (e.target.matches(".wg-hours") && e.key === "Enter") e.target.blur(); });
  statsEl.addEventListener("submit", (e) => {
    if (!e.target.matches(".wg-add")) return;
    e.preventDefault();
    if (e.target.matches(".ex-add")) return submitExam();
    const f = e.target, sel = wgPick;
    let subject = sel === "__new" ? $(".wg-new", f).value.trim().replace(/^#/, "").replace(/\s+/g, "-").toLowerCase() : sel;
    const hours = Math.round(+$(".wg-h", f).value * 2) / 2;
    if (sel === "__new" && !subject) { $(".wg-new", f).focus(); return; }
    if (!(hours > 0)) { $(".wg-h", f).focus(); return; }
    if (st.weekGoals.some((g) => (g.subject || "").toLowerCase() === subject.toLowerCase())) { window.toast?.("You already have a goal for that. Change its hours instead."); wgPick = ""; wgOpen = false; renderGoals(); return; }
    st.weekGoals.push({ id: Date.now().toString(36), subject, hours: Math.min(100, hours) });
    wgPick = ""; wgOpen = false; save(); renderGoals();
  });
  statsEl.addEventListener("input", (e) => {
    const k = e.target.matches(".ex-name") ? "name" : e.target.matches(".ex-date") ? "date" : e.target.matches(".ex-h") ? "hours" : ""; if (!k) return;
    exForm[k] = k === "hours" ? +e.target.value : e.target.value; exRefresh();
  });
  statsEl.addEventListener("click", (e) => {
    const step = e.target.closest(".ex-step");
    if (step) { exForm.hours = Math.max(1, Math.min(500, Math.round(exForm.hours) + +step.dataset.d)); $(".ex-h", statsEl).value = exForm.hours; return exRefresh(); }
    const sj = e.target.closest(".ex-subj");
    if (sj) return window.subjects.pick(sj, exSubject(), (v) => { exForm.subject = v; exRefresh(); });
    if (e.target.closest(".ex-cancel")) { exForm = null; return renderGoals(); }
    const del = e.target.closest(".ex-del"), row = e.target.closest(".ex"), x = (del || row) && st.exams.find((y) => y.id === (del ? exForm.id : row.dataset.id)); if (!x) return;
    if (del) { const at = st.exams.indexOf(x); exForm = null; removeExam(x.id); window.toast?.(`Removed ${x.name}`, { label: "Undo", run: () => { st.exams.splice(at, 0, x); examsChanged(); } }); }
    else if (e.target.closest(".ex-edit")) openExam({ id: x.id, name: x.name, subject: x.subject, date: x.date, hours: x.hours });
    else if (e.target.closest(".ex-study")) { studyFor(x.id); close(statsEl); window.toast?.("Set as your task"); }
  });
  $("#stats-mode", statsEl).onclick = (e) => { const b = e.target.closest("[data-m]"); if (!b || b.dataset.m === statsMode()) return; st.statsMode = b.dataset.m; save(); renderStats(); };
  $("#stats-range", statsEl).onclick = (e) => { const b = e.target.closest("[data-r]"); if (!b) return; st.range = +b.dataset.r; save(); renderStats(); };

  const setDot = () => statsEl.style.setProperty("--dot", 1 / devicePixelRatio + "px"); // one screen pixel, for the streak squares
  setDot(); addEventListener("resize", setDot);
  function renderStats() {
    const days = dayTotals();
    const today = new Date();
    const sum = (n, from = today) => { let t = 0; for (let i = 0; i < n; i++) t += days[ymd(addDays(from, -i))] || 0; return t; };
    const weekStart = addDays(today, -((today.getDay() + 6) % 7)); // Monday
    let week = 0; for (let d = new Date(weekStart); d <= today; d = addDays(d, 1)) week += days[ymd(d)] || 0;
    const total = Object.values(days).reduce((a, b) => a + b, 0);
    const { cur, best, today: doneToday } = streaks(days);
    const range = st.range === 30 ? 30 : 7;
    const since = addDays(today, -(range - 1)); since.setHours(0, 0, 0, 0);
    const inRange = st.log.filter((s) => s.t >= since.getTime()), counted = withCoding(since.getTime());
    $$("#stats-range button", statsEl).forEach((b) => b.classList.toggle("active", +b.dataset.r === range));
    const mode = statsMode(); statsEl.classList.toggle("simple", mode === "simple");
    $$("#stats-mode button", statsEl).forEach((b) => { b.classList.toggle("active", b.dataset.m === mode); b.setAttribute("aria-pressed", b.dataset.m === mode); });

    // daily bars
    const daily = [];
    for (let i = range - 1; i >= 0; i--) { const d = addDays(today, -i); daily.push({ d, m: days[ymd(d)] || 0 }); }
    const dMax = Math.max(30, ...daily.map((x) => x.m));
    const avg = daily.reduce((a, x) => a + x.m, 0) / range;
    const dayName = (d, long) => fmtDate(d, long ? { weekday: "short", month: "short", day: "numeric" } : range === 7 ? { weekday: "short" } : { day: "numeric" });
    const dailyHtml = daily.map((x, i) => `<div class="col${ymd(x.d) === ymd(today) ? " today" : ""}" data-day="${ymd(x.d)}" style="--i:${i}" data-tip="<b>${fmtMins(x.m)}</b> ${esc(dayName(x.d, true))}">
        <i style="height:${x.m ? Math.max(3, (x.m / dMax) * 100) : 0}%"></i>
        <span>${range === 7 || i % 5 === 4 || i === range - 1 ? esc(dayName(x.d)) : ""}</span></div>`).join("");
    // line view: smooth curve through each day's total (same columns as the bars, so labels and hovers line up)
    const lx = (i) => ((i + 0.5) / range) * 100, ly = (m) => 100 - (m / dMax) * 92;
    const pts = daily.map((x, i) => [lx(i), ly(x.m)]);
    let curve = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, c = (v) => Math.min(100, Math.max(0, v));
      curve += ` C${p1[0] + (p2[0] - p0[0]) / 6},${c(p1[1] + (p2[1] - p0[1]) / 6)} ${p2[0] - (p3[0] - p1[0]) / 6},${c(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`;
    }
    const lineHtml = `<svg class="lv-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="lv-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".28"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
        <path class="lv-area" d="${curve} L${pts[pts.length - 1][0]},100 L${pts[0][0]},100 Z" fill="url(#lv-fill)"/>
        <path class="lv-line" d="${curve}" pathLength="1"/></svg>
      <div class="lv-cols">${daily.map((x, i) => `<div class="col${ymd(x.d) === ymd(today) ? " today" : ""}" data-day="${ymd(x.d)}" data-tip="<b>${fmtMins(x.m)}</b> ${esc(dayName(x.d, true))}">
        <i class="pt" style="bottom:${(x.m / dMax) * 92}%;--p:${((i + 0.5) / range).toFixed(3)}"></i>
        <span>${range === 7 || i % 5 === 4 || i === range - 1 ? esc(dayName(x.d)) : ""}</span></div>`).join("")}</div>`;
    // subjects view: each day's bar split by subject (untagged time in gray at the bottom)
    const daySub = {};
    for (const s of counted) { const k = ymd(new Date(s.t)); const sj = SUBJ(s) || ""; (daySub[k] = daySub[k] || {})[sj] = (daySub[k][sj] || 0) + s.min; }
    const subTot = {};
    Object.values(daySub).forEach((o) => Object.entries(o).forEach(([k, m]) => { if (k) subTot[k] = (subTot[k] || 0) + m; }));
    const subOrder = Object.keys(subTot).sort((a, b) => subTot[b] - subTot[a]);
    const segCol = (k) => (k ? window.subjects.color(k) : "var(--untagged)");
    const subjDaily = daily.map((x, i) => {
      const o = daySub[ymd(x.d)] || {}, keys = ["", ...subOrder].filter((k) => o[k] > 0);
      const tip = `<b>${fmtMins(x.m)}</b> ${esc(dayName(x.d, true))}` + keys.slice().reverse().map((k) => `<br><i class='sdot' style='--c:${segCol(k)}'></i>${k ? esc(esc(k)) : "No subject"} ${fmtMins(o[k])}`).join("");
      return `<div class="col${ymd(x.d) === ymd(today) ? " today" : ""}" data-day="${ymd(x.d)}" style="--i:${i}" data-tip="${tip}">
        <i class="stk" style="height:${x.m ? Math.max(3, (x.m / dMax) * 100) : 0}%">${keys.map((k) => `<u style="flex:${o[k]};background:${segCol(k)}"></u>`).join("")}</i>
        <span>${range === 7 || i % 5 === 4 || i === range - 1 ? esc(dayName(x.d)) : ""}</span></div>`;
    }).join("");
    const subjLegend = subOrder.length ? `<div class="stk-legend">${subOrder.slice(0, 4).map((k) => `<span><i class="sdot" style="--c:${segCol(k)}"></i>${esc(k)}</span>`).join("")}${subOrder.length > 4 ? `<span>+${subOrder.length - 4}</span>` : ""}${Object.values(daySub).some((o) => o[""] > 0) ? `<span><i class="sdot" style="--c:var(--untagged)"></i>No subject</span>` : ""}</div>` : `<div class="stk-legend"><span>Tag tasks with #subject to split these bars</span></div>`;
    const dv = ["bars", "line", "subj"].includes(st.dayView) ? st.dayView : "bars";

    // time of day (start hour of each session, minutes)
    const hours = Array(24).fill(0);
    for (const s of counted.length ? counted : withCoding()) {
      const startMs = s.t - s.min * 60000;
      hours[new Date(startMs).getHours()] += s.min;
    }
    const hMax = Math.max(...hours);
    const bestH = hMax ? hours.indexOf(hMax) : -1;
    const hoursHtml = hours.map((m, h) => `<div class="col${h === bestH ? " best" : ""}" data-tip="<b>${fmtMins(m)}</b> ${hourLabel(h)} to ${hourLabel((h + 1) % 24)}">
        <i style="height:${m ? Math.max(3, (m / (hMax || 1)) * 100) : 0}%"></i><span>${h % 6 === 0 ? hourLabel(h).replace(" ", " ") : ""}</span></div>`).join("");
    const parts = ["night", "morning", "afternoon", "evening"];
    const bestLine = bestH < 0 ? "Finish a few sessions to see when you focus best."
      : `You focus most around <b>${hourLabel(bestH)}</b>, in the ${bestH < 5 ? parts[0] : bestH < 12 ? parts[1] : bestH < 17 ? parts[2] : bestH < 22 ? parts[3] : parts[0]}.`;

    // tasks
    const names = {}; (window.todoStore?.todos || []).forEach((t) => (names[t.id] = t.text));
    const byTask = {};
    for (const s of inRange) {
      const name = taskName(s, names);
      const k = name.toLowerCase();
      byTask[k] = byTask[k] || { name, m: 0, n: 0 };
      byTask[k].m += s.min; byTask[k].n++;
    }
    const tasks = Object.values(byTask).sort((a, b) => b.m - a.m);
    const tMax = Math.max(1, ...tasks.map((t) => t.m));
    const shown = tasks.slice(0, 8), rest = tasks.slice(8);
    if (rest.length) shown.push({ name: `${rest.length} other${rest.length > 1 ? "s" : ""}`, m: rest.reduce((a, t) => a + t.m, 0), n: rest.reduce((a, t) => a + t.n, 0), other: true });
    const tasksHtml = shown.length ? shown.map((t) => `<li${t.other ? ' class="other"' : ""}>
        <span class="t-name" title="${esc(t.name)}">${esc(t.name)}</span>
        <span class="t-bar"><i style="width:${Math.max(2, (t.m / tMax) * 100)}%"></i></span>
        <span class="t-val">${fmtMins(t.m)} <small>${t.n}×</small></span></li>`).join("")
      : `<li class="none">Name your task, or pick one from your to-do list, before you start. It will show up here.</li>`;

    // subjects
    const bySubj = {};
    for (const s of inRange) { const k = SUBJ(s); if (!k) continue; bySubj[k] = bySubj[k] || { name: k, m: 0, n: 0 }; bySubj[k].m += s.min; bySubj[k].n++; }
    const coded = codingIn(since); if (coded >= 1) (bySubj[window.coding.subject] ??= { name: window.coding.subject, n: 0 }).m = coded;
    const subs = Object.values(bySubj).sort((a, b) => b.m - a.m), sMax = Math.max(1, ...subs.map((x) => x.m));
    const subjHtml = subs.length ? subs.slice(0, 8).map((x) => `<li><span class="t-name"><i class="sdot" style="--c:${window.subjects.color(x.name)}"></i>${esc(x.name)}</span>
        <span class="t-bar"><i style="width:${Math.max(2, (x.m / sMax) * 100)}%;background:${window.subjects.color(x.name)}"></i></span>
        <span class="t-val">${fmtMins(x.m)}${x.n ? ` <small>${x.n}×</small>` : ""}</span></li>`).join("")
      : `<li class="none">Give a to-do a subject with the tag button next to it. Time per subject shows up here.</li>`;
    // notes
    const notes = inRange.filter((s) => s.note).sort((a, b) => b.t - a.t).slice(0, 12);
    const notesHtml = notes.length ? notes.map((s) => { const sj = SUBJ(s); return `<li><div class="n-meta">${esc(fmtDate(s.t, { weekday: "short", month: "short", day: "numeric" }))} · ${esc(fmtDate(s.t, { hour: "numeric", minute: "2-digit" }))} · ${fmtMins(s.min)}${sj ? ` · <span class="sdot-t" style="--c:${window.subjects.color(sj)}">${esc(sj)}</span>` : ""}</div><div class="n-text">${esc(s.note)}</div><div class="n-task">${esc(taskName(s, names))}</div></li>`; }).join("")
      : `<li class="none">After each focus session you can jot down what you got done. Your notes show up here.</li>`;

    // habits: a dot for each of the last 7 days, and the time put into them
    const habits = store.read("focus-timer:page-widgets:v1")?.data?.habits, ticks = store.isObj(habits?.done) ? habits.done : {};
    const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), from7 = new Date(last7[0]).setHours(0, 0, 0, 0), times = window.habitTime.sessions(from7);
    const habitsHtml = (Array.isArray(habits?.items) ? habits.items : []).filter((h) => store.isObj(h) && h.id && h.text).slice(0, 5).map((h) => {
      const m = times.reduce((a, x) => a + (x.id === h.id ? x.min : 0), 0);
      return `<li><span class="t-name" title="${esc(h.text)}">${esc(h.text)}</span><span class="hb-dots">${last7.map((d) => { const on = Array.isArray(ticks[ymd(d)]) && ticks[ymd(d)].includes(h.id); return `<i class="${on ? "on" : ""}" title="${esc(fmtDate(d, { weekday: "long" }))}${on ? ", done" : ""}"></i>`; }).join("")}</span><span class="t-val">${m >= 1 ? fmtMins(m) : ""}</span></li>`;
    }).join("");

    // streak grid: last 16 weeks, Monday first
    const weeks = 16;
    const gridStart = addDays(weekStart, -(weeks - 1) * 7);
    const maxDay = Math.max(1, ...Object.values(days));
    let cells = "";
    for (let d = new Date(gridStart); d <= addDays(weekStart, 6); d = addDays(d, 1)) {
      const m = days[ymd(d)] || 0;
      const future = d > today;
      const lvl = future ? -1 : m <= 0 ? 0 : m < maxDay * 0.25 ? 1 : m < maxDay * 0.5 ? 2 : m < maxDay * 0.75 ? 3 : 4;
      cells += `<i class="l${lvl}"${future ? "" : ` data-tip="<b>${fmtMins(m)}</b> ${esc(fmtDate(d, { weekday: "short", month: "short", day: "numeric" }))}"`}></i>`;
    }

    const per = range === 7 ? "Last 7 days" : "Last 30 days";
    const W = {
      sum: `<section class="card sw sw-sum" data-w="sum"><h3>Overview <small>${fmtMins(total)} all time</small></h3>
        <div class="sw-body sum${st.habitLog.length ? " hab" : ""}">
          <div class="s-today"><span>Today</span><b>${fmtMins(sum(1))}</b>${goalFor(ymd(today)) > 0 ? `<small>of ${fmtMins(goalFor(ymd(today)) * 60)}</small>` : ""}</div>
          ${st.habitLog.length ? `<div class="s-hab"><span>Habits this week</span><b>${fmtMins(window.habitTime.sessions(+weekStartOf()).reduce((a, e) => a + e.min, 0))}</b></div>` : ""}
          <div><span>This week</span><b>${fmtMins(week)}</b></div>
          <div><span>Streak</span><b>${cur} day${cur === 1 ? "" : "s"}</b><small>best ${best}</small></div>
        </div></section>`,
      day: `<section class="card sw sw-day" data-w="day">
        <h3>Focus per day <span class="dv-right"><small>Average ${fmtMins(avg)} a day</small>
          <span class="seg dv-switch" role="group" aria-label="Chart style">${[["bars", "chart", "Bars"], ["line", "trend", "Line"], ["subj", "tag", "By subject"]].map(([v, ic, t]) => `<button type="button" data-dv="${v}" class="${dv === v ? "active" : ""}" title="${t}" aria-label="${t}" aria-pressed="${dv === v}">${icon(ic)}</button>`).join("")}</span></span></h3>
        <div class="sw-body dv-stage r${range}" data-v="${dv}">
          <div class="dv-view dv-bars"><div class="bars daily r${range}">${dailyHtml}</div></div>
          <div class="dv-view dv-line">${lineHtml}</div>
          <div class="dv-view dv-subj">${subjLegend}<div class="bars daily stk-bars r${range}">${subjDaily}</div></div>
        </div></section>`,
      goals: goalsHtml(),
      hours: `<section class="card sw sw-hours" data-w="hours"><h3>Time of day</h3>
        <div class="sw-body"><p class="lead">${bestLine}</p><div class="bars hours">${hoursHtml}</div></div></section>`,
      streak: `<section class="card sw sw-streak" data-w="streak"><h3>Streak <small>Last 16 weeks</small></h3>
        <div class="sw-body">
          <div class="grid-wrap"><div class="wk"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span></span></div><div class="grid">${cells}</div></div>
          <div class="legend"><span>Less</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>More</span></div>
        </div></section>`,
      subjects: `<section class="card sw" data-w="subjects"><h3>By subject <small>${per}</small></h3><div class="sw-body"><ul class="tasks">${subjHtml}</ul></div></section>`,
      tasks: `<section class="card sw" data-w="tasks"><h3>By task <small>${per}</small></h3><div class="sw-body"><ul class="tasks">${tasksHtml}</ul></div></section>`,
      notes: `<section class="card sw" data-w="notes"><h3>Session notes <small>${notes.length ? `Latest ${notes.length}` : ""}</small></h3><div class="sw-body"><ul class="notes">${notesHtml}</ul></div></section>`,
      habits: `<section class="card sw" data-w="habits"><h3>Habits <small>Last 7 days</small></h3><div class="sw-body"><ul class="tasks hb">${habitsHtml}</ul></div></section>`,
    };
    // no habits, no card; and until there is a first note, habits take that empty card's place
    const hasCard = (k) => (k === "habits" ? !!habitsHtml : k === "notes" ? !habitsHtml || notes.length > 0 : true);
    $(".sheet-body", statsEl).innerHTML = `<div class="sw-grid">${(mode === "simple" ? SW_SIMPLE : swOrder().filter(hasCard)).map((k) => W[k]).join("")}</div>`;
    spread($(".sw-grid", statsEl));
    // play the chart's entrance each time it's drawn (open, range switch)
    const stg = $(".dv-stage", statsEl), v0 = stg.dataset.v;
    stg.dataset.v = ""; stg.classList.add("enter");
    requestAnimationFrame(() => requestAnimationFrame(() => { stg.dataset.v = v0; setTimeout(() => stg.classList.remove("enter"), 400); }));
  }
  function toggleStats() {
    if (!statsEl.hidden) return close(statsEl);
    renderStats(); open(statsEl);
  }
  $("#stats-btn").onclick = toggleStats;
  window.addEventListener("toggle-stats", toggleStats);

  // ---------- Day view: one day as a timeline, like a calendar's day view ----------
  const dayEl = overlay("dayview", "Day", `<button class="recap-btn dv-add-btn" type="button">${icon("plus")}Add session</button><div class="dv-nav"><button class="icon-btn dv-prev" title="Previous day">${icon("chevron")}</button><button class="btn dv-today" type="button">Today</button><button class="icon-btn dv-next" title="Next day">${icon("chevron")}</button></div>`);
  dayEl.classList.add("dayview");
  let dvDay = ymd(new Date()), dvSel = null, dvEdit = false, dvGone = null;
  let dvAdd = null; // the session being typed in: { text, end }
  // a day's bar in Stats opens that day, and closing the day goes back to Stats
  let dvBack = false;
  statsEl.addEventListener("click", (e) => { const c = e.target.closest(".dv-stage [data-day]"); if (c) { window.openDayView(c.dataset.day); dvBack = true; } });
  dayEl.afterClose = () => { dvEdit = false; dvGone = null; dvAdd = null; if (dvBack) { dvBack = false; renderStats(); open(statsEl); } };
  const HOUR = 52; // px per hour
  const dvEsc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dvAll = (s) => [...dayEl.querySelectorAll(s)];
  const clockAt = (ms) => fmtDate(ms, { hour: "numeric", minute: "2-digit" });
  function dayEntries(day) {
    const [y, m, d] = day.split("-").map(Number), from = new Date(y, m - 1, d).getTime(), to = new Date(y, m - 1, d + 1).getTime();
    return [...st.log, ...st.habitLog].filter((e) => e.t - e.min * 60000 < to && e.t > from)
      .map((e) => ({ e, start: Math.max(from, e.t - e.min * 60000), end: Math.min(to, e.t) }))
      .sort((a, b) => a.start - b.start);
  }
  const dvKey = (e) => (isHab(e) ? "h" : "") + e.t;
  function renderDayView() {
    const [y, m, d] = dvDay.split("-").map(Number), day0 = new Date(y, m - 1, d), from = day0.getTime();
    const items = dayEntries(dvDay), study = items.filter((x) => !isHab(x.e)), habits = items.filter((x) => isHab(x.e)), isToday = dvDay === ymd(new Date());
    const names = {}; (window.todoStore?.todos || []).forEach((t) => (names[t.id] = t.text));
    const mins = (l) => l.reduce((a, x) => a + (x.end - x.start) / 60000, 0), total = mins(study);
    const nameOf = (e) => (isHab(e) ? e.name || "Habit" : taskName(e, names)), subjOf = (e) => (isHab(e) ? "" : SUBJ(e));
    $("h2", dayEl).textContent = isToday ? "Today" : fmtDate(day0, { weekday: "long", month: "long", day: "numeric" });
    // hours shown: 7 AM to 10 PM, stretched to fit any session outside that
    let h0 = 7, h1 = 22;
    for (const x of items) { h0 = Math.min(h0, new Date(x.start).getHours()); h1 = Math.max(h1, Math.ceil((x.end - from) / 36e5)); }
    if (isToday) { const nh = (Date.now() - from) / 36e5; h0 = Math.min(h0, Math.floor(nh)); h1 = Math.max(h1, Math.ceil(nh)); }
    h1 = Math.min(24, Math.max(h1, h0 + 1));
    // Side-by-side lanes, only for the ones that really happened at the same time. Saved lengths are rounded, so a minute of overlap is just one after the other.
    const until = (x) => x.end - Math.min(6e4, (x.end - x.start) / 2);
    let group = null;
    for (const x of items) {
      if (!group || x.start >= group.end) group = { lanes: [], end: 0 };
      let i = group.lanes.findIndex((end) => end <= x.start); if (i < 0) i = group.lanes.length;
      group.lanes[i] = until(x); group.end = Math.max(group.end, until(x)); x.lane = i; x.group = group;
    }
    // Short sessions need room for their text. Where the next one starts too soon, the time between the two starts is drawn taller, hour lines included, so nothing is ever covered.
    const ROW = 22, last = from + h1 * 36e5, close = [];
    items.forEach((x, i) => { const next = items.slice(i + 1).find((n) => n.start >= until(x)); x.next = next ? next.start : last; const len = x.next - x.start; if (len > 0 && (len / 36e5) * HOUR < ROW) close.push([x.start, x.next, ROW / len]); });
    const stops = [...new Set([from + h0 * 36e5, last, ...close.flatMap((c) => [c[0], c[1]])])].sort((a, b) => a - b), tops = [0];
    const rate = (a, b) => Math.max(HOUR / 36e5, ...close.filter((c) => c[0] <= a && c[1] >= b).map((c) => c[2]));
    for (let i = 1; i < stops.length; i++) tops.push(tops[i - 1] + (stops[i] - stops[i - 1]) * rate(stops[i - 1], stops[i]));
    const yOf = (t) => { let i = stops.findIndex((x) => x > t); i = i < 0 ? stops.length - 1 : Math.max(1, i); return tops[i - 1] + (t - stops[i - 1]) * ((tops[i] - tops[i - 1]) / (stops[i] - stops[i - 1])); };
    const hours = [];
    for (let h = h0; h <= h1; h++) hours.push(`<div class="dv-hour" style="top:${yOf(from + h * 36e5)}px"><span>${h === 24 ? "" : new Date(y, m - 1, d, h).toLocaleTimeString(undefined, { hour: "numeric" })}</span></div>`);
    const colorOf = (sj) => (sj ? window.subjects.color(sj) : "var(--accent)");
    const blocks = items.map((x, i) => {
      const top = yOf(x.start), room = yOf(x.next) - top - 2, hgt = Math.max(20, Math.min(room, yOf(x.end) - top - 2)), nl = x.group.lanes.length;
      const sj = subjOf(x.e), same = (a) => a.toLowerCase().replace(/[\s_-]+/g, ""); // "math · math" says it twice
      return `<button class="dv-block${isHab(x.e) ? " hab" : ""}${hgt < 40 ? " short" : ""}${dvSel === dvKey(x.e) ? " sel" : ""}" data-i="${i}" style="--c:${colorOf(sj)};top:${top}px;height:${hgt}px;left:calc(${x.lane} * 100% / ${nl});width:calc(100% / ${nl} - 4px)">
        <b>${dvEsc(nameOf(x.e))}${x.e.lap ? " <i>lap</i>" : ""}</b><small>${clockAt(x.start)} – ${clockAt(x.end)}${isHab(x.e) ? " · Habit" : sj && same(sj) !== same(nameOf(x.e)) ? " · " + dvEsc(sj) : ""}</small></button>`;
    }).join("");
    const now = isToday ? `<div class="dv-now" style="top:${yOf(Date.now())}px"></div>` : "";
    const todos = (window.todoStore?.todos || []).filter((t) => t.date === dvDay);
    const sel = items.find((x) => dvKey(x.e) === dvSel);
    let detail = "";
    $(".dv-add-btn", dayEl).hidden = !!dvAdd || dvDay > ymd(new Date());
    if (dvAdd) detail = `<form class="dv-detail dv-form dv-new" autocomplete="off" style="--c:var(--accent)">
        <label><span>What you did</span><input type="text" name="what" maxlength="160" value="${dvEsc(dvAdd.text)}" placeholder="45 min, math" /></label>
        <label><span>Ended at</span><input type="time" name="end" required value="${dvAdd.end}" /></label>
        <div class="dv-form-btns"><span class="dv-reads"></span><button class="btn dv-cancel" type="button">Cancel</button><button class="btn primary">Add</button></div></form>`;
    else if (sel) {
      const e = sel.e, sj = subjOf(e), hab = isHab(e);
      detail = dvEdit ? `<form class="dv-detail dv-form" autocomplete="off" style="--c:${colorOf(sj)}">
        ${hab ? "" : `<label><span>Task</span><input type="text" name="task" maxlength="140" value="${dvEsc(plainName(e, names))}" placeholder="Untitled" /></label>
        <label><span>Subject</span><input type="text" name="subject" maxlength="24" value="${dvEsc(sj)}" placeholder="None" /></label>`}
        <label><span>Minutes</span><input type="number" name="min" min="1" max="720" step="1" required value="${Math.max(1, Math.round(e.min))}" /></label>
        ${hab ? "" : `<label><span>Note</span><input type="text" name="note" maxlength="200" value="${dvEsc(e.note || "")}" placeholder="None" /></label>`}
        <div class="dv-form-btns"><button class="btn dv-cancel" type="button">Cancel</button><button class="btn primary">Save</button></div></form>`
      : `<div class="dv-detail" style="--c:${colorOf(sj)}">
        <div class="dv-d-head"><b>${dvEsc(nameOf(e))}</b><button class="icon-btn dv-d-edit" title="Edit">${icon("edit")}</button><button class="icon-btn dv-d-del" title="Delete">${icon("trash")}</button><button class="icon-btn dv-d-close" title="Close">${icon("close")}</button></div>
        <dl><dt>Time</dt><dd>${clockAt(sel.start)} – ${clockAt(sel.end)}</dd>
        <dt>${hab ? "Habit" : "Focused"}</dt><dd>${fmtMins(e.min)}${e.lap ? " (lap)" : ""}</dd>
        ${sj ? `<dt>Subject</dt><dd><span class="subj" style="--c:${colorOf(sj)}">${dvEsc(sj)}</span></dd>` : ""}
        ${e.leaves ? `<dt>Tab switches</dt><dd>${+e.leaves || 0}</dd>` : ""}
        ${hab ? "" : `<dt>Note</dt><dd class="dv-note">${e.note ? dvEsc(e.note) : '<span class="dv-muted">No note</span>'}</dd>`}</dl></div>`;
    } else if (dvGone) detail = `<div class="dv-detail dv-gone"><span>Deleted ${dvEsc(nameOf(dvGone))}, ${fmtMins(dvGone.min)}</span><button class="btn dv-undo" type="button">Undo</button></div>`;
    $(".sheet-body", dayEl).innerHTML = `
      <div class="dv-sum"><span><b>${fmtMins(total)}</b> focused</span><span><b>${study.length}</b> session${study.length === 1 ? "" : "s"}</span>${habits.length ? `<span><b>${fmtMins(mins(habits))}</b> on habits</span>` : ""}${window.coding.minutes(dvDay) ? `<span><b>${fmtMins(window.coding.minutes(dvDay))}</b> coding</span>` : ""}${todos.length ? `<span><b>${todos.filter((t) => t.done).length}/${todos.length}</b> tasks done</span>` : ""}</div>
      ${detail}
      ${items.length ? "" : `<p class="dv-empty">No focus sessions on this day.</p>`}
      <div class="dv-grid" style="height:${tops[tops.length - 1]}px">${hours.join("")}<div class="dv-lanes">${blocks}</div>${now}</div>`;
    dvAll(".dv-block").forEach((b) => (b.onclick = () => { const k = dvKey(items[+b.dataset.i].e); dvSel = dvSel === k ? null : k; dvEdit = false; dvGone = null; renderDayView(); }));
    const dc = $(".dv-d-close", dayEl); if (dc) dc.onclick = () => { dvSel = null; renderDayView(); };
    const undo = $(".dv-undo", dayEl); if (undo) undo.onclick = () => { const e = dvGone; dvGone = null; restore(e); dvSel = dvKey(e); renderDayView(); };
    if (dvAdd) return bindAdd($(".dv-new", dayEl));
    if (!sel) return;
    const form = $(".dv-form", dayEl);
    if (form) bindSessionForm(form, sel.e, names);
    else {
      $(".dv-d-edit", dayEl).onclick = () => { dvEdit = true; renderDayView(); $(".dv-form [name=min]", dayEl).select(); };
      $(".dv-d-del", dayEl).onclick = () => { dvGone = amend(sel.e, null); dvSel = null; renderDayView(); };
    }
  }
  const plainName = (e, names) => { const n = taskName(e, names); return n === "Untitled" ? "" : n; };
  function bindSessionForm(form, e, names) {
    const done = () => { dvEdit = false; renderDayView(); };
    $(".dv-cancel", form).onclick = done;
    form.onkeydown = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); done(); } };
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const v = (k) => form.elements[k].value.trim(), change = {};
      if (!isHab(e)) {
        const typed = window.subjects.parse(v("task")), sj = window.subjects.parse("#" + v("subject").replace(/^#/, "").replace(/\s+/g, "-")).subject;
        Object.assign(change, { note: v("note"), subject: typed.subject || sj, task: typed.text });
        if (typed.text !== plainName(e, names)) change.todo = ""; // it's about something else now
      }
      const min = Math.max(1, Math.min(720, Math.round(+v("min")) || e.min));
      // it keeps its start, so a timer left running can be cut back to when you really stopped
      if (min !== Math.round(e.min)) { change.min = min; change.t = Math.min(Date.now(), e.t - e.min * 60000 + min * 60000); }
      const saved = amend(e, change);
      if (saved) dvSel = dvKey(saved);
      done();
    };
  }
  // "45 min, math", "1h 30m essay #english", "math 90": how long, and what on
  function readSession(text) {
    const len = [
      [/(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|h)(?![a-z])(?:\s*(?:and\s+)?(\d+)\s*(?:minutes?|mins?|m)(?![a-z])|\s*(\d\d)(?![a-z\d]))?/i, (m) => parseFloat(m[1].replace(",", ".")) * 60 + +(m[2] || m[3] || 0)],
      [/(\d+)\s*(?:minutes?|mins?|m)(?![a-z])/i, (m) => +m[1]],
      [/\bhalf an hour\b/i, () => 30], [/\ban hour( and a half)?\b/i, (m) => (m[1] ? 90 : 60)],
      [/(\d+):(\d\d)(?!\d)/, (m) => +m[1] * 60 + +m[2]],
      [/^\s*(\d+)(?=[\s,]|$)|(?:^|\s)(\d+)\s*$/, (m) => +(m[1] || m[2])],
    ];
    for (const [re, mins] of len) {
      const m = text.match(re); if (!m) continue;
      const min = Math.round(mins(m)); if (min < 1 || min > 720) return null;
      const trim = (t) => t.replace(/^[\s,.;:\u2013-]*((of|on|for|doing)\s+)?|((^|\s)(of|on|for|doing))?[\s,.;:\u2013-]*$/gi, "");
      const rest = [text.slice(0, m.index), text.slice(m.index + m[0].length)].map(trim).filter(Boolean).join(" ");
      const { text: task, subject } = window.subjects.parse(rest), low = task.toLowerCase(), words = low.split(/[^\p{L}\p{N}_-]+/u);
      const todo = low && (window.todoStore?.todos || []).find((t) => t.text.toLowerCase() === low);
      return { min, task, todo: todo ? todo.id : "", subject: subject || todo?.subject || examNamed(task)?.subject || knownSubjects().find((k) => words.includes(k.toLowerCase())) || (/^[\p{L}\p{N}_-]{1,24}$/u.test(low) ? low : "") };
    }
    return null;
  }
  function openAdd() {
    const now = new Date();
    dvAdd = { text: "", end: dvDay === ymd(now) ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : "18:00" };
    dvSel = null; dvEdit = false; dvGone = null; renderDayView(); $(".dv-new [name=what]", dayEl).focus();
  }
  const habitNamed = (name) => name && window.habitList?.(true).find((h) => h.name.trim().toLowerCase() === name.trim().toLowerCase()); // "45 min, workout" is time on that habit
  function bindAdd(form) {
    const what = form.elements.what, end = form.elements.end, done = () => { dvAdd = null; renderDayView(); };
    const endAt = () => { const [h, m] = end.value.split(":").map(Number), d = midnight(dvDay); d.setHours(h, m); return Math.min(Date.now(), +d); };
    const show = () => {
      dvAdd.text = what.value; dvAdd.end = end.value;
      const s = readSession(what.value), t = end.value && endAt(), hab = s && habitNamed(s.task), sj = hab ? "" : s?.subject;
      form.style.setProperty("--c", sj ? window.subjects.color(sj) : "var(--accent)");
      $(".dv-reads", form).textContent = s && t ? [fmtMins(s.min), hab ? "Habit" : sj, `${clockAt(t - s.min * 60000)} \u2013 ${clockAt(t)}`].filter(Boolean).join(" \u00b7 ") : "";
      $(".primary", form).disabled = !s || !t;
    };
    show(); form.oninput = show;
    $(".dv-cancel", form).onclick = done;
    form.onkeydown = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); done(); } };
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const s = readSession(what.value); if (!s || !end.value) return;
      const hab = habitNamed(s.task), e = hab ? { t: endAt(), min: s.min, id: hab.id, name: hab.name } : { t: endAt(), min: s.min, task: s.task, todo: s.todo, leaves: 0, subject: s.subject };
      if (!hab) while (st.log.some((x) => x.t === e.t)) e.t--; // the end time is what identifies a session
      restore(e); done();
      window.toast?.(`${fmtMins(e.min)} added`, { label: "Undo", run: () => { amend(e, null); if (!dayEl.hidden) renderDayView(); else if (isOpen("stats")) renderStats(); } });
    };
  }
  $(".dv-add-btn", dayEl).onclick = openAdd;
  $("#add-session", statsEl).onclick = () => { window.openDayView(); dvBack = true; openAdd(); };
  const shiftDay = (n) => { const [y, m, d] = dvDay.split("-").map(Number); dvDay = ymd(addDays(new Date(y, m - 1, d), n)); dvSel = null; dvEdit = false; dvGone = null; dvAdd = null; renderDayView(); };
  $(".dv-prev", dayEl).onclick = () => shiftDay(-1);
  $(".dv-next", dayEl).onclick = () => shiftDay(1);
  $(".dv-today", dayEl).onclick = () => { dvDay = ymd(new Date()); dvSel = null; dvEdit = false; dvGone = null; dvAdd = null; renderDayView(); };
  document.addEventListener("keydown", (e) => {
    if (dayEl.hidden || e.target.matches("input, textarea")) return;
    if (e.key === "ArrowLeft") shiftDay(-1); else if (e.key === "ArrowRight") shiftDay(1);
  });
  window.openDayView = (day) => {
    dvDay = day || ymd(new Date()); dvSel = null; dvEdit = false; dvGone = null; dvAdd = null; dvBack = false; renderDayView(); hideTip(); open(dayEl);
    // start scrolled to the first session (or to now)
    requestAnimationFrame(() => {
      const sh = $(".sheet", dayEl), first = $(".dv-block", dayEl) || $(".dv-now", dayEl), grid = $(".dv-grid", dayEl);
      if (sh && first && grid) sh.scrollTop = Math.max(0, grid.offsetTop + first.offsetTop - Math.max(140, $(".sheet-head", dayEl).offsetHeight + 60));
    });
  };

  // ---------- Keyboard help ----------
  const KEYS = { // key: [the word on it, what it does]
    " ": ["start or pause", "Start or pause"], 1: ["focus", "Focus"], 2: ["short", "Short break"], 3: ["long", "Long break"],
    q: ["quote", "Next quote"], w: ["widgets", "Widgets"], e: ["time", "Change the time"], r: ["reset", "Reset"], t: ["to-do", "To-do and calendar"], o: ["plan", "Plan tomorrow"],
    s: ["skip", "Skip to the next session"], f: ["full", "Fullscreen"], h: ["stats", "Stats"], j: ["lap", "Lap: log the time so far and jot a note"], l: ["light", "Light or dark"],
    c: ["clock", "Live clock or timer"], m: ["sound", "Background video sound"], ",": ["settings", "Settings"], "?": ["this", "Shortcuts"],
  };
  const helpEl = overlay("help", "Shortcuts");
  helpEl.classList.add("help");
  const keyCap = (k) => { const d = KEYS[k]; return `<kbd class="${d ? "" : "no"}${k === " " ? " wide" : ""}" data-key="${esc(k)}"${d ? ` title="${esc(d[1])}"` : ' aria-hidden="true"'}>${k === " " ? "Space" : esc(k.toUpperCase())}${d ? `<small>${d[0]}</small>` : ""}</kbd>`; };
  $(".sheet-body", helpEl).innerHTML = `<div class="kbd-map">${[["1234567890", 0], ["qwertyuiop", .3], ["asdfghjkl", .6], ["zxcvbnm,?", 1.03], [" ", 2.75]].map(([row, by]) => `<div style="--in:${by}">${[...row].map(keyCap).join("")}</div>`).join("")}</div><p class="kbd-say" aria-live="polite">Point at a key, or press it</p>`;
  const sayKey = (k) => { $(".kbd-say", helpEl).textContent = KEYS[k]?.[1] || "Point at a key, or press it"; };
  helpEl.addEventListener("pointerover", (e) => { const k = e.target.closest("kbd"); sayKey(k?.dataset.key); });
  // while this is open a key shows what it does, and only Escape and ? do something
  document.addEventListener("keydown", (e) => {
    if (helpEl.hidden || e.ctrlKey || e.metaKey || e.altKey || ["Escape", "Tab", "?", "/", "Enter"].includes(e.key)) return;
    const k = e.key.toLowerCase(), cap = [...helpEl.querySelectorAll("kbd:not(.no)")].find((x) => x.dataset.key === k);
    e.preventDefault(); e.stopPropagation(); if (!cap || e.repeat) return;
    cap.classList.add("down"); thock(false); sayKey(k);
    const up = (u) => { if (u.type === "keyup" && u.key.toLowerCase() !== k) return; cap.classList.remove("down"); thock(true); removeEventListener("keyup", up, true); removeEventListener("blur", up); };
    addEventListener("keyup", up, true); addEventListener("blur", up);
  }, true);
  // Easter egg: the key caps press down like a real keyboard, light up in the theme color,
  // and make a soft linear-switch "thock" (made with Web Audio, no files).
  let kctx = null;
  function thock(up) {
    try {
      kctx = kctx || new (window.AudioContext || window.webkitAudioContext)();
      if (kctx.state === "suspended") kctx.resume();
      const t = kctx.currentTime, out = kctx.createGain();
      out.gain.value = up ? 0.10 : 0.18; out.connect(kctx.destination);
      // short filtered noise burst: the plastic bottoming out (down) or the softer top-out (up)
      const len = Math.floor(kctx.sampleRate * 0.05), buf = kctx.createBuffer(1, len, kctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
      const n = kctx.createBufferSource(); n.buffer = buf;
      const bp = kctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = (up ? 3200 : 2100) * (0.94 + Math.random() * 0.12); bp.Q.value = 1.4;
      n.connect(bp).connect(out); n.start(t);
      // low body resonance gives the deeper "thock" of a case and keycap
      const o = kctx.createOscillator(), g = kctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(up ? 420 : 260, t); o.frequency.exponentialRampToValueAtTime(up ? 300 : 150, t + 0.05);
      g.gain.setValueAtTime(up ? 0.25 : 0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + (up ? 0.04 : 0.07));
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.08);
    } catch {}
  }
  helpEl.addEventListener("pointerdown", (e) => {
    const k = e.target.closest("kbd:not(.no)"); if (!k) return;
    e.preventDefault(); k.classList.add("down"); thock(false);
    const up = () => { k.classList.remove("down"); thock(true); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
    addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });

  const toggleHelp = () => (helpEl.hidden ? open(helpEl) : close(helpEl));
  $("#help-btn").onclick = toggleHelp;
  window.addEventListener("toggle-help", toggleHelp);

  // ---------- Daily goal ----------
  // a day can have its own target (set when you plan it); otherwise the daily goal
  const goalFor = (day) => (st.dayGoals && st.dayGoals[day] != null ? st.dayGoals[day] : st.goal) || 0;
  window.dayGoal = {
    get: (day) => goalFor(day),
    planned: (day) => !!(st.dayGoals && st.dayGoals[day] != null),
    set: (day, h) => { st.dayGoals = st.dayGoals || {}; st.dayGoals[day] = Math.max(0, Math.min(16, Math.round(h * 2) / 2)); for (const k of Object.keys(st.dayGoals)) if (k < ymd(addDays(new Date(), -7))) delete st.dayGoals[k]; save(); renderGoal(); },
  };
  // for the page widget: today's minutes, the goal in minutes and the streak
  window.focusToday = () => { const d = dayTotals(), t = ymd(new Date()); return { done: d[t] || 0, goal: Math.round(goalFor(t) * 60), streak: streaks(d).cur }; };
  // what the other page widgets need from the session log
  window.focusData = {
    days: dayTotals,
    coding: codingIn,
    weekStart: () => weekStartOf(),
    goals: () => st.weekGoals.map((g) => ({ name: g.subject || "All focus", color: goalColor(g), ...goalProgress(g) })),
    // what coding adds comes last, marked { coding: true }
    sessions: (from) => withCoding(from).filter((e) => e.min > 0).map((e) => ({ t: e.t, min: e.min, subject: SUBJ(e), ...(e.coding && { coding: true }) })),
    // minutes per subject since a time, most first; "" is time without a subject
    subjects(from) {
      const by = {};
      for (const e of withCoding(from)) { const k = SUBJ(e); by[k] = (by[k] || 0) + e.min; }
      return Object.entries(by).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).map(([name, mins]) => ({ name, mins }));
    },
    // the last session worth picking up: the newest with a note, or simply the newest
    last() {
      const e = [...st.log].reverse().find((s) => s.note) || st.log[st.log.length - 1];
      if (!e) return null;
      const todo = e.todo && window.todoStore.todos.find((t) => t.id === e.todo);
      return { t: e.t, note: e.note || "", todo: todo && !todo.done ? todo.id : "", task: todo ? todo.text : window.subjects.parse(e.task || "").text, raw: e.task || "", subject: (todo && todo.subject) || SUBJ(e), min: e.min };
    },
  };
  function renderGoal() {
    window.dispatchEvent(new Event("focus-stats"));
    const el = $("#goal");
    const goalMin = Math.round(goalFor(ymd(new Date())) * 60);
    const live = window.liveFocus?.(), habit = !!live?.habit && st.goalShow;
    el.classList.toggle("habit", habit);
    if (live?.habit) $("#goal-streak").hidden = true; // renderBadge brings it back
    if (habit) {
      const m = window.habitTime.since(live.habit, +weekStartOf()), name = live.name.charAt(0).toUpperCase() + live.name.slice(1);
      el.hidden = false; el.classList.remove("no-goal");
      $("#goal-text").textContent = m >= 1 ? `${name}, ${fmtMins(m)} this week` : name;
      return;
    }
    const showGoal = goalMin > 0 && st.goalShow;
    el.hidden = !showGoal && $("#goal-streak").hidden;
    el.classList.toggle("no-goal", !showGoal);
    if (!showGoal) return;
    const done = dayTotals()[ymd(new Date())] || 0;
    const frac = Math.min(1, done / goalMin);
    $("#goal-fill").style.strokeDasharray = `${frac * 100} 100`;
    el.classList.toggle("met", frac >= 1);
    $("#goal-text").textContent = frac >= 1 ? `Goal reached \u00b7 ${fmtMins(done)} today` : `${fmtMins(done)} of ${fmtMins(goalMin)} today`;
    const today = ymd(new Date());
    if (frac >= 1 && st.goalHit !== today) {
      st.goalHit = today; save();
      if (done > 0) setTimeout(() => window.toast?.(`Daily goal reached: ${fmtMins(done)} of focus today.`), 1200);
    }
  }
  $("#goal").onclick = toggleStats;
  const gi = $("#goal-h"), gs = $("#goal-show");
  gi.value = st.goal; gs.checked = st.goalShow;
  const setGoal = (v) => { st.goal = Math.max(0, Math.min(16, Math.round((+v || 0) * 2) / 2)); gi.value = st.goal; save(); renderGoal(); };
  gi.onchange = () => setGoal(gi.value);
  document.querySelectorAll("[data-goal]").forEach((b) => (b.onclick = () => setGoal(st.goal + +b.dataset.goal)));
  gs.onchange = () => { st.goalShow = gs.checked; save(); renderGoal(); };

  // ---------- Backup: every focus-timer:* key in one JSON file ----------
  const PREFIX = "focus-timer:";
  const status = (t, cls = "") => { const el = $("#backup-status"); el.textContent = t; el.className = "hint " + cls; el.hidden = !t; };
  $("#backup-export").onclick = () => {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PREFIX) && k !== PREFIX + "sync:v1") data[k] = localStorage.getItem(k); }
    const file = { app: "focus-timer", version: 1, exported: new Date().toISOString(), data };
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: "application/json" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `focus-timer-backup-${ymd(new Date())}.json` });
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    status(`Backup saved (${Object.keys(data).length} sections).`, "ok");
  };
  store.onOtherTab("focus-timer:page-widgets:v1", () => { if (isOpen("stats") && !dragW) renderStats(); });
  store.onOtherTab(KEY, () => {
    st = load();
    if (noteFor) noteFor = st.log.find((e) => e.t === noteFor.t) || noteFor; // a note being typed still lands on its session
    gi.value = st.goal; gs.checked = st.goalShow;
    renderBadge(); renderGoal(); if (isOpen("stats")) renderStats();
    window.dispatchEvent(new Event("exams-changed"));
  });

  let pending = null;
  $("#backup-import").onclick = () => $("#backup-file").click();
  $("#backup-file").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j?.app !== "focus-timer" || typeof j.data !== "object") throw new Error("not ours");
      const entries = Object.entries(j.data).filter(([k, v]) => k.startsWith(PREFIX) && k !== PREFIX + "sync:v1" && typeof v === "string"); // a file never decides where this device syncs to
      if (!entries.length) throw new Error("empty");
      for (const [, v] of entries) if (v.startsWith("{") || v.startsWith("[")) JSON.parse(v);
      pending = entries;
      const when = j.exported ? new Date(j.exported).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "an unknown date";
      $("#backup-msg").textContent = `This backup is from ${when}. Merge adds its sessions, stats, to-dos and saved themes to what's here and keeps this browser's settings. Replace swaps everything here for the backup.`;
      $("#backup-confirm").hidden = false; status("");
    } catch { pending = null; $("#backup-confirm").hidden = true; status("That file isn't a focus timer backup.", "err"); }
  };
  // ---------- Start fresh: erase every focus-timer:* key, after typing "erase" ----------
  {
    const box = $("#erase-confirm"), word = $("#erase-word"), yes = $("#erase-yes");
    const close = () => { box.hidden = true; word.value = ""; yes.disabled = true; };
    $("#erase-start").onclick = () => { box.hidden = false; word.focus(); };
    $("#erase-no").onclick = close;
    word.oninput = () => { yes.disabled = word.value.trim().toLowerCase() !== "erase"; };
    word.onkeydown = (e) => { if (e.key === "Enter" && !yes.disabled) yes.click(); if (e.key === "Escape") { e.stopPropagation(); close(); } };
    yes.onclick = () => {
      if (word.value.trim().toLowerCase() !== "erase") return;
      for (const s of [localStorage, sessionStorage]) Object.keys(s).filter((k) => k.startsWith("focus-timer:")).forEach((k) => s.removeItem(k));
      location.hash = ""; location.reload();
    };
  }
  $("#backup-no").onclick = () => { pending = null; $("#backup-confirm").hidden = true; };
  // Merge: combine two devices. History (sessions, day totals, to-dos, themes, custom quotes) is joined
  // without duplicates; settings and theme stay as they are on this browser.
  function mergeBackup(entries) {
    const inc = Object.fromEntries(entries);
    const parse = (v) => { try { return JSON.parse(v); } catch { return null; } };
    const here = (k) => parse(localStorage.getItem(k));
    const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    const added = { sessions: 0, todos: 0, themes: 0 };

    // sessions: same start time + length + task = same session
    const S = PREFIX + "stats:v1", a = here(S) || {}, b = parse(inc[S] || "null") || {};
    const sig = (e) => `${e.t}|${e.min}|${e.task || ""}`;
    const log = [...(a.log || [])], seen = new Set(log.map(sig));
    for (const e of b.log || []) if (e && e.t && !seen.has(sig(e))) { seen.add(sig(e)); log.push(e); added.sessions++; }
    log.sort((x, y) => x.t - y.t);
    const habitLog = [...(a.habitLog || [])], had = new Set(habitLog.map((e) => e.t));
    for (const e of b.habitLog || []) if (e && e.t && !had.has(e.t)) habitLog.push(e);
    habitLog.sort((x, y) => x.t - y.t);
    if (a.log || b.log) put(S, { ...b, ...a, log, habitLog, abandoned: Math.max(a.abandoned || 0, b.abandoned || 0) });

    // to-dos by id (or same text when both are still open); day totals rebuilt from the joined sessions
    const W = PREFIX + "widgets:v1", wa = here(W), wb = parse(inc[W] || "null");
    if (wa || wb) {
      const A = wa || {}, B = wb || {};
      const todos = (A.todos || []).map((t) => ({ ...t }));
      const byId = new Map(todos.map((t) => [t.id, t]));
      const norm = (s) => (s || "").trim().toLowerCase();
      for (const t of B.todos || []) {
        const m = byId.get(t.id) || todos.find((x) => !x.done && !t.done && norm(x.text) === norm(t.text));
        if (m) { m.done = m.done || t.done; m.sessions = Math.max(m.sessions || 0, t.sessions || 0) || m.sessions; m.mins = Math.max(m.mins || 0, t.mins || 0) || m.mins; m.date = m.date || t.date; m.subject = m.subject || t.subject; }
        else { todos.push({ ...t }); byId.set(t.id, t); added.todos++; }
      }
      const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
      const fromLog = {};
      for (const e of log) fromLog[day(e.t)] = (fromLog[day(e.t)] || 0) + (e.min || 0);
      const focusLog = {};
      for (const d of new Set([...Object.keys(A.focusLog || {}), ...Object.keys(B.focusLog || {}), ...Object.keys(fromLog)]))
        focusLog[d] = Math.max((A.focusLog || {})[d] || 0, (B.focusLog || {})[d] || 0, fromLog[d] || 0);
      put(W, { ...B, ...A, todos, focusLog });
    }

    // saved themes
    const T = PREFIX + "themes:v1", ta = here(T), tb = parse(inc[T] || "null");
    if (Array.isArray(tb)) {
      const lib = Array.isArray(ta) ? [...ta] : [];
      const ids = new Set(lib.map((x) => x.id)), looks = new Set(lib.map((x) => JSON.stringify(x.p)));
      for (const x of tb) if (x && !ids.has(x.id) && !looks.has(JSON.stringify(x.p))) { lib.push(x); added.themes++; }
      put(T, lib);
    }

    // custom quotes: keep both lists, no repeats
    const X = PREFIX + "extras:v1", xa = here(X), xb = parse(inc[X] || "null");
    if (xa && xb && xb.custom) {
      const lines = [...new Set([...(xa.custom || "").split("\n"), ...xb.custom.split("\n")].map((l) => l.trim()).filter(Boolean))];
      put(X, { ...xa, custom: lines.join("\n") });
    }

    // anything this browser doesn't have yet (music, sounds, logo...) comes from the backup; the rest stays
    for (const [k, v] of entries) if (localStorage.getItem(k) == null) localStorage.setItem(k, v);
    return added;
  }
  $("#backup-merge").onclick = () => {
    if (!pending) return;
    const n = mergeBackup(pending);
    sessionStorage.setItem("focus-timer:merged", JSON.stringify(n));
    location.reload();
  };
  try {
    const n = JSON.parse(sessionStorage.getItem("focus-timer:merged") || "null");
    if (n) {
      sessionStorage.removeItem("focus-timer:merged");
      const parts = [`${n.sessions} session${n.sessions === 1 ? "" : "s"}`, `${n.todos} to-do${n.todos === 1 ? "" : "s"}`]; if (n.themes) parts.push(`${n.themes} theme${n.themes === 1 ? "" : "s"}`);
      setTimeout(() => window.toast?.(`Merged: added ${parts.join(", ")}.`), 600);
    }
  } catch {}
  $("#backup-yes").onclick = () => {
    if (!pending) return;
    const old = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PREFIX)) old.push(k); }
    old.forEach((k) => localStorage.removeItem(k));
    for (const [k, v] of pending) localStorage.setItem(k, v);
    location.reload();
  };

  renderBadge(); renderGoal();
  setInterval(() => { renderBadge(); renderGoal(); }, 60000);
})();
