// Widgets on the main page: the quote right of the timer, everything else in one block left of it, small, medium or large.
// Both can be dragged around on their side, and find the closest free spot when something is in the way.
// In small windows there is no room beside the timer, so they go under it instead. Phones show only the timer.
(() => {
  const KEY = "focus-timer:page-widgets:v1";
  const MAX = 4, MAX_HABITS = 5; // the quote does not count towards MAX
  const SIZES = { s: [156, 156], m: [328, 156], l: [328, 328] }, SIZE_NAMES = { s: "Small", m: "Medium", l: "Large" };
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

  // on: the widgets on the page, in order. pos: where the block was dragged to, its center in % of the window. data: what a widget remembers, its size included.
  // Kinds you can have several of use ids like "countdown-x1"
  function load() {
    const d = store.like({ on: {}, data: {} }, store.read(KEY) || {}), num = (p) => (store.isObj(p) && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : undefined);
    d.pos = num(d.pos);
    for (const [id, v] of Object.entries(d.data)) {
      if (!store.isObj(v)) { delete d.data[id]; continue; }
      if (v.pos) v.pos = num(v.pos);
      if (v.items) v.items = (Array.isArray(v.items) ? v.items : []).filter((h) => store.isObj(h) && h.id && h.text);
      if (v.done && !store.isObj(v.done)) delete v.done;
      if (v.date && !store.isDay(v.date)) delete v.date;
      for (const k of ["name", "text"]) if (v[k] != null && typeof v[k] !== "string") v[k] = String(v[k]);
    }
    return d;
  }
  let st = load();
  if (st.count) { st.data.countdown = st.count; delete st.count; }
  // the small habits widget has no room for the week and its lines: devices on it move to medium, once
  if (!st.week) { st.week = 1; if (st.data.habits?.size === "s") delete st.data.habits.size; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const kindOf = (id) => id.split("-")[0];
  const dataOf = (id) => (st.data[id] = st.data[id] || {});

  const els = {};            // id -> element on the page
  const shown = {};          // id -> size it is drawn in now
  let placed = {};           // id -> where it is now
  let keep = "";             // the one whose size was just picked: the others shrink first
  const editing = new Set(); // countdowns whose name and date are being typed
  let drag = null;
  const strict = () => body.classList.contains("strict");
  const phone = matchMedia("(max-width: 600px) and (pointer: coarse), (max-height: 500px) and (pointer: coarse)"); // same as "Phones: just the timer" in style.css

  // ---------- Pieces the widgets share ----------
  const header = (box, text, ...right) => { const h = node("div", "pw-h"); h.append(node("span", "", text), ...right); box.append(h); return h; };
  const bar = (pct, color) => { const b = node("div", "pw-bar"), i = node("i"); i.style.width = Math.min(100, pct) + "%"; if (color) i.style.background = color; b.append(i); return b; };
  const dot = (color) => { const d = node("i", "pw-dot"); d.style.background = color; return d; };
  const more = (n, open) => btn("pw-link", `${n} more`, open);
  const small = (text, title) => { const n = node("small", "", text); if (title) n.title = title; return n; };
  // One line in the look of the to-do widget: color bar, name, a quieter line under it, something at the end
  function row(color, name, sub, end, onclick) {
    const li = node("li"), text = onclick ? btn("pw-todo", null, onclick) : node("div", "pw-todo");
    if (color) li.style.setProperty("--c", color);
    text.append(node("span", "", name)); if (sub) text.append(node("small", "", sub));
    li.append(node("i", "pw-pill"), text, ...(end ? [end] : [])); return li;
  }
  function pctRing(pct, color) {
    const r = node("i", "pw-pct" + (pct >= 100 ? " full" : "")); if (color) r.style.setProperty("--c", color);
    r.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" pathLength="100"/>${pct >= 1 ? `<circle class="v" cx="10" cy="10" r="8" pathLength="100" stroke-dasharray="${Math.min(100, pct)} 100"/>` : ""}</svg>${pct >= 100 ? window.icon("check") : ""}`;
    return r;
  }
  function goBtn(label, color, onclick) { const b = btn("pw-go", null, (e) => { e.stopPropagation(); onclick(); }); b.innerHTML = window.icon("play"); b.title = label; b.setAttribute("aria-label", label); if (color) b.style.setProperty("--c", color); return b; }
  const setTask = (todoId, text) => { if (todoId) window.todoStore.link(todoId); else fire("link-todo", { id: "", text }); window.toast?.("Set as your task"); };
  function openTodos() {
    window.todoStore.show();
    if (!body.classList.contains("dock-open")) fire("toggle-dock");
    setTimeout(() => $("#todo-new")?.focus(), 350);
  }
  // "Overdue", "Today", "Tomorrow", the weekday for the coming week, then the date
  function dueName(s) {
    const days = Math.round((parseYmd(s) - parseYmd(ymd(new Date()))) / 864e5);
    return days < 0 ? "Overdue" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : days < 7 ? dayName(parseYmd(s), { weekday: "short" }) : shortDate(s);
  }
  // A small ring with one piece per to-do: lit when it was finished today, faint when it's still to do. Past 10 pieces it is one line.
  function todoRing(left, done, open = openTodos, hint = "Open your to-dos") {
    const n = left + done, NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), b = btn("pw-ring", null, open);
    const arc = (from, len, on) => { const c = document.createElementNS(NS, "circle"); for (const [k, v] of Object.entries({ cx: 10, cy: 10, r: 8, pathLength: 100, "stroke-dasharray": `${len} ${100 - len}`, "stroke-dashoffset": -from })) c.setAttribute(k, v); if (on) c.classList.add("on"); svg.append(c); return c; };
    svg.setAttribute("viewBox", "0 0 20 20"); svg.setAttribute("aria-hidden", "true"); b.append(svg);
    let lit;
    if (n <= 10) { const gap = n > 1 ? 6 : 0; for (let i = 0; i < n; i++) arc((i * 100) / n + gap / 2, 100 / n - gap, i < done); }
    else { arc(0, 100, false); lit = arc(0, (done / n) * 100, true); }
    b.fill = () => { if (lit) lit.setAttribute("stroke-dasharray", `${((done + 1) / n) * 100} 100`); else svg.querySelector("circle:not(.on)")?.classList.add("on"); }; // right away, before the list is drawn again
    b.title = `${left} left${done ? `, ${done} done today` : ""}`; b.setAttribute("aria-label", `${b.title}. ${hint}`);
    return b;
  }
  window.todoRing = todoRing; // also on top of the list in the left menu
  // The last line of the to-do and habits widgets: type and press Enter. Whatever is typed survives the widget being drawn again.
  const drafts = {}, adding = new Set(); // adding: habit widgets whose line is open
  function addLine(id, preview, label, max, add, leave) {
    const f = node(preview ? "div" : "form", "pw-add"); f.innerHTML = window.icon("plus");
    if (preview) { f.append(node("span", "", label)); return f; }
    const i = node("input"); i.type = "text"; i.maxLength = max; i.placeholder = label; i.value = drafts[id] || ""; i.autocomplete = "off"; i.setAttribute("aria-label", label);
    i.oninput = () => { drafts[id] = i.value; };
    i.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); drafts[id] = i.value = ""; i.blur(); if (leave) { leave(); render(id); } } };
    i.onblur = () => setTimeout(() => { if (els[id] && !typingIn(els[id])) { leave?.(); render(id); } }, 700); // anything that changed meanwhile; late enough for a click on a circle to land
    f.onsubmit = (e) => {
      e.preventDefault();
      const text = i.value.trim(); if (!text) return i.blur();
      drafts[id] = i.value = ""; const after = add(text);
      i.onblur = null; render(id); $(".pw-add input", els[id])?.focus();
      after?.();
    };
    f.append(i); return f;
  }
  const BIG_LIST = 22; // as many to-dos as the large widget can hold and still be read
  const addTodo = (id) => (text) => {
    window.todoStore.add(text);
    const t = window.todoStore.todos[window.todoStore.todos.length - 1];
    return () => { if (![...els[id].querySelectorAll(".pw-todos li")].some((li) => li.dataset.id === t.id)) window.toast?.("Added to your list"); }; // it is further down than the widget shows
  };
  // A habit can be timed: a play button takes the place of its color bar, and today's minutes sit after its name
  // Not every habit takes time ("eat healthy"). Its name gives a first guess, time already put in says yes,
  // and the little clock on its line changes it. Saved as words, because sync leaves out a plain "false".
  const DOING = /\b(work|working|workout|works? ?out|gym|train(ing)?|lift(ing)?|exercis\w*|cardio|run(ning)?|jog(ging)?|walk(ing)?|swim(ming)?|bik(e|ing)|cycling|yoga|stretch(ing)?|practi[cs]\w*|read(ing)?|study(ing)?|homework|revis\w*|review|writ(e|ing)|journal(ing)?|meditat\w*|pray(er|ing)?|cod(e|ing)|program(ming)?|draw(ing)?|paint(ing)?|piano|guitar|language)\b|\d\s*(m|h|mins?|minutes?|hrs?|hours?)\b/i;
  const NOT_DOING = /^\s*(no|not|don'?t|stop|quit|avoid|less|never|without)\b/i;
  const takesTime = (h) => (h.timed ? h.timed === "yes" : (DOING.test(h.text) && !NOT_DOING.test(h.text)) || (window.habitTime?.sessions(0) || []).some((e) => e.id === h.id));
  function timed(li, it, size) {
    const can = takesTime(it), running = window.liveFocus?.().habit === it.id;
    if (size !== "s" && !running) { // small has no room for it next to the name
      const c = btn("pw-del pw-clock", null, () => { it.timed = can ? "no" : "yes"; save(); render("habits"); window.toast?.(can ? `${it.text}: just a check now` : `${it.text}: you can time it now`); });
      c.innerHTML = window.icon("clock"); c.title = can ? "Doesn't need time" : "Time this one"; c.setAttribute("aria-label", `${c.title}: ${it.text}`); c.classList.toggle("on", can); li.append(c);
    }
    if (!can && !running) return;
    const live = window.liveFocus?.(), mine = live?.habit === it.id && live.on, going = mine && live.running;
    const b = btn("pw-play", null, () => fire("time-habit", { id: it.id, name: it.text, go: true }));
    b.innerHTML = window.icon(going ? "pause" : "play"); b.title = going ? "Pause" : mine ? "Keep going" : "Start the timer on this";
    b.setAttribute("aria-label", `${b.title}: ${it.text}`);
    li.prepend(b); li.classList.toggle("timing", mine);
    const m = window.habitTime?.since(it.id, new Date().setHours(0, 0, 0, 0)) || 0, name = $(".pw-todo > span", li);
    if (m >= 1) { name.textContent = ""; name.classList.add("timed"); name.append(node("span", "", it.text), node("small", "", fmtMins(m))); }
  }
  // the habits on the page that take time, for the timer's task list
  window.habitList = (all) => (phone.matches || !st.on.habits ? [] : (st.data.habits?.items || []).filter((h) => all || takesTime(h)).map((h) => ({ id: h.id, name: h.text })));
  addEventListener("habit-logged", (e) => { // enough time on it ticks it
    const { id, day, done } = e.detail, data = st.data.habits;
    if (!done || !data?.items?.some((h) => h.id === id) || data.done?.[day]?.includes(id)) return;
    data.done = data.done || {}; data.done[day] = [...(data.done[day] || []), id];
    save(); render("habits"); renderTray();
  });
  const subjectColor = (name) => (name ? window.subjects.color(name) : "color-mix(in srgb, var(--text) 35%, transparent)");

  // ---------- The widgets ----------
  // face(box, ctx) draws one. ctx: { id, data, size, preview }. sizes: the ones it comes in, the first is what you get when adding it.
  // tools(id, data): extra buttons for the little bar above the tile.
  const KINDS = {
    focus: {
      name: "Today's focus", title: "Open stats", click: openStats, sizes: "sm",
      face(box, { size }) {
        const { done, goal, streak } = window.focusToday(), left = node("div", "pw-col"), first = addDays(new Date(), 0).getTime();
        header(left, "Today", ...(streak > 1 ? [small(`${streak} days`, `Focused ${streak} days in a row`)] : []));
        left.append(node("div", "pw-big", fmtMins(done)));
        if (goal) left.append(node("div", "pw-sub", done >= goal ? "Goal reached" : `${fmtMins(goal - done)} to go`));
        // the day so far: a piece for every session in its subject's color, and what's left of the goal
        const track = node("div", "pw-day"), full = Math.max(goal, done, 1);
        const log = window.focusData.sessions(first), coded = log.filter((e) => e.coding);
        if (coded.length) log.splice(-coded.length, coded.length, { ...coded[0], min: coded.reduce((a, e) => a + e.min, 0) }); // one piece, not one an hour
        for (const e of log) { const i = node("i"); i.style.width = `calc(${(e.min / full) * 100}% - 2px)`; i.style.background = e.subject ? subjectColor(e.subject) : "var(--accent)"; i.title = `${e.subject || "Focus"}, ${fmtMins(e.min)}`; track.append(i); }
        left.append(track); box.append(left);
        if (size === "m") { box.classList.add("pw-two"); const right = node("div", "pw-col"), { list, plot } = plotOf("bars", size, false, true); header(right, "This week"); right.append(plot); box.append(right); hoverDays(plot, list, right); }
      },
    },
    todos: {
      name: "Next to-dos", sizes: "msl",
      face(box, { id, size, preview }) {
        const today = ymd(new Date()), next = window.todoStore.next(), finished = window.todoStore.todos.filter((t) => t.done && t.doneOn === today).length;
        // The large one holds everything for today: today's and the ones without a day. Later days only fill it up to 5.
        const mine = next.filter((t) => !t.date || t.date <= today), whole = size === "l" && next.length > 5;
        const all = whole ? [...mine, ...next.filter((t) => t.date > today)].slice(0, Math.max(5, mine.length)) : next, rest = whole && all.length > BIG_LIST ? all.length - BIG_LIST + 1 : 0;
        const list = whole ? all.slice(0, rest ? BIG_LIST - 1 : BIG_LIST) : next.slice(0, { s: 2, m: 4, l: 5 }[size]);
        const fit = list.length > 11 ? "cols" : list.length > 7 ? "lines" : list.length > 5 ? "snug" : ""; // the more there are, the less room each one takes
        const ring = next.length + finished ? todoRing(next.length, finished) : null;
        header(box, "To-do", ...(ring ? [ring] : []));
        if (!next.length) { const old = !finished && !preview && window.todoStore.late; box.append(old ? btn("pw-text pw-old", `${old} from ${old === 1 ? "an earlier day" : "earlier days"}`, openTodos) : node("div", "pw-sub", finished ? "All done" : "Nothing on your list"), addLine(id, preview, "Add a to-do", 140, addTodo(id))); return; }
        const ul = node("ul", "pw-todos");
        if (size === "m" && list.length > 2) ul.classList.add("two"); // a second column instead of tiny rows
        if (list.length > 4) ul.classList.add("tight");
        if (fit) ul.classList.add(fit);
        if (fit === "cols") {
          const rows = Math.ceil((list.length + (rest ? 1 : 0)) / 2);
          ul.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`; ul.classList.toggle("wrap", rows <= 7); // room for names on two lines
        }
        for (const t of list) {
          const li = node("li"), text = btn("pw-todo", null, () => setTask(t.id)), late = t.date && t.date < today;
          li.dataset.id = t.id;
          if (t.subject) li.style.setProperty("--c", subjectColor(t.subject));
          text.title = `Work on this: ${t.text}${late && fit === "cols" ? " (overdue)" : ""}`;
          text.append(node("span", "", t.text));
          if (fit === "lines" || fit === "cols") { // one line each: only what the color bar doesn't say already
            const info = node("small"), time = fit === "lines" && t.est && window.todoStore.time(node("span", "pw-time"), t);
            if (time) { if (late) time.classList.add("late"); info.append(time); } else if (late && fit === "lines") info.append(node("span", "late", "Overdue"));
            if (info.firstChild) text.append(info);
          } else if (t.subject || t.date || t.est) {
            const info = node("small"), time = t.est && window.todoStore.time(node("span", "pw-time"), t), due = t.date && node("span", late ? "late" : "", dueName(t.date));
            // the narrow ones start with the time and leave out the subject, its color is on the bar
            const second = due ? due.textContent : t.subject || "", room = time && time.textContent.length + second.length <= 13;
            if (time && !room && late && size !== "l") time.classList.add("late");
            const parts = (size === "l" ? [t.subject, due, time] : time ? [time, room && (due || t.subject)] : [t.subject, due]).filter(Boolean);
            parts.forEach((x, i) => info.append(...(i ? [" \u00b7 ", x] : [x])));
            text.append(info);
          }
          const tick = btn("pw-tick", null, () => { if (li.classList.contains("done")) return; li.classList.add("done"); ring.fill(); setTimeout(() => window.todoStore.toggle(t.id), 450); });
          tick.setAttribute("aria-label", `Done: ${t.text}`);
          li.append(node("i", "pw-pill"), text, tick); ul.append(li);
        }
        if (rest) { const li = node("li"); li.append(more(rest, openTodos)); ul.append(li); }
        box.append(ul, addLine(id, preview, "Add a to-do", 140, addTodo(id)));
      },
    },
    countdown: {
      name: "Countdown", multi: true, title: "Change the name or date", sizes: "sm",
      click(id) { if (!editing.has(id) && dataOf(id).date) { editing.add(id); render(id); $("input", els[id]).focus(); } },
      face(box, { id, data, size, preview }) {
        if (!preview && !data.date && !editing.has(id)) { const free = freeExams(); if (free.length) return pickExam(box, id, data, free); }
        if (!preview && (editing.has(id) || !data.date)) return countForm(box, id, data);
        const exam = data.exam && window.exams.get(data.exam);
        if (exam) { data.name = exam.name; data.date = exam.date; } // the exam in Stats is the one that counts
        if (!data.date) data = { name: "Finals", date: ymd(addDays(new Date(), 24)) };
        const days = Math.round((parseYmd(data.date) - parseYmd(ymd(new Date()))) / 864e5), n = Math.abs(days);
        if (!exam || days < 0) return datePage(box, data, days, size);
        if (size !== "m") { datePage(box, data, days, size); $(".pw-month", box).style.color = exam.color || ""; $(".pw-month", box).style.opacity = 1; return; }
        // name and date on top, the days left and what today asks for at the bottom
        const top = node("ul", "pw-todos pw-ex"), foot = node("div", "pw-ex-foot"), text = node("div");
        top.append(row(exam.color, data.name, dayName(parseYmd(data.date), { weekday: "long", month: "long", day: "numeric" })));
        const line = exam.today >= 1 && !preview ? btn("pw-link", exam.line, (e) => { e.stopPropagation(); setTask("", exam.name); }) : node("div", "pw-sub", exam.line);
        if (line.matches("button")) line.title = `Work on this: ${exam.name}`;
        text.append(node("div", "pw-big", days === 0 ? "Today" : `${n} day${n > 1 ? "s" : ""}`), line);
        const ring = pctRing(exam.pct, exam.color); ring.title = `${fmtMins(exam.done)} of ${fmtMins(exam.target)}`;
        foot.append(text, ring); box.append(top, foot);
      },
    },
    quote: {
      name: "Quotes", click: () => window.quoteBox.tap(), sizes: "",
      face(box, { preview }) {
        if (preview) box.append(node("div", "pw-quote", $("#quote-text").textContent.trim() || "Little by little, one travels far."));
        else box.append(window.quoteBox.el);
      },
    },
    note: {
      name: "Sticky note", sizes: "sml",
      // Reads like a note: the first line is its title, lines that start with "-" are a checklist. Click it to write.
      face(box, { id, data, preview }) {
        const text = data.text || (preview ? "Office hours\nMoved to Thursday, room 204\n- Bring lab notebook" : "");
        const write = () => {
          const t = node("textarea", "pw-note"); t.value = data.text || ""; t.placeholder = "Write anything"; t.setAttribute("aria-label", "Sticky note");
          t.oninput = () => { data.text = t.value; save(); };
          t.onblur = () => { render(id); renderTray(); };
          t.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); t.blur(); } };
          box.replaceChildren(t); return t;
        };
        if (!text) { const t = write(); t.placeholder = "Write anything\n\n- a dash makes a checklist"; return; }
        const view = node("div", "pw-read"); let first = true;
        text.split("\n").forEach((line, i) => {
          const item = line.match(/^\s*([-\u2713])\s+(.*)/);
          if (item) {
            const on = item[1] !== "-", r = node("div", "pw-item" + (on ? " done" : "")), tick = btn("pw-tick", null, (e) => { e.stopPropagation(); const all = data.text.split("\n"); all[i] = `${on ? "-" : "\u2713"} ${item[2]}`; data.text = all.join("\n"); save(); render(id); });
            tick.setAttribute("role", "checkbox"); tick.setAttribute("aria-checked", on); tick.setAttribute("aria-label", item[2]);
            r.append(tick, node("span", "", item[2])); view.append(r);
          } else view.append(node("p", line.trim() && first ? "top" : "", line || "\u00a0"));
          if (line.trim()) first = false;
        });
        if (!preview) {
          view.onclick = () => { const t = write(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); };
          view.tabIndex = 0; view.setAttribute("aria-label", "Edit note"); view.onkeydown = (e) => { if (e.key === "Enter" && e.target === view) { e.preventDefault(); view.onclick(); } };
        }
        box.append(view);
      },
    },
    habits: {
      name: "Daily habits", sizes: "sml", first: "m",
      face(box, { id, data, size, preview }) {
        const sample = preview && !data.items?.length;
        const items = sample ? [{ id: "a", text: "Gym" }, { id: "b", text: "Read 10 pages" }, { id: "c", text: "Sleep by 11" }] : data.items || [];
        const today = ymd(new Date()), has = (it, i) => (sample ? it.id === "a" : (data.done?.[ymd(addDays(new Date(), -i))] || []).includes(it.id)), done = items.filter((it) => has(it, 0)).length;
        const ring = items.length && size !== "m" ? todoRing(items.length - done, done, null, "") : null, h = header(box, "Habits", ...(ring ? [ring] : []));
        if (ring) { ring.disabled = true; ring.title = `${done} of ${items.length} today`; }
        if (!preview && items.length && items.length < MAX_HABITS && !adding.has(id)) { // next to the title, only while the mouse is on the widget
          const plus = btn("pw-plus", null, () => { adding.add(id); render(id); $(".pw-add input", els[id]).focus({ preventScroll: true }); });
          plus.innerHTML = window.icon("plus"); plus.title = "Add a habit"; plus.setAttribute("aria-label", "Add a habit"); h.firstChild.after(plus);
        }
        if (items.length && size !== "s") { // the letters sit right above their column
          const days = node("span", "pw-chain pw-letters"); for (let i = 6; i >= 0; i--) days.append(node("em", i ? "" : "now", dayName(addDays(new Date(), -i), { weekday: "narrow" })));
          (size === "m" ? h : box).append(days);
        }
        const ul = node("ul", "pw-todos pw-habits");
        for (const it of items) {
          const on = has(it, 0);
          const flip = () => {
            data.done = data.done || {}; const list = data.done[today] || [];
            data.done[today] = on ? list.filter((x) => x !== it.id) : [...list, it.id];
            const old = ymd(addDays(new Date(), -400)); for (const k of Object.keys(data.done)) if (k < old) delete data.done[k];
            save(); render(id); renderTray();
          };
          const tick = btn("pw-tick", null, flip); tick.setAttribute("role", "checkbox"); tick.setAttribute("aria-checked", on); tick.setAttribute("aria-label", it.text); if (on) tick.innerHTML = window.icon("check");
          let run = 0; for (let i = on ? 0 : 1; i < 60 && has(it, i); i++) run++;
          const week = Array.from({ length: 7 }, (_, i) => has(it, i)).filter(Boolean).length;
          const li = row("", it.text, size === "l" ? (run > 1 ? `${run} days in a row` : `${week} of the last 7 days`) : "", null, flip); if (on) li.classList.add("on");
          $(".pw-todo", li).title = it.text;
          if (!preview) timed(li, it, size);
          const x = btn("pw-del", null, () => { if (window.liveFocus?.().habit === it.id && !window.liveFocus().on) fire("time-habit"); data.items = data.items.filter((i) => i.id !== it.id); save(); render(id); renderTray(); });
          x.innerHTML = window.icon("close"); x.title = "Remove"; x.setAttribute("aria-label", `Remove ${it.text}`); li.append(x);
          if (size === "s") li.append(tick);
          else { const chain = node("span", "pw-chain"); chain.title = "Last 7 days"; for (let i = 6; i > 0; i--) chain.append(node("i", has(it, i) ? "on" : "")); chain.append(tick); li.append(chain); }
          ul.append(li);
        }
        box.append(ul);
        if (preview || items.length >= MAX_HABITS) return void adding.delete(id);
        if (items.length && !adding.has(id)) return;
        const add = (text) => { adding.add(id); (data.items = data.items || []).push({ id: uid(), text }); save(); renderTray(); };
        // a habit typed but not entered is kept when you click away
        box.append(addLine(id, false, "Add a habit", 40, add, () => { const text = (drafts[id] || "").trim(); drafts[id] = ""; if (text && (data.items?.length || 0) < MAX_HABITS) add(text); adding.delete(id); }));
      },
    },
    goals: {
      name: "Weekly goals", title: "Open stats", click: openStats, sizes: "msl",
      face(box, { size, preview }) {
        let list = window.focusData.goals(); const max = { s: 3, m: 6, l: 6 }[size];
        if (preview && !list.length) list = [{ name: "math", mins: 250, target: 360 }, { name: "english", mins: 90, target: 180 }].map((g) => ({ ...g, color: subjectColor(g.name), left: g.target - g.mins, daysLeft: 4, perDay: 30, pct: (g.mins / g.target) * 100 }));
        const days = list[0]?.daysLeft;
        header(box, size === "s" ? "Goals" : "Weekly goals", ...(list.length > max ? [more(list.length - max, (e) => { e.stopPropagation(); openStats(); })] : days ? [small(days === 1 ? "last day" : `${days} days left`)] : []));
        if (!list.length) { box.append(node("div", "pw-sub", "None set yet"), btn("pw-link", "Set one in Stats", (e) => { e.stopPropagation(); openStats(); })); return; }
        const ul = node("ul", "pw-todos pw-goals"); if (size === "m" && list.length > 2) ul.classList.add("two", "three");
        for (const g of list.slice(0, max)) {
          const met = g.mins >= g.target, each = Math.ceil(g.perDay / 5) * 5;
          const li = row(g.color, g.name, met ? (size === "s" ? "Done" : `Done, ${fmtMins(g.mins)}`) : size === "l" ? `${fmtMins(g.mins)} of ${fmtMins(g.target)}${days > 1 ? ` \u00b7 ${fmtMins(each)} a day to finish` : ""}` : `${fmtMins(g.left)} left`, pctRing(g.pct, g.color));
          li.title = `${fmtMins(g.mins)} of ${fmtMins(g.target)}`; ul.append(li);
        }
        box.append(ul);
      },
    },
    subjects: {
      name: "Time by subject", sizes: "sml",
      tools(id, data) {
        return [["day", "Today"], ["week", "Week"]].map(([v, label]) => { const b = btn("pw-word", label, () => { data.range = v; save(); render(id); renderTray(); }); b.setAttribute("aria-pressed", (v === "week") === (data.range === "week")); return b; });
      },
      face(box, { data, size, preview }) {
        const week = data.range === "week", max = { s: 3, m: 4, l: 5 }[size], from = week ? window.focusData.weekStart() : addDays(new Date(), 0);
        let list = window.focusData.subjects(from.getTime()), log = window.focusData.sessions(from.getTime());
        if (preview && !list.length) { list = [{ name: "math", mins: 80 }, { name: "english", mins: 45 }, { name: "chem", mins: 25 }]; log = []; }
        const total = fmtMins(list.reduce((a, s) => a + s.mins, 0));
        header(box, week ? "This week" : "Today", ...(size === "s" && list.length ? [small(total)] : []));
        if (!list.length) { box.append(node("div", "pw-sub", "No focus logged yet")); return; }
        const tops = list.length > max ? list.slice(0, max - 1).map((s) => s.name) : list.map((s) => s.name);
        if (list.length > max) list = [...list.slice(0, max - 1), { name: "other", rest: true, mins: list.slice(max - 1).reduce((a, s) => a + s.mins, 0) }];
        const color = (s) => (s.rest ? subjectColor("") : subjectColor(s.name));
        const ul = node("ul", "pw-todos pw-subs");
        for (const s of list) ul.append(row(color(s), s.name || "no subject", "", small(fmtMins(s.mins))));
        if (size === "s") {
          const split = node("div", "pw-split"); for (const s of list) { const i = node("i"); i.style.flexGrow = s.mins; i.style.background = color(s); split.append(i); }
          box.append(split, ul); return;
        }
        // when it happened: a column per day of the week, or per three hours of today
        const cols = Array.from({ length: week ? 7 : 6 }, (_, i) => ({ by: {}, min: 0, label: week ? dayName(addDays(from, i), { weekday: "narrow" }) : ["6a", "9a", "12p", "3p", "6p", "9p"][i], now: week ? ymd(addDays(from, i)) === ymd(new Date()) : Math.max(0, Math.floor((new Date().getHours() - 6) / 3)) === i }));
        for (const e of log) { const d = new Date(e.t - e.min * 3e4), c = cols[week ? (d.getDay() + 6) % 7 : Math.max(0, Math.floor((d.getHours() - 6) / 3))], k = tops.includes(e.subject) ? e.subject : "\0"; c.by[k] = (c.by[k] || 0) + e.min; c.min += e.min; }
        const most = Math.max(30, ...cols.map((c) => c.min)), plot = node("div", "pw-stackd");
        for (const c of cols) {
          const col = node("span", c.now ? "now" : ""), b = node("b"); col.title = c.min ? fmtMins(c.min) : "";
          for (const s of [...list].reverse()) { const m = c.by[s.rest ? "\0" : s.name]; if (m) { const i = node("i"); i.style.height = `calc(${(m / most) * 100}% - 1.5px)`; i.style.background = color(s); i.title = `${s.name || "no subject"}, ${fmtMins(m)}`; b.append(i); } }
          if (!c.min) b.append(node("i", "none"));
          col.append(b, node("em", "", c.label)); plot.append(col);
        }
        if (size === "l") { box.append(node("div", "pw-total", total), plot, ul); return; }
        const left = node("div", "pw-col"), right = node("div", "pw-col"); left.append($(".pw-h", box), node("div", "pw-total", total), plot); right.append(ul); box.classList.add("pw-two"); box.append(left, right);
      },
    },
    graph: {
      name: "Focus graph", multi: true, sizes: "msl",
      tools: (id, data) => Object.entries(STYLES).map(([key, [icon, label]]) => { const b = iconBtn(icon, label, () => { data.style = key; save(); render(id); renderTray(); }); b.setAttribute("aria-pressed", key === (STYLES[data.style] ? data.style : "bars")); return b; }),
      face(box, { data, size, preview }) {
        const style = STYLES[data.style] ? data.style : "bars", { list, plot, title, side, extra } = plotOf(style, size, preview);
        if (style === "rings" && goalRings(box, size, preview)) return;
        const total = list.reduce((a, x) => a + x.min, 0), ring = style === "rings" && size === "s";
        header(box, title, ...(side && size !== "s" ? [small(side)] : []));
        const sum = node("div", "pw-total", total || style === "rings" ? fmtMins(total) : "Nothing yet");
        if (style === "heat" && size === "m") $(".pw-h", box).replaceChildren($(".pw-h span", box), sum); // the squares need the room
        else if (!ring) box.append(sum);
        plot.setAttribute("role", "img"); plot.setAttribute("aria-label", `${title}: ${fmtMins(total)}`);
        if (extra) box.append(extra);
        box.append(plot);
        hoverDays(plot, list, box);
      },
    },
    sessions: {
      name: "Session length", sizes: "sm",
      face(box, { size }) {
        const now = window.sessionLengths || "25,5,15", [f, s, l] = now.split(",");
        const all = [...new Set([...document.querySelectorAll("[data-dur]")].map((b) => b.dataset.dur))].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
        header(box, "Session", ...(window.noLimit() ? [node("small", "", "No limit")] : all.includes(now) ? [] : [node("small", "", `${f} min`)]));
        const row = node("div", "pw-chips"); row.classList.toggle("many", all.length > 4);
        for (const d of all) {
          const b = btn("", parseInt(d, 10), () => $(`[data-dur="${d}"]`).click());
          b.setAttribute("aria-pressed", d === now && !window.noLimit()); b.setAttribute("aria-label", `${parseInt(d, 10)} minutes`); row.append(b);
        }
        box.append(row);
      },
    },
    pickup: {
      name: "Where you left off", sizes: "ms",
      face(box, { size, preview }) {
        const e = window.focusData.last() || (preview ? { t: Date.now() - 864e5, note: "Stopped at question 6, check the sign", task: "Problem set 4", subject: "math", min: 25 } : null);
        const ago = e && Math.round((parseYmd(ymd(new Date())) - parseYmd(ymd(new Date(e.t)))) / 864e5);
        const when = !e ? "" : ago === 0 ? "Today" : ago === 1 ? "Yesterday" : dayName(new Date(e.t), { month: "short", day: "numeric" });
        header(box, size === "s" ? "Left off" : "Where you left off", small(when));
        if (!e) { box.append(node("div", "pw-sub", "Leave a note after a session and it shows up here")); return; }
        const color = e.subject ? subjectColor(e.subject) : "", main = node("div", "pw-last"); if (color) main.style.setProperty("--c", color);
        main.append(node("i", "pw-pill"), node("div", "pw-pre", e.note || e.task || "A focus session"));
        const foot = node("div", "pw-foot"), about = node("div", "pw-todo"), sub = [e.subject, e.min ? fmtMins(e.min) : ""].filter(Boolean).join(" · ");
        if (e.note && e.task && size === "m") about.append(node("span", "", e.task)); about.append(node("small", "", size === "m" || !e.note || !e.task ? sub : e.task)); foot.append(about);
        if (e.task && !preview) foot.append(goBtn(`Continue: ${e.task}`, color, () => setTask(e.todo, e.raw)));
        box.append(main, foot);
      },
    },
  };
  const BASIC = ["focus", "todos", "countdown"], ALL = Object.keys(KINDS);
  const sizeOf = (id) => { const { sizes, first } = KINDS[kindOf(id)], s = st.data[id]?.size; return s && sizes.includes(s) ? s : first || sizes[0]; };
  for (const id of Object.keys(st.on)) if (!KINDS[kindOf(id)]) delete st.on[id];
  { // drop any over the limit, keeping the ones that were added first. What was typed in the others is kept.
    const over = Object.keys(st.on).filter((id) => id !== "quote").slice(MAX);
    if (over.length) { for (const id of over) delete st.on[id]; save(); }
  }

  // exams made in Stats that no countdown shows yet
  const freeExams = () => { const used = new Set(Object.keys(st.on).map((id) => st.data[id]?.exam).filter(Boolean)); return window.exams.list().filter((x) => !used.has(x.id)); };
  // A page from a wall calendar. Medium shows the date big between the three days before it and the three after.
  function datePage(box, data, days, size) {
    const at = parseYmd(data.date), n = Math.abs(days), name = node("div", "pw-date-name", data.name || "Countdown"); name.title = name.textContent;
    const month = dayName(at, { month: "long", ...(n > 300 && { year: "numeric" }) }); // the year only when it could be mistaken
    const when = node("div", "pw-when", n > 1 ? (days > 0 ? `in ${n} days` : `${n} days ago`) : ["Yesterday", "Today", "Tomorrow"][days + 1]);
    if (size !== "m") { box.classList.add("pw-date"); box.append(node("div", "pw-month", month), node("div", "pw-day-big", at.getDate()), name, when); return; }
    const top = node("div", "pw-date-top"), strip = node("div", "pw-strip"); top.append(name, when);
    for (let i = -3; i <= 3; i++) {
      const d = addDays(at, i), c = node("span", i ? "" : "on"); c.append(node("em", "", dayName(d, { weekday: i ? "narrow" : "short" })), node("b", i ? "" : "pw-day-big", d.getDate())); strip.append(c);
    }
    box.classList.add("pw-date-wide"); box.append(top, strip, node("div", "pw-when", month));
  }
  function pickExam(box, id, data, free) {
    header(box, "Count down to");
    const list = node("div", "pw-picks");
    for (const x of free.slice(0, 3)) list.append(btn("pw-text", x.name, () => { Object.assign(data, { name: x.name, date: x.date, exam: x.id }); save(); render(id); renderTray(); }));
    box.append(list, btn("pw-link pw-end", "Something else", () => { editing.add(id); render(id); $("input", els[id]).focus(); }));
  }
  const half = {}; // what was typed so far: ticking something in another widget draws this one again
  function countForm(box, id, data) {
    const exam = data.exam && window.exams.get(data.exam);
    const form = node("form", "pw-form pw-count"), name = node("input"), date = node("input"), hours = node("input"), ok = node("button", "", "Done");
    name.type = "text"; name.placeholder = "What's coming?"; name.maxLength = 40; name.value = exam?.name ?? data.name ?? ""; name.setAttribute("aria-label", "Name");
    date.type = "date"; date.required = true; date.value = exam?.date ?? data.date ?? ""; date.setAttribute("aria-label", "Date");
    hours.type = "number"; hours.min = .5; hours.max = 500; hours.step = .5; hours.placeholder = "Hours to study"; hours.title = "For an exam: splits the hours over the days left. Leave empty for a plain countdown."; hours.value = exam?.hours ?? ""; hours.setAttribute("aria-label", "Hours to study, optional");
    form.append(name, date, hours, ok);
    const fields = [name, date, hours];
    half[id]?.forEach((v, i) => (fields[i].value = v));
    form.oninput = () => (half[id] = fields.map((f) => f.value));
    form.onsubmit = (e) => {
      e.preventDefault(); data.name = name.value.trim(); data.date = date.value; editing.delete(id); delete half[id];
      const same = exam && window.subjects.parse(data.name).text === exam.name;
      if (+hours.value > 0) {
        const x = window.exams.save({ id: exam?.id, name: data.name, subject: exam && (same || exam.subject !== window.exams.guess(exam.name)) ? exam.subject : "", date: data.date, hours: +hours.value });
        data.exam = x.id; data.name = x.name;
        if (!exam) window.toast?.(`Time on ${x.subject} counts toward it`);
      } else if (exam) { data.exam = ""; window.exams.remove(exam.id); }
      save(); render(id); renderTray();
    };
    form.onkeydown = (e) => { if (e.key === "Escape" && data.date) { e.stopPropagation(); editing.delete(id); delete half[id]; render(id); } };
    box.append(form);
  }

  // ---------- Graphs: the same minutes, four ways to look at them ----------
  const STYLES = { bars: ["chart", "Bars"], line: ["trend", "Line"], heat: ["heat", "Heatmap"], rings: ["ring", "Goal rings"] };
  function plotOf(style, size, preview, goals) {
    const today = addDays(new Date(), 0), mon = window.focusData.weekStart(), small = size === "s";
    let days = window.focusData.days();
    if (preview && !Object.values(days).some(Boolean)) days = Object.fromEntries([70, 110, 45, 95, 130, 60, 100, 80, 40, 120, 90, 50, 75, 105].map((m, i) => [ymd(addDays(today, -i)), m]));
    const weeks = { s: 11, m: 26, l: 12 }[size];
    const [from, len, title] = {
      bars: [mon, 7, "This week"],
      line: small ? [addDays(today, -13), 14, "Last 14 days"] : [addDays(today, -29), 30, "Last 30 days"],
      heat: [addDays(mon, -7 * (weeks - 1)), 7 * weeks, `Last ${weeks} weeks`],
      rings: small ? [today, 1, "Today's goal"] : size === "m" ? [mon, 7, "Goals this week"] : [addDays(mon, -21), 28, "Goals, last 4 weeks"],
    }[style];
    const list = Array.from({ length: len }, (_, i) => { const d = addDays(from, i); return { d, min: days[ymd(d)] || 0, goal: (window.dayGoal.get(ymd(d)) || 0) * 60 || 60, set: !!window.dayGoal.get(ymd(d)), now: +d === +today, later: d > today }; });
    const max = Math.max(30, ...list.map((x) => (goals && x.set ? Math.max(x.min, x.goal) : x.min)));
    let side = "", extra = null; const plot = node("div", "pw-plot pw-" + (style === "line" ? "trend" : style) + (goals ? " pw-goaled" : ""));
    const letter = (d) => node("em", "", dayName(d, { weekday: "narrow" }));
    const cell = (x, ...inner) => { const c = node("span", x.now ? "now" : ""); c.append(...inner); c.dataset.i = list.indexOf(x); return c; };
    if (style === "bars") {
      if (!goals) plot.classList.add("thin"); // one piece per subject, like the bars in Stats
      const by = {}; if (!goals) for (const e of window.focusData.sessions(+from)) { const k = ymd(new Date(e.t)), d = (by[k] ||= {}); d[e.subject] = (d[e.subject] || 0) + e.min; }
      for (const x of list) {
        const i = node("i"), t = node("b"), c = cell(x, t, letter(x.d)); i.style.height = x.min ? Math.max(5, (x.min / max) * 100) + "%" : "2px"; t.append(i);
        if (goals && x.set) { const g = node("u"); g.style.bottom = (x.goal / max) * 100 + "%"; t.append(g); if (x.min >= x.goal) c.classList.add("met"); } // the line is that day's goal
        for (const [name, m] of Object.entries(by[ymd(x.d)] || {}).sort((a, b) => b[1] - a[1])) { const s = node("s"); s.style.flexGrow = m; if (name) s.style.setProperty("--c", subjectColor(name)); i.append(s); }
        plot.append(c);
      }
    }
    if (style === "rings") for (const x of list) {
      const pct = Math.min(1, x.min / x.goal) * 100, s = node("b");
      s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="100"/>${pct ? `<circle class="v" cx="12" cy="12" r="10" pathLength="100" stroke-dasharray="${pct} 100"/>` : ""}</svg>`;
      if (small) s.append(node("strong", "", Math.floor((x.min / x.goal) * 100) + "%"));
      plot.append(cell(x, s, ...(size === "m" ? [letter(x.d)] : [])));
    }
    if (style === "heat" && !small) { // the month above the week it starts in
      extra = node("div", "pw-months"); let was = -1, at = -9;
      for (let w = 0; w < weeks; w++) { const d = addDays(from, w * 7 + 6), m = d.getMonth(); if (m !== was && w - at > 2 && w < weeks - 1) { const l = node("em", "", dayName(d, { month: "short" })); l.style.setProperty("--i", w); extra.append(l); at = w; } was = m; }
      const best = list.reduce((a, x) => (x.min > a.min ? x : a)); if (best.min) side = `best day ${fmtMins(best.min)}`;
    }
    if (style === "heat") { plot.style.setProperty("--n", weeks); for (const x of list) { const c = cell(x); c.dataset.l = x.later ? "x" : !x.min ? 0 : x.min < max * .25 ? 1 : x.min < max * .5 ? 2 : x.min < max * .75 ? 3 : 4; plot.append(c); } heatSize.observe(plot); }
    if (style === "line") {
      const X = (i) => (i * 100) / (len - 1), Y = (m) => 100 - (m / max) * 100;
      let p = `M0 ${Y(list[0].min)}`;
      for (let i = 1; i < len; i++) { const c = (X(i - 1) + X(i)) / 2; p += ` C${c} ${Y(list[i - 1].min)} ${c} ${Y(list[i].min)} ${X(i)} ${Y(list[i].min)}`; }
      plot.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="l" d="${p}"/></svg>`;
      const mark = node("i", "pw-mark"), hits = node("div", "pw-hits"); for (const x of list) hits.append(cell(x));
      plot.mark = (x) => { mark.style.left = X(list.indexOf(x)) + "%"; mark.style.top = Y(x.min) + "%"; };
      plot.mark(list[len - 1]); plot.append(mark, hits);
    }
    return { list, plot, title, side, extra };
  }
  // Goal rings: one per weekly goal. Without weekly goals it's the daily goal, a ring per day
  function goalRings(box, size, preview) {
    let list = window.focusData.goals();
    if (preview && !list.length) list = [{ name: "math", mins: 250, target: 360 }, { name: "english", mins: 160, target: 180 }, { name: "chem", mins: 60, target: 120 }].map((g) => ({ ...g, color: subjectColor(g.name), left: g.target - g.mins, daysLeft: 4, pct: (g.mins / g.target) * 100 }));
    if (!list.length) return false;
    const big = (g, mid) => { const c = node("div", "pw-goal-ring"), r = pctRing(Math.min(g.pct, 99.9), g.color); c.title = `${g.name}: ${fmtMins(g.mins)} of ${fmtMins(g.target)}`; c.append(r); if (mid) r.append(node("strong", "", mid)); return c; };
    const say = (g) => (g.mins >= g.target ? "Done" : fmtMins(g.left));
    if (size === "s") { const g = list.find((x) => x.mins < x.target) || list[0]; header(box, g.name, ...(g.mins < g.target ? [small("left")] : [])); box.append(big(g, say(g))); return true; }
    const days = list[0].daysLeft, all = list.slice(0, size === "m" ? 4 : 6), wrap = node("div", "pw-goal-rings");
    header(box, "Goals", ...(days ? [small(days === 1 ? "last day" : `${days} days left`)] : []));
    for (const g of all) { const c = big(g, size === "l" ? say(g) : ""); c.append(node("small", "", g.name)); wrap.append(c); }
    wrap.style.setProperty("--n", size === "m" ? all.length : Math.min(all.length, all.length === 4 ? 2 : 3)); box.append(wrap); return true;
  }
  // Heatmap squares: whole screen pixels, as big as fits. Anything else gets rounded unevenly and the grid looks crooked.
  function fitHeat(plot) {
    const px = (plot.currentCSSZoom || zoom()) * devicePixelRatio, w = plot.clientWidth * px + .5, h = plot.clientHeight * px + .5, n = +plot.style.getPropertyValue("--n");
    let best = [2, 1];
    for (let c = Math.floor(h / 7); c > 2; c--) for (let gap = Math.max(1, Math.ceil(c * .2)); gap <= c * .4; gap++) {
      if (n * c + (n - 1) * gap <= w && 7 * c + 6 * gap <= h && c + gap > best[0] + best[1]) best = [c, gap];
    }
    // the extra hair keeps the browser from rounding a whole pixel down
    for (const el of [plot, plot.previousElementSibling]) if (el) ["--cell", "--gap"].forEach((k, i) => el.style.setProperty(k, (best[i] + .005) / px + "px"));
    // and the first square starts on a whole pixel of the widget
    plot.style.left = plot.style.top = "";
    const a = plot.firstChild.getBoundingClientRect(), b = plot.closest(".pw, .pw-card").getBoundingClientRect();
    for (const side of ["left", "top"]) { const at = (a[side] - b[side]) * devicePixelRatio; plot.style[side] = (Math.round(at) - at + .01) / px + "px"; }
  }
  const heatSize = new ResizeObserver((list) => { for (const x of list) if (x.target.isConnected) fitHeat(x.target); else heatSize.unobserve(x.target); });
  addEventListener("resize", () => document.querySelectorAll(".pw-heat").forEach(fitHeat)); // the browser's own zoom changes the pixels, not the widget's size

  // point at a day: the title and the number above the graph switch to it
  function hoverDays(plot, list, box) {
    const title = $(".pw-h span", box), total = $(".pw-total", box), was = [title.textContent, total?.textContent];
    plot.onpointermove = (e) => {
      const x = list[e.target.closest("[data-i]")?.dataset.i]; if (!x) return;
      const day = dayName(x.d, box.closest('.pw[data-size="s"]') || !total ? { month: "short", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
      title.textContent = total ? day : `${day}: ${fmtMins(x.min)}`; if (total) total.textContent = fmtMins(x.min);
      plot.mark?.(x);
    };
    plot.onpointerleave = () => { title.textContent = was[0]; if (total) total.textContent = was[1]; plot.mark?.(list[list.length - 1]); };
  }

  // ---------- On the page ----------
  const stack = node("div", "pw-stack"), shelf = node("div", "pw-grid"); stack.append(shelf); // the quote, then the widgets
  $(".app").append(stack);
  const nameOf = (id) => KINDS[kindOf(id)].name;
  let arranging = false, clickSoon = 0; // see Rearrange
  const canArrange = () => !phone.matches && !strict() && !body.classList.contains("pw-stacked");
  function iconBtn(icon, label, onclick) { const b = btn("", null, onclick); b.innerHTML = window.icon(icon); b.title = label; b.setAttribute("aria-label", label); return b; }

  function build(id) {
    const kind = KINDS[kindOf(id)], el = node("div", "pw");
    el.dataset.w = kindOf(id);
    el.setAttribute("role", "group"); el.setAttribute("aria-label", nameOf(id));
    const face = node("div", "pw-face"), tools = node("div", "pw-tools");
    if (kind.click) {
      face.onclick = (e) => { if (!e.target.closest("form, button")) kind.click(id); };
      if (kind.title) { face.tabIndex = 0; face.onkeydown = (e) => { if (e.key === "Enter" && e.target === face) kind.click(id); }; }
    }
    face.inert = arranging;
    el.append(face, tools);
    // A double click rearranges, so what one click does on a tile waits a moment to see if a second one comes. Circles and buttons don't wait
    if (kindOf(id) !== "quote") el.addEventListener("click", (e) => {
      if (!e.isTrusted || !e.detail || arranging || !canArrange() || e.target.closest("form, input, textarea, .pw-tools, button:not(.pw-todo)")) return;
      e.stopPropagation(); clearTimeout(clickSoon);
      if (e.detail > 1) return arrange(true);
      clickSoon = setTimeout(() => (e.target.isConnected ? e.target : face).dispatchEvent(new MouseEvent("click", { bubbles: true })), 260);
    }, true);
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") { for (const o of Object.values(els)) o.classList.toggle("picked", o === el); } // no hover there, so a tap shows the bar
      startDrag(e, id, false);
    });
    return el;
  }
  // The bar above a tile: what the widget itself offers, its sizes, remove
  function renderTools(id) {
    const kind = KINDS[kindOf(id)], tools = $(".pw-tools", els[id]), focused = tools.contains(document.activeElement) && document.activeElement.getAttribute("aria-label");
    const group = (...b) => { const g = node("span"); g.append(...b); return g; }, own = kind.tools?.(id, dataOf(id)) || [], parts = [];
    if (own.length) parts.push(group(...own));
    if (kind.sizes) parts.push(group(...["s", "m", "l"].filter((s) => kind.sizes.includes(s)).map((s) => {
      const b = btn("pw-size", null, () => setSize(id, s)); b.dataset.size = s; b.append(node("i")); b.title = SIZE_NAMES[s]; b.setAttribute("aria-label", SIZE_NAMES[s]); b.setAttribute("aria-pressed", s === sizeOf(id)); return b;
    })));
    parts.push(group(iconBtn("close", `Remove ${nameOf(id)}`, () => remove(id))));
    tools.replaceChildren(...parts);
    if (focused) [...tools.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === focused)?.focus();
  }
  const typingIn = (el) => el.contains(document.activeElement) && document.activeElement.matches("input, textarea");
  function render(id, size = shown[id] || sizeOf(id)) {
    const el = els[id], kind = KINDS[kindOf(id)]; if (!el) return;
    renderTools(id);
    const face = $(".pw-face", el);
    if (kindOf(id) === "quote") { if (!face.firstChild) kind.face(face, {}); return; }
    shown[id] = el.dataset.size = size;
    face.className = "pw-face"; face.replaceChildren();
    face.title = (kind.title && !(kindOf(id) === "countdown" && (editing.has(id) || !dataOf(id).date)) ? `${kind.title}. ` : "") + (canArrange() ? "Double-click to rearrange" : "");
    kind.face(face, { id, data: dataOf(id), size, preview: false });
  }
  function refresh() {
    for (const id of Object.keys(els)) if (!typingIn(els[id])) render(id);
    renderTray();
    layout();
  }
  // the quote's own element lives in the page while its widget is off
  function discard(id, el) { if (kindOf(id) === "quote") $(".app").insertBefore(window.quoteBox.el, stack); el.remove(); }

  // ---------- Spots ----------
  const zoom = () => parseFloat(getComputedStyle(root).getPropertyValue("--ui")) || 1;
  const zoomOf = (id) => (kindOf(id) === "quote" ? 1 : parseFloat(els[id] && getComputedStyle(els[id]).getPropertyValue("--ui")) || zoom()); // the quote scales its text instead
  const edge = () => Math.max(20, Math.min(64, innerWidth * .04));
  // Split screen: a window too narrow or too tall for widgets beside the timer. They go under it, and it all grows or shrinks to fill the window
  const bare = matchMedia("(max-width: 280px) and (pointer: fine)"); // a sliver of a window: the clock and its buttons, nothing else
  const isSplit = () => !phone.matches && (innerWidth <= 820 || (innerWidth < 1300 && innerHeight > innerWidth * .9));
  const isStacked = (z) => isSplit() || innerHeight <= 420 || (innerWidth - (z.r - z.l)) / 2 < SIZES.s[0] * zoom() + edge();
  // What the window leaves around the timer
  function roomNow() {
    const k = zoom(), z = window.layout.timerZone();
    return { k, z, mid: (z.l + z.r) / 2, lo: $(".topbar").getBoundingClientRect().bottom + 4, hi: innerHeight - 24, left: edge() };
  }
  const covers = (o, x, y, w, h) => x < o.r - .5 && x + w > o.l + .5 && y < o.b - .5 && y + h > o.t + .5;
  // The clear spot closest to (x, y) for something w by h: right there, or against the edge of whatever is in the way
  function nearest(x, y, w, h, walls, box) {
    if (box.l + w > box.r + .5 || box.t + h > box.b + .5) return null;
    x = Math.max(box.l, Math.min(box.r - w, x)); y = Math.max(box.t, Math.min(box.b - h, y));
    const xs = [x, ...walls.flatMap((o) => [o.l - w, o.r])].filter((v) => v >= box.l && v + w <= box.r + .5), ys = [y, ...walls.flatMap((o) => [o.t - h, o.b])].filter((v) => v >= box.t && v + h <= box.b + .5);
    let best = null;
    for (const a of xs) for (const b of ys) { const d = Math.hypot(a - x, b - y); if ((!best || d < best.d) && !walls.some((o) => covers(o, a, b, w, h))) best = { x: a, y: b, d }; }
    return best;
  }
  const SPLIT_MIN = .8, SPLIT_MAX = 1.3; // smaller than this is hard to read, so then the page scrolls instead
  const center = $(".center"), shared = (k) => { for (const el of [center, stack]) k ? el.style.setProperty("--ui", k) : el.style.removeProperty("--ui"); };
  // The scale that fills the window with the timer, the quote and these tiles, and the size and columns the tiles get. Tiles only get smaller
  // when they'd have to be tiny otherwise
  const UNDER_W = 480; // the quote under the timer gets this much width; its own width setting is for beside the clock
  function fitSplit(ids, quote) {
    shared(1); window.fitClock?.();
    const kids = [...center.children].filter((el) => el.offsetParent).map((el) => el.getBoundingClientRect()).filter((r) => r.height), nudge = $(".plan-nudge.show:not([hidden])");
    stack.style.setProperty("--under", nudge ? nudge.offsetHeight + 12 + "px" : "0px");
    const timer = Math.max(...kids.map((r) => r.bottom)) - Math.min(...kids.map((r) => r.top)), wide = Math.max(...kids.map((r) => r.width));
    const high = innerHeight - $(".topbar").getBoundingClientRect().bottom - 24 - (nudge ? nudge.offsetHeight + 12 : 0), across = innerWidth - 32, row = innerWidth - (innerWidth <= 520 ? 32 : 76); // row: a widget's buttons are a little wider than it is
    const least = nudge ? SPLIT_MIN - .1 : SPLIT_MIN, clamp = (k) => Math.max(least, Math.min(SPLIT_MAX, k)), alone = Math.min((high * .85) / timer, across / wide);
    if (!ids.length) return { k: clamp(quote ? Math.min(alone, (high - 110) / timer) : alone), size: {}, cols: 2 };
    const said = quote ? window.quoteBox.measure(1, Math.min(UNDER_W, innerWidth - 64))[1] + 20 : 0, size = Object.fromEntries(ids.map((id) => [id, sizeOf(id)])), picked = { ...size };
    let best = null;
    for (let cost = 0; ; cost += .08) {
      for (const cols of [1, 2, 4, 6, 8]) {
        if (cols === 1 && ids.some((id) => size[id] !== "s")) continue;
        const { wide: w, rows } = pack(ids, size, cols), k = Math.min(SPLIT_MAX, row / (w * 172 - 16), across / wide, high / (timer + 28 + said + rows * 172 - 16));
        const score = k - cost - (rows - 1) * .15 - (k < least); // one that fits before one that doesn't, and side by side rather than a tower
        if (!best || score > best.score + .001) best = { score, k, size: { ...size }, cols: w };
      }
      const big = ids.filter((id) => size[id] !== "s").sort((a, b) => (a === keep) - (b === keep) || "sml".indexOf(size[b]) - "sml".indexOf(size[a]) || ids.indexOf(b) - ids.indexOf(a))[0];
      if (!big || best.k >= 1) break;
      size[big] = size[big] === "l" && KINDS[kindOf(big)].sizes.includes("m") ? "m" : "s";
    }
    if (best.k >= least) return best;
    // it can't all be on screen: the timer is, and the widgets keep their size below it
    if (row / 328 < SPLIT_MIN) for (const id of ids) picked[id] = "s";
    const cols = [8, 6, 4, 2].find((c) => pack(ids, picked, c).wide * 172 - 16 <= row) || 2, k = Math.max(SPLIT_MIN, Math.min(.9, high / timer, row / (pack(ids, picked, cols).wide * 172 - 16)));
    return { k, size: picked, cols: pack(ids, picked, cols).wide };
  }
  // Pack tiles into rows this many small squares wide, every tile in the first gap it fits
  function pack(list, size, cols) {
    const full = new Set(), at = {};
    for (const id of list) for (let n = 0; !at[id]; n++) {
      const w = size[id] === "s" ? 1 : 2, h = size[id] === "l" ? 2 : 1, c = n % cols, row = Math.floor(n / cols), cells = [];
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cells.push(`${c + i},${row + j}`);
      if (c + w <= cols && !cells.some((x) => full.has(x))) { cells.forEach((x) => full.add(x)); at[id] = [c, row, w, h]; }
    }
    const all = Object.values(at);
    return { at, wide: Math.max(...all.map((a) => a[0] + a[2])), rows: Math.max(...all.map((a) => a[1] + a[3])) };
  }
  // The block of tiles, as close as possible to where it was dragged (left of the timer until then). It is two small squares wide,
  // turns into a row or a column where that fits better, and shrinks tiles only when it has to
  function block(ids, r, pos = st.pos) {
    const { k, z, mid } = r, [S] = SIZES.s, G = 16, step = S + G, list = [...ids], size = Object.fromEntries(list.map((id) => [id, sizeOf(id)]));
    let best = null, cost = 0;
    while (list.length && !(best?.score < 1)) {
      for (const cols of list.some((id) => size[id] !== "s") ? [2, 4] : [2, 4, 1]) {
        const { at, wide, rows } = pack(list, size, cols), W = (wide * step - G) * k, H = (rows * step - G) * k;
        const want = pos ? [(pos.x / 100) * innerWidth - W / 2, (pos.y / 100) * innerHeight - H / 2] : [z.l - Math.max(52 * k, Math.min(110 * k, (z.l - r.left) * .12)) - W, (z.t + z.b - H) / 2];
        const p = nearest(...want, W, H, [z], { l: pos ? 12 : r.left, r: mid + W / 2, t: r.lo, b: r.hi });
        const score = p && p.d * (pos ? 1 : 3) + cost + (cols === 2 ? 0 : 50 * k); // it stays put unless somebody moved it
        if (p && (!best || score < best.score)) best = { score, x: p.x, y: p.y, W, H, at, rows, list: [...list], size: { ...size } };
      }
      const big = list.filter((id) => size[id] !== "s").sort((a, b) => (a === keep) - (b === keep) || "sml".indexOf(size[b]) - "sml".indexOf(size[a]) || list.indexOf(b) - list.indexOf(a))[0];
      cost += (big ? 160 : 700) * k;
      if (big) size[big] = size[big] === "l" && KINDS[kindOf(big)].sizes.includes("m") ? "m" : "s"; else list.pop();
    }
    if (!best) return {};
    best.x += scoot(best, r);
    return Object.fromEntries(best.list.map((id) => { const [c, row, w, h] = best.at[id]; return [id, { x: best.x + c * step * k, y: best.y + row * step * k, w: (w * step - G) * k, h: (h * step - G) * k, size: best.size[id], low: row > 0 && row + h === best.rows }]; }));
  }
  const middle = (tiles) => { const t = Object.values(tiles), l = Math.min(...t.map((p) => p.x)), u = Math.min(...t.map((p) => p.y)); return [(l + Math.max(...t.map((p) => p.x + p.w))) / 2, (u + Math.max(...t.map((p) => p.y + p.h))) / 2]; };
  // On a big screen the block slides right to clear the open dock, if it fits between the dock and the timer. Its saved spot stays the same
  const bigScreen = () => innerWidth >= 2000;
  function scoot({ x, W }, { k, z }) {
    if (!bigScreen() || !body.classList.contains("dock-open") || x >= z.r) return 0;
    const d = $("#dock"), by = (d.offsetLeft + d.offsetWidth + 36) * k - x;
    return by > 0 && x + by + W <= z.l - 28 * k ? by : 0;
  }
  // Everywhere else the dock opens over the page and moves nothing. Tiles it touches blur until it closes
  function underDock() {
    const d = $("#dock"), k = zoom(), open = body.classList.contains("dock-open");
    const cards = open ? [...d.children].filter((c) => c.offsetHeight).map((c) => ({ l: d.offsetLeft * k, r: (d.offsetLeft + d.offsetWidth) * k, t: (d.offsetTop + c.offsetTop - d.scrollTop) * k, b: Math.min(innerHeight, (d.offsetTop + c.offsetTop - d.scrollTop + c.offsetHeight) * k) })) : [];
    for (const id in els) {
      const p = placed[id], under = !!p && !arranging && cards.some((c) => covers(c, p.x - 8, p.y - 8, p.w + 16, p.h + 16));
      els[id].classList.toggle("dock-over", under); if (els[id].inert !== under) els[id].inert = under;
    }
  }
  // Everything on the page something dragged can end up over, with some room around it
  function things(tiles, dock) {
    const list = [], add = (el, pad) => { const b = el?.getBoundingClientRect(); if (b?.width && b.height) list.push({ l: b.left - pad, t: b.top - pad, r: b.right + pad, b: b.bottom + pad, el }); };
    const z = window.layout.timerZone(); if (z) list.push({ ...z, el: $(".center") });
    for (const sel of ["#dock-btn", ".top-actions", ".brand"]) add($(sel), 10);
    if (dock && body.classList.contains("dock-open")) for (const el of document.querySelectorAll(".dock .widget")) add(el, 12);
    for (const id in tiles) { const p = tiles[id]; list.push({ l: p.x - 16, t: p.y - 16, r: p.x + p.w + 16, b: p.y + p.h + 16, el: els[id] }); }
    return list;
  }
  // The quote: where it was dragged, or level with the clock on its right (under the timer if that side is too narrow).
  // It wraps narrower first, then uses smaller text, before it gives up its spot. It never goes left of the timer
  function quoteSpot(tiles, r, pos = st.data.quote?.pos) {
    const q = window.quoteBox, c = $("#clock").getBoundingClientRect(), gap = innerWidth - c.right, mid = c.left + c.width / 2, walls = things(tiles);
    let maxW = Math.min(q.width, innerWidth - 32), cx, cy, best = null;
    if (pos) { cx = (pos.x / 100) * innerWidth; cy = (pos.y / 100) * innerHeight; }
    else if (gap >= 220) { maxW = Math.min(maxW, gap - 48); cx = c.right + Math.min(72, Math.max(32, gap * .12)) + q.measure(1, maxW)[0] / 2; cy = c.top + c.height / 2; }
    else { cx = mid; cy = r.z.b + q.measure(1, maxW)[1] / 2 + 2; }
    search: for (const k of [1, .88, .76, .66]) for (const f of [1, .8, .64]) {
      const mw = Math.max(150, maxW * f), [w, h] = q.measure(k, mw), p = nearest(cx - w / 2, cy - h / 2, w, h, walls, { l: Math.max(8, mid - w / 2), t: 8, r: innerWidth - 8, b: innerHeight - 8 });
      if (!p) continue;
      const score = p.d + (1 - k) * 900 + (1 - mw / maxW) * 260;
      if (!best || score < best.score) best = { score, x: p.x, y: p.y, w, h, fit: [k, mw] };
      if (score < 1) break search; // fits right where it should, at full size
    }
    if (best) q.measure(...best.fit); else if (pos) return quoteSpot(tiles, r, null);
    return best;
  }
  const tileIds = () => Object.keys(st.on).filter((id) => id !== "quote");
  function solve(ids, r) {
    const out = block(ids.filter((id) => id !== "quote"), r), q = ids.includes("quote") && quoteSpot(out, r);
    if (q) out.quote = q;
    return out;
  }
  const whole = (v) => Math.round(v * devicePixelRatio) / devicePixelRatio; // on a whole screen pixel, so what's inside is drawn evenly
  function put(id, p) { const el = els[id], k = zoomOf(id); el.style.left = whole(p.x) / k + "px"; el.style.top = whole(p.y) / k + "px"; el.style.translate = ""; el.classList.toggle("under", !!p.low || p.y - 40 * zoom() < $(".topbar").getBoundingClientRect().bottom); }
  // slide the widgets from where they were (rects by id) to where they are now
  function slide(before) {
    for (const id in before) {
      for (const a of els[id].getAnimations()) if (a.id === "slide") a.cancel(); // still on its way from last time
      const k = zoomOf(id), was = before[id], now = els[id].getBoundingClientRect(), dx = (was.left - now.left) / k, dy = (was.top - now.top) / k, how = { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" };
      if (!was.width || !now.width) continue;
      if (Math.abs(dx) + Math.abs(dy) > 1) els[id].animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], { ...how, id: "slide" });
      if (id !== "quote" && Math.abs(was.width - now.width) + Math.abs(was.height - now.height) > 12) { // another size: grow into it
        els[id].animate([{ width: was.width / k + "px", height: was.height / k + "px" }, {}], how);
        $(".pw-face", els[id]).animate([{ opacity: 0 }, { opacity: 0, offset: .2 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
      }
    }
  }

  // the clock leaves room when there is something next to it (see fitClock)
  function beside(on) { if (body.classList.contains("pw-beside") !== !!on) { body.classList.toggle("pw-beside", !!on); window.fitClock?.(); } }
  function layout(glide) {
    if (drag?.moved) return;
    const split = isSplit(), alone = phone.matches || strict() || bare.matches;
    body.classList.toggle("split", split); shared(0);
    if (split && alone) { body.classList.remove("pw-stacked"); beside(false); shared(fitSplit([], false).k); window.fitClock?.(); }
    if (alone) { arrange(false); body.classList.remove("pw-stacked", "pw-has-focus"); beside(false); return; }
    const ids = Object.keys(st.on);
    beside(ids.length && !split && innerHeight > 420); if (center.style.getPropertyValue("--ui") === "") window.fitClock?.();
    const z = window.layout.timerZone();
    if (!z) return;
    const stacked = ids.some((id) => kindOf(id) !== "quote") && isStacked(z);
    const before = {};
    for (const id of ids) if (els[id]?.isConnected) before[id] = els[id].getBoundingClientRect();
    body.classList.toggle("pw-stacked", stacked); if (stacked) arrange(false);
    const fit = stacked || split ? fitSplit(stacked ? tileIds() : [], !!st.on.quote) : null;
    if (fit) { shared(fit.k); shelf.style.setProperty("--cols", fit.cols); window.fitClock?.(); }
    placed = stacked ? {} : solve(ids, roomNow());
    for (const id of ids) {
      const home = !stacked ? body : id === "quote" ? stack : shelf, size = placed[id]?.size || fit?.size[id] || sizeOf(id), fresh = !els[id];
      if (fresh) els[id] = build(id);
      if (els[id].parentNode !== home) home.append(els[id]);
      if (fresh || (size && shown[id] !== size && !typingIn(els[id]))) render(id, size);
      if (id !== "quote") els[id].style.order = ids.indexOf(id);
      els[id].classList.toggle("nofit", !stacked && !placed[id]);
      if (stacked) { els[id].style.left = els[id].style.top = ""; els[id].classList.remove("under"); } else if (placed[id]) put(id, placed[id]);
    }
    if (st.on.quote && stacked) window.quoteBox.fit(Math.min(UNDER_W * (fit?.k || 1), innerWidth - 64), 400, Infinity); // the width grows with the text, so it wraps like it was measured
    if (stacked && st.on.quote && !before.quote) soon(); // its text has the right size only now that it's in there
    if (glide) slide(before);
    underDock();
    // the widget says the same thing as the line under the timer, so only one of them shows
    body.classList.toggle("pw-has-focus", !!els.focus && !els.focus.classList.contains("nofit"));
  }

  const count = () => Object.keys(st.on).filter((id) => id !== "quote").length;
  const isFull = (kind) => {
    if (kind === "quote" || count() < MAX) return false;
    window.toast?.("Four widgets is the limit. Remove one first."); return true;
  };
  // a second countdown or graph gets an id of its own; one that had to go before comes back as it was
  const newId = (kind) => (!(st.on[kind] && KINDS[kind].multi) ? kind : Object.keys(st.data).find((id) => id.startsWith(kind + "-") && !st.on[id]) || `${kind}-${uid()}`);
  function setSize(id, size) {
    dataOf(id).size = size; keep = id; save();
    layout(true); render(id); renderTray();
    if (shown[id] !== size) window.toast?.(`${SIZE_NAMES[size]} doesn't fit in this window`);
    $(".pw-face", els[id]).animate([{ opacity: .2 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }
  function add(kind) {
    if (isFull(kind)) return;
    if (kind === "quote") return window.quoteBox.set(true); // comes back through quote-changed
    const id = newId(kind);
    st.on[id] = 1; save();
    layout(); renderTray(); appear(id);
    if (els[id]?.classList.contains("nofit")) return window.toast?.("Added, but this window is too small to show it");
    startTyping(id);
  }
  const appear = (id) => els[id]?.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
  // ones that start empty: clear the tray out of the way and start typing
  function startTyping(id) {
    const kind = kindOf(id), data = dataOf(id);
    if (!(kind === "habits" && !data.items?.length) && !(kind === "countdown" && !data.date) && !(kind === "note" && !data.text)) return;
    openTray(false);
    setTimeout(() => { const i = els[id] && $("input, textarea", els[id]); i?.focus({ preventScroll: true }); if (body.classList.contains("pw-stacked")) i?.scrollIntoView({ block: "center" }); }, 60);
  }
  function remove(id) {
    const el = els[id];
    delete st.on[id]; delete els[id]; delete shown[id]; delete placed[id]; editing.delete(id); if (keep === id) keep = "";
    if (id.includes("-")) delete st.data[id];
    delete drafts[id]; delete half[id]; adding.delete(id);
    save(); if (!tileIds().length) arrange(false);
    if (id === "quote") { // switch it off right away and fade out a copy
      const copy = window.quoteBox.el.cloneNode(true); copy.removeAttribute("id");
      discard(id, el); $(".pw-face", el).append(copy); body.append(el);
      window.quoteBox.set(false);
    }
    el.style.pointerEvents = "none";
    el.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .9 }], { duration: 180, easing: "ease-in", fill: "forwards" }).onfinish = () => { el.remove(); layout(true); };
    renderTray();
  }
  // Quotes can also be switched on and off from Settings
  function syncQuote() {
    if (drag?.moved) return;
    const q = window.quoteBox, was = st.on.quote;
    if (q.on && !was) {
      st.on.quote = 1; save();
    } else if (!q.on && was) {
      delete st.on.quote; delete placed.quote; save();
      if (els.quote) { discard("quote", els.quote); delete els.quote; }
    }
    layout(); renderTray();
    if (q.on && !was && tray.classList.contains("open")) appear("quote");
  }

  // ---------- Drag ----------
  // The quote moves on its own and the widgets as one block. While rearranging or with the tray open, or when a widget comes
  // out of the tray, a single widget moves instead and the others make room
  const guides = node("div", "pw-guides"), bin = node("div", "pw-bin");
  body.append(guides, bin);

  function startDrag(e, id, fromTray) {
    if (e.button > 0 || drag || body.classList.contains("pw-stacked") || e.target.closest("input, textarea, .pw-tools, .pw-form button")) return;
    if (fromTray && isStacked(window.layout.timerZone())) return;
    if (fromTray) { if (st.on[id] && !KINDS[id].multi) return; id = newId(id); }
    drag = { id, fromTray, sx: e.clientX, sy: e.clientY, src: e.currentTarget, moved: false };
    addEventListener("pointermove", moveDrag);
    addEventListener("pointerup", endDrag);
    addEventListener("pointercancel", cancelDrag);
    document.addEventListener("keydown", escDrag, true);
  }
  function lift() {
    if (drag.fromTray && isFull(drag.id)) { stopDrag(); return false; }
    const { id } = drag, k = zoomOf(id), quote = kindOf(id) === "quote", r = roomNow();
    drag.moved = true; clearTimeout(clickSoon);
    let el = els[id];
    if (drag.fromTray) {
      if (quote) window.quoteBox.set(true);
      el = build(id);
      body.append(el);
      els[id] = el; render(id, sizeOf(id));
      if (quote) window.quoteBox.fit(320, 260);
    }
    drag.el = el;
    const from = (drag.fromTray ? drag.src : el).getBoundingClientRect();
    if (drag.fromTray) { el.style.left = from.left / k + "px"; el.style.top = from.top / k + "px"; }
    drag.w = el.offsetWidth * k; drag.h = el.offsetHeight * k;
    drag.dx = Math.min(drag.w - 10, drag.sx - from.left); drag.dy = Math.min(drag.h - 6, drag.sy - from.top);
    drag.room = r; drag.mode = quote ? "quote" : drag.fromTray || tray.classList.contains("open") || (arranging && tileIds().length > 1) ? "sort" : "all";
    drag.order = tileIds().filter((x) => x !== id || drag.mode === "all").sort((a, b) => (placed[a]?.y ?? 1e6) - (placed[b]?.y ?? 1e6) || (placed[a]?.x ?? 1e6) - (placed[b]?.x ?? 1e6)); // as they read on the page
    drag.held = drag.mode === "all" ? drag.order.filter((x) => placed[x]) : [id];
    if (drag.mode === "all") { [drag.cx, drag.cy] = middle(Object.fromEntries(drag.held.map((x) => [x, placed[x]]))); drag.from = Object.fromEntries(drag.held.map((x) => [x, { ...placed[x] }])); }
    if (drag.mode !== "sort") drag.over = things(quote ? Object.fromEntries(Object.entries(placed).filter(([x]) => x !== "quote")) : placed.quote ? { quote: placed.quote } : {}, true);
    // everything held follows the pointer by the same offset: `to` is where it should be, `now` is where it is
    drag.base = drag.fromTray ? { x: from.left, y: from.top } : placed[id];
    drag.now = drag.to = [from.left - drag.base.x, from.top - drag.base.y];
    for (const x of drag.held) {
      const e = els[x], [ox, oy] = drag.mode === "all" ? [drag.cx - placed[x].x, drag.cy - placed[x].y] : [drag.dx, drag.dy];
      for (const a of e.getAnimations()) if (!(a instanceof CSSTransition)) a.cancel(); // caught while still gliding
      e.style.transformOrigin = `${ox / zoomOf(x)}px ${oy / zoomOf(x)}px`; // the block lifts as one piece
      clearTimeout(e.landing); e.classList.remove("landing"); e.classList.add("held");
    }
    follow();
    drag.bin = drag.fromTray || arranging || tray.classList.contains("open");
    bin.textContent = drag.fromTray ? "Drop here to cancel" : "Drop here to remove"; bin.hidden = !drag.bin;
    outline([]);
    body.classList.add("pw-drag");
    getSelection()?.removeAllRanges();
    return true;
  }
  function moveDrag(e) {
    if (!drag.moved && (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5 || !lift())) return;
    e.preventDefault();
    const b = bin.getBoundingClientRect();
    drag.out = drag.bin && e.clientX > b.left - 30 && e.clientX < b.right + 30 && e.clientY > b.top - 20;
    bin.classList.toggle("over", drag.out); drag.el.classList.toggle("going", drag.out);
    if (drag.mode === "all") return moveAll(e.clientX - drag.sx, e.clientY - drag.sy);
    const inside = drag.mode === "quote" && !drag.bin, x = e.clientX - drag.dx, y = e.clientY - drag.dy;
    drag.x = inside ? Math.max(8, Math.min(innerWidth - drag.w - 8, x)) : x; drag.y = inside ? Math.max(8, Math.min(innerHeight - drag.h - 8, y)) : y;
    drag.to = [drag.x - drag.base.x, drag.y - drag.base.y];
    if (drag.mode === "sort") return aim(x + drag.w / 2, y + drag.h / 2);
    frost([{ x: drag.x, y: drag.y, w: drag.w, h: drag.h }]);
  }
  // Glide after the pointer, a few hundredths of a second behind it, so small shakes and jumps are smoothed out
  function follow() {
    const d = drag; let last = performance.now(), at = "";
    const step = (t) => {
      if (drag !== d) return;
      const f = 1 - Math.exp(-Math.max(0, t - last) / 40); last = Math.max(last, t);
      d.now = d.now.map((v, i) => (Math.abs(d.to[i] - v) < .1 ? d.to[i] : v + (d.to[i] - v) * f));
      if (at !== (at = d.now.join())) for (const x of d.held) els[x].style.translate = d.now.map((v) => v / zoomOf(x) + "px").join(" ");
      requestAnimationFrame(step);
    };
    step(last);
  }
  const percent = (x, y) => ({ x: (x / innerWidth) * 100, y: (y / innerHeight) * 100 });
  // What the dragged thing is over frosts, so it stays easy to read
  function frost(rects) {
    for (const o of drag?.over || []) {
      const under = rects.some((p) => covers(o, p.x, p.y, p.w, p.h));
      if (o.el.matches(".center")) body.classList.toggle("pw-over", under); else o.el.classList.toggle("q-under", under);
    }
  }
  function moveAll(dx, dy) {
    const { from, held, room } = drag, t = held.map((x) => from[x]);
    dx = Math.max(12 - Math.min(...t.map((p) => p.x)), Math.min(innerWidth - 12 - Math.max(...t.map((p) => p.x + p.w)), dx));
    dy = Math.max(12 - Math.min(...t.map((p) => p.y)), Math.min(innerHeight - 12 - Math.max(...t.map((p) => p.y + p.h)), dy));
    drag.to = [dx, dy];
    drag.pos = percent(drag.cx + dx, drag.cy + dy);
    frost(t.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })));
    // outlines show where it lands when that isn't right here
    const land = block(tileIds(), room, drag.pos), here = held.every((x) => land[x] && land[x].size === from[x].size && Math.hypot(land[x].x - from[x].x - dx, land[x].y - from[x].y - dy) < 24);
    outline(here ? [] : Object.values(land));
  }
  let marks = [], marksSoon = 0;
  function outline(list) {
    clearTimeout(marksSoon);
    const far = list.length && marks.length && Math.hypot(list[0].x - marks[0].x, list[0].y - marks[0].y) > 60;
    if (far) marksSoon = setTimeout(mark, 90, list); else mark(list); // no flashing back and forth between two spots
  }
  function mark(list) {
    marks = list;
    while (guides.children.length < list.length) guides.append(node("i"));
    [...guides.children].forEach((g, i) => {
      const p = list[i], fresh = p && !g.classList.contains("on");
      if (p) {
        if (fresh) g.style.transition = "none"; // fade in right there instead of flying in
        Object.assign(g.style, { translate: `${p.x}px ${p.y}px`, width: p.w + "px", height: p.h + "px", borderRadius: 22 * zoom() + "px" });
        if (fresh) { g.offsetWidth; g.style.transition = ""; }
      }
      g.classList.toggle("on", !!p);
    });
  }
  // Try the held tile in every place of the order, take the one closest to the pointer and let the others make room
  function aim(cx, cy) {
    const { id, order, room } = drag;
    let best = { at: -1, tiles: block(order, room) }, bd = Infinity;
    if (!drag.out) for (let at = 0; at <= order.length; at++) {
      const tiles = block([...order.slice(0, at), id, ...order.slice(at)], room), p = tiles[id], d = p ? Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy) : 1e6;
      if (d < bd) { bd = d; best = { at, tiles, spot: p }; }
    }
    if (best.at === drag.at) return;
    drag.at = best.at;
    outline(best.at >= 0 && best.spot ? [best.spot] : []);
    const before = Object.fromEntries(order.filter((x) => placed[x]).map((x) => [x, els[x].getBoundingClientRect()]));
    for (const x of order) {
      const t = best.tiles[x]; els[x].classList.toggle("nofit", !t); if (!t) continue;
      if (shown[x] !== t.size && !typingIn(els[x])) render(x, t.size);
      put(x, t);
    }
    slide(before);
  }
  function stopDrag(stillDown) {
    removeEventListener("pointermove", moveDrag);
    removeEventListener("pointerup", endDrag);
    removeEventListener("pointercancel", cancelDrag);
    document.removeEventListener("keydown", escDrag, true);
    const d = drag; if (d.moved && d.over) frost([]); drag = null; outline([]);
    if (!d.moved) return null;
    body.classList.remove("pw-drag"); bin.classList.remove("over");
    for (const x of d.held) { // stays above the rest until it has settled
      const e = els[x]; e.classList.remove("held", "going"); e.classList.add("landing");
      e.landing = setTimeout(() => e.classList.remove("landing"), 420);
    }
    // the click that follows a drag must not open or tick anything
    const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
    addEventListener("click", eat, { capture: true, once: true });
    const done = () => setTimeout(() => removeEventListener("click", eat, true), 0);
    if (stillDown) addEventListener("pointerup", done, { capture: true, once: true }); else done(); // after Esc that click only comes when the button is let go
    return d;
  }
  function endDrag() {
    const d = stopDrag(); if (!d) return;
    if (d.out && !d.fromTray) return remove(d.id);
    if (d.out || d.at < 0) return putBack(d);
    if (d.mode === "quote") {
      const c = [d.x + d.w / 2, d.y + d.h / 2]; st.on.quote = 1;
      dataOf("quote").pos = percent(...c);
      const tiles = Object.fromEntries(Object.entries(placed).filter(([x]) => x !== "quote")), home = quoteSpot(tiles, d.room, null);
      if (home && Math.hypot(home.x + home.w / 2 - c[0], home.y + home.h / 2 - c[1]) < 28) delete st.data.quote.pos; // close to its usual spot: back to that exactly
    } else if (d.mode === "all") {
      const home = block(tileIds(), d.room, null), c = Object.keys(home).length && middle(home);
      st.pos = d.pos;
      if (c && Math.hypot(c[0] - (d.pos.x / 100) * innerWidth, c[1] - (d.pos.y / 100) * innerHeight) < 28) delete st.pos;
    } else st.on = Object.fromEntries([...d.order.slice(0, d.at), d.id, ...d.order.slice(d.at), ...(st.on.quote ? ["quote"] : [])].map((id) => [id, 1]));
    save();
    layout(true); renderTray();
    if (d.fromTray) startTyping(d.id);
  }
  function putBack(d) {
    if (d.fromTray) { delete els[d.id]; delete shown[d.id]; if (d.id.includes("-")) delete st.data[d.id]; discard(d.id, d.el); if (d.id === "quote") window.quoteBox.set(false); }
    layout(true);
  }
  function cancelDrag(e) { const d = stopDrag(e?.type === "keydown"); if (d) putBack(d); }
  function escDrag(e) { if (e.key === "Escape") { e.stopPropagation(); cancelDrag(e); } }

  // ---------- Rearrange ----------
  // Double-click a widget: everything else blurs, and each one can be dragged to another place in the grid, resized or removed
  const veil = node("div", "pw-veil"), finish = node("div", "pw-finish"), finishBtn = btn("", "Done", () => arrange(false));
  finish.append(node("span", "", "Drag to rearrange"), finishBtn); body.append(veil, finish);
  function arrange(on) {
    if (on === arranging || (on && (!canArrange() || !tileIds().length))) return;
    if (on) openTray(false);
    clearTimeout(clickSoon); arranging = on; body.classList.toggle("pw-arrange", on);
    for (const el of [$(".app"), $("#dock")]) { if (on) el.wasInert = el.inert; el.inert = on || el.wasInert; }
    for (const id in els) $(".pw-face", els[id]).inert = on;
    underDock();
    if (on) finishBtn.focus({ preventScroll: true }); else finishBtn.blur();
  }
  veil.onclick = () => arrange(false);
  document.addEventListener("keydown", (e) => {
    if (!arranging || drag || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopPropagation(); // the timer's shortcuts wait until this is done
    if (e.key === "Escape") { e.preventDefault(); arrange(false); }
  }, true);
  addEventListener("close-overlays", () => arrange(false));
  addEventListener("overlay-change", () => { if (body.classList.contains("overlay-open")) arrange(false); });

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
    KINDS[kind].face(f, { id: kind, data: st.data[kind] || {}, size: "s", preview: true });
    return f;
  }
  function renderTray() {
    if (!tray.classList.contains("open")) return;
    const focused = document.activeElement?.dataset?.add, scrolled = cards.scrollTop;
    const full = count() >= MAX; tray.classList.toggle("full", full);
    hint.textContent = full ? `${MAX} of ${MAX} on the page. Remove one to add another` : `${count()} of ${MAX} on the page. ${isStacked(window.layout.timerZone()) ? "Tap" : "Drag or tap"} to add${tileIds().length > 1 && !isStacked(window.layout.timerZone()) ? ", drag one on the page to rearrange" : ""}`;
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
    if (on) { showAll = false; arrange(false); }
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
  new MutationObserver(() => { if (isSplit()) layout(true); }).observe($(".plan-nudge"), { attributes: true, attributeFilter: ["class", "hidden"] }); // it needs some of the room
  if (window.ResizeObserver) new ResizeObserver(soon).observe($("#clock"));
  addEventListener("load", soon);
  document.fonts?.ready.then(soon);
  addEventListener("live-clock", () => setTimeout(() => layout(true), 60));
  // its cards grow, shrink and fold up while it's open
  addEventListener("dock-changed", () => (bigScreen() ? layout(true) : underDock()));
  if (window.ResizeObserver) { const ro = new ResizeObserver(underDock); for (const c of $("#dock").children) ro.observe(c); }
  for (const ev of ["todos-changed", "focus-stats", "session-note", "durations-changed"]) addEventListener(ev, refresh);
  addEventListener("overlay-change", () => { if (!body.classList.contains("overlay-open")) refresh(); });
  addEventListener("strict-changed", () => { if (strict()) openTray(false); refresh(); });
  addEventListener("quote-changed", syncQuote);
  addEventListener("quote-home", () => { delete dataOf("quote").pos; save(); layout(true); });
  let day = ymd(new Date());
  setInterval(() => { const d = ymd(new Date()); if (d !== day) { day = d; refresh(); } }, 30000);
  store.onOtherTab(KEY, () => {
    if (drag) return;
    st = load();
    for (const id of Object.keys(els)) if (!st.on[id]) { discard(id, els[id]); delete els[id]; delete placed[id]; }
    refresh();
  });
  syncQuote();
})();
