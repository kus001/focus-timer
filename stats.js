/* Stats page, streaks and the keyboard-shortcut help. Saved in localStorage. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = "focus-timer:stats:v1";

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmtMins = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? " " + (m % 60) + "m" : ""}` : `${m}m`; };
  const hourLabel = (h) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let st;
  try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { st = {}; }
  st = { log: [], abandoned: 0, range: 7, ...st };
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));

  // Every finished focus session: end time, minutes, task, linked to-do
  window.addEventListener("focus-complete", (e) => {
    const d = e.detail || {};
    st.log.push({ t: Date.now(), min: d.minutes || 0, task: d.task || "", todo: d.todoId || "", leaves: d.leaves || 0 });
    if (st.log.length > 5000) st.log = st.log.slice(-5000);
    save(); renderBadge(); if (isOpen("stats")) renderStats();
  });
  window.addEventListener("focus-abandoned", () => { st.abandoned++; save(); });

  // Minutes per day. The calendar has kept a per-day total since before this page existed,
  // so it is the source for day totals; the session log adds hours and tasks.
  function dayTotals() {
    const out = {};
    for (const s of st.log) { const k = ymd(new Date(s.t)); out[k] = (out[k] || 0) + s.min; }
    try {
      const fl = JSON.parse(localStorage.getItem("focus-timer:widgets:v1"))?.focusLog || {};
      for (const [k, v] of Object.entries(fl)) out[k] = Math.max(out[k] || 0, v);
    } catch { /* ignore */ }
    return out;
  }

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

  // ---------- Streak badge on the stats button ----------
  function renderBadge() {
    const { cur } = streaks(dayTotals());
    const b = $("#streak-badge");
    b.hidden = cur < 1;
    b.textContent = cur;
    $("#stats-btn").title = cur ? `Stats (H) · ${cur}-day streak` : "Stats (H)";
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
  const isOpen = (k) => { const o = document.getElementById(k === "stats" ? "stats" : "help"); return o && !o.hidden; };
  function open(o) { document.querySelectorAll(".overlay").forEach((x) => (x.hidden = x !== o)); o.hidden = false; }
  function close(o) { o.hidden = true; hideTip(); }
  window.addEventListener("close-overlays", () => document.querySelectorAll(".overlay").forEach(close));

  // ---------- Tooltip ----------
  const tip = document.createElement("div");
  tip.className = "chart-tip"; tip.hidden = true;
  document.body.appendChild(tip);
  function hideTip() { tip.hidden = true; }
  document.addEventListener("pointerover", (e) => {
    const t = e.target.closest?.("[data-tip]");
    if (!t) return hideTip();
    tip.innerHTML = t.dataset.tip;
    tip.hidden = false;
    const r = t.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    tip.style.top = (r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8) + "px";
  });

  // ---------- Stats page ----------
  const statsEl = overlay("stats", "Stats", `<div class="seg" id="stats-range"><button data-r="7">7 days</button><button data-r="30">30 days</button></div>`);
  statsEl.classList.add("stats");
  $("#stats-range", statsEl).onclick = (e) => { const b = e.target.closest("[data-r]"); if (!b) return; st.range = +b.dataset.r; save(); renderStats(); };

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
    const inRange = st.log.filter((s) => s.t >= since.getTime());
    $$("#stats-range button", statsEl).forEach((b) => b.classList.toggle("active", +b.dataset.r === range));

    // daily bars
    const daily = [];
    for (let i = range - 1; i >= 0; i--) { const d = addDays(today, -i); daily.push({ d, m: days[ymd(d)] || 0 }); }
    const dMax = Math.max(30, ...daily.map((x) => x.m));
    const avg = daily.reduce((a, x) => a + x.m, 0) / range;
    const dayName = (d, long) => d.toLocaleDateString(undefined, long ? { weekday: "short", month: "short", day: "numeric" } : range === 7 ? { weekday: "short" } : { day: "numeric" });
    const dailyHtml = daily.map((x, i) => `<div class="col${ymd(x.d) === ymd(today) ? " today" : ""}" data-tip="<b>${fmtMins(x.m)}</b> ${esc(dayName(x.d, true))}">
        <i style="height:${x.m ? Math.max(3, (x.m / dMax) * 100) : 0}%"></i>
        <span>${range === 7 || i % 5 === 4 || i === range - 1 ? esc(dayName(x.d)) : ""}</span></div>`).join("");

    // time of day (start hour of each session, minutes)
    const hours = Array(24).fill(0);
    for (const s of inRange.length ? inRange : st.log) {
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
      const name = (s.todo && names[s.todo]) || s.task || "Untitled";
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

    // streak grid: last 16 weeks, Monday first
    const weeks = 16;
    const gridStart = addDays(weekStart, -(weeks - 1) * 7);
    const maxDay = Math.max(1, ...Object.values(days));
    let cells = "";
    for (let d = new Date(gridStart); d <= addDays(weekStart, 6); d = addDays(d, 1)) {
      const m = days[ymd(d)] || 0;
      const future = d > today;
      const lvl = future ? -1 : m <= 0 ? 0 : m < maxDay * 0.25 ? 1 : m < maxDay * 0.5 ? 2 : m < maxDay * 0.75 ? 3 : 4;
      cells += `<i class="l${lvl}"${future ? "" : ` data-tip="<b>${fmtMins(m)}</b> ${esc(d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }))}"`}></i>`;
    }

    $(".sheet-body", statsEl).innerHTML = `
      <div class="tiles">
        <div class="tile"><span>Today</span><b>${fmtMins(sum(1))}</b></div>
        <div class="tile"><span>This week</span><b>${fmtMins(week)}</b></div>
        <div class="tile"><span>Current streak</span><b>${cur} day${cur === 1 ? "" : "s"}</b><small>${cur && !doneToday ? "Focus today to keep it" : cur ? "Kept today" : "Finish a session to start"}</small></div>
        <div class="tile"><span>Best streak</span><b>${best} day${best === 1 ? "" : "s"}</b></div>
        <div class="tile"><span>All time</span><b>${fmtMins(total)}</b><small>${st.log.length} session${st.log.length === 1 ? "" : "s"}${st.abandoned ? ` · ${st.abandoned} given up` : ""}</small></div>
      </div>
      <section class="card">
        <h3>Focus per day <small>Average ${fmtMins(avg)} a day</small></h3>
        <div class="bars daily r${range}">${dailyHtml}</div>
      </section>
      <div class="two">
        <section class="card">
          <h3>Time of day</h3>
          <p class="lead">${bestLine}</p>
          <div class="bars hours">${hoursHtml}</div>
        </section>
        <section class="card">
          <h3>Streak <small>Last 16 weeks</small></h3>
          <div class="grid-wrap"><div class="wk"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span></span></div><div class="grid">${cells}</div></div>
          <div class="legend"><span>Less</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>More</span></div>
        </section>
      </div>
      <section class="card">
        <h3>By task <small>${range === 7 ? "Last 7 days" : "Last 30 days"}</small></h3>
        <ul class="tasks">${tasksHtml}</ul>
      </section>`;
  }
  function toggleStats() {
    if (!statsEl.hidden) return close(statsEl);
    renderStats(); open(statsEl);
  }
  $("#stats-btn").onclick = toggleStats;
  window.addEventListener("toggle-stats", toggleStats);

  // ---------- Keyboard help ----------
  const KEYS = [
    ["Space", "Start or pause"], ["R", "Reset"], ["S", "Skip to the next session"], ["1 2 3", "Focus, short break, long break"],
    ["F", "Fullscreen"], ["T", "To-do and calendar"], ["H", "Stats"], [",", "Settings"],
    ["Q", "Next quote"], ["P", "Play or pause music"], ["M", "Background video sound"], ["?", "This list"], ["Esc", "Close"],
  ];
  const helpEl = overlay("help", "Keyboard shortcuts");
  helpEl.classList.add("help");
  $(".sheet-body", helpEl).innerHTML = `<ul class="keys">${KEYS.map(([k, d]) => `<li><span>${d}</span><span>${k.split(" ").map((x) => `<kbd>${esc(x)}</kbd>`).join("")}</span></li>`).join("")}</ul>
    <p class="hint">Shortcuts are off while you type in a text box. With strict mode on, reset, skip and mode keys wait until the focus session ends.</p>`;
  const toggleHelp = () => (helpEl.hidden ? open(helpEl) : close(helpEl));
  $("#help-btn").onclick = toggleHelp;
  window.addEventListener("toggle-help", toggleHelp);

  renderBadge();
  setInterval(renderBadge, 60000);
})();
