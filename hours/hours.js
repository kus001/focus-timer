/* The page behind the card on the GitHub profile: the same card, but every day can be hovered.
   Focus minutes and the theme come from the gist the timer saves (see ghsync.js), coding hours from Hackatime.
   Everything that comes from outside is written with textContent, and colors are checked before use. */
(() => {
  "use strict";
  const USER = "kus001", FILE = "focus-timer-heatmap.json", HACKATIME = "https://hackatime.hackclub.com/api/v1/users/54188/";
  const NOT_LANGUAGES = new Set(["Lapse", "Ignore List", "Other", "Unknown"]); // same list as the card
  const $ = (s) => document.querySelector(s);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const pad = (n) => String(n).padStart(2, "0");
  const key = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const fromKey = (k) => new Date(k + "T00:00:00Z");
  const addDays = (d, n) => new Date(d.getTime() + n * 864e5);
  const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? " " + (m % 60) + "m" : ""}` : `${m}m`);
  const secs = (s) => mins(Math.floor(s / 60));
  const hours = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}h` : secs(s));

  // ---------- data ----------
  const getJSON = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + " " + url); return r.json(); };
  async function loadFocus() {
    const list = await getJSON(`https://api.github.com/users/${USER}/gists?per_page=100`);
    const file = list.find((g) => g.files?.[FILE])?.files[FILE];
    if (!file) throw new Error("no gist");
    return getJSON(file.raw_url);
  }
  const loadCoding = async (from, to) => (await getJSON(HACKATIME + "stats?features=languages,projects" + (from ? "&start_date=" + from : "") + (to ? "&end_date=" + to : ""))).data;

  // coding minutes for each day of the past year, counted the same way as on the card
  async function loadCodingDays() {
    const now = Date.now(), { spans } = await getJSON(HACKATIME + `heartbeats/spans?start_date=${key(new Date(now - 380 * 864e5))}&end_date=${key(new Date(now + 2 * 864e5))}`);
    const total = {}, out = {};
    for (const x of spans) {
      // coding past midnight belongs to both days
      for (let a = x.start_time + tz * 60, end = a + x.duration; a < end;) {
        const next = Math.min(end, (Math.floor(a / 86400) + 1) * 86400), k = key(new Date(a * 1000));
        total[k] = (total[k] || 0) + next - a;
        a = next;
      }
    }
    for (const k in total) if (total[k] >= 60) out[k] = Math.floor(total[k] / 60);
    return out;
  }

  let tz = 0; // the timer's offset from UTC in minutes, so a day starts at midnight at home
  const stamp = (t) => new Date(t).toISOString().slice(0, 19) + "Z";
  const dayCache = new Map();
  function codingOn(k) {
    if (!dayCache.has(k)) {
      const start = fromKey(k).getTime() - tz * 60000;
      const p = loadCoding(stamp(start), stamp(start + 864e5 - 1000)).then(tidy);
      p.catch(() => dayCache.delete(k)); // try again on the next hover
      dayCache.set(k, p);
    }
    return dayCache.get(k);
  }
  const tidy = (d) => ({ total: d.total_seconds, projects: d.projects.filter((p) => p.total_seconds >= 60).sort((a, b) => b.total_seconds - a.total_seconds) });

  // ---------- theme ----------
  function applyTheme(t) {
    const root = document.documentElement.style;
    for (const n of ["bg1", "bg2", "accent", "text"]) if (typeof t?.[n] === "string" && CSS.supports("color", t[n])) root.setProperty("--" + n, t[n]);
    root.setProperty("--page", t?.light ? "#ffffff" : "#0d1117"); // GitHub's own page colors
    root.setProperty("--out", t?.light ? "#1f2328" : "#e6edf3");
  }

  // ---------- heatmap ----------
  const level = (m) => (m < 30 ? 32 : m < 90 ? 55 : m < 180 ? 80 : 100);
  // Focus and coding share the squares. The timer often runs while coding, so a day counts the longer of the two.
  let days = {}, coded = null;
  const both = (k) => Math.max(days[k] || 0, coded?.[k] || 0);
  const did = (k) => [days[k] && mins(days[k]) + " focused", coded?.[k] && mins(coded[k]) + " coded"].filter(Boolean).join(", ");
  const nothing = () => (coded ? "No focus or coding" : "No focus time");
  function paint(b) {
    const k = b.dataset.day, m = both(k);
    b.setAttribute("aria-label", `${longDay(k)}, ${did(k) || nothing().toLowerCase()}`);
    b.classList.toggle("empty", !m);
    if (m) b.style.setProperty("--lv", level(m) + "%"); else b.style.removeProperty("--lv");
  }
  function drawHeat(today) {
    const end = fromKey(today), WEEKS = 53, start = addDays(end, -(((end.getUTCDay() + 6) % 7) + (WEEKS - 1) * 7));
    const heat = $("#heat"); heat.textContent = "";
    let last = -1;
    for (let w = 0; w < WEEKS; w++) {
      const first = addDays(start, w * 7), mo = first.getUTCMonth();
      if (mo !== last && w < WEEKS - 2) {
        if (last !== -1 || first.getUTCDate() <= 7) { const s = el("span", first.toLocaleDateString("en", { month: "short", timeZone: "UTC" })); s.style.gridColumn = w + 1; heat.append(s); }
        last = mo;
      }
      for (let r = 0; r < 7; r++) {
        const k = key(addDays(first, r));
        if (k > today) break;
        const b = el("button");
        b.type = "button"; b.dataset.day = k; b.tabIndex = k === today ? 0 : -1;
        b.style.gridArea = `${r + 2} / ${w + 1}`;
        paint(b);
        heat.append(b);
      }
    }
    const box = $("#scroll"); box.scrollLeft = box.scrollWidth; // on a phone, start at today
  }
  const longDay = (k) => fromKey(k).toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });

  // ---------- hover ----------
  const tip = $("#tip");
  let current = null, timer = 0;
  function place(at) {
    const r = at.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, document.documentElement.clientWidth - w - 8));
    const under = r.top - h - 9 < 8, y = under ? r.bottom + 9 : r.top - h - 9;
    tip.classList.toggle("under", under);
    tip.style.setProperty("--ax", Math.max(12, Math.min(r.left + r.width / 2 - x, w - 12)) + "px"); // the arrow stays on the day
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  function open(at, ...parts) {
    current?.classList.remove("on"); current = at; at.classList.add("on");
    tip.replaceChildren(...parts); tip.hidden = false; place(at);
  }
  function close() { clearTimeout(timer); current?.classList.remove("on"); current = null; tip.hidden = true; }
  function showDay(b) {
    if (b === current) return;
    clearTimeout(timer);
    const k = b.dataset.day, date = () => el("p", longDay(k), "soft");
    open(b, el("p", did(k) || nothing()), date());
    if (coded && !coded[k]) return;
    // wait a moment, so sweeping across the year doesn't ask Hackatime about every day on the way
    timer = setTimeout(() => codingOn(k).then((c) => {
      if (current !== b || c.total < 60) return;
      const names = c.projects.slice(0, 4).map((p) => `${p.name} ${secs(p.total_seconds)}`).join(", ");
      tip.replaceChildren(el("p", coded ? did(k) : (days[k] ? mins(days[k]) + " focused, " : "") + secs(c.total) + " coded"), ...(names ? [el("p", names)] : []), date());
      place(b);
    }, () => {}), dayCache.has(k) ? 0 : 110);
  }
  const heat = $("#heat"), dayAt = (e) => e.target.closest?.("button[data-day]");
  heat.addEventListener("pointerover", (e) => { const b = dayAt(e); if (b && e.pointerType === "mouse") showDay(b); });
  $("#scroll").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") close(); });
  heat.addEventListener("click", (e) => { const b = dayAt(e); if (b) showDay(b); });
  heat.addEventListener("focusin", (e) => { const b = dayAt(e); if (b?.matches(":focus-visible")) showDay(b); });
  heat.addEventListener("focusout", close);
  heat.addEventListener("keydown", (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key], b = dayAt(e);
    if (!step || !b) return;
    const next = heat.querySelector(`[data-day="${key(addDays(fromKey(b.dataset.day), step))}"]`);
    e.preventDefault();
    if (next) { b.tabIndex = -1; next.tabIndex = 0; next.focus(); }
  });
  $("#scroll").addEventListener("scroll", close, { passive: true });
  addEventListener("scroll", close, { passive: true });
  addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#heat, #langs")) close(); });

  // ---------- languages and this week ----------
  function drawLangs(all) {
    const box = $("#langs"), byTime = all.languages.filter((l) => l.total_seconds >= 60).sort((a, b) => b.total_seconds - a.total_seconds);
    const known = byTime.filter((l) => !NOT_LANGUAGES.has(l.name)), other = byTime.find((l) => l.name === "Other")?.total_seconds || 0;
    const sum = known.reduce((a, l) => a + l.total_seconds, other), shade = [100, 74, 55, 42, 32, 22];
    // each name sits under its own part of the bar: the smallest move into "Other" until they all fit
    for (let n = Math.min(5, known.length); n > 0; n--) {
      const kept = known.slice(0, n).map((l) => [l.name, l.total_seconds]), rest = sum - kept.reduce((a, l) => a + l[1], 0);
      if (rest >= 60) kept.push(["Other", rest]);
      box.replaceChildren(...kept.map(([name, s], i) => {
        const d = el("div"), bar = el("i");
        d.style.flex = `${s} 1 0`; bar.style.setProperty("--lv", shade[i] + "%");
        d.append(bar, el("span", name), el("span", hours(s), "soft"));
        const open1 = () => open(d.firstChild, el("p", `${secs(s)} of ${name}, ${Math.round((100 * s) / sum)}%`.replace("of Other", "of other languages")));
        d.onpointerenter = open1; d.onclick = open1; d.onpointerleave = (e) => { if (e.pointerType === "mouse") close(); };
        return d;
      }));
      if ([...box.children].every((d) => d.scrollWidth <= d.clientWidth + 1)) break;
    }
  }
  function drawWeek(week) {
    if (!week.projects.length) return;
    $("#week").replaceChildren(el("span", "This week", "soft"), ...week.projects.slice(0, 4).map((p) => { const s = el("span", p.name); s.append(el("span", secs(p.total_seconds), "soft")); return s; }));
    $("#week").hidden = false;
  }

  // ---------- start ----------
  const missing = [];
  const note = () => { $("#note").textContent = `Couldn't load ${missing.join(" or ")} right now. Try again in a bit.`; $("#note").hidden = false; };
  if (matchMedia("(hover: none)").matches) $("#hint").textContent = "Tap a day to see what I did";
  applyTheme(null);
  async function start() {
    let today = "";
    const focus = loadFocus().catch(() => { missing.push("my focus time"); note(); return null; }).then((data) => {
      applyTheme(data?.theme);
      tz = Number.isFinite(data?.tzOffset) ? data.tzOffset : -new Date().getTimezoneOffset();
      for (const [k, m] of Object.entries(data?.days || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && m > 0) days[k] = Math.round(m);
      today = key(new Date(Date.now() + tz * 60000));
      if (/^\d{4}-\d\d-\d\d$/.test(data?.today) && data.today > today) today = data.today;
      drawHeat(today);
      return data;
    });
    const squares = focus.then(async (data) => {
      coded = await loadCodingDays().catch(() => null);
      heat.querySelectorAll("button").forEach(paint);
      if (current?.dataset.day) { const b = current; close(); showDay(b); }
      const all = [...new Set([...Object.keys(days), ...Object.keys(coded || {})])].filter((k) => k.startsWith(today.slice(0, 4)) && k <= today);
      $("#year").textContent = data || coded ? mins(all.reduce((a, k) => a + both(k), 0)) : "–";
      $("#what").textContent = !coded ? "focused this year" : data ? "focused or coding this year" : "coded this year";
      if (!coded) throw new Error("no coding days");
    });
    const coding = Promise.all([loadCoding(), loadCoding(stamp(Date.now() - 7 * 864e5))]).then(([all, week]) => {
      drawLangs(all); drawWeek(tidy(week));
      let w = innerWidth; addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; drawLangs(all); } });
      document.fonts?.ready.then(() => drawLangs(all));
    });
    await Promise.all([squares, coding]).catch(() => { missing.push("my coding hours"); note(); });
  }
  start();
})();
