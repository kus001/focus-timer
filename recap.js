/* Recaps: what you did in a week, month, quarter, 6 months or year.
   When one ends, a quiet line sits under the timer until you open it, or for a day. It opens the story.
   Every recap stays in Stats > Recaps, where it can be played again or saved as a picture. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const KEY = "focus-timer:recaps:v1", DAY = 864e5;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pad = (n) => String(n).padStart(2, "0"), ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const at = (y, m, d) => new Date(y, m, d), addDays = (d, n) => at(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0), cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const MON = "January February March April May June July August September October November December".split(" ");
  const WD = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");
  const mon3 = (d) => MON[d.getMonth()].slice(0, 3);
  const hm = (m) => { m = Math.round(m); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`; };
  const hrs = (m) => (m < 600 ? hm(m) : `${Math.round(m / 60)}h`); // long totals don't need minutes
  const days = (n) => `${n} day${n === 1 ? "" : "s"}`;

  const load = () => store.like({ seen: [], first: {}, kind: "week", pic: { layout: "ring", off: [], theme: "", shape: "tall" } }, store.read(KEY) || {});
  let st = load();
  const save = () => { st.seen = st.seen.slice(-60); localStorage.setItem(KEY, JSON.stringify(st)); };
  store.onOtherTab(KEY, () => { st = load(); renderLine(); });

  // ---------- Periods ----------
  const KINDS = ["week", "month", "quarter", "half", "year"], NAMES = { week: "Week", month: "Month", quarter: "Quarter", half: "6 months", year: "Year" };
  const THE = { week: "week", month: "month", quarter: "quarter", half: "6 months", year: "year" };
  // back = how many periods ago; 0 is the one that is still going
  function period(kind, back = 0) {
    const n = new Date(), y = n.getFullYear(), m = n.getMonth();
    let from, to;
    if (kind === "week") { from = at(y, m, n.getDate() - ((n.getDay() + 6) % 7) - back * 7); to = addDays(from, 7); }
    else {
      const len = { month: 1, quarter: 3, half: 6, year: 12 }[kind];
      from = at(y, m - (m % len) - back * len, 1); to = at(from.getFullYear(), from.getMonth() + len, 1);
    }
    const last = addDays(to, -1), yr = n - to < 300 * DAY ? "" : ` ${last.getFullYear()}`; // the year only once it could be mixed up
    const title = kind === "year" ? String(from.getFullYear()) : kind === "month" ? MON[from.getMonth()] + yr : kind === "week"
      ? `${mon3(from)} ${from.getDate()} to ${from.getMonth() === last.getMonth() ? "" : mon3(last) + " "}${last.getDate()}${yr}` : `${MON[from.getMonth()]} to ${MON[last.getMonth()]}${yr}`;
    const short = kind === "quarter" || kind === "half" ? `${mon3(from)} to ${mon3(last)}${yr}` : title;
    return { kind, back, from, to, title, short, id: `${kind}:${ymd(from)}`, now: back === 0 };
  }
  const totalOf = (p, by) => { let t = 0; for (let d = p.from; d < p.to; d = addDays(d, 1)) t += by[ymd(d)] || 0; return t; };
  const firstDay = (by) => Object.keys(by).filter((k) => by[k] > 0).sort()[0];
  // everything worth listing, newest first
  function periods(kind) {
    const by = window.focusData.days(), first = firstDay(by), out = [period(kind)];
    if (first) for (let i = 1; i < 600; i++) { const p = period(kind, i); if (ymd(p.to) <= first) break; out.push(p); }
    return out.map((p) => ({ p, tot: totalOf(p, by) })).filter((x) => x.p.now || x.tot > 0);
  }

  // ---------- Facts ----------
  function facts(p) {
    const by = window.focusData.days(), today = ymd(new Date()), list = [], at2 = {};
    for (let d = p.from; d < p.to; d = addDays(d, 1)) { const k = ymd(d); at2[k] = list.length; list.push({ d, k, m: k > today ? 0 : by[k] || 0, s: {}, n: 0, later: k > today }); }
    const bySub = {}; let ses = 0;
    for (const e of window.focusData.sessions(p.from.getTime())) {
      const x = list[at2[ymd(new Date(e.t))]]; if (!x) continue;
      if (!e.coding) { x.n++; ses++; }
      if (e.subject) { x.s[e.subject] = (x.s[e.subject] || 0) + e.min; bySub[e.subject] = (bySub[e.subject] || 0) + e.min; }
    }
    const coded = window.focusData.coding(p.from, p.to); if (coded >= 1) bySub[window.coding.subject] = coded; // all of it, also while the timer ran on something else
    const subs = Object.entries(bySub).filter(([, m]) => m >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, m]) => ({ n, m, c: window.subjects.color(n) }));
    const gone = list.filter((x) => !x.later), tot = sum(gone, (x) => x.m);
    let run = 0, best = 0; for (const x of gone) { run = x.m > 0 ? run + 1 : 0; best = Math.max(best, run); }
    const top = gone.reduce((a, b) => (b.m > a.m ? b : a), gone[0]);
    // only next to a whole period before it: half of one would make this one look bigger than it was
    const prev = period(p.kind, p.back + 1), first = firstDay(by), was = !p.now && first && first <= ymd(prev.from) ? totalOf(prev, by) : 0;
    const habits = store.read("focus-timer:page-widgets:v1")?.data?.habits, done = store.isObj(habits?.done) ? habits.done : {}, ticks = Object.keys(done).filter((k) => store.isDay(k) && Array.isArray(done[k])).sort();
    // time on habits, next to the hours studied and never in them
    const timeOn = {};
    for (const e of window.habitTime.sessions(+p.from, +p.to)) { const x = (timeOn[e.id] ??= { m: 0, n: e.name }); x.m += e.min; }
    const hab = { m: sum(Object.values(timeOn), (x) => x.m), n: Object.keys(timeOn).length === 1 ? Object.values(timeOn)[0].n : "" };
    const habs = (Array.isArray(habits?.items) ? habits.items : []).slice(0, 5).map((h) => {
      const start = ticks.find((k) => done[k].includes(h.id)); if (!start) return null; // counted from the first time it was ticked
      const on = list.map((x) => !!done[x.k]?.includes?.(h.id)), c = on.filter(Boolean).length, of = p.kind === "week" ? list.length : gone.filter((x) => x.k >= start).length;
      return c ? { n: String(h.text || ""), m: timeOn[h.id]?.m || 0, on, c, of, pct: Math.min(100, Math.round((c / Math.max(1, of)) * 100)) } : null;
    }).filter(Boolean);
    const w = store.read("focus-timer:widgets:v1") || {}, from = ymd(p.from), to = ymd(p.to), within = (k) => k >= from && k < to;
    const todo = (Array.isArray(w.todos) ? w.todos : []).filter((t) => t?.done && store.isDay(t.doneOn) && within(t.doneOn)).length
      + sum(Object.entries(store.isObj(w.doneLog) ? w.doneLog : {}), ([k, n]) => (within(k) ? +n || 0 : 0));
    return { p, kind: p.kind, days: list, gone, tot, was, act: gone.filter((x) => x.m > 0).length, best, top, subs, habs, hab, ses, todo, max: Math.max(1, ...list.map((x) => x.m)) };
  }
  const WAS = (f) => { const q = period(f.kind, f.p.back + 1); return { week: "the week before", month: MON[q.from.getMonth()], quarter: "the quarter before", half: "the 6 months before", year: q.title }[f.kind]; };
  // less than last time is said without a minus
  function versus(f) {
    if (!f.was) return "";
    const diff = Math.round((f.tot / f.was - 1) * 100);
    return diff > 0 ? `+${diff > 999 ? "999" : diff}% on ${WAS(f)}` : `${hrs(f.was)} ${f.kind === "month" || f.kind === "year" ? "in " : ""}${WAS(f)}`;
  }
  const dayName = (f) => (f.kind === "week" ? WD[f.top.d.getDay()] : `${mon3(f.top.d)} ${f.top.d.getDate()}`);

  // ---------- Pieces ----------
  const level = (m, max) => (m > 0 ? [26, 46, 70, 100][Math.min(3, Math.floor((m / max) * 4))] : 0);
  const fill = (l) => (l ? `color-mix(in srgb, var(--a) ${l}%, var(--z))` : "var(--z)");
  function cell(f, x, z, text = "") {
    const l = level(x.m, f.max);
    return `<i class="rc-cell${x.later ? " later" : ""}" title="${mon3(x.d)} ${x.d.getDate()}${x.later ? "" : `: ${hm(x.m)}`}" style="width:${z}px;height:${z}px;border-radius:${z * .25}px;background:${fill(l)};color:${l > 60 ? "var(--b)" : "var(--t)"}">${text}</i>`;
  }
  const months = (f) => { const out = []; for (const x of f.days) { const k = x.d.getFullYear() * 12 + x.d.getMonth(); if (out.at(-1)?.k !== k) out.push({ k, d: x.d, m: 0, days: [] }); out.at(-1).m += x.m; out.at(-1).days.push(x); } return out; };
  // a week is 7 days, a month a real calendar, longer ones are weeks across, or a square a month where that gets too small
  function calendar(f, { week, month, wide }) {
    if (f.kind === "week") return `<div class="rc-week">${f.days.map((x) => `<span>${cell(f, x, week)}<em>${WD[x.d.getDay()][0]}</em></span>`).join("")}</div>`;
    const lead = "<b></b>".repeat((f.days[0].d.getDay() + 6) % 7);
    if (f.kind === "month") return `<div class="rc-month" style="grid-template-columns:repeat(7,${month}px)">${[..."MTWTFSS"].map((x) => `<em>${x}</em>`).join("")}${lead}${f.days.map((x) => cell(f, x, month, x.d.getDate())).join("")}</div>`;
    if (wide < 420 && f.kind !== "quarter") {
      const l = months(f), mx = Math.max(1, ...l.map((x) => x.m)), n = f.kind === "year" ? 4 : 3, z = Math.min(84, Math.floor((wide - (n - 1) * 8) / n));
      return `<div class="rc-months" style="grid-template-columns:repeat(${n},${z}px)">${l.map((x) => { const v = level(x.m, mx); return `<i class="rc-cell" title="${MON[x.d.getMonth()]}: ${hrs(x.m)}" style="width:${z}px;height:${z}px;border-radius:${z * .24}px;background:${fill(v)};color:${v > 60 ? "var(--b)" : "var(--t)"}">${mon3(x.d)}</i>`; }).join("")}</div>`;
    }
    const skip = (f.days[0].d.getDay() + 6) % 7, W = Math.ceil((skip + f.days.length) / 7), g = f.kind === "year" ? 3 : 5, z = Math.min(30, Math.floor((wide - (W - 1) * g) / W));
    let names = "", last = -9;
    f.days.forEach((x, i) => { if (x.d.getDate() !== 1) return; const col = Math.floor((skip + i) / 7); if (col - last > 1) { names += `<em style="left:${col * (z + g)}px">${mon3(x.d)}</em>`; last = col; } });
    return `<div class="rc-long"><div class="rc-names">${names}</div><div class="rc-grid" style="grid-template-rows:repeat(7,${z}px);gap:${g}px">${lead}${f.days.map((x) => cell(f, x, z)).join("")}</div></div>`;
  }
  const subjectList = (f) => (f.subs.length ? `<div class="rc-subs">${f.subs.map((s) => `<div><span title="${esc(s.n)}">${esc(s.n)}</span><span class="rc-track"><u style="width:${(s.m / f.subs[0].m) * 100}%;background:${s.c}"></u></span><span class="rc-n">${hrs(s.m)}</span></div>`).join("")}</div>` : "");
  // one dot a day for a week or month, a week for a quarter or 6 months, a month for a year
  function dots(f, h) {
    if (f.kind === "week" || f.kind === "month") return h.on.map((v) => (v ? 1 : 0));
    if (f.kind === "year") { let i = 0; return months(f).map((m) => { const l = h.on.slice(i, (i += m.days.length)); return l.filter(Boolean).length / l.length; }); }
    const out = []; for (let i = 0; i < h.on.length; i += 7) { const l = h.on.slice(i, i + 7); out.push(l.filter(Boolean).length / l.length); } return out;
  }
  const habitScore = (f, h) => (f.kind === "week" ? `${h.c} of ${h.of}` : `${h.pct}%`);
  const habitList = (f, times) => (f.habs.length ? `<div class="rc-habs ${f.kind}${times && f.habs.some((h) => h.m >= 1) ? " times" : ""}">${f.habs.map((h) => `<div><span title="${esc(h.n)}">${esc(h.n)}</span><span class="rc-dots">${dots(f, h).map((v) => `<i style="background:${v ? fill(Math.round(v === 1 ? 100 : 12 + 88 * v)) : "var(--z)"}"></i>`).join("")}</span><span class="rc-n">${habitScore(f, h)}</span>${times && f.habs.some((x) => x.m >= 1) ? `<span class="rc-n rc-t">${h.m >= 1 ? hrs(h.m) : ""}</span>` : ""}</div>`).join("")}</div>` : "");
  // every day is a line around the circle: the longer, the more focus
  function rays(f) {
    const n = f.days.length, r0 = .25, wide = Math.min(.03, Math.max(.0036, ((2 * Math.PI * r0) / n) * .62));
    return f.days.map((x, i) => {
      const a = (i / n) * 2 * Math.PI - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), e = r0 + .025 + (.2 * x.m) / f.max;
      return { x1: .5 + c * r0, y1: .5 + s * r0, x2: .5 + c * e, y2: .5 + s * e, on: x.m > 0, wide, alpha: x === f.top ? 1 : .35 + (.45 * x.m) / f.max };
    });
  }
  function ring(f) {
    const v = (n) => +(n * 440).toFixed(2);
    return `<svg viewBox="0 0 440 440" aria-hidden="true">${rays(f).map((r) => (r.on ? `<line x1="${v(r.x1)}" y1="${v(r.y1)}" x2="${v(r.x2)}" y2="${v(r.y2)}" stroke="var(--a)" stroke-opacity="${r.alpha.toFixed(2)}" stroke-width="${v(r.wide)}" stroke-linecap="round"/>` : `<circle cx="${v(r.x1)}" cy="${v(r.y1)}" r="${Math.min(3, v(r.wide) / 2)}" fill="var(--z)"/>`)).join("")}</svg>`;
  }
  const ringBox = (f, under) => `<div class="rc-ring" role="img" aria-label="${hm(f.tot)} of focus, ${esc(f.p.title)}">${ring(f)}<div><h2>${hrs(f.tot)}</h2><p>${under}</p></div></div>`;
  const fact = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const factRow = (f) => `<div class="rc-facts">${f.tot ? fact(dayName(f), "best day") : ""}${fact(f.best, "day streak")}${f.todo ? fact(f.todo, "to-dos done") : f.ses || !f.act ? fact(f.ses, "sessions") : fact(f.act, `active day${f.act === 1 ? "" : "s"}`)}</div>`;

  // ---------- The story ----------
  const story = document.createElement("div");
  story.id = "recap-story"; story.className = "overlay rc"; story.hidden = true; story.tabIndex = -1;
  story.setAttribute("role", "dialog"); story.setAttribute("aria-modal", "true"); story.setAttribute("aria-label", "Recap");
  story.innerHTML = `<div class="rc-seg" aria-hidden="true"></div><div class="rc-stage" aria-live="polite"></div><button class="rc-nav l" type="button" aria-label="Back" tabindex="-1"></button><button class="rc-nav r" type="button" aria-label="Next" tabindex="-1"></button><button class="rc-x" type="button" title="Close (Esc)" aria-label="Close">${window.icon("close")}</button>`;
  document.body.append(story);
  let show = null; // { f, pages, i, from }
  function pages(f, tall) {
    const page = (html) => `<div class="rc-page">${html}</div>`, mine = f.kind === "week" ? "Your week" : `Your ${THE[f.kind]}`, vs = versus(f);
    const size = tall ? { week: 38, month: 40, wide: 340 } : { week: 84, month: 46, wide: 760 };
    return [
      page(`<p>${mine}</p><h1${f.p.title.length > 18 ? ' class="long"' : ""}>${f.p.title}</h1>`),
      f.hab.m >= 1 ? page(`<p>You put in</p><div class="rc-both"><div><h1 class="huge">${hrs(f.tot)}</h1><p>studying</p></div><div><h1 class="huge">${f.hab.m < 180 ? hm(f.hab.m) : `${Math.round(f.hab.m / 60)}h`}</h1><p>${esc(f.hab.n || "on habits")}</p></div></div>${vs ? `<p>${vs}</p>` : ""}`)
        : page(`<p>You focused for</p><h1 class="huge">${hrs(f.tot)}</h1>${vs ? `<p>${vs}</p>` : ""}`),
      page(`<p>On ${f.act} of ${f.days.length} days</p><div class="rc-mid">${calendar(f, size)}</div><p>Longest streak, ${days(f.best)}</p>`),
      f.subs.length && page(`<p>Mostly</p><h1${f.subs[0].n.length > 14 ? ' class="long"' : ""}>${esc(cap(f.subs[0].n))}</h1><div class="rc-col">${subjectList(f)}</div>`),
      f.habs.length && page(`<p>Your habits</p><div class="rc-mid">${habitList(f, true)}</div>`),
      page(`<p>Best day</p><h1>${f.kind === "week" ? WD[f.top.d.getDay()] : `${MON[f.top.d.getMonth()]} ${f.top.d.getDate()}`}</h1><p>${hm(f.top.m)}${f.top.n ? ` in ${f.top.n} session${f.top.n === 1 ? "" : "s"}` : ""}</p><p class="rc-end">That's your ${THE[f.kind]}.</p>`),
      `<div class="rc-page rc-last">${ringBox(f, f.p.title)}<div>${vs ? `<p>${vs}</p>` : ""}${subjectList(f)}${factRow(f)}<div class="rc-btns"><button type="button" data-do="pic">Save picture</button><button type="button" class="quiet" data-do="close">Done</button></div></div></div>`,
    ].filter(Boolean);
  }
  // drawn at one size and scaled to the window, so it looks the same on every screen
  function fitStory() {
    if (story.hidden || !show) return;
    const tall = innerWidth < 620 && innerHeight > innerWidth, W = tall ? 390 : 1080, H = tall ? (innerHeight / innerWidth) * 390 : 608, k = Math.min(innerWidth / W, innerHeight / H);
    if (story.classList.contains("tall") !== tall || !show.pages) { story.classList.toggle("tall", tall); show.pages = pages(show.f, tall); drawPage(); }
    const stage = $(".rc-stage", story); stage.style.cssText = `width:${W}px;height:${H}px;transform:translate(-50%,-50%) scale(${k})`;
  }
  function drawPage() {
    $(".rc-stage", story).innerHTML = show.pages[show.i];
    $(".rc-seg", story).innerHTML = show.pages.map((_, i) => `<i class="${i <= show.i ? "on" : ""}"></i>`).join("");
    $(".rc-nav.l", story).hidden = !show.i; $(".rc-nav.r", story).hidden = show.i === show.pages.length - 1;
  }
  function step(n) { const i = Math.max(0, Math.min(show.pages.length - 1, show.i + n)); if (i !== show.i) { show.i = i; drawPage(); } }
  function play(p, from) {
    seen(p); show = { f: facts(p), pages: null, i: 0, from };
    window.sheet.open(story); fitStory(); story.focus({ preventScroll: true });
  }
  function endStory(pic) {
    const { from, f } = show;
    if (pic) return openRecaps(f.p, true);
    if (from === "stats") return openRecaps(f.p);
    window.sheet.close(story);
  }
  story.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("rc-nav")) { story.focus({ preventScroll: true }); return step(b.classList.contains("r") ? 1 : -1); } // or the arrow keys would put a focus box around half the screen
    if (b.dataset.do === "pic") return endStory(true);
    endStory();
  });
  document.addEventListener("keydown", (e) => {
    if (story.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    e.stopPropagation(); // the page's own shortcuts wait
    if (e.key === "Escape") return endStory();
    if ((e.key === "Enter" || e.key === " ") && e.target.closest?.("button")) return;
    if (["ArrowRight", "Enter", " "].includes(e.key)) { e.preventDefault(); step(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  }, true);
  addEventListener("resize", fitStory);

  // ---------- The line under the timer ----------
  const line = document.createElement("button");
  line.id = "recap-line"; line.type = "button"; line.hidden = true;
  $(".center").append(line);
  let ready = null;
  // opening one also settles the others that ended by then: those are in Stats
  function seen(p) {
    if (p.now) return;
    for (const k of KINDS) { const q = period(k, 1); if (q.to <= p.to && !st.seen.includes(q.id)) st.seen.push(q.id); }
    if (!st.seen.includes(p.id)) st.seen.push(p.id);
    save(); renderLine();
  }
  function renderLine() {
    const by = window.focusData.days(), now = new Date(), was = line.hidden ? "" : line.textContent;
    ready = null;
    for (const k of [...KINDS].reverse()) { // the longest one that ended in the last few days
      const p = period(k, 1), age = Math.round((at(now.getFullYear(), now.getMonth(), now.getDate()) - p.to) / DAY);
      if (age > 5 || st.seen.includes(p.id) || totalOf(p, by) < 1) continue;
      if (!st.first[p.id]) { st.first = { [p.id]: Date.now() }; save(); }
      if (Date.now() - st.first[p.id] > DAY) return seen(p);
      ready = p; break;
    }
    line.hidden = !ready;
    if (ready) line.textContent = `${{ week: "Your week", month: `Your ${MON[ready.from.getMonth()]}`, quarter: "Your quarter", half: "Your 6-month recap", year: `Your ${ready.from.getFullYear()}` }[ready.kind]} is ready`;
    if ((line.hidden ? "" : line.textContent) !== was) window.fitClock?.();
  }
  line.onclick = () => ready && play(ready, "");
  window.addEventListener("timer-state", (e) => line.classList.toggle("wait", !!e.detail?.running)); // out of the way while the timer runs
  window.addEventListener("focus-stats", () => renderLine());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) renderLine(); });
  const atMidnight = () => { const n = new Date(); setTimeout(() => { renderLine(); atMidnight(); }, Math.min(36e5, addDays(n, 1) - n + 1500)); };

  // ---------- Stats > Recaps ----------
  const el = window.sheet.overlay("recaps", "Recaps", `<div class="seg rc-kinds" role="group" aria-label="Length">${KINDS.map((k) => `<button type="button" data-k="${k}">${NAMES[k]}</button>`).join("")}</div>`);
  el.classList.add("rc");
  const body = $(".sheet-body", el), back = document.createElement("button");
  back.className = "icon-btn rc-back"; back.type = "button"; back.innerHTML = window.icon("left"); $(".sheet-head", el).prepend(back);
  let open = null, editing = false; // open: the period on show
  function openRecaps(p, pic) {
    open = p || null; if (p) st.kind = p.kind; editing = !!pic;
    render(); window.sheet.open(el); showWeek();
  }
  const unlocks = (p) => (p.kind === "week" ? "on Monday" : `on ${mon3(p.to)} 1`);
  function render() {
    const kind = KINDS.includes(st.kind) ? st.kind : "week";
    el.classList.toggle("editing", editing);
    $("h2", el).textContent = editing ? "Save picture" : "Recaps"; back.title = editing ? "Back to recaps" : "Back to stats"; back.setAttribute("aria-label", back.title);
    el.querySelectorAll("[data-k]").forEach((b) => { b.classList.toggle("active", b.dataset.k === kind); b.setAttribute("aria-pressed", b.dataset.k === kind); });
    const list = periods(kind);
    if (!open || open.kind !== kind) open = list[0].p;
    const f = facts(open);
    if (editing) return renderEditor(f);
    const keep = $(".rc-list", body)?.scrollTop || 0, vs = versus(f);
    const mini = (p) => {
      const by = window.focusData.days(), v = []; for (let d = p.from; d < p.to; d = addDays(d, 1)) v.push(by[ymd(d)] || 0);
      const n = Math.min(26, v.length), b = Array.from({ length: n }, (_, i) => { const s = v.slice(Math.floor((i * v.length) / n), Math.floor(((i + 1) * v.length) / n)); return sum(s, (x) => x) / s.length; }), mx = Math.max(1, ...b);
      return `<span class="rc-mini${n > 12 ? " many" : ""}" aria-hidden="true">${b.map((x) => `<i style="height:${Math.round(2 + (18 * x) / mx)}px"></i>`).join("")}</span>`;
    };
    const weeks = kind === "week";
    el.classList.toggle("weeks", weeks);
    body.innerHTML = `<section class="rc-show">${ringBox(f, f.p.now ? `${f.p.title}<br>so far` : f.p.title)}
        <div class="rc-side">${vs ? `<p>${vs}</p>` : ""}${f.tot ? subjectList(f) + habitList(f) + factRow(f) : `<p>Nothing yet. It fills in as you focus.</p>`}
        ${f.tot ? `<div class="rc-btns">${f.p.now ? "" : `<button type="button" data-do="play">Play story</button>`}<button type="button" data-do="pic"${f.p.now ? "" : ' class="quiet"'}>Save picture</button></div>${f.p.now ? `<p class="rc-when">Your story is ready ${unlocks(f.p)}.</p>` : ""}` : ""}</div></section>
      ${weeks ? weekPicker(list) : `<ul class="rc-list">${list.map(({ p, tot }) => `<li><button type="button" data-p="${p.id}" aria-pressed="${p.id === open.id}"><span>${p.now ? (kind === "half" ? "These 6 months" : `This ${THE[kind]}`) : p.short}</span>${mini(p)}<span class="rc-n">${hrs(tot)}</span></button></li>`).join("")}</ul>`}`;
    if (!weeks) return void ($(".rc-list", body).scrollTop = keep);
    showWeek();
  }
  // once there are more weeks than fit, the open one is brought into view
  function showWeek() {
    const bars = $(".rc-weeks", body), on = bars && $("[aria-pressed=true]", bars);
    if (on) bars.scrollLeft = on.offsetLeft - (bars.clientWidth - on.offsetWidth) / 2;
  }
  // Weeks pile up fast, so they get arrows and a small bar each, oldest first. Empty ones are a stub that can't be opened.
  const weekName = (p) => (p.now ? "This week" : p.short);
  function weekPicker(list) {
    const has = new Map(list.map((x) => [x.p.id, x])), all = [], i = list.findIndex((x) => x.p.id === open.id), top = Math.max(1, ...list.map((x) => x.tot));
    for (let n = list.at(-1).p.back; n >= 0; n--) { const p = period("week", n); all.push(has.get(p.id) || { p, tot: 0 }); }
    const go = (n, icon, label) => `<button type="button" data-go="${n}" title="${label}" aria-label="${label}"${list[i + n] ? "" : " disabled"}>${window.icon(icon)}</button>`;
    const monthOf = (x) => (x ? addDays(x.p.from, 3).getMonth() : -1); // the month most of that week is in
    const bars = all.map(({ p, tot }, n) => {
      const m = monthOf(all[n]), name = m !== monthOf(all[n - 1]) && (m === monthOf(all[n + 1]) || all.length === 1) ? MON[m].slice(0, 3) : "", said = `${weekName(p)}, ${hrs(tot)}`; // one week is too narrow for a name
      return `<button type="button" data-p="${p.id}" data-say="${said}" aria-label="${said}" aria-pressed="${p.id === open.id}" tabindex="${p.id === open.id ? 0 : -1}"${has.has(p.id) ? "" : " disabled"}><i style="height:${tot ? Math.max(7, (tot / top) * 100).toFixed(1) : 5}%"></i><em>${name}</em></button>`;
    }).join("");
    return `<div class="rc-pick"><div class="rc-go">${go(1, "left", "Week before")}<span>${weekName(open)}</span>${go(-1, "chevron", "Week after")}</div><div class="rc-weeks" role="group" aria-label="Weeks" style="width:${all.length * 26}px">${bars}</div></div>`;
  }
  function stepWeek(n) {
    const list = periods("week"), x = list[list.findIndex((q) => q.p.id === open?.id) + n]; if (!x) return false;
    open = x.p; render(); return true;
  }
  // pointing at a bar says which week it is
  for (const ev of ["mouseover", "mouseout"]) el.addEventListener(ev, (e) => {
    const said = $(".rc-go span", body); if (!said || !e.target.closest(".rc-weeks")) return;
    said.textContent = (ev === "mouseover" && e.target.closest("[data-say]")?.dataset.say) || weekName(open);
  });
  document.addEventListener("keydown", (e) => {
    if (el.hidden || !story.hidden || editing || st.kind !== "week" || e.ctrlKey || e.metaKey || e.altKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault(); const bar = !!e.target.closest?.(".rc-weeks");
    if (stepWeek(e.key === "ArrowLeft" ? 1 : -1) && bar) $(".rc-weeks [aria-pressed=true]", body).focus({ preventScroll: true });
  });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b === back) { if (editing) { editing = false; return render(); } return window.dispatchEvent(new Event("toggle-stats")); }
    if (b.dataset.k) { st.kind = b.dataset.k; open = null; save(); return render(); }
    if (b.dataset.go) { stepWeek(+b.dataset.go); return ($(`[data-go="${b.dataset.go}"]:not(:disabled)`, body) || $(".rc-weeks [aria-pressed=true]", body)).focus({ preventScroll: true }); }
    if (b.dataset.p) { open = periods(st.kind).find((x) => x.p.id === b.dataset.p)?.p; render(); return $(`[data-p="${b.dataset.p}"]`, body)?.focus({ preventScroll: true }); }
    if (b.dataset.do === "play") return play(open, "stats");
    if (b.dataset.do === "pic") { editing = true; return render(); }
  });

  // ---------- The picture ----------
  const LAYOUTS = { ring: "Ring", calendar: "Calendar", skyline: "Skyline", list: "List" };
  const PARTS = { hours: "Hours", versus: "Compared to before", best: "Best day", streak: "Streak", todos: "To-dos", subjects: "Subjects", habits: "Habits" };
  const current = () => { const c = getComputedStyle(document.documentElement), v = (n) => c.getPropertyValue(n).trim(); return { accent: v("--accent"), text: v("--text"), bg1: v("--bg1"), bg2: v("--bg2") }; };
  const looks = () => window.themeLooks?.() || [];
  const lookOf = () => looks().find((t) => t.key === st.pic.theme) || current();
  // parts that have nothing in them for this period aren't offered
  const has = (f) => ({ hours: true, versus: !!versus(f), best: f.tot > 0, streak: f.best > 0, todos: f.todo > 0, subjects: f.subs.length > 0, habits: f.habs.length > 0 });
  function renderEditor(f) {
    const can = has(f), pic = st.pic, sw = (key, name, t) => `<button type="button" data-t="${key}" title="${esc(name)}" aria-label="${esc(name)}" aria-pressed="${pic.theme === key}" style="background:linear-gradient(135deg, ${t.bg2} 50%, ${t.accent} 50%)"></button>`;
    const choice = (attr, opts, on) => `<div class="seg">${Object.entries(opts).map(([k, n]) => `<button type="button" data-${attr}="${k}" class="${k === on ? "active" : ""}" aria-pressed="${k === on}">${n}</button>`).join("")}</div>`;
    if (!looks().some((t) => t.key === pic.theme)) pic.theme = "";
    body.innerHTML = `<div class="rc-pic"></div><div class="rc-opts">
      <h3>Layout</h3>${choice("l", LAYOUTS, pic.layout)}
      <h3>Shape</h3>${choice("s", { tall: "Tall", square: "Square" }, pic.shape)}
      <h3>Show</h3><div class="rc-parts">${Object.entries(PARTS).filter(([k]) => can[k]).map(([k, n]) => `<button type="button" data-o="${k}" aria-pressed="${!pic.off.includes(k)}">${n}</button>`).join("")}</div>
      <h3>Theme</h3><div class="rc-themes">${sw("", "Your theme now", current())}${looks().map((t) => sw(t.key, t.name, t)).join("")}</div>
      <div class="rc-btns"><button type="button" data-do="save">Save picture</button></div></div>`;
    const put = () => { const c = draw(f); c.setAttribute("role", "img"); c.setAttribute("aria-label", `Picture of ${f.p.title}`); $(".rc-pic", body)?.replaceChildren(c); };
    put(); document.fonts?.load("600 100px Geist").then(() => editing && put(), () => {});
  }
  el.addEventListener("click", (e) => {
    const b = e.target.closest(".rc-opts button"); if (!b) return;
    const pic = st.pic, d = b.dataset;
    if (d.do === "save") return savePicture(facts(open));
    const at3 = Object.entries(d)[0];
    if (d.l) pic.layout = d.l; else if (d.s) pic.shape = d.s; else if (d.o) pic.off = pic.off.includes(d.o) ? pic.off.filter((x) => x !== d.o) : [...pic.off, d.o]; else if ("t" in d) pic.theme = d.t;
    save(); render(); $(`.rc-opts [data-${at3[0]}="${at3[1]}"]`, body)?.focus({ preventScroll: true });
  });
  function savePicture(f) {
    const name = `focus-${f.kind === "half" ? "6-months" : f.kind}-${ymd(f.p.from)}.png`;
    draw(f).toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], name, { type: "image/png" });
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { // on a phone this is where "Save Image" is
        try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === "AbortError") return; }
      }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    }, "image/png");
  }

  function draw(f) {
    const pic = st.pic, c = document.createElement("canvas"), g = c.getContext("2d"), look = lookOf(), tall = pic.shape !== "square";
    const W = (c.width = 1080), H = (c.height = tall ? 1920 : 1080), P = tall ? 96 : 76, IN = W - P * 2, can = has(f), on = (k) => can[k] && !pic.off.includes(k);
    const ink = (color, alpha = 1) => { g.fillStyle = g.strokeStyle = color; g.globalAlpha = alpha; };
    const font = (px, w = 600) => { g.font = `${w} ${px}px Geist, system-ui, sans-serif`; g.letterSpacing = `${px > 60 ? -px * .04 : px > 40 ? -px * .02 : 0}px`; };
    const text = (s, x, y, px, { w = 600, a = 1, align = "left", max = IN, cut = false } = {}) => {
      s = String(s); font(px, w);
      if (cut) { if (g.measureText(s).width > max) { while (s.length > 1 && g.measureText(s + "…").width > max) s = s.slice(0, -1); s = s.trimEnd() + "…"; } } else while (px > 20 && g.measureText(s).width > max) font((px -= 2), w);
      ink(look.text, a); g.textAlign = align; g.textBaseline = "alphabetic"; g.fillText(s, x, y); return g.measureText(s).width;
    };
    const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
    const tint = (l, shape) => { ink(look.text, .09); shape(); if (l) { ink(look.accent, l / 100); shape(); } };
    // the theme's own soft gradient
    ink(look.bg1); g.fillRect(0, 0, W, H);
    for (const [x, y, r, a] of [[.12, 0, .63, 1], [1, 1, .5, .55]]) {
      g.save(); g.scale(W, H); const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, look.bg2); q.addColorStop(1, look.bg2 + "00");
      g.globalAlpha = a; g.fillStyle = q; g.fillRect(0, 0, 1, 1); g.restore();
    }
    // top: what period it is, and the mark
    const base = P + 36; text(f.p.now ? `${f.p.title}, so far` : f.p.title, P, base, tall ? 40 : 34, { w: 500, a: .72, max: IN - 90 });
    const logo = window.currentLogo?.();
    if (logo) { const k = 46 / 18; g.save(); ink(look.accent, .9); g.translate(W - P - 21 * k, base - 13 - 12 * k); g.scale(k, k); g.lineWidth = 2.2; g.lineJoin = "round"; g.stroke(new Path2D(logo.o)); g.fill(new Path2D(logo.h)); g.restore(); }
    let y0 = base + (tall ? 60 : 34), y1 = H - P;
    const vs = on("versus") ? versus(f) : "", rowH = tall ? 62 : 44, small = tall ? 34 : 27;

    if (pic.layout === "list") {
      const rows = [on("hours") && ["Focus", hm(f.tot)], vs && [cap(WAS(f)), hrs(f.was)], ["Days you showed up", `${f.act} of ${f.gone.length}`], on("best") && ["Best day", `${dayName(f)}, ${hm(f.top.m)}`], on("streak") && ["Longest streak", days(f.best)], on("todos") && ["To-dos done", f.todo],
        ...(on("subjects") ? f.subs.map((s) => [cap(s.n), hrs(s.m), s.c]) : []), ...(on("habits") ? f.habs.map((h) => [cap(h.n), habitScore(f, h)]) : [])].filter(Boolean);
      const h = Math.min(tall ? 112 : 78, (y1 - y0) / rows.length), px = Math.min(tall ? 42 : 32, h * .46); let y = y0 + Math.max(0, (y1 - y0 - h * rows.length) / 2);
      for (const [a, b, dot] of rows) {
        ink(look.text, .13); g.fillRect(P, y, IN, 2); const by = y + h / 2 + px * .36, vw = text(b, W - P, by, px, { align: "right", max: IN * .55 });
        if (dot) { ink(dot); g.beginPath(); g.arc(P + 9, y + h / 2, 9, 0, 7); g.fill(); }
        text(a, P + (dot ? 34 : 0), by, px, { w: 450, a: .66, max: IN - vw - 60, cut: true }); y += h;
      }
      g.globalAlpha = 1; return c;
    }

    // bottom up: habits and subjects (side by side when square), then the facts
    const lists = [];
    if (on("subjects") && pic.layout !== "skyline") lists.push({ n: f.subs.length, row: (i, x, y, w) => { const s = f.subs[i], nw = w * .34, vw = w * .2; text(s.n, x, y, small, { w: 500, max: nw - 14, cut: true }); text(hrs(s.m), x + w, y, small, { w: 500, a: .66, align: "right" }); const tx = x + nw, tw = w - nw - vw - 14, th = tall ? 12 : 9; tint(0, () => box(tx, y - small * .36 - th / 2, tw, th, th / 2)); ink(s.c); box(tx, y - small * .36 - th / 2, Math.max(th, (tw * s.m) / f.subs[0].m), th, th / 2); } });
    if (on("habits")) lists.push({ n: f.habs.length, row: (i, x, y, w) => {
      const h = f.habs[i], wide = w > 600, d = wide ? dots(f, h) : [], dw = wide ? w * .42 : 0, z = Math.min(26, (dw / Math.max(1, d.length)) * .74), gap = d.length ? Math.min(z * .5, (dw - z * d.length) / Math.max(1, d.length - 1)) : 0, dx = x + w - 130 - (z + gap) * d.length;
      text(h.n, x, y, small, { w: 500, max: wide ? dx - x - 24 : w - 110, cut: true }); text(habitScore(f, h), x + w, y, small, { w: 500, a: .66, align: "right" });
      d.forEach((v, j) => tint(v ? Math.round(v === 1 ? 100 : 12 + 88 * v) : 0, () => box(dx + j * (z + gap), y - small * .36 - 13, z, 26, Math.min(z / 2, 13))));
    } });
    const side = !tall && lists.length > 1, gapY = tall ? 56 : 34;
    if (lists.length) {
      const h = side ? Math.max(...lists.map((l) => l.n)) * rowH : sum(lists, (l) => l.n * rowH) + (lists.length - 1) * gapY; let y = y1 - h;
      lists.forEach((l, k) => { const w = side ? (IN - 64) / 2 : IN, x = P + (side ? k * (w + 64) : 0); for (let i = 0; i < l.n; i++) l.row(i, x, y + (i + .72) * rowH, w); if (!side) y += l.n * rowH + gapY; });
      y1 -= h + gapY;
    }
    const fs = [on("best") && [dayName(f), "best day"], on("streak") && [f.best, "day streak"], on("todos") && [f.todo, "to-dos done"]].filter(Boolean);
    if (fs.length) { const px = tall ? 56 : 42; fs.forEach(([v, l], i) => { const x = P + (IN / fs.length) * i, w = IN / fs.length - 20; text(v, x, y1 - small - 16, px, { max: w }); text(l, x, y1 - 6, small * .94, { w: 500, a: .62, max: w }); }); y1 -= px + small + 26 + gapY; }

    const big = (y, align = "left") => { // the number, and next to it how that compares
      let h = 0; if (on("hours")) { const px = tall ? 200 : 128; text(hrs(f.tot), align === "left" ? P - px * .04 : W / 2, y + px * .8, px, { w: 650, align }); h += px * .92; }
      if (vs) { text(vs, align === "left" ? P : W / 2, y + h + small * 1.1, small * 1.05, { w: 500, a: .66, align }); h += small * 1.7; } return h;
    };
    if (pic.layout === "ring") {
      const S = Math.min(IN + (tall ? 60 : 0), y1 - y0), ox = W / 2 - S / 2, oy = y0 + (y1 - y0 - S) / 2, m = oy + S / 2; g.lineCap = "round";
      for (const r of rays(f)) { if (r.on) { ink(look.accent, r.alpha); g.lineWidth = r.wide * S; g.beginPath(); g.moveTo(ox + r.x1 * S, oy + r.y1 * S); g.lineTo(ox + r.x2 * S, oy + r.y2 * S); g.stroke(); } else { ink(look.text, .12); g.beginPath(); g.arc(ox + r.x1 * S, oy + r.y1 * S, Math.min(S * .007, (r.wide * S) / 2), 0, 7); g.fill(); } }
      const px = S * .115; if (on("hours")) text(hrs(f.tot), W / 2, m + px * (vs ? .2 : .36), px, { w: 650, align: "center", max: S * .42 }); if (vs) text(vs, W / 2, m + (on("hours") ? px * .2 + S * .052 : S * .012), Math.max(20, S * .031), { w: 500, a: .66, align: "center", max: S * .4 });
      g.globalAlpha = 1; return c;
    }
    y0 += big(y0) + (on("hours") || vs ? gapY : 0);
    const aw = IN, ah = y1 - y0;
    if (pic.layout === "skyline") {
      const names = on("subjects") ? f.subs : [], lx = small * .94; let x = P;
      if (names.length) { for (const s of names) { font(lx, 500); const label = `${s.n} ${hrs(s.m)}`, w = Math.min(aw - 40, g.measureText(label).width); if (x > P && x + w + 30 > W - P) { x = P; y0 += lx * 1.7; } ink(s.c); g.beginPath(); g.arc(x + 9, y0 + lx * .66, 9, 0, 7); g.fill(); text(label, x + 30, y0 + lx, lx, { w: 500, a: .75, max: aw - 40, cut: true }); x += w + 66; } y0 += lx * 1.7 + 24; }
      const parts = f.kind === "week" || f.kind === "month" ? f.days.map((d) => ({ l: f.kind === "week" ? WD[d.d.getDay()].slice(0, 3) : d.d.getDate() % 7 === 1 ? d.d.getDate() : "", list: [d] }))
        : f.kind === "year" ? months(f).map((m) => ({ l: mon3(m.d), list: m.days })) : Array.from({ length: Math.ceil(f.days.length / 7) }, (_, i) => { const l = f.days.slice(i * 7, i * 7 + 7), s = l.find((d) => d.d.getDate() === 1); return { l: s ? mon3(s.d) : "", list: l }; });
      const mx = Math.max(1, ...parts.map((q) => sum(q.list, (d) => d.m))), n = parts.length, gap = n > 20 ? 8 : n > 12 ? 12 : 20, bw = (aw - gap * (n - 1)) / n, bottom = y1 - 46, room = bottom - y0;
      parts.forEach((q, i) => {
        const tot = sum(q.list, (d) => d.m), bx = P + i * (bw + gap), h = Math.max(6, (room * tot) / mx), r = Math.min(14, bw / 3);
        g.save(); g.beginPath(); g.roundRect ? g.roundRect(bx, bottom - h, bw, h, r) : g.rect(bx, bottom - h, bw, h); g.clip();
        if (!tot) { ink(look.text, .12); g.fillRect(bx, bottom - h, bw, h); }
        else if (!names.length) { ink(look.accent, tot === mx ? 1 : .5); g.fillRect(bx, bottom - h, bw, h); }
        else { // time without one of these subjects sits on top, in the theme's color
          ink(look.accent, .3); g.fillRect(bx, bottom - h, bw, h); let b = bottom;
          for (const s of names) { const part = (h * sum(q.list, (d) => d.s[s.n] || 0)) / tot; if (part > 0) { ink(s.c); g.fillRect(bx, b - part, bw, part + .5); b -= part; } }
        }
        g.restore(); if (q.l) text(q.l, bx + bw / 2, y1 - 4, 27, { w: 500, a: .6, align: "center" });
      });
      g.globalAlpha = 1; return c;
    }
    // calendar
    const square = (x, y, z, d) => tint(level(d.m, f.max), () => { if (d.later) g.globalAlpha *= .5; box(x, y, z, z, z * .25); });
    if (f.kind === "week") {
      const z = Math.min((aw - 6 * 18) / 7, ah - 60), step = (aw - z) / 6, y = y0 + (ah - z - 50) / 2;
      f.days.forEach((d, i) => { square(P + i * step, y, z, d); text(WD[d.d.getDay()][0], P + i * step + z / 2, y + z + 46, 30, { w: 500, a: .6, align: "center" }); });
    } else { // real months, as many across as makes the days biggest
      const all = months(f), n = all.length, head = n > 1 ? (tall ? 46 : 36) : 0; let best = null;
      for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), G = n > 1 ? (tall ? 44 : 30) : 0, z = Math.min((aw - G * (cols - 1)) / cols / 7.9, ((ah - G * (rows - 1)) / rows - head) / 6.75); if (!best || z > best.z) best = { cols, rows, G, z }; }
      const { cols, rows, G } = best, z = Math.max(4, best.z), s = z * 1.15, mw = s * 7 - z * .15, mh = head + s * 6, sx = P + (aw - mw * cols - G * (cols - 1)) / 2, sy = y0 + Math.max(0, (ah - mh * rows - G * (rows - 1)) / 2);
      all.forEach((m, i) => {
        const x = sx + (i % cols) * (mw + G), y = sy + Math.floor(i / cols) * (mh + G), lead = (m.days[0].d.getDay() + 6) % 7;
        if (head) text(mon3(m.d), x, y + head * .55, tall ? 29 : 25, { w: 500, a: .66 });
        m.days.forEach((d, j) => { const cx = x + ((lead + j) % 7) * s, cy = y + head + Math.floor((lead + j) / 7) * s; square(cx, cy, z, d); if (n === 1) { const l = level(d.m, f.max); text(d.d.getDate(), cx + z / 2, cy + z / 2 + 10, 28, { w: 500, align: "center", a: d.later ? .35 : l > 60 ? 0 : .8 }); if (l > 60) { ink(look.bg1); g.fillText(d.d.getDate(), cx + z / 2, cy + z / 2 + 10); } } });
      });
    }
    g.globalAlpha = 1; return c;
  }

  $("#recap-btn").onclick = () => openRecaps();
  renderLine(); atMidnight();
})();
