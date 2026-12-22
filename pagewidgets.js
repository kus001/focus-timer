// Widgets on the main page: a tray to pick from, and spots beside the timer they snap to.
// In small windows there is no room beside the timer, so they stack under it instead. Phones show only the timer.
(() => {
  const KEY = "focus-timer:page-widgets:v1";
  const WIDTH = 232, GAP = 28, GAP_MIN = 6, MAX_ROWS = 5;
  // Columns, left to right: l and r along the window's edges, m and n right beside the timer (wide windows only)
  const SPOTS = ["m2", "n2", "l1", "r1", "l3", "r3", "l2", "r2", "m1", "n1", "m3", "n3"]; // order a tapped widget tries them in: spread out first
  const MAX = 6, NEXT = { l: "m", m: "l", n: "r", r: "n" }, sideOf = (spot) => ("lm".includes(spot[0]) ? "l" : "r"), beside = (side) => (side === "l" ? "m2" : "n2");
  const root = document.documentElement, body = document.body;
  const $ = (s, el = document) => el.querySelector(s);
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const fmtMins = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`; };
  const dayName = (d, opts) => d.toLocaleDateString(undefined, opts);
  const shortDate = (s) => dayName(parseYmd(s), { month: "short", day: "numeric" });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, onclick) => { const b = node("button", cls, text); b.type = "button"; b.onclick = onclick; return b; };
  const fire = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  const openStats = () => fire("toggle-stats");

  let st;
  try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { st = {}; }
  // on: widget id -> spot. data: what a widget remembers. Kinds you can have several of use ids like "countdown-x1"
  st = { on: {}, data: {}, ...st };
  if (st.count) { st.data.countdown = st.count; delete st.count; }
  if (!st.near) { st.near = 1; if (/[lr]2/.test(st.on.quote)) st.on.quote = beside(st.on.quote[0]); } // the quote has always sat beside the clock there
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  if (st.near < 2) { // v137 packed everything against the timer: spread it out once
    st.near = 2; const used = Object.values(st.on);
    for (const [id, s] of Object.entries(st.on)) { const to = NEXT[s[0]] + s[1]; if (/[mn][13]/.test(s) && !used.includes(to)) st.on[id] = to; }
    save();
  }
  const kindOf = (id) => id.split("-")[0];
  const dataOf = (id) => (st.data[id] = st.data[id] || {});

  const els = {};            // id -> element on the page
  const rowsOf = {};         // id -> how many list rows it shows now
  const editing = new Set(); // countdowns whose name and date are being typed
  let addingHabit = false;
  let drag = null;
  const strict = () => body.classList.contains("strict");
  const phone = matchMedia("(max-width: 600px), (max-height: 500px) and (pointer: coarse)"); // same as "Phones: just the timer" in style.css

  // ---------- Pieces the widgets share ----------
  const header = (box, text, ...right) => { const h = node("div", "pw-h"); h.append(node("span", "", text), ...right); box.append(h); return h; };
  const bar = (pct, color) => { const b = node("div", "pw-bar"), i = node("i"); i.style.width = Math.min(100, pct) + "%"; if (color) i.style.background = color; b.append(i); return b; };
  const dot = (color) => { const d = node("i", "pw-dot"); d.style.background = color; return d; };
  const more = (n, open) => btn("pw-link", `${n} more`, open);
  const setTask = (todoId, text) => { if (todoId) window.todoStore.link(todoId); else fire("link-todo", { id: "", text }); window.toast?.("Set as your task"); };
  function openTodos() {
    if (!body.classList.contains("dock-open")) fire("toggle-dock");
    setTimeout(() => $("#todo-new")?.focus(), 350);
  }
  const subjectColor = (name) => (name ? window.subjects.color(name) : "color-mix(in srgb, var(--text) 35%, transparent)");

  // ---------- The widgets ----------
  // face(box, ctx) draws one. ctx: { id, data, rows, preview }. count(data) is set on lists that can show fewer rows.
  const KINDS = {
    focus: {
      name: "Today's focus", title: "Open stats", click: openStats,
      face(box) {
        const { done, goal, streak } = window.focusToday();
        header(box, "Today");
        box.append(node("div", "pw-big", fmtMins(done)));
        if (goal) box.append(bar((done / goal) * 100));
        const sub = [goal && (done >= goal ? "Goal reached" : `of ${fmtMins(goal)}`), streak > 1 && `${streak} days in a row`].filter(Boolean).join(" \u00b7 ");
        if (sub) box.append(node("div", "pw-sub", sub));
      },
    },
    todos: {
      name: "Next to-dos",
      count: () => window.todoStore.todos.filter((t) => !t.done).length,
      face(box, { rows }) {
        const today = ymd(new Date());
        const open = window.todoStore.todos.filter((t) => !t.done);
        // overdue and dated ones first, soonest on top; the rest keep their order
        const next = [...open.filter((t) => t.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), ...open.filter((t) => !t.date)];
        header(box, "Next up");
        if (!next.length) { box.append(node("div", "pw-sub", "Nothing on your list"), btn("pw-link", "Add a to-do", openTodos)); return; }
        const ul = node("ul", "pw-list");
        for (const t of next.slice(0, rows)) {
          const li = node("li");
          const tick = btn("pw-tick", null, () => { li.classList.add("done"); setTimeout(() => window.todoStore.toggle(t.id), 450); });
          tick.setAttribute("aria-label", `Done: ${t.text}`);
          if (t.subject) tick.style.color = subjectColor(t.subject);
          const text = btn("pw-text", t.text, () => setTask(t.id)); text.title = "Work on this";
          li.append(tick, text);
          if (t.date) li.append(node("small", t.date < today ? "late" : "", t.date === today ? "Today" : shortDate(t.date)));
          ul.append(li);
        }
        box.append(ul);
        if (next.length > rows) box.append(more(next.length - rows, openTodos));
      },
    },
    countdown: {
      name: "Countdown", multi: true, title: "Change the name or date",
      click(id) { if (!editing.has(id) && dataOf(id).date) { editing.add(id); redraw(id); $("input", els[id]).focus(); } },
      face(box, { id, data, preview }) {
        if (!preview && (editing.has(id) || !data.date)) return countForm(box, id, data);
        if (!data.date) { header(box, "Finals"); box.append(node("div", "pw-big", "24 days")); return; }
        const days = Math.round((parseYmd(data.date) - parseYmd(ymd(new Date()))) / 864e5), n = Math.abs(days);
        header(box, data.name || "Countdown");
        box.append(node("div", "pw-big", days === 0 ? "Today" : `${n} day${n > 1 ? "s" : ""}${days < 0 ? " ago" : ""}`));
        box.append(node("div", "pw-sub", dayName(parseYmd(data.date), { weekday: "short", month: "short", day: "numeric" })));
      },
    },
    quote: {
      name: "Quotes", click: () => window.quoteBox.tap(),
      face(box, { preview }) {
        if (preview) box.append(node("div", "pw-quote", $("#quote-text").textContent.trim() || "Little by little, one travels far."));
        else box.append(window.quoteBox.el);
      },
    },
    note: {
      name: "Sticky note",
      face(box, { data, preview }) {
        header(box, "Note");
        if (preview) { box.append(node("div", "pw-pre", data.text || "Office hours moved to Thursday, room 204")); return; }
        const t = node("textarea", "pw-note"); t.value = data.text || ""; t.placeholder = "Write anything"; t.rows = 1; t.setAttribute("aria-label", "Sticky note");
        t.oninput = () => { data.text = t.value; save(); const h = t.offsetHeight; grow(t); if (t.offsetHeight !== h) layout(); };
        t.onblur = () => renderTray();
        t.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); t.blur(); } };
        box.append(t);
      },
    },
    habits: {
      name: "Daily habits",
      face(box, { id, data, rows, preview }) {
        const sample = preview && !data.items?.length;
        const items = sample ? [{ id: "a", text: "Gym" }, { id: "b", text: "Read 10 pages" }, { id: "c", text: "Sleep by 11" }] : data.items || [];
        const today = ymd(new Date()), done = sample ? ["a"] : data.done?.[today] || [];
        const h = header(box, "Habits");
        if (items.length) h.append(node("small", "", `${items.filter((i) => done.includes(i.id)).length} of ${items.length}`));
        const ul = node("ul", "pw-list");
        for (const it of items.slice(0, rows)) {
          const on = done.includes(it.id), li = node("li", on ? "done" : "");
          const flip = () => {
            data.done = data.done || {};
            data.done[today] = on ? done.filter((x) => x !== it.id) : [...done, it.id];
            const old = ymd(addDays(new Date(), -60)); for (const k of Object.keys(data.done)) if (k < old) delete data.done[k];
            save(); redraw(id); renderTray();
          };
          const tick = btn("pw-tick", null, flip); tick.setAttribute("role", "checkbox"); tick.setAttribute("aria-checked", on); tick.setAttribute("aria-label", it.text);
          li.append(tick, btn("pw-text", it.text, flip));
          const run = habitRun(data, it.id);
          if (run > 1) li.append(node("small", "pw-run", `${run} days`));
          const x = btn("pw-del", null, () => { data.items = data.items.filter((i) => i.id !== it.id); save(); redraw(id); renderTray(); });
          x.innerHTML = window.icon("close"); x.title = "Remove"; x.setAttribute("aria-label", `Remove ${it.text}`);
          li.append(x); ul.append(li);
        }
        box.append(ul);
        if (preview) return;
        if (addingHabit) {
          const f = node("form", "pw-form"), i = node("input"); i.type = "text"; i.maxLength = 40; i.placeholder = "Read 10 pages"; i.setAttribute("aria-label", "New habit");
          f.append(i);
          const take = () => { const text = i.value.trim(); i.onblur = null; if (text) { (data.items = data.items || []).push({ id: uid(), text }); save(); } return text; };
          f.onsubmit = (e) => { e.preventDefault(); addingHabit = !!take() && data.items.length < MAX_ROWS; redraw(id); if (addingHabit) $("input", els[id]).focus(); };
          i.onblur = () => { take(); addingHabit = false; setTimeout(() => { redraw(id); renderTray(); }, 0); };
          i.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); i.onblur = null; addingHabit = false; redraw(id); } };
          box.append(f);
        } else if (items.length < MAX_ROWS) box.append(btn("pw-link" + (items.length ? " pw-quiet" : ""), "Add a habit", () => { addingHabit = true; redraw(id); $("input", els[id]).focus(); }));
      },
    },
    goals: {
      name: "Weekly goals", title: "Open stats", click: openStats,
      count: () => window.focusData.goals().length,
      face(box, { rows, preview }) {
        let list = window.focusData.goals();
        if (preview && !list.length) list = [{ name: "math", mins: 250, target: 360 }, { name: "english", mins: 90, target: 180 }].map((g) => ({ ...g, color: subjectColor(g.name), pct: (g.mins / g.target) * 100 }));
        header(box, "This week");
        if (!list.length) { box.append(node("div", "pw-sub", "No weekly goals yet"), btn("pw-link", "Set one in Stats", (e) => { e.stopPropagation(); openStats(); })); return; }
        for (const g of list.slice(0, rows)) {
          const r = node("div", "pw-goal"), top = node("div", "pw-line");
          top.append(node("span", "", g.name), node("small", "", g.mins >= g.target ? "Done" : `${fmtMins(g.mins)} of ${fmtMins(g.target)}`));
          r.append(top, bar(g.pct, g.color)); box.append(r);
        }
        if (list.length > rows) box.append(more(list.length - rows, (e) => { e.stopPropagation(); openStats(); }));
      },
    },
    subjects: {
      name: "Time by subject",
      face(box, { id, data, preview }) {
        const week = data.range === "week", now = new Date();
        let list = window.focusData.subjects((week ? window.focusData.weekStart() : addDays(now, 0)).getTime());
        if (preview && !list.length) list = [{ name: "math", mins: 80 }, { name: "english", mins: 45 }, { name: "chem", mins: 25 }];
        const h = header(box, "Subjects", node("small", "pw-when", week ? "this week" : "today"));
        const seg = node("span", "pw-seg");
        for (const [v, label] of [["day", "Today"], ["week", "Week"]]) {
          const b = btn("", label, () => { data.range = v; save(); redraw(id); renderTray(); }); b.setAttribute("aria-pressed", (v === "week") === week); seg.append(b);
        }
        h.append(seg);
        if (!list.length) { box.append(node("div", "pw-sub", week ? "Nothing yet this week" : "Nothing yet today")); return; }
        if (list.length > 4) list = [...list.slice(0, 3), { name: "other", rest: true, mins: list.slice(3).reduce((a, s) => a + s.mins, 0) }];
        const split = node("div", "pw-split"), color = (s) => (s.rest ? subjectColor("") : subjectColor(s.name));
        for (const s of list) { const i = node("i"); i.style.flexGrow = s.mins; i.style.background = color(s); split.append(i); }
        box.append(split);
        for (const s of list) { const r = node("div", "pw-line pw-subj"); r.append(dot(color(s)), node("span", "", s.name || "no subject"), node("small", "", fmtMins(s.mins))); box.append(r); }
      },
    },
    graph: {
      name: "Focus graph", multi: true,
      face(box, { id, data, preview }) { drawGraph(box, id, data, preview); },
    },
    sessions: {
      name: "Session switch",
      face(box) {
        const now = window.sessionLengths || "25,5,15", [f, s, l] = now.split(",");
        const all = [...new Set([...document.querySelectorAll("[data-dur]")].map((b) => b.dataset.dur))].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
        header(box, "Session");
        const row = node("div", "pw-chips");
        for (const d of all) {
          const b = btn("", parseInt(d, 10), () => $(`[data-dur="${d}"]`).click());
          b.setAttribute("aria-pressed", d === now); b.setAttribute("aria-label", `${parseInt(d, 10)} minutes`); row.append(b);
        }
        box.append(row, node("div", "pw-sub", `${all.includes(now) ? "" : `${f} min now, `}${s} min break, ${l} long`));
      },
    },
    pickup: {
      name: "Where you left off",
      face(box, { preview }) {
        const e = window.focusData.last() || (preview ? { t: Date.now() - 864e5, note: "Stopped at question 6, check the sign", task: "Problem set 4" } : null);
        header(box, "Where you left off");
        if (!e) { box.append(node("div", "pw-sub", "Leave a note after a session and it shows up here")); return; }
        box.append(node("div", "pw-pre", e.note || e.task || "A focus session"));
        const ago = Math.round((parseYmd(ymd(new Date())) - parseYmd(ymd(new Date(e.t)))) / 864e5);
        const when = ago === 0 ? "today" : ago === 1 ? "yesterday" : dayName(new Date(e.t), { month: "short", day: "numeric" });
        box.append(node("div", "pw-sub", [e.note && e.task, when].filter(Boolean).join(", ")));
        if (e.task && !preview) box.append(btn("pw-link", "Continue", () => setTask(e.todo, e.raw)));
      },
    },
  };
  const BASIC = ["focus", "todos", "countdown"], ALL = Object.keys(KINDS);
  for (const id of Object.keys(st.on)) if (!KINDS[kindOf(id)]) delete st.on[id];

  function countForm(box, id, data) {
    const form = node("form", "pw-form"), name = node("input"), date = node("input"), ok = node("button", "", "Done");
    name.type = "text"; name.placeholder = "What's coming up?"; name.maxLength = 40; name.value = data.name || ""; name.setAttribute("aria-label", "Name");
    date.type = "date"; date.required = true; date.value = data.date || ""; date.setAttribute("aria-label", "Date");
    const row = node("div", "pw-row"); row.append(date, ok); form.append(name, row);
    form.onsubmit = (e) => { e.preventDefault(); data.name = name.value.trim(); data.date = date.value; editing.delete(id); save(); redraw(id); renderTray(); };
    form.onkeydown = (e) => { if (e.key === "Escape" && data.date) { e.stopPropagation(); editing.delete(id); redraw(id); } };
    box.append(form);
  }
  // days in a row a habit was done, still alive if today isn't ticked yet
  function habitRun(data, id) {
    const has = (n) => (data.done?.[ymd(addDays(new Date(), -n))] || []).includes(id);
    let n = has(0) ? 0 : 1, run = 0;
    while (has(n)) { run++; n++; }
    return run;
  }
  function grow(t) { t.style.height = "auto"; t.style.height = Math.min(200, t.scrollHeight) + "px"; }

  // ---------- Graph: one widget, four ways to look at the same minutes ----------
  const STYLES = { bars: ["chart", "Bars"], line: ["trend", "Line"], heat: ["heat", "Heatmap"], rings: ["ring", "Goal rings"] };
  function drawGraph(box, id, data, preview) {
    const style = STYLES[data.style] ? data.style : "bars", today = addDays(new Date(), 0);
    let days = window.focusData.days();
    if (preview && !Object.values(days).some(Boolean)) days = Object.fromEntries([70, 110, 45, 95, 130, 60, 100, 80, 40, 120, 90, 50, 75, 105].map((m, i) => [ymd(addDays(today, -i)), m]));
    const mon = window.focusData.weekStart();
    const from = { bars: mon, rings: mon, line: addDays(today, -13), heat: addDays(mon, -77) }[style], len = { bars: 7, rings: 7, line: 14, heat: 84 }[style];
    const list = Array.from({ length: len }, (_, i) => { const d = addDays(from, i); return { d, key: ymd(d), min: days[ymd(d)] || 0, now: +d === +today, later: d > today }; });
    const h = header(box, { bars: "This week", rings: "Daily goal", line: "Last 14 days", heat: "Last 12 weeks" }[style]);
    const pick = node("span", "pw-styles");
    for (const [key, [icon, label]] of Object.entries(STYLES)) {
      const b = btn("", null, () => { data.style = key; save(); redraw(id); renderTray(); });
      b.innerHTML = window.icon(icon); b.title = label; b.setAttribute("aria-label", label); b.setAttribute("aria-pressed", key === style); pick.append(b);
    }
    h.append(pick);
    const max = Math.max(30, ...list.map((x) => x.min)), plot = node("div", "pw-plot pw-" + (style === "line" ? "trend" : style));
    const letter = (d) => dayName(d, { weekday: "narrow" });
    const cell = (x, ...inner) => { const c = node("span", x.now ? "now" : ""); c.append(...inner); c.dataset.i = list.indexOf(x); return c; };
    if (style === "bars") for (const x of list) { const i = node("i"); i.style.height = x.min ? Math.max(5, (x.min / max) * 100) + "%" : "2px"; const t = node("b"); t.append(i); plot.append(cell(x, t, node("em", "", letter(x.d)))); }
    if (style === "rings") {
      for (const x of list) {
        const goal = (window.dayGoal.get(x.key) || 0) * 60 || 60, pct = Math.min(1, x.min / goal) * 100;
        const s = node("b"); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" pathLength="100"/>${pct ? `<circle class="v" cx="12" cy="12" r="9.5" pathLength="100" stroke-dasharray="${pct} 100"/>` : ""}</svg>`;
        plot.append(cell(x, s, node("em", "", letter(x.d))));
      }
    }
    if (style === "heat") for (const x of list) { const c = cell(x); c.dataset.l = x.later ? "x" : !x.min ? 0 : x.min < max * .25 ? 1 : x.min < max * .5 ? 2 : x.min < max * .75 ? 3 : 4; plot.append(c); }
    if (style === "line") {
      const W = 204, H = 66, X = (i) => 3 + (i * (W - 6)) / (len - 1), Y = (m) => H - 4 - (m / max) * (H - 10);
      let p = `M${X(0)} ${Y(list[0].min)}`;
      for (let i = 1; i < len; i++) { const c = (X(i - 1) + X(i)) / 2; p += ` C${c} ${Y(list[i - 1].min)} ${c} ${Y(list[i].min)} ${X(i)} ${Y(list[i].min)}`; }
      const s = node("div", "pw-svg"); s.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="a" d="${p} L${X(len - 1)} ${H} L${X(0)} ${H}Z"/><path class="l" d="${p}"/><circle r="4" cx="${X(len - 1)}" cy="${Y(list[len - 1].min)}"/></svg>`;
      const hit = node("div", "pw-hits"); for (const x of list) hit.append(cell(x));
      plot.append(s, hit);
    }
    const sum = list.reduce((a, x) => a + x.min, 0), rest = sum ? `${fmtMins(sum)} in total` : "No focus logged yet", sub = node("div", "pw-sub", rest);
    plot.setAttribute("role", "img"); plot.setAttribute("aria-label", `${h.textContent}: ${rest}`);
    // point at a day to read its number
    plot.onpointermove = (e) => {
      const x = list[e.target.closest("[data-i]")?.dataset.i]; if (!x) return;
      sub.textContent = `${dayName(x.d, { weekday: "short", month: "short", day: "numeric" })}: ${fmtMins(x.min)}`;
      const dot = $("circle", plot); if (style === "line" && dot) { const i = list.indexOf(x); dot.setAttribute("cx", 3 + (i * 198) / (len - 1)); dot.setAttribute("cy", 62 - (x.min / max) * 56); }
    };
    plot.onpointerleave = () => { sub.textContent = rest; const dot = $("circle", plot); if (style === "line" && dot) { dot.setAttribute("cx", 201); dot.setAttribute("cy", 62 - (list[len - 1].min / max) * 56); } };
    box.append(plot, sub);
  }

  // ---------- On the page ----------
  const stack = node("div", "pw-stack");
  $(".app").append(stack);
  const nameOf = (id) => KINDS[kindOf(id)].name;

  function build(id) {
    const kind = KINDS[kindOf(id)], el = node("div", "pw");
    el.dataset.w = kindOf(id);
    el.setAttribute("role", "group"); el.setAttribute("aria-label", nameOf(id));
    const face = node("div", "pw-face"), x = btn("pw-x", null, () => remove(id));
    x.innerHTML = window.icon("close"); x.title = "Remove"; x.setAttribute("aria-label", `Remove ${nameOf(id)}`);
    if (kind.click) {
      face.onclick = (e) => { if (!e.target.closest("form, button")) kind.click(id); };
      if (kind.title) { face.tabIndex = 0; face.onkeydown = (e) => { if (e.key === "Enter" && e.target === face) kind.click(id); }; }
    }
    el.append(face, x);
    el.addEventListener("pointerdown", (e) => startDrag(e, id, false));
    return el;
  }
  const typingIn = (el) => el.contains(document.activeElement) && document.activeElement.matches("input, textarea");
  function render(id, rows = rowsOf[id] || MAX_ROWS) {
    const el = els[id], kind = KINDS[kindOf(id)]; if (!el) return;
    rowsOf[id] = rows;
    const face = $(".pw-face", el);
    if (kindOf(id) === "quote" && face.firstChild) return;
    face.replaceChildren();
    face.title = kind.title && !(kindOf(id) === "countdown" && (editing.has(id) || !dataOf(id).date)) ? kind.title : "";
    kind.face(face, { id, data: dataOf(id), rows, preview: false });
    const note = $(".pw-note", face); if (note && el.isConnected) grow(note);
  }
  const redraw = (id) => { render(id); layout(); };
  function refresh() {
    for (const id of Object.keys(els)) if (!typingIn(els[id])) render(id);
    renderTray();
    layout();
  }
  // the quote's own element lives in the page while its widget is off
  function discard(id, el) { if (kindOf(id) === "quote") $(".app").insertBefore(window.quoteBox.el, stack); el.remove(); }

  // ---------- Spots ----------
  const zoom = () => parseFloat(getComputedStyle(root).getPropertyValue("--ui")) || 1;
  const zoomOf = (id) => (kindOf(id) === "quote" ? 1 : zoom()); // the quote scales its text instead
  const edge = () => Math.max(20, Math.min(64, innerWidth * .04));
  const dockRight = () => { const d = $("#dock"); return body.classList.contains("dock-open") && innerWidth >= 1000 ? (d.offsetLeft + d.offsetWidth) * zoom() : 0; };
  function isStacked(z) {
    return innerHeight <= 560 || (innerWidth - (z.r - z.l)) / 2 < WIDTH * zoom() + edge();
  }
  // Three spots to a column, left out when the timer or the to-do dock needs the room
  function spots(z) {
    const w = WIDTH * zoom(), lo = $(".topbar").getBoundingClientRect().bottom + 4, area = innerHeight - 24 - lo;
    const rows = area >= 480 * zoom() ? [1, 2, 3] : [1, 3], rowH = area / rows.length, out = {};
    const dock = dockRight(), left = Math.max(dock && dock + 18, edge()), right = innerWidth - edge() - w;
    const column = (side, x) => {
      rows.forEach((r, i) => { out[side + r] = { x, y: lo + rowH * (i + .5) - 62 * zoom(), w, end: lo + rowH * (i + 1), lo, hi: lo + area }; }); // tops line up across the two columns
      if (rows.length < 3) out[side + 2] = { ...out[side + 1], y: lo + area / 2, quoteOnly: true };
    };
    // room for two columns on a side: one a little away from the timer, one further out. Otherwise one, never too far off
    const k = zoom(), air = 52 * k, wide = 110 * k, near = z.l - air - w, far = z.r + air;
    const two = near >= left + w + air, twoR = far + w + air <= right;
    if (left + w <= z.l) column("l", Math.max(left, two ? near - wide - w : z.l - 180 * k - w));
    if (right >= z.r) column("r", Math.min(right, twoR ? far + w + wide : z.r + 180 * k));
    if (two) column("m", near);
    if (twoR) column("n", far);
    return out;
  }
  const usable = (free, id, k) => free[k] && (!free[k].quoteOnly || kindOf(id) === "quote");
  function assign(free) {
    const at = {}, taken = new Set(), ids = Object.keys(st.on);
    for (const id of ids) { const s = st.on[id]; if (usable(free, id, s) && !taken.has(s)) { at[id] = s; taken.add(s); } }
    // no such spot in this window: the column next to it, then the same side, then anywhere
    for (const id of ids) if (!at[id]) {
      const was = st.on[id], order = [NEXT[was[0]] + was[1], ...SPOTS.filter((k) => sideOf(k) === sideOf(was)), ...SPOTS];
      const s = order.find((k) => usable(free, id, k) && !taken.has(k)); if (s) { at[id] = s; taken.add(s); }
    }
    return at;
  }
  // The quote wraps to its own width: level with the clock in the middle spot beside it, along the column's edge in the others
  function quoteBeside(side, maxH, free = {}) {
    const c = $("#clock").getBoundingClientRect(), z = window.layout.timerZone(), dock = dockRight();
    const gap = side === "l" ? c.left - dock : innerWidth - c.right;
    if (gap < 220) return null;
    const outer = free[beside(side)] && free[side + 2]; // leave the column behind it alone
    const off = Math.min(72, Math.max(32, gap * .12)), room = side === "l" ? z.l - (outer ? outer.x + outer.w : dock + 8) : (outer ? outer.x : innerWidth - 8) - z.r;
    if (room < 150) return null;
    const [w, h] = window.quoteBox.fit(Math.min(gap - 48, room), maxH);
    return { x: side === "l" ? Math.max(dock + 8, Math.min(c.left - off - w, z.l - w)) : Math.min(innerWidth - 8 - w, Math.max(c.right + off, z.r)), y: c.top + c.height / 2 - h / 2, w, h };
  }
  function quoteBelow() {
    const c = $("#clock").getBoundingClientRect(), z = window.layout.timerZone(), space = innerHeight - z.b - 10;
    const [w, h] = window.quoteBox.fit(innerWidth - 32, space);
    return h <= space ? { x: c.left + c.width / 2 - w / 2, y: z.b + 2, w, h } : null;
  }
  function quoteAt(key, s, free, maxH = s.hi - s.lo) {
    const side = sideOf(key), inner = key[0] === "m" || key[0] === "n", split = !!free[beside(side)];
    const p = key[1] === "2" && (inner || !split) && quoteBeside(side, maxH, free);
    if (p) return p;
    const z = window.layout.timerZone(), [w, h] = window.quoteBox.fit(split ? s.w : side === "l" ? z.l - s.x : s.x + s.w - z.r, maxH);
    return { x: (side === "l") !== inner ? s.x : s.x + s.w - w, y: s.y, w, h };
  }

  // One column, top to bottom. Lists give up rows first when it gets tight; whatever still doesn't fit waits off the page.
  function placeColumn(ids, at, free) {
    ids.sort((a, b) => (at[a] < at[b] ? -1 : 1));
    if (!ids.length) return;
    const { lo, hi } = free[at[ids[0]]], room = hi - lo, k = zoom();
    const height = (id) => els[id].offsetHeight * zoomOf(id);
    const lists = ids.filter((id) => KINDS[kindOf(id)].count && !typingIn(els[id]));
    const show = (id, n) => { if (n && n !== rowsOf[id]) render(id, n); };
    const most = ids.length > 2 ? 3 : MAX_ROWS; // three in a column: keep each one short
    for (const id of lists) show(id, Math.min(most, Math.max(1, KINDS[kindOf(id)].count(dataOf(id)))));
    const quote = ids.find((id) => kindOf(id) === "quote"), rest = ids.filter((id) => id !== quote);
    // tight column: close the gaps a little, then shorten lists, then close the gaps all the way
    let gap = GAP * k;
    const used = () => rest.reduce((a, id) => a + height(id) + gap, 0) + (quote ? 90 : 0) - (quote ? 0 : gap);
    while (used() > room) {
      if (gap > 14 * k) { gap -= 2 * k; continue; }
      const long = lists.filter((id) => rowsOf[id] > 2).sort((a, b) => rowsOf[b] - rowsOf[a])[0];
      if (long) show(long, rowsOf[long] - 1); else if (gap > GAP_MIN * k) gap -= 2 * k; else break;
    }
    const items = ids.map((id) => {
      const s = free[at[id]];
      return id === quote ? { id, ...quoteAt(at[id], s, free, room - used() + 90) } : { id, x: s.x, y: Math.min(s.y, Math.max(s.lo, s.end - height(id))), h: height(id) };
    });
    let total = items.reduce((a, i) => a + i.h + gap, -gap);
    while (total > room && items.length > 1) { const out = items.pop(); els[out.id].classList.add("nofit"); total -= out.h + gap; }
    items.forEach((it, i) => { it.y = Math.max(it.y, i ? items[i - 1].y + items[i - 1].h + gap : lo); });
    for (let i = items.length - 1, floor = hi; i >= 0; i--) { items[i].y = Math.min(items[i].y, floor - items[i].h); floor = items[i].y - gap; }
    for (const it of items) put(it.id, it);
  }
  function put(id, p) { const el = els[id], k = zoomOf(id); el.style.left = p.x / k + "px"; el.style.top = p.y / k + "px"; }

  function layout(glide) {
    if (drag?.moved) return;
    if (phone.matches || strict()) { body.classList.remove("pw-stacked", "pw-has-focus"); return; }
    const ids = Object.keys(st.on), z = window.layout.timerZone();
    if (!z) return;
    const stacked = ids.some((id) => kindOf(id) !== "quote") && isStacked(z);
    const before = {};
    for (const id of ids) if (els[id]?.isConnected) before[id] = els[id].getBoundingClientRect();
    body.classList.toggle("pw-stacked", stacked);
    const free = stacked ? {} : spots(z), at = assign(free), home = stacked ? stack : body;
    for (const id of ids) {
      const fresh = !els[id];
      if (fresh) els[id] = build(id);
      if (els[id].parentNode !== home) home.append(els[id]);
      if (fresh) render(id);
      els[id].classList.toggle("nofit", !stacked && !at[id]);
    }
    if (stacked) {
      for (const id of ids) {
        els[id].style.left = els[id].style.top = "";
        if (kindOf(id) === "quote") window.quoteBox.fit(Math.min(560, innerWidth - 64), 400);
        else if (!typingIn(els[id]) && rowsOf[id] !== MAX_ROWS) render(id, MAX_ROWS);
      }
    } else {
      for (const col of "lmnr") placeColumn(ids.filter((id) => at[id]?.[0] === col), at, free);
      if (st.on.quote && !at.quote) { // no columns in this window: beside the clock if it can, else under the timer
        const max = innerHeight - 120, side = sideOf(st.on.quote), p = quoteBeside(side, max) || quoteBeside(side === "l" ? "r" : "l", max) || quoteBelow();
        els.quote.classList.toggle("nofit", !p);
        if (p) put("quote", p);
      }
    }
    if (glide) for (const id of ids) {
      if (!before[id]) continue;
      const k = zoomOf(id), now = els[id].getBoundingClientRect(), dx = (before[id].left - now.left) / k, dy = (before[id].top - now.top) / k;
      if (Math.abs(dx) + Math.abs(dy) > 2) els[id].animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    // the widget says the same thing as the line under the timer, so only one of them shows
    body.classList.toggle("pw-has-focus", !!els.focus && !els.focus.classList.contains("nofit"));
  }

  const isFull = () => {
    if (Object.keys(st.on).length < MAX) return false;
    window.toast?.("The page is full. Remove a widget first."); return true;
  };
  // a second countdown or graph gets an id of its own
  const newId = (kind) => (st.on[kind] && KINDS[kind].multi ? `${kind}-${uid()}` : kind);
  const freeSpot = (id, prefer = []) => { const free = spots(window.layout.timerZone()), taken = [...Object.values(st.on), ...Object.values(assign(free))], open = [...prefer, ...(free.m2 || free.n2 ? [] : ["l2", "r2"]), ...SPOTS].filter((k) => !taken.includes(k)); return open.find((k) => usable(free, id, k)) || open[0]; };

  function add(kind) {
    if (isFull()) return;
    if (kind === "quote") return window.quoteBox.set(true); // comes back through quote-changed
    const id = newId(kind);
    st.on[id] = freeSpot(id); save();
    layout(); renderTray(); appear(id);
    startTyping(id);
  }
  const appear = (id) => els[id]?.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
  // ones that start empty: clear the tray out of the way and start typing
  function startTyping(id) {
    const kind = kindOf(id), data = dataOf(id);
    if (kind === "habits" && !data.items?.length) { addingHabit = true; redraw(id); }
    else if (!(kind === "countdown" && !data.date) && !(kind === "note" && !data.text)) return;
    openTray(false);
    setTimeout(() => { const i = els[id] && $("input, textarea", els[id]); i?.focus({ preventScroll: true }); if (body.classList.contains("pw-stacked")) i?.scrollIntoView({ block: "center" }); }, 60);
  }
  function remove(id) {
    const el = els[id];
    delete st.on[id]; delete els[id]; delete rowsOf[id]; editing.delete(id);
    if (id.includes("-")) delete st.data[id];
    if (kindOf(id) === "habits") addingHabit = false;
    save();
    if (id === "quote") { // switch it off right away and fade out a copy
      const copy = window.quoteBox.el.cloneNode(true); copy.removeAttribute("id");
      discard(id, el); $(".pw-face", el).append(copy); body.append(el);
      window.quoteBox.set(false);
    }
    el.style.pointerEvents = "none";
    el.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .9 }], { duration: 180, easing: "ease-in", fill: "forwards" }).onfinish = () => { el.remove(); layout(true); };
    renderTray();
  }
  // Quotes can also be switched on, off and moved from Settings
  function syncQuote(home) {
    if (drag?.moved) return;
    const q = window.quoteBox, was = st.on.quote;
    if (q.on && (!was || home === true)) {
      const old = !was && home !== true && q.oldSpot; // first time as a widget: stay near where it was dragged
      const want = old ? (old.x < 22 ? "l" : old.x < 50 ? "m" : old.x < 78 ? "n" : "r") + (old.y < 36 ? 1 : old.y < 66 ? 2 : 3) : beside(q.side);
      const other = Object.keys(st.on).find((id) => st.on[id] === want && id !== "quote");
      if (other && was) st.on[other] = was;
      st.on.quote = other && !was ? freeSpot("quote", SPOTS.filter((k) => sideOf(k) === q.side)) : want;
      save();
    } else if (!q.on && was) {
      delete st.on.quote; save();
      if (els.quote) { discard("quote", els.quote); delete els.quote; }
    }
    layout(home === true); renderTray();
    if (q.on && !was && tray.classList.contains("open")) appear("quote");
  }

  // ---------- Drag: from the tray, or a widget already on the page ----------
  const guides = node("div", "pw-guides"), bin = node("div", "pw-bin");
  body.append(guides, bin);

  function startDrag(e, id, fromTray) {
    if (e.button > 0 || drag || body.classList.contains("pw-stacked") || e.target.closest("input, textarea, .pw-x, .pw-form button")) return;
    if (fromTray && isStacked(window.layout.timerZone())) return;
    if (fromTray) { if (st.on[id] && !KINDS[id].multi) return; id = newId(id); }
    drag = { id, fromTray, sx: e.clientX, sy: e.clientY, src: e.currentTarget, moved: false };
    addEventListener("pointermove", moveDrag);
    addEventListener("pointerup", endDrag);
    addEventListener("pointercancel", cancelDrag);
    document.addEventListener("keydown", escDrag, true);
  }
  function lift() {
    if (drag.fromTray && isFull()) { stopDrag(); return false; }
    const free = spots(window.layout.timerZone()), { id } = drag, k = zoomOf(id), quote = kindOf(id) === "quote";
    drag.moved = true;
    drag.free = free;
    let el = els[id];
    if (drag.fromTray) {
      if (quote) window.quoteBox.set(true);
      el = build(id);
      body.append(el);
      if (quote) { $(".pw-face", el).append(window.quoteBox.el); window.quoteBox.fit(320, 260); } else $(".pw-face", el).append(...previewOf(kindOf(id)).childNodes);
    }
    drag.el = el;
    const r = (drag.fromTray ? drag.src : el).getBoundingClientRect();
    drag.w = el.offsetWidth * k; drag.h = el.offsetHeight * k;
    drag.dx = Math.min(drag.w - 10, drag.sx - r.left); drag.dy = Math.min(drag.h - 6, drag.sy - r.top);
    // where it would land in each spot
    drag.to = {};
    for (const [key, s] of Object.entries(free)) if (usable(free, id, key)) drag.to[key] = quote ? quoteAt(key, s, free, 260) : { x: s.x, y: s.y, w: s.w, h: Math.min(s.end - s.y - 8, 124 * k) };
    if (quote) window.quoteBox.fit(drag.w, 400);
    el.classList.add("held");
    bin.textContent = drag.fromTray ? "Drop here to cancel" : "Drop here to remove";
    guides.replaceChildren(...Object.entries(drag.to).map(([key, p]) => {
      const g = node("i"); g.dataset.s = key;
      g.style.cssText = `left:${p.x - 6}px;top:${p.y - 6}px;width:${p.w + 12}px;height:${p.h + 12}px`;
      return g;
    }));
    body.classList.add("pw-drag");
    getSelection()?.removeAllRanges();
    return true;
  }
  function moveDrag(e) {
    if (!drag.moved && (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5 || !lift())) return;
    e.preventDefault();
    const k = zoomOf(drag.id), x = e.clientX - drag.dx, y = e.clientY - drag.dy;
    drag.el.style.left = x / k + "px"; drag.el.style.top = y / k + "px";
    const b = bin.getBoundingClientRect();
    drag.out = e.clientX > b.left - 30 && e.clientX < b.right + 30 && e.clientY > b.top - 20;
    let best = null, bd = Infinity;
    for (const [key, p] of Object.entries(drag.to)) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = key; } }
    drag.spot = drag.out ? null : best;
    bin.classList.toggle("over", drag.out); drag.el.classList.toggle("going", drag.out);
    for (const g of guides.children) g.classList.toggle("on", g.dataset.s === drag.spot);
  }
  function stopDrag() {
    removeEventListener("pointermove", moveDrag);
    removeEventListener("pointerup", endDrag);
    removeEventListener("pointercancel", cancelDrag);
    document.removeEventListener("keydown", escDrag, true);
    const d = drag; drag = null;
    if (!d.moved) return null;
    body.classList.remove("pw-drag"); bin.classList.remove("over");
    d.el.classList.remove("held", "going");
    // the click that follows a drag must not open or tick anything
    const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
    addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", eat, true), 0);
    return d;
  }
  function endDrag() {
    const d = stopDrag(); if (!d) return;
    if (d.out && !d.fromTray) return remove(d.id);
    if (!d.spot) return putBack(d);
    const at = assign(d.free), other = Object.keys(at).find((id) => at[id] === d.spot && id !== d.id);
    if (d.fromTray) { els[d.id] = d.el; if (kindOf(d.id) !== "quote") render(d.id); }
    // dropped on another widget: the two trade places
    if (other) st.on[other] = at[d.id] || SPOTS.find((k) => usable(d.free, other, k) && !Object.values(at).includes(k)) || st.on[other];
    st.on[d.id] = d.id === "quote" && d.spot[1] === "2" && !d.free[beside(sideOf(d.spot))] ? beside(sideOf(d.spot)) : d.spot; save();
    layout(true); renderTray();
    if (d.fromTray) startTyping(d.id);
  }
  function putBack(d) {
    if (d.fromTray) { discard(d.id, d.el); if (d.id === "quote") window.quoteBox.set(false); }
    layout(true);
  }
  function cancelDrag() { const d = stopDrag(); if (d) putBack(d); }
  function escDrag(e) { if (e.key === "Escape") { e.stopPropagation(); cancelDrag(); } }

  // ---------- Tray ----------
  const tray = node("section", "pw-tray"), cards = node("div", "pw-cards"), opener = $("#widgets-btn");
  tray.setAttribute("aria-label", "Widgets"); tray.inert = true;
  const head = node("div", "pw-tray-head"), shut = btn("pw-shut", null, () => openTray(false));
  shut.innerHTML = window.icon("close"); shut.title = "Close"; shut.setAttribute("aria-label", "Close");
  const hint = node("span"), fewer = btn("pw-fewer", "Show fewer", () => { showAll = false; renderTray(); });
  head.append(node("b", "", "Widgets"), hint, fewer, shut); tray.append(head, cards); body.append(tray);
  let showAll = false;

  function previewOf(kind) {
    const f = node("div", "pw-face"); f.inert = true;
    KINDS[kind].face(f, { id: kind, data: st.data[kind] || {}, rows: 3, preview: true });
    return f;
  }
  function renderTray() {
    if (!tray.classList.contains("open")) return;
    const focused = document.activeElement?.dataset?.add, scrolled = cards.scrollTop;
    hint.textContent = isStacked(window.layout.timerZone()) ? "Tap to add or remove" : "Drag onto the page, or tap";
    tray.classList.toggle("all", showAll); fewer.hidden = !showAll;
    cards.replaceChildren(...(showAll ? ALL : BASIC).map((kind) => {
      const on = !!st.on[kind] && !KINDS[kind].multi, c = btn("pw-card" + (on ? " on" : ""), null, () => (on ? remove(kind) : add(kind))), name = node("span", "pw-name", KINDS[kind].name);
      c.dataset.add = kind; c.title = on ? "Tap to remove" : ""; if (!KINDS[kind].multi) c.setAttribute("aria-pressed", on);
      const mark = node("i"); mark.innerHTML = window.icon(on ? "check" : "plus"); name.append(mark);
      c.append(previewOf(kind), name);
      c.addEventListener("pointerdown", (e) => startDrag(e, kind, true));
      return c;
    }));
    if (!showAll) {
      const m = btn("pw-more", null, () => { showAll = true; renderTray(); $(`[data-add="${ALL[BASIC.length]}"]`, cards)?.focus({ preventScroll: true }); });
      m.innerHTML = window.icon("right"); m.append(node("span", "", `${ALL.length - BASIC.length} more`)); m.title = "Show all widgets";
      cards.append(m);
    }
    cards.scrollTop = scrolled;
    if (focused) $(`[data-add="${focused}"]`, cards)?.focus({ preventScroll: true });
  }
  function openTray(on = !tray.classList.contains("open")) {
    if (on && phone.matches) return;
    if (on && strict()) return void window.toast?.("Strict mode hides your widgets. Turn it off to see them.");
    if (on) showAll = false;
    tray.classList.toggle("open", on); tray.inert = !on;
    body.classList.toggle("pw-tray-open", on);
    opener.setAttribute("aria-expanded", on); opener.classList.toggle("open", on);
    renderTray();
  }
  opener.onclick = () => openTray();
  addEventListener("toggle-widgets", () => openTray());
  addEventListener("close-overlays", () => openTray(false));
  document.addEventListener("pointerdown", (e) => { if (tray.classList.contains("open") && !e.target.closest(".pw-tray, .pw, #widgets-btn")) openTray(false); });

  // ---------- Keep up with the page ----------
  let raf = 0;
  const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => layout()); };
  addEventListener("resize", soon);
  phone.addEventListener("change", () => openTray(false));
  if (window.ResizeObserver) new ResizeObserver(soon).observe($("#clock"));
  addEventListener("load", soon);
  document.fonts?.ready.then(soon);
  for (const [ev, ms] of [["toggle-dock", 350], ["live-clock", 60]]) addEventListener(ev, () => setTimeout(() => layout(true), ms));
  $("#dock-btn").addEventListener("click", () => setTimeout(() => layout(true), 350));
  // the timer slides over when the dock opens; settle once it has stopped
  document.addEventListener("transitionend", (e) => { if (e.target === $(".center") && e.propertyName.startsWith("padding")) layout(true); });
  for (const ev of ["todos-changed", "focus-stats", "session-note", "durations-changed"]) addEventListener(ev, refresh);
  addEventListener("overlay-change", () => { if (!body.classList.contains("overlay-open")) refresh(); });
  addEventListener("strict-changed", () => { if (strict()) openTray(false); refresh(); });
  addEventListener("quote-changed", syncQuote);
  addEventListener("quote-home", () => syncQuote(true));
  let day = ymd(new Date());
  setInterval(() => { const d = ymd(new Date()); if (d !== day) { day = d; refresh(); } }, 30000);
  syncQuote();
})();
