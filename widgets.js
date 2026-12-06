/* Side dock: to-do list + calendar. Saved in localStorage. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = "focus-timer:widgets:v1";

  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => ymd(new Date());
  const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  let w;
  try { w = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { w = {}; }
  w = {
    open: window.innerWidth > 900,
    collapsed: { todo: false, cal: false },
    filter: "all",
    todos: [],
    focusLog: {},              // { "2026-12-06": minutes }
    calMonth: null,            // "2026-12"
    selected: todayStr(),
    ...w,
  };
  const save = () => localStorage.setItem(KEY, JSON.stringify(w));

  // ---------- Dock open / collapse ----------
  const dock = $("#dock");
  function applyDock() {
    dock.classList.toggle("open", w.open);
    document.body.classList.toggle("dock-open", w.open);
    for (const k of ["todo", "cal"]) {
      const sec = k === "todo" ? $("#w-todo") : $("#w-cal");
      sec.classList.toggle("collapsed", w.collapsed[k]);
      $(".w-toggle", sec).textContent = (w.collapsed[k] ? "▸ " : "▾ ") + (k === "todo" ? "To-do" : "Calendar");
    }
  }
  const toggleDock = () => { w.open = !w.open; save(); applyDock(); };
  $("#dock-btn").onclick = toggleDock;
  window.addEventListener("toggle-dock", toggleDock);
  $$(".w-toggle").forEach((b) => (b.onclick = () => { w.collapsed[b.dataset.w] = !w.collapsed[b.dataset.w]; save(); applyDock(); }));

  // ---------- To-do ----------
  const list = $("#todo-list");
  const fmtDate = (s) => {
    if (!s) return "";
    const t = todayStr();
    const tm = ymd(new Date(Date.now() + 864e5));
    if (s === t) return "Today";
    if (s === tm) return "Tomorrow";
    return parseYmd(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  function visibleTodos() {
    const t = todayStr();
    return w.todos.filter((x) =>
      w.filter === "open" ? !x.done :
      w.filter === "done" ? x.done :
      w.filter === "today" ? x.date === t || (!x.done && x.date && x.date < t) :
      true);
  }

  function addTodo(text, date = "") {
    text = text.trim();
    if (!text) return;
    w.todos.push({ id: uid(), text, done: false, date });
    save(); renderAll();
  }

  function renderTodos() {
    const items = visibleTodos();
    const open = w.todos.filter((x) => !x.done).length;
    $("#todo-count").textContent = w.todos.length ? `${open} left` : "";
    $$(".todo-filters [data-f]").forEach((b) => b.classList.toggle("active", b.dataset.f === w.filter));
    list.innerHTML = "";
    if (!items.length) {
      list.innerHTML = `<li class="empty">${w.todos.length ? "Nothing here." : "No tasks yet. Add one above."}</li>`;
      return;
    }
    const t = todayStr();
    for (const item of items) list.appendChild(todoRow(item, t));
  }

  function todoRow(item, t) {
    const li = document.createElement("li");
    li.className = "todo" + (item.done ? " done" : "");
    li.draggable = true;
    li.dataset.id = item.id;

    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = item.done; cb.title = "Mark done";
    cb.onchange = () => { item.done = cb.checked; save(); renderAll(); };

    const txt = document.createElement("input");
    txt.type = "text"; txt.className = "todo-text"; txt.value = item.text; txt.maxLength = 140;
    txt.onchange = () => {
      const v = txt.value.trim();
      if (!v) { w.todos = w.todos.filter((x) => x !== item); } else item.text = v;
      save(); renderAll();
    };
    txt.onkeydown = (e) => { if (e.key === "Enter" || e.key === "Escape") txt.blur(); };

    const date = document.createElement("label");
    date.className = "chip" + (item.date && !item.done && item.date < t ? " late" : "") + (item.date ? "" : " empty");
    date.title = "Due date";
    const dlabel = document.createElement("span"); dlabel.textContent = item.date ? fmtDate(item.date) : "📅";
    const dinput = document.createElement("input"); dinput.type = "date"; dinput.value = item.date || "";
    dinput.onchange = () => { item.date = dinput.value; save(); renderAll(); };
    date.append(dlabel, dinput);

    const focusBtn = document.createElement("button");
    focusBtn.className = "mini"; focusBtn.textContent = "▶"; focusBtn.title = "Focus on this";
    focusBtn.onclick = () => {
      const ti = $("#task-input");
      ti.value = item.text; ti.dispatchEvent(new Event("input"));
      flash(ti);
    };

    const del = document.createElement("button");
    del.className = "mini del"; del.textContent = "✕"; del.title = "Delete";
    del.onclick = () => { w.todos = w.todos.filter((x) => x !== item); save(); renderAll(); };

    li.append(cb, txt, date, focusBtn, del);

    // Drag to reorder
    li.addEventListener("dragstart", (e) => { if (e.target.matches("input")) return e.preventDefault(); li.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
    li.addEventListener("dragend", () => {
      li.classList.remove("dragging");
      const order = $$(".todo", list).map((el) => el.dataset.id);
      const shown = new Set(order);
      const hidden = w.todos.filter((x) => !shown.has(x.id));
      w.todos = order.map((id) => w.todos.find((x) => x.id === id)).filter(Boolean).concat(hidden);
      save(); renderCalendar();
    });
    return li;
  }

  list.addEventListener("dragover", (e) => {
    const dragging = $(".dragging", list);
    if (!dragging) return;
    e.preventDefault();
    const after = $$(".todo:not(.dragging)", list).find((el) => e.clientY < el.getBoundingClientRect().top + el.offsetHeight / 2);
    after ? list.insertBefore(dragging, after) : list.appendChild(dragging);
  });

  function flash(el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }

  $("#todo-form").onsubmit = (e) => {
    e.preventDefault();
    addTodo($("#todo-new").value, $("#todo-date").value);
    $("#todo-new").value = ""; $("#todo-date").value = "";
  };
  $$(".todo-filters [data-f]").forEach((b) => (b.onclick = () => { w.filter = b.dataset.f; save(); renderTodos(); }));
  $("#todo-clear").onclick = () => { w.todos = w.todos.filter((x) => !x.done); save(); renderAll(); };

  // ---------- Calendar ----------
  function monthDate() {
    if (w.calMonth) { const [y, m] = w.calMonth.split("-").map(Number); return new Date(y, m - 1, 1); }
    const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1);
  }
  function setMonth(d) { w.calMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; save(); renderCalendar(); }

  $("#cal-prev").onclick = () => { const d = monthDate(); setMonth(new Date(d.getFullYear(), d.getMonth() - 1, 1)); };
  $("#cal-next").onclick = () => { const d = monthDate(); setMonth(new Date(d.getFullYear(), d.getMonth() + 1, 1)); };
  $("#cal-today").onclick = () => { w.selected = todayStr(); setMonth(new Date()); };

  function renderCalendar() {
    const first = monthDate();
    $("#cal-title").textContent = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const grid = $("#cal-grid");
    grid.innerHTML = "";
    // weekday headers, starting Sunday
    const base = new Date(2023, 0, 1); // a Sunday
    for (let i = 0; i < 7; i++) {
      const h = document.createElement("div"); h.className = "dow";
      h.textContent = new Date(base.getFullYear(), 0, 1 + i).toLocaleDateString(undefined, { weekday: "narrow" });
      grid.appendChild(h);
    }
    const start = new Date(first); start.setDate(1 - first.getDay());
    const t = todayStr();
    const byDate = {};
    for (const x of w.todos) if (x.date) (byDate[x.date] ||= []).push(x);
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const s = ymd(d);
      const b = document.createElement("button");
      b.className = "day";
      if (d.getMonth() !== first.getMonth()) b.classList.add("other");
      if (s === t) b.classList.add("today");
      if (s === w.selected) b.classList.add("sel");
      b.textContent = d.getDate();
      const tasks = byDate[s] || [];
      const mins = w.focusLog[s] || 0;
      if (tasks.length || mins) {
        const dots = document.createElement("i"); dots.className = "dots";
        if (tasks.some((x) => !x.done)) dots.insertAdjacentHTML("beforeend", "<b class='task'></b>");
        else if (tasks.length) dots.insertAdjacentHTML("beforeend", "<b class='task done'></b>");
        if (mins) dots.insertAdjacentHTML("beforeend", "<b class='focus'></b>");
        b.appendChild(dots);
      }
      b.title = [tasks.length ? `${tasks.length} task${tasks.length > 1 ? "s" : ""}` : "", mins ? `${mins} min focused` : ""].filter(Boolean).join(" · ");
      b.onclick = () => { w.selected = s; save(); renderCalendar(); };
      grid.appendChild(b);
    }
    renderDay();
  }

  function renderDay() {
    const s = w.selected;
    const box = $("#cal-day");
    const d = parseYmd(s);
    const mins = w.focusLog[s] || 0;
    const tasks = w.todos.filter((x) => x.date === s);
    const label = s === todayStr() ? "Today" : d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
    box.innerHTML = `
      <div class="day-head"><strong></strong><span class="focus-stat"></span></div>
      <ul class="day-tasks"></ul>
      <form class="day-add" autocomplete="off"><input type="text" placeholder="Add a task for this day…" maxlength="140" /><button class="add-btn" title="Add">＋</button></form>`;
    $(".day-head strong", box).textContent = label;
    $(".focus-stat", box).textContent = mins ? `🍅 ${fmtMins(mins)} focused` : "";
    const ul = $(".day-tasks", box);
    if (!tasks.length) ul.innerHTML = `<li class="empty">No tasks on this day.</li>`;
    for (const x of tasks) {
      const li = document.createElement("li");
      li.className = x.done ? "done" : "";
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = x.done;
      cb.onchange = () => { x.done = cb.checked; save(); renderAll(); };
      const span = document.createElement("span"); span.textContent = x.text;
      li.append(cb, span); ul.appendChild(li);
    }
    $(".day-add", box).onsubmit = (e) => {
      e.preventDefault();
      const inp = $("input", e.target);
      addTodo(inp.value, s);
    };
  }

  const fmtMins = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + "m" : ""}`.trim() : `${m}m`);

  window.addEventListener("focus-complete", (e) => {
    const s = todayStr();
    w.focusLog[s] = (w.focusLog[s] || 0) + (e.detail?.minutes || 0);
    save(); renderCalendar();
  });

  function renderAll() { renderTodos(); renderCalendar(); }

  // Refresh "today" if the page stays open past midnight
  let lastDay = todayStr();
  setInterval(() => { if (todayStr() !== lastDay) { lastDay = todayStr(); renderAll(); } }, 60000);

  applyDock();
  renderAll();
})();
