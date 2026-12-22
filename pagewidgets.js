// Widgets on the main page: a tray to pick from, and spots beside the timer they snap to.
// In small windows there is no room beside the timer, so they stack under it instead. Phones show only the timer.
(() => {
  const KEY = "focus-timer:page-widgets:v1";
  const WIDTH = 232;
  const NAMES = { focus: "Today's focus", todos: "Next to-dos", countdown: "Countdown" };
  const SPOTS = ["l2", "r2", "l1", "r1", "l3", "r3"]; // order a tapped widget tries them in
  const root = document.documentElement, body = document.body;
  const $ = (s, el = document) => el.querySelector(s);
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const fmtMins = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`; };
  const shortDate = (s) => parseYmd(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  let st;
  try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { st = {}; }
  st = { on: {}, count: { name: "", date: "" }, ...st };
  for (const id of Object.keys(st.on)) if (!NAMES[id]) delete st.on[id];
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));

  const els = {};          // id -> element on the page
  let editing = false;     // the countdown's name and date are being typed
  let drag = null;
  const phone = matchMedia("(max-width: 600px), (max-height: 500px) and (pointer: coarse)"); // same as "Phones: just the timer" in style.css

  // ---------- What each widget shows ----------
  const faces = {
    focus(box) {
      const { done, goal, streak } = window.focusToday();
      box.append(node("div", "pw-h", "Today"), node("div", "pw-big", fmtMins(done)));
      if (goal) {
        const bar = node("div", "pw-bar"), fill = node("i");
        fill.style.width = Math.min(100, (done / goal) * 100) + "%";
        bar.append(fill); box.append(bar);
      }
      const sub = [goal && (done >= goal ? "Goal reached" : `of ${fmtMins(goal)}`), streak > 1 && `${streak} days in a row`].filter(Boolean).join(" \u00b7 ");
      if (sub) box.append(node("div", "pw-sub", sub));
    },
    todos(box, preview, max = 3) {
      const today = ymd(new Date());
      const open = window.todoStore.todos.filter((t) => !t.done);
      // overdue and dated ones first, soonest on top; the rest keep their order
      const next = [...open.filter((t) => t.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), ...open.filter((t) => !t.date)];
      box.append(node("div", "pw-h", "Next up"));
      if (!next.length) {
        box.append(node("div", "pw-sub", "Nothing on your list"));
        if (!preview) { const add = node("button", "pw-link", "Add a to-do"); add.onclick = openTodos; box.append(add); }
        return;
      }
      const ul = node("ul", "pw-todos");
      for (const t of next.slice(0, max)) {
        const li = node("li"), text = node(preview ? "span" : "button", "pw-text", t.text);
        const tick = node(preview ? "span" : "button", "pw-tick");
        const color = t.subject && window.subjects?.color?.(t.subject);
        if (color) tick.style.color = color;
        if (!preview) {
          tick.setAttribute("aria-label", `Done: ${t.text}`);
          tick.onclick = () => { li.classList.add("done"); setTimeout(() => window.todoStore.toggle(t.id), 450); };
          text.title = "Work on this";
          text.onclick = () => { window.todoStore.link(t.id); window.toast?.("Set as your task"); };
        }
        li.append(tick, text);
        if (t.date) li.append(node("small", t.date < today ? "late" : "", t.date === today ? "Today" : shortDate(t.date)));
        ul.append(li);
      }
      box.append(ul);
      if (next.length > max && !preview) { const more = node("button", "pw-link", `${next.length - max} more`); more.onclick = openTodos; box.append(more); }
    },
    countdown(box, preview) {
      if (!preview && (editing || !st.count.date)) return countForm(box);
      const { name, date } = st.count;
      if (!date) { box.append(node("div", "pw-h", "Finals"), node("div", "pw-big", "24 days")); return; }
      const days = Math.round((parseYmd(date) - parseYmd(ymd(new Date()))) / 864e5), n = Math.abs(days);
      box.append(node("div", "pw-h", name || "Countdown"));
      box.append(node("div", "pw-big", days === 0 ? "Today" : `${n} day${n > 1 ? "s" : ""}${days < 0 ? " ago" : ""}`));
      box.append(node("div", "pw-sub", parseYmd(date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })));
    },
  };
  function openTodos() {
    if (!body.classList.contains("dock-open")) window.dispatchEvent(new Event("toggle-dock"));
    setTimeout(() => $("#todo-new")?.focus(), 350);
  }
  function countForm(box) {
    const form = node("form", "pw-form"), name = node("input"), date = node("input"), ok = node("button", "", "Done");
    name.type = "text"; name.placeholder = "What's coming up?"; name.maxLength = 40; name.value = st.count.name; name.setAttribute("aria-label", "Name");
    date.type = "date"; date.required = true; date.value = st.count.date; date.setAttribute("aria-label", "Date");
    const row = node("div", "pw-row"); row.append(date, ok); form.append(name, row);
    form.onsubmit = (e) => {
      e.preventDefault();
      st.count = { name: name.value.trim(), date: date.value };
      editing = false; save(); render("countdown"); layout(); renderTray();
    };
    form.onkeydown = (e) => { if (e.key === "Escape" && st.count.date) { e.stopPropagation(); editing = false; render("countdown"); layout(); } };
    box.append(form);
  }
  function editCount() { editing = true; render("countdown"); layout(); $("input", els.countdown).focus(); }

  // ---------- On the page ----------
  const stack = node("div", "pw-stack");
  $(".app").append(stack);
  const TITLES = { focus: "Open stats", countdown: "Change the name or date" };
  const activate = (id) => { if (id === "focus") window.dispatchEvent(new Event("toggle-stats")); else if (id === "countdown" && !editing && st.count.date) editCount(); };

  function build(id) {
    const el = node("div", "pw");
    el.dataset.w = id;
    el.setAttribute("role", "group"); el.setAttribute("aria-label", NAMES[id]);
    const face = node("div", "pw-face"), x = node("button", "pw-x");
    x.innerHTML = window.icon("close"); x.title = "Remove"; x.setAttribute("aria-label", `Remove ${NAMES[id]}`);
    x.onclick = () => remove(id);
    if (TITLES[id]) {
      face.tabIndex = 0;
      face.onclick = (e) => { if (!e.target.closest("form")) activate(id); };
      face.onkeydown = (e) => { if (e.key === "Enter" && e.target === face) activate(id); };
    }
    el.append(face, x);
    el.addEventListener("pointerdown", (e) => startDrag(e, id, false));
    return el;
  }
  function render(id) {
    const el = els[id]; if (!el) return;
    const face = $(".pw-face", el); face.replaceChildren();
    if (TITLES[id]) face.title = id === "countdown" && (editing || !st.count.date) ? "" : TITLES[id];
    faces[id](face, false, rows);
  }
  // The to-do list grows with what's on it: down first, then up, until it meets another widget or the edge
  let rows = 3;
  function fitTodos(el, room, k) {
    const count = window.todoStore.todos.filter((t) => !t.done).length;
    const show = (n) => { if (n !== rows || $(".pw-todos", el)?.children.length !== Math.min(n, count)) { rows = n; render("todos"); } };
    let n = Math.max(1, Math.min(count, Math.floor(room / (27 * k))));
    show(n);
    while (n > 1 && el.offsetHeight * k > room) show(--n);
  }
  function refresh() {
    for (const id of Object.keys(els)) if (!(id === "countdown" && $("form", els[id]))) render(id);
    renderTray();
    layout();
  }

  // ---------- Spots ----------
  const zoom = () => parseFloat(getComputedStyle(root).getPropertyValue("--ui")) || 1;
  const edge = () => Math.max(20, Math.min(64, innerWidth * .04));
  function isStacked(z) {
    return innerHeight <= 560 || (innerWidth - (z.r - z.l)) / 2 < WIDTH * zoom() + edge();
  }
  // Up to six spots in two columns, left out when the timer or the to-do dock needs the room
  function spots(z) {
    const w = WIDTH * zoom(), top = $(".topbar").getBoundingClientRect().bottom + 4, area = innerHeight - 24 - top;
    const rows = area >= 480 * zoom() ? ["1", "2", "3"] : ["1", "3"], rowH = area / rows.length, out = {};
    const d = $("#dock"), dock = body.classList.contains("dock-open") && innerWidth >= 1000 ? (d.offsetLeft + d.offsetWidth) * zoom() + 18 : 0;
    const left = Math.max(dock, edge()), right = innerWidth - edge() - w;
    rows.forEach((r, i) => {
      const y = top + rowH * (i + .5) - 62 * zoom(); // tops line up across the two columns
      if (left + w <= z.l) out["l" + r] = { x: left, y, w, end: top + rowH * (i + 1), lo: top, hi: top + area };
      if (right >= z.r) out["r" + r] = { x: right, y, w, end: top + rowH * (i + 1), lo: top, hi: top + area };
    });
    return out;
  }
  function assign(free) {
    const at = {}, taken = new Set(), ids = Object.keys(st.on);
    for (const id of ids) { const s = st.on[id]; if (free[s] && !taken.has(s)) { at[id] = s; taken.add(s); } }
    for (const id of ids) if (!at[id]) { const s = SPOTS.find((k) => free[k] && !taken.has(k)); if (s) { at[id] = s; taken.add(s); } }
    return at;
  }
  function layout(glide) {
    if (drag?.moved) return;
    if (phone.matches) { body.classList.remove("pw-stacked", "pw-has-focus"); return; }
    const ids = Object.keys(st.on), z = window.layout.timerZone();
    if (!z) return;
    const stacked = ids.length > 0 && isStacked(z), k = zoom();
    const before = {};
    for (const id of ids) if (els[id]?.isConnected) before[id] = els[id].getBoundingClientRect();
    body.classList.toggle("pw-stacked", stacked);
    const free = stacked ? {} : spots(z), at = assign(free);
    let shown = false;
    const placed = [];
    for (const id of ids.sort((a, b) => (a === "todos") - (b === "todos"))) { // to-dos last: they take the room that's left
      if (!els[id]) { els[id] = build(id); render(id); }
      const el = els[id], home = stacked ? stack : body, s = free[at[id]];
      if (el.parentNode !== home) home.append(el);
      el.classList.toggle("nofit", !stacked && !s);
      if (s) {
        let y;
        if (id === "todos") {
          let { lo, hi } = s;
          for (const o of placed) if (o.x === s.x) { if (o.y < s.y) lo = Math.max(lo, o.b + 8); else hi = Math.min(hi, o.y - 8); }
          fitTodos(el, hi - lo, k);
          y = Math.max(lo, Math.min(s.y, hi - el.offsetHeight * k));
        } else y = Math.min(s.y, s.end - el.offsetHeight * k);
        placed.push({ x: s.x, y, b: y + el.offsetHeight * k });
        el.style.left = s.x / k + "px"; el.style.top = y / k + "px";
      } else {
        if (id === "todos" && stacked) fitTodos(el, 10 * 27 * k, k); el.style.left = el.style.top = "";
      }
      if (id === "focus") shown = stacked || !!s;
      if (glide && before[id]) {
        const now = el.getBoundingClientRect(), dx = (before[id].left - now.left) / k, dy = (before[id].top - now.top) / k;
        if (Math.abs(dx) + Math.abs(dy) > 2) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    }
    // the widget says the same thing as the line under the timer, so only one of them shows
    body.classList.toggle("pw-has-focus", shown);
    window.dispatchEvent(new Event("widgets-placed"));
  }

  function add(id, spot) {
    if (!spot) {
      const z = window.layout.timerZone(), free = isStacked(z) ? {} : spots(z), taken = Object.values(assign(free));
      // a spot the quote or a long to-do list isn't already using
      const inUse = [...document.querySelectorAll("#quote:not([hidden], .nofit), body > .pw:not(.nofit)")].map((e) => e.getBoundingClientRect());
      const clear = (s) => inUse.every((r) => s.x > r.right || s.x + s.w < r.left || s.y > r.bottom || s.y + 130 * zoom() < r.top);
      const open = SPOTS.filter((k) => free[k] && !taken.includes(k));
      spot = open.find((k) => clear(free[k])) || open[0] || SPOTS.find((k) => !Object.values(st.on).includes(k));
    }
    st.on[id] = spot; save();
    layout(); renderTray();
    els[id].animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
    askDate(id);
  }
  // a new countdown needs a date first: clear the tray out of the way and start typing
  function askDate(id) {
    if (id !== "countdown" || st.count.date) return;
    openTray(false);
    setTimeout(() => { const i = $("input", els.countdown); i?.focus({ preventScroll: true }); if (body.classList.contains("pw-stacked")) i?.scrollIntoView({ block: "center" }); }, 60);
  }
  function remove(id) {
    const el = els[id];
    delete st.on[id]; delete els[id]; save();
    if (id === "countdown") editing = false;
    el.style.pointerEvents = "none";
    el.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .9 }], { duration: 180, easing: "ease-in", fill: "forwards" }).onfinish = () => { el.remove(); layout(true); };
    renderTray();
  }

  // ---------- Drag: from the tray, or a widget already on the page ----------
  const guides = node("div", "pw-guides"), bin = node("div", "pw-bin");
  body.append(guides, bin);

  function startDrag(e, id, fromTray) {
    if (e.button > 0 || drag || body.classList.contains("pw-stacked") || e.target.closest("input, .pw-x, .pw-form button")) return;
    if (fromTray && (st.on[id] || isStacked(window.layout.timerZone()))) return;
    drag = { id, fromTray, sx: e.clientX, sy: e.clientY, src: e.currentTarget, moved: false };
    addEventListener("pointermove", moveDrag);
    addEventListener("pointerup", endDrag);
    addEventListener("pointercancel", cancelDrag);
    document.addEventListener("keydown", escDrag, true);
  }
  function lift(e) {
    const z = window.layout.timerZone(), k = zoom();
    drag.moved = true;
    drag.free = spots(z);
    let el = els[drag.id];
    if (drag.fromTray) { el = build(drag.id); $(".pw-face", el).append(...previewOf(drag.id).childNodes); body.append(el); }
    drag.el = el;
    const r = (drag.fromTray ? drag.src : el).getBoundingClientRect();
    drag.w = el.offsetWidth * k; drag.h = el.offsetHeight * k;
    drag.dx = Math.min(drag.w - 10, drag.sx - r.left); drag.dy = Math.min(drag.h - 6, drag.sy - r.top);
    el.classList.add("held");
    bin.textContent = drag.fromTray ? "Drop here to cancel" : "Drop here to remove";
    guides.replaceChildren(...Object.entries(drag.free).map(([key, s]) => {
      const g = node("i"), h = Math.min(s.end - s.y + 4, 124 * k + 12);
      g.dataset.s = key;
      g.style.cssText = `left:${s.x - 6}px;top:${s.y - 6}px;width:${s.w + 12}px;height:${h}px`;
      return g;
    }));
    body.classList.add("pw-drag");
    getSelection()?.removeAllRanges();
  }
  function moveDrag(e) {
    if (!drag.moved) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return; lift(e); }
    e.preventDefault();
    const k = zoom(), x = e.clientX - drag.dx, y = e.clientY - drag.dy;
    drag.el.style.left = x / k + "px"; drag.el.style.top = y / k + "px";
    const b = bin.getBoundingClientRect();
    drag.out = e.clientX > b.left - 30 && e.clientX < b.right + 30 && e.clientY > b.top - 20;
    let best = null, bd = Infinity;
    for (const [key, s] of Object.entries(drag.free)) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) { bd = d; best = key; }
    }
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
    if (d.fromTray) { els[d.id] = d.el; $(".pw-face", d.el).replaceChildren(); }
    // dropped on another widget: the two trade places
    if (other) st.on[other] = at[d.id] || SPOTS.find((k) => d.free[k] && !Object.values(at).includes(k)) || st.on[other];
    st.on[d.id] = d.spot; save();
    if (d.fromTray) render(d.id);
    layout(true); renderTray();
    if (d.fromTray) askDate(d.id);
  }
  function putBack(d) { if (d.fromTray) d.el.remove(); else layout(true); }
  function cancelDrag() { const d = stopDrag(); if (d) putBack(d); }
  function escDrag(e) { if (e.key === "Escape") { e.stopPropagation(); cancelDrag(); } }

  // ---------- Tray ----------
  const tray = node("section", "pw-tray"), cards = node("div", "pw-cards"), btn = $("#widgets-btn");
  tray.setAttribute("aria-label", "Widgets"); tray.inert = true;
  const head = node("div", "pw-tray-head"), shut = node("button", "pw-shut");
  shut.innerHTML = window.icon("close"); shut.title = "Close"; shut.setAttribute("aria-label", "Close"); shut.onclick = () => openTray(false);
  const hint = node("span");
  head.append(node("b", "", "Widgets"), hint, shut); tray.append(head, cards); body.append(tray);

  function previewOf(id) { const f = node("div", "pw-face"); faces[id](f, true); return f; }
  function renderTray() {
    if (!tray.classList.contains("open")) return;
    const focused = document.activeElement?.dataset?.add;
    hint.textContent = isStacked(window.layout.timerZone()) ? "Tap to add or remove" : "Drag onto the page, or tap";
    cards.replaceChildren(...Object.keys(NAMES).map((id) => {
      const on = !!st.on[id], c = node("button", "pw-card" + (on ? " on" : "")), name = node("span", "pw-name", NAMES[id]);
      c.dataset.add = id; c.setAttribute("aria-pressed", on); c.title = on ? "Tap to remove" : "";
      const mark = node("i"); mark.innerHTML = window.icon(on ? "check" : "plus"); name.append(mark);
      c.append(previewOf(id), name);
      c.onclick = () => (st.on[id] ? remove(id) : add(id));
      c.addEventListener("pointerdown", (e) => startDrag(e, id, true));
      return c;
    }));
    if (focused) $(`[data-add="${focused}"]`, cards)?.focus();
  }
  function openTray(on = !tray.classList.contains("open")) {
    if (on && phone.matches) return;
    tray.classList.toggle("open", on); tray.inert = !on;
    body.classList.toggle("pw-tray-open", on);
    btn.setAttribute("aria-expanded", on); btn.classList.toggle("open", on);
    renderTray();
  }
  btn.onclick = () => openTray();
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
  addEventListener("todos-changed", refresh);
  addEventListener("focus-stats", refresh);
  let day = ymd(new Date());
  setInterval(() => { const d = ymd(new Date()); if (d !== day) { day = d; refresh(); } }, 30000);
  layout();
})();
