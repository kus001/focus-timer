/* Time, date and color popups and dropdowns in the app's own look, in place of the browser's.
   The real <input> or <select> stays in charge: it can still be typed in, and picking something here sets its value and
   fires the usual input and change events. Phones and tablets keep their own pickers, made for thumbs. */
(() => {
  if (matchMedia("(hover: none) and (pointer: coarse)").matches) return;
  const TYPES = { time: timePick, date: datePick, color: colorPick, "select-one": choicePick };
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const btn = (cls, text, run) => { const b = el("button", cls, text); b.type = "button"; b.tabIndex = -1; b.onclick = run; return b; };

  const pop = el("div", "pick"); pop.hidden = true;
  document.body.append(pop);
  let field = null, sync = null; // the input being filled in, and how to show a value typed into it

  function close() {
    if (!field) return;
    field.classList.remove("picking");
    field = sync = null; pop.hidden = true; pop.replaceChildren();
  }
  function set(value, done) {
    const f = field;
    if (f.value !== value) { f.value = value; f.dispatchEvent(new Event("input", { bubbles: true })); if (f.type !== "color") f.dispatchEvent(new Event("change", { bubbles: true })); }
    if (done || !f.isConnected) close(); else sync?.();
  }
  const isSelect = () => field instanceof HTMLSelectElement;
  const top = () => field.getBoundingClientRect().top;
  let at = 0; // where the box was when the popup opened
  function place() {
    at = top();
    const box = field.closest(".chip") || field, r = box.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px";
    if (isSelect()) {
      pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w + 9)) + "px";
      const on = pop.querySelector(".pick-list .on");
      if (on) { const o = on.getBoundingClientRect(), p = pop.getBoundingClientRect(); return void (pop.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - (o.top - p.top) - o.height / 2)) + "px"); } // the list opens right over the word
    }
    const below = r.bottom + 6, above = r.top - 6 - h;
    pop.style.top = Math.max(8, below + h <= innerHeight - 8 ? below : above >= 8 ? above : innerHeight - 8 - h) + "px";
  }
  function open(input) {
    close(); field = input; field.classList.add("picking");
    pop.className = "pick pick-" + (isSelect() ? "choice" : input.type);
    pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", { time: "Pick a time", date: "Pick a date", color: "Pick a color" }[input.type] || input.closest(".row")?.firstChild.textContent.trim() || "Choose");
    pop.hidden = false; TYPES[input.type](); place(); sync?.(true);
  }

  // ---------- Time ----------
  function timePick() {
    const input = field, h12 = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12;
    const now = () => { const [h, m] = (input.value || "12:00").split(":").map(Number); return { h, m }; };
    const go = (h, m) => set(`${pad(h)}:${pad(m)}`);
    const hours = el("div", "pick-col"), mins = el("div", "pick-col"), half = el("div", "pick-col");
    const fill = (box, items, on, run) => box.replaceChildren(...items.map(([v, text]) => btn("pick-opt" + (v === on ? " on" : ""), text, () => run(v))));
    pop.append(hours, mins); if (h12) pop.append(half);
    sync = (first) => {
      const { h, m } = now(), pm = h >= 12, keep = [hours.scrollTop, mins.scrollTop];
      fill(hours, h12 ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => [x % 12, String(x)]) : [...Array(24).keys()].map((x) => [x, pad(x)]), h12 ? h % 12 : h, (v) => go(h12 ? v + (now().h >= 12 ? 12 : 0) : v, now().m));
      // every 5 minutes, plus the exact minute that's typed in
      fill(mins, [...new Set([...Array(12).keys()].map((x) => x * 5).concat(m))].sort((a, b) => a - b).map((x) => [x, pad(x)]), m, (v) => go(now().h, v));
      if (h12) fill(half, [[false, "AM"], [true, "PM"]], pm, (v) => go((now().h % 12) + (v ? 12 : 0), now().m));
      [hours, mins].forEach((c, i) => { const on = c.querySelector(".on"); c.scrollTop = first ? on.offsetTop - c.offsetTop - (c.clientHeight - on.offsetHeight) / 2 : keep[i]; if (!first) on.scrollIntoView({ block: "nearest" }); });
    };
  }

  // ---------- Date ----------
  function datePick() {
    const input = field, parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
    let month = input.value ? parse(input.value) : new Date();
    const head = el("div", "pick-head"), title = el("b"), grid = el("div", "cal-grid"), foot = el("div", "pick-foot");
    const step = (n, label) => { const b = btn("pick-nav" + (n < 0 ? " back" : ""), "", () => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); draw(); }); b.innerHTML = window.icon("chevron"); b.setAttribute("aria-label", label); return b; };
    head.append(title, step(-1, "Previous month"), step(1, "Next month"));
    const off = (s) => (input.min && s < input.min) || (input.max && s > input.max);
    const today = btn("", "Today", () => set(ymd(new Date()), true)); today.disabled = off(ymd(new Date())); foot.append(today);
    if (!input.required) foot.append(btn("", input.dataset.clear || "Clear", () => set("", true)));
    pop.append(head, grid, foot);
    if (input.repeat) {
      const row = el("div", "pick-rep"), now = input.repeat.get();
      row.setAttribute("role", "group"); row.setAttribute("aria-label", "Repeat");
      row.append(...input.repeat.list.map(([v, name]) => { const b = btn(v === now ? "on" : "", name, () => { close(); input.repeat.set(v); }); b.setAttribute("aria-pressed", v === now); return b; }));
      pop.append(row);
    }
    function draw() {
      title.textContent = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      const y = month.getFullYear(), m = month.getMonth(), lead = new Date(y, m, 1).getDay();
      const cells = [...Array(7).keys()].map((i) => el("div", "dow", new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: "narrow" })));
      for (let i = 0; i < 42; i++) {
        const d = new Date(y, m, 1 - lead + i), s = ymd(d);
        const b = btn("day" + (d.getMonth() !== m ? " other" : "") + (s === ymd(new Date()) ? " today" : "") + (s === input.value ? " sel" : ""), d.getDate(), () => set(s, true));
        b.disabled = !!off(s); b.setAttribute("aria-label", d.toLocaleDateString(undefined, { month: "long", day: "numeric" }));
        cells.push(b);
      }
      grid.replaceChildren(...cells);
    }
    sync = () => { if (input.value && +input.value.slice(0, 4) > 999) month = parse(input.value); draw(); };
    draw();
  }

  // ---------- Color ----------
  function toHsv(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), c = v - Math.min(r, g, b);
    const h = !c ? 0 : v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
    return { h: h * 60, s: v ? c / v : 0, v };
  }
  function toHex({ h, s, v }) {
    const f = (n) => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0"); };
    return "#" + f(5) + f(3) + f(1);
  }
  function colorPick() {
    let c = toHsv(field.value);
    const area = el("div", "pick-area"), dot = el("i"), hue = el("input", "pick-hue"), row = el("div", "pick-row"), chip = el("span", "pick-chip"), hex = el("input", "pick-hex");
    area.append(dot);
    hue.type = "range"; hue.min = 0; hue.max = 359; hue.setAttribute("aria-label", "Hue");
    hex.type = "text"; hex.maxLength = 7; hex.spellcheck = false; hex.setAttribute("aria-label", "Color code");
    row.append(chip, hex);
    const paint = () => {
      const now = toHex(c);
      area.style.setProperty("--h", c.h); dot.style.left = c.s * 100 + "%"; dot.style.top = (1 - c.v) * 100 + "%"; dot.style.background = chip.style.background = now;
      hue.value = c.h; if (document.activeElement !== hex) hex.value = now;
    };
    const change = () => { paint(); set(toHex(c)); };
    const aim = (e) => { const r = area.getBoundingClientRect(), at = (x) => Math.max(0, Math.min(1, x)); c.s = at((e.clientX - r.left) / r.width); c.v = 1 - at((e.clientY - r.top) / r.height); change(); };
    area.onpointerdown = (e) => { if (e.button) return; area.setPointerCapture(e.pointerId); hex.blur(); aim(e); };
    area.onpointermove = (e) => { if (area.hasPointerCapture(e.pointerId)) aim(e); };
    hue.oninput = () => { c.h = +hue.value; change(); };
    hex.oninput = () => { const v = "#" + hex.value.trim().replace(/^#/, "").toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v)) { c = toHsv(v); change(); } };
    hex.onblur = paint;
    hex.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); close(); } };
    if (window.EyeDropper) {
      const b = btn("pick-nav", "", async () => { const f = field; try { const { sRGBHex } = await new EyeDropper().open(); if (field === f) { c = toHsv(sRGBHex); change(); } } catch {} });
      b.innerHTML = window.icon("dropper"); b.setAttribute("aria-label", "Pick a color from the screen"); row.append(b);
    }
    pop.append(area, hue, row); paint();
  }

  // ---------- Dropdowns ----------
  // The list opens with the current choice right over the word, and one highlight glides to the mouse or the arrow keys.
  // back to the closed box, without a focus ring if the mouse did it
  const back = (sel, mouse) => { sel.classList.toggle("no-ring", !!mouse); sel.focus({ preventScroll: true }); sel.addEventListener("blur", () => sel.classList.remove("no-ring"), { once: true }); };
  function choicePick() {
    const sel = field, box = el("div", "pick-list"), glide = el("i", "pick-glide");
    pop.setAttribute("role", "listbox");
    const all = [...sel.options].map((o) => {
      const on = o.index === sel.selectedIndex, b = btn(on ? "on" : "", "", (e) => { set(o.value, true); back(sel, e.detail); });
      b.setAttribute("role", "option"); b.setAttribute("aria-selected", on);
      b.append(el("span", "", o.text));
      b.style.fontFamily = o.style.fontFamily; // font lists: every name in its own font
      if (on) b.append(el("i", "pick-tick"));
      b.onpointermove = () => { if (document.activeElement !== b) b.focus({ preventScroll: true }); };
      b.onfocus = () => { glide.style.translate = `0 ${b.offsetTop}px`; glide.style.height = b.offsetHeight + "px"; };
      return b;
    });
    box.append(glide, ...all); pop.append(box);
    let word = "", last = 0;
    pop.onkeydown = (e) => {
      if (field !== sel) return;
      const i = all.indexOf(document.activeElement);
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1, PageDown: i + 6, PageUp: i - 6 }[e.key];
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopPropagation(); // the app's own shortcuts wait
      if (e.key === "Tab") { e.preventDefault(); close(); sel.focus({ preventScroll: true }); }
      else if (to !== undefined) { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, to))].focus(); }
      else if (e.key.length === 1 && (e.key !== " " || (word && e.timeStamp - last < 700))) { // typing jumps to a name
        e.preventDefault(); word = (e.timeStamp - last < 700 ? word : "") + e.key.toLowerCase(); last = e.timeStamp;
        const from = word.length === 1 ? i + 1 : i, hit = all.map((_, k) => all[(from + k) % all.length]).find((b) => b.textContent.toLowerCase().split(/[\s/]+/).some((_, k, a) => a.slice(k).join(" ").startsWith(word)));
        hit?.focus();
      }
    };
    sync = (first) => { const b = all[sel.selectedIndex]; if (first && b) { glide.style.transition = "none"; box.scrollTop = b.offsetTop - (box.clientHeight - b.offsetHeight) / 2; b.focus({ preventScroll: true }); b.offsetTop; glide.style.transition = ""; } };
    sync(true);
  }

  // ---------- Opening and closing ----------
  const dropdown = (t) => t instanceof HTMLSelectElement && !t.multiple && !t.disabled && t;
  document.addEventListener("mousedown", (e) => { const t = dropdown(e.target); if (!t || e.button) return; e.preventDefault(); if (field === t) { close(); back(t, true); } else open(t); });
  document.addEventListener("keydown", (e) => { const t = dropdown(e.target); if (t && !e.ctrlKey && !e.metaKey && ["ArrowDown", "ArrowUp", "Enter", " ", "F4"].includes(e.key)) { e.preventDefault(); t.classList.remove("no-ring"); open(t); } });
  const mine = (t) => t instanceof HTMLInputElement && t.type in TYPES && !t.disabled && !t.readOnly && t;
  document.addEventListener("click", (e) => {
    const t = mine(e.target); if (!t) return;
    e.preventDefault(); // the browser's own popup stays shut
    if (field !== t) open(t); else if (t.type !== "time" && t.offsetWidth < 60) close(); // on an icon, a second click closes it
  });
  document.addEventListener("keydown", (e) => {
    if (field && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); const f = field; close(); f.focus(); return; }
    const t = mine(e.target); if (!t) return;
    if (e.key === "F4" || (e.altKey && e.key === "ArrowDown") || e.key === " " || (e.key === "Enter" && t.type === "color")) { e.preventDefault(); e.stopPropagation(); if (field === t) close(); else open(t); }
    else if (e.key === "Enter" || e.key === "Tab") close();
  }, true);
  // an empty title keeps the browser's own "Please fill out this field" note away
  document.addEventListener("pointerover", (e) => { const t = mine(e.target); if (t && !t.hasAttribute("title")) t.title = ""; });
  document.addEventListener("input", (e) => { if (field && e.target === field && e.isTrusted) sync?.(true); });
  document.addEventListener("pointerdown", (e) => { if (field && !pop.contains(e.target) && !field.contains(e.target) && !field.closest("label")?.contains(e.target)) close(); }, true);
  document.addEventListener("focusin", (e) => { if (field && e.target !== field && !pop.contains(e.target)) close(); });
  document.addEventListener("scroll", (e) => { if (field && !pop.contains(e.target) && e.target.contains(field) && Math.abs(top() - at) > 4) close(); }, true); // only once the box has really moved away
  addEventListener("resize", close);
  // inside the popup: the field keeps the keyboard, and nothing behind it thinks it was clicked
  pop.addEventListener("mousedown", (e) => { if (!e.target.matches("input")) e.preventDefault(); });
  for (const ev of ["pointerdown", "click"]) pop.addEventListener(ev, (e) => e.stopPropagation());
})();
