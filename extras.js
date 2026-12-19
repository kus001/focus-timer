/* Extras: draggable study quotes + interface options. Saved in localStorage. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const KEY = "focus-timer:extras:v1";

  // Built-in quotes, in collections you can switch on and off (Settings > Extras > Study quotes).
  // Bhagavad Gita lines are our own plain-English renderings of the verses cited.
  const COLLECTIONS = {
    classic: [
      ["The secret of getting ahead is getting started.", "Mark Twain"],
      ["It always seems impossible until it's done.", "Nelson Mandela"],
      ["Well begun is half done.", "Aristotle"],
      ["Don't watch the clock; do what it does. Keep going.", "Sam Levenson"],
      ["Quality is not an act, it is a habit.", "Will Durant"],
      ["Little by little, one travels far.", "Proverb"],
      ["The expert in anything was once a beginner.", "Helen Hayes"],
      ["Success is the sum of small efforts, repeated day in and day out.", "Robert Collier"],
      ["You don't have to see the whole staircase, just take the first step.", "Martin Luther King Jr."],
      ["Concentrate all your thoughts upon the work at hand.", "Alexander Graham Bell"],
      ["The beautiful thing about learning is that nobody can take it away from you.", "B.B. King"],
      ["What we learn with pleasure we never forget.", "Alfred Mercier"],
      ["Learning never exhausts the mind.", "Leonardo da Vinci"],
      ["Start where you are. Use what you have. Do what you can.", "Arthur Ashe"],
      ["Discipline is choosing between what you want now and what you want most.", "Abraham Lincoln (attributed)"],
      ["Energy and persistence conquer all things.", "Benjamin Franklin"],
      ["It does not matter how slowly you go as long as you do not stop.", "Confucius"],
      ["One hour of focus beats a day of distraction.", ""],
      ["Close the other tabs. This is the one that matters.", ""],
      ["Future you is counting on the next 25 minutes.", ""],
      ["You don't need more time. You need fewer distractions.", ""],
      ["Read it once more. Then explain it to yourself.", ""],
      ["Progress, not perfection.", ""],
      ["The pain of studying is temporary. Not knowing lasts longer.", ""],
      ["Do the hard chapter first.", ""],
    ],
    kobe: [
      ["Everything negative, pressure, challenges, is all an opportunity for me to rise.", "Kobe Bryant"],
      ["Rest at the end, not in the middle.", "Kobe Bryant"],
      ["Great things come from hard work and perseverance. No excuses.", "Kobe Bryant"],
      ["I can't relate to lazy people. We don't speak the same language.", "Kobe Bryant"],
      ["If you're afraid to fail, then you're probably going to fail.", "Kobe Bryant"],
      ["Dedication makes dreams come true.", "Kobe Bryant"],
      ["Once you know what failure feels like, determination chases success.", "Kobe Bryant"],
      ["The most important thing is to try and inspire people so that they can be great in whatever they want to do.", "Kobe Bryant"],
      ["Have a good time. Life is too short to get bogged down and be discouraged.", "Kobe Bryant"],
      ["Mamba mentality: be the best version of yourself, every single day.", "Kobe Bryant (paraphrased)"],
    ],
    gita: [
      ["You have a right to your work, but never to its fruits. Don't work for the reward, and don't fall into doing nothing.", "Bhagavad Gita 2.47"],
      ["Do your work steady in mind, letting go of attachment, the same in success and failure. That evenness is yoga.", "Bhagavad Gita 2.48"],
      ["Yoga is skill in action.", "Bhagavad Gita 2.50"],
      ["Heat and cold, pleasure and pain come and go. They don't last, so learn to endure them.", "Bhagavad Gita 2.14"],
      ["Treat pleasure and pain, gain and loss, victory and defeat the same, and then do your work.", "Bhagavad Gita 2.38"],
      ["On this path no effort is ever wasted, and no step backward is lost. Even a little of it protects you from great fear.", "Bhagavad Gita 2.40"],
      ["Shake off this small weakness of heart and stand up.", "Bhagavad Gita 2.3"],
      ["Not shaken by sorrow, not craving pleasure, free of fear and anger: that is a person of steady mind.", "Bhagavad Gita 2.56"],
      ["Dwelling on distractions breeds attachment, attachment breeds desire, and desire breeds anger.", "Bhagavad Gita 2.62"],
      ["From anger comes confusion, from confusion lost memory, and from lost memory lost judgment.", "Bhagavad Gita 2.63"],
      ["Rivers keep flowing into the ocean, yet it stays still. So too the one who stays calm while desires flow in.", "Bhagavad Gita 2.70"],
      ["Peace comes to the one who lets go of cravings and moves through life free of longing and ego.", "Bhagavad Gita 2.71"],
      ["Do the work in front of you. Action is better than inaction.", "Bhagavad Gita 3.8"],
      ["Without clinging to results, always do the work that has to be done.", "Bhagavad Gita 3.19"],
      ["Whatever a great person does, others follow. The standard they set, the world pursues.", "Bhagavad Gita 3.21"],
      ["Better your own path done imperfectly than someone else's done perfectly.", "Bhagavad Gita 3.35"],
      ["Nothing in this world purifies like knowledge.", "Bhagavad Gita 4.38"],
      ["The one with faith and dedication, who masters the senses, gains knowledge.", "Bhagavad Gita 4.39"],
      ["Lift yourself up by your own effort. Don't pull yourself down.", "Bhagavad Gita 6.5"],
      ["The mind can be your best friend or your worst enemy.", "Bhagavad Gita 6.5"],
      ["For one who has conquered the mind, it is the best of friends. For one who hasn't, it stays the greatest enemy.", "Bhagavad Gita 6.6"],
      ["Balance is everything: not too much food or too little, not too much sleep or too little.", "Bhagavad Gita 6.16"],
      ["Be moderate in eating, rest, work, sleep and waking, and discipline ends your sorrow.", "Bhagavad Gita 6.17"],
      ["Like a lamp in a windless place that does not flicker: that is the focused mind.", "Bhagavad Gita 6.19"],
      ["Wherever the restless mind wanders, gently bring it back.", "Bhagavad Gita 6.26"],
      ["The mind is restless and hard to hold, but it is trained by practice and letting go.", "Bhagavad Gita 6.35"],
      ["One who does good never comes to a bad end.", "Bhagavad Gita 6.40"],
      ["Desire, anger and greed are three gates to self-destruction. Leave them behind.", "Bhagavad Gita 16.21"],
      ["Don't give up your work because it has flaws. Every effort has some, as fire has smoke.", "Bhagavad Gita 18.48"],
      ["The doubter finds no happiness, in this world or the next.", "Bhagavad Gita 4.40"],
      ["You are what your faith is. As your conviction, so you become.", "Bhagavad Gita 17.3"],
      ["Set your heart on the work, not the reward, and you'll find freedom in doing it.", "Bhagavad Gita 2.47"],
      ["The wise grieve neither for what is gone nor for what remains.", "Bhagavad Gita 2.11"],
      ["Childhood, youth and old age pass, and the wise are not shaken by change.", "Bhagavad Gita 2.13"],
      ["The one who stays steady through pleasure and pain is ready for what lasts.", "Bhagavad Gita 2.15"],
      ["The self is never born and never dies. It was not, and then is; it is, and then is not: neither is true.", "Bhagavad Gita 2.20"],
      ["As we throw off worn-out clothes and put on new ones, so we move on from what is worn out.", "Bhagavad Gita 2.22"],
      ["Weapons cannot cut it, fire cannot burn it, water cannot wet it, wind cannot dry it.", "Bhagavad Gita 2.23"],
      ["Don't grieve over what cannot be avoided.", "Bhagavad Gita 2.27"],
      ["Look at your own duty and do not waver.", "Bhagavad Gita 2.31"],
      ["A determined mind is one-pointed. An undecided mind branches out without end.", "Bhagavad Gita 2.41"],
      ["Like a tortoise drawing in its limbs, the steady one draws the senses back from distraction.", "Bhagavad Gita 2.58"],
      ["Restless senses can carry away even the mind of someone trying hard. Guard them.", "Bhagavad Gita 2.60"],
      ["Moving among things with the senses under control, free of craving and aversion, you find calm.", "Bhagavad Gita 2.64"],
      ["Without steadiness there is no peace. And without peace, how can there be happiness?", "Bhagavad Gita 2.66"],
      ["When the mind chases wandering senses, it is swept off course like a boat in the wind.", "Bhagavad Gita 2.67"],
      ["What is night for the distracted is the time of waking for the disciplined.", "Bhagavad Gita 2.69"],
      ["No one can stay without acting, even for a moment.", "Bhagavad Gita 3.5"],
      ["Desire and anger, born of restlessness, are the real enemy here.", "Bhagavad Gita 3.37"],
      ["The senses are strong, the mind is stronger, the intellect stronger still.", "Bhagavad Gita 3.42"],
      ["Steady yourself from within and conquer desire, the enemy that is hard to beat.", "Bhagavad Gita 3.43"],
      ["See the stillness in action and the action in stillness. That is wisdom.", "Bhagavad Gita 4.18"],
      ["Let go of attachment to results, stay content, and even busy work won't bind you.", "Bhagavad Gita 4.20"],
      ["Content with what comes, beyond envy, even in success and failure: you act and stay free.", "Bhagavad Gita 4.22"],
      ["Learn by asking humbly, by questioning, and by serving those who know.", "Bhagavad Gita 4.34"],
      ["Cut through doubt with the sword of knowledge, and rise.", "Bhagavad Gita 4.42"],
      ["The one who can hold back the surge of desire and anger is disciplined, and happy.", "Bhagavad Gita 5.23"],
      ["Sit in a quiet place, alone, with the mind and body steady, and keep the mind on one thing.", "Bhagavad Gita 6.10"],
      ["Practice with determination and an undiscouraged heart.", "Bhagavad Gita 6.23"],
      ["Little by little, with steady resolve, let the mind come to rest.", "Bhagavad Gita 6.25"],
      ["For an unrestrained mind, mastery is hard. For one who strives the right way, it is within reach.", "Bhagavad Gita 6.36"],
      ["Don't disturb the world, and don't let the world disturb you.", "Bhagavad Gita 12.15"],
      ["Be the same to friend and foe, in praise and blame, in heat and cold, in pleasure and pain.", "Bhagavad Gita 12.18"],
      ["Humility, honesty, patience and uprightness: these are what real knowledge looks like.", "Bhagavad Gita 13.8"],
      ["Fearlessness, a clear heart and steadiness in learning.", "Bhagavad Gita 16.1"],
      ["Speak words that are true, kind and helpful, and keep up your daily study.", "Bhagavad Gita 17.15"],
      ["A calm mind, gentleness, quiet and self-control: this is discipline of the mind.", "Bhagavad Gita 17.16"],
      ["Free of ego, full of steadiness and enthusiasm, unmoved by success or failure: that is the clear worker.", "Bhagavad Gita 18.26"],
      ["The resolve that steadily holds the mind, breath and senses together is the clear kind.", "Bhagavad Gita 18.33"],
      ["What feels like poison at first but becomes nectar in the end: that is true happiness.", "Bhagavad Gita 18.37"],
      ["What feels like nectar at first but turns to poison in the end: that pleasure comes from the senses.", "Bhagavad Gita 18.38"],
      ["By devotion to your own work, you reach excellence.", "Bhagavad Gita 18.45"],
      ["Reflect on all of this fully, and then do as you choose.", "Bhagavad Gita 18.63"],
      ["My confusion is gone. I stand firm, free of doubt, and I will do what must be done.", "Bhagavad Gita 18.73"],
    ],
    legends: [
      ["Don't count the days. Make the days count.", "Muhammad Ali"],
      ["I've failed over and over and over again in my life. And that is why I succeed.", "Michael Jordan"],
      ["The successful warrior is the average man, with laser-like focus.", "Bruce Lee"],
      ["You have power over your mind, not outside events. Realize this, and you will find strength.", "Marcus Aurelius (attributed)"],
      ["First say to yourself what you would be; then do what you have to do.", "Epictetus"],
      ["Luck is what happens when preparation meets opportunity.", "Seneca (attributed)"],
      ["Arise, awake, and stop not till the goal is reached.", "Swami Vivekananda"],
      ["Dream is not that which you see while sleeping; it is something that does not let you sleep.", "A. P. J. Abdul Kalam"],
      ["Hard work beats talent when talent doesn't work hard.", "Tim Notke"],
      ["Champions keep playing until they get it right.", "Billie Jean King"],
    ],
  };
  const COLLECTION_NAMES = { classic: "Classic", kobe: "Kobe Bryant", gita: "Bhagavad Gita", legends: "Legends & Stoics" };
  const builtIn = () => { const on = Object.keys(COLLECTIONS).filter((k) => x.sets?.[k] !== false); return (on.length ? on : ["classic"]).flatMap((k) => COLLECTIONS[k]); };

  let x;
  try { x = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { x = {}; }
  x = {
    show: true, every: "session", style: "condensed", size: 24, width: 300, opacity: 60, align: "right",
    author: false, builtin: true, custom: "", pos: null, index: 0, side: "right",
    ui: { brand: true, task: true, dots: true, zen: true, opacity: 100 },
    ...x,
  };
  if (!x.condensedMigrated) { x.style = "condensed"; x.size = 24; x.width = 300; x.align = "right"; x.author = false; x.opacity = 60; x.condensedMigrated = true; }
  if (!x.sideMigrated) { x.pos = null; x.sideMigrated = true; } // move existing users to the new beside-the-timer spot once
  x.ui = { brand: true, task: true, dots: true, zen: true, opacity: 100, ...(x.ui || {}) };
  const save = () => localStorage.setItem(KEY, JSON.stringify(x));

  // ---------- Quotes ----------
  const box = $("#quote");
  function pool() {
    const mine = x.custom.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.match(/^(.*?)\s+[-–—]\s+([^-–—]+)$/);
      return m ? [m[1].trim(), m[2].trim()] : [l, ""];
    });
    const all = (x.builtin ? builtIn() : []).concat(mine);
    return all.length ? all : builtIn();
  }
  function renderQuote() {
    box.hidden = !x.show;
    if (!x.show) return;
    const list = pool();
    const [text, who] = list[((x.index % list.length) + list.length) % list.length];
    $("#quote-text").textContent = x.style === "condensed" ? `\u201C${text}\u201D` : text;
    const cap = $("#quote-author");
    cap.textContent = who ? who : "";
    cap.hidden = !x.author || !who;
    box.className = "quote quote-" + x.style;
    box.style.setProperty("--q-size", x.size + "px");
    box.style.setProperty("--q-width", x.width + "px");
    box.style.opacity = x.opacity / 100;
    box.style.textAlign = x.align;
    placeQuote();
  }
  function nextQuote() {
    const n = pool().length;
    if (n > 1) {
      let i; do { i = Math.floor(Math.random() * n); } while (i === x.index % n);
      x.index = i;
    }
    save();
    box.classList.add("swap");
    setTimeout(() => { renderQuote(); box.classList.remove("swap"); }, 250);
  }

  // Position is stored as the card's center in % of the window, so it survives resizing.
  // shrink the box to the widest wrapped line so alignment hugs the text
  function shrinkToText() {
    box.style.width = "";
    const r = document.createRange();
    r.selectNodeContents($("#quote-text"));
    const rects = [...r.getClientRects()];
    if (!rects.length) return;
    const widest = Math.max(...rects.map((q) => q.width));
    const cs = getComputedStyle(box);
    box.style.width = Math.ceil(widest + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) + 1 + "px";
  }
  // ---------- Smart placement ----------
  // Everything the quote must not sit on, each with the element to frost while the quote is dragged over it
  function quoteObstacles() {
    const list = [], pad = 12;
    const add = (el, extra = pad) => { if (!el || el.hidden || !el.offsetParent && getComputedStyle(el).position !== "fixed") return; const r = el.getBoundingClientRect(); if (r.width && r.height) list.push({ l: r.left - extra, t: r.top - extra, r: r.right + extra, b: r.bottom + extra, el }); };
    const z = timerZone(); if (z) list.push({ ...z, el: document.querySelector(".center") });
    for (const sel of ["#dock-btn", ".top-actions"]) add(document.querySelector(sel), 10); // not .top-left: a filter on it would pull the centered logo along
    const brand = document.querySelector(".brand"); if (brand && getComputedStyle(brand).position !== "static") add(brand, 10);
    if (document.body.classList.contains("dock-open") && innerWidth >= 600) document.querySelectorAll(".dock .widget").forEach((el) => add(el));
    const mu = document.querySelector("#music"); if (mu && !mu.hidden) add(mu);
    return list;
  }
  const hits = (l, t, w, h, obs) => obs.filter((o) => l < o.r && l + w > o.l && t < o.b && t + h > o.t);
  // Try the quote at a few sizes (narrower first, then smaller text) and pick the spot that is
  // clear of everything and closest to where it should be. Returns [left, top] or null.
  let baseFont = 0;
  function setFit(k, maxW) {
    box.style.fontSize = "";
    if (!baseFont || k === 1) baseFont = parseFloat(getComputedStyle(box).fontSize);
    if (k < 1) box.style.fontSize = (baseFont * k).toFixed(2) + "px";
    box.style.maxWidth = maxW + "px";
    shrinkToText();
    return [box.offsetWidth, box.offsetHeight];
  }
  function solve(cx, cy, maxW) {
    const obs = quoteObstacles();
    const cands = [];
    for (const k of [1, .88, .76, .66]) for (const f of [1, .8, .64]) cands.push([k, Math.max(150, maxW * f)]);
    let best = null;
    for (const [k, mw] of cands) {
      const [w, h] = setFit(k, mw);
      const S = safe(), want = [Math.max(S.l, Math.min(S.r - w, cx - w / 2)), Math.max(S.t, Math.min(S.b - h, cy - h / 2))];
      const spot = freeSpot(want[0], want[1], w, h, obs);
      if (!spot) continue;
      // distance from the wanted spot, plus a cost for every step of shrinking
      const score = Math.hypot(spot[0] - want[0], spot[1] - want[1]) + (1 - k) * 900 + (1 - mw / maxW) * 260;
      if (!best || score < best.score) best = { score, spot, k, mw };
      if (score < 1) break; // fits right where it should, at full size
    }
    if (!best) { setFit(1, maxW); return null; }
    setFit(best.k, best.mw);
    return best.spot;
  }
  function placeQuote(fallback) {
    const pinned = fallback ? null : x.pos;
    box.style.maxWidth = ""; box.style.width = ""; box.style.fontSize = "";
    const full = Math.min(parseFloat(box.style.getPropertyValue("--q-width")) || x.width, safe().r - safe().l - 16);
    let cx, cy, maxW = full;
    if (pinned) { cx = (pinned.x / 100) * innerWidth; cy = (pinned.y / 100) * innerHeight; }
    else {
      // default: beside the timer (left or right), vertically centered on the clock; under it when there's no room
      const clock = document.querySelector("#clock").getBoundingClientRect();
      const dock = document.querySelector("#dock");
      const dockRight = dock && dock.classList.contains("open") && innerWidth > 999 ? dock.getBoundingClientRect().right : 0;
      const S = safe(), gapR = S.r + 8 - clock.right, gapL = clock.left - Math.max(dockRight, S.l - 8);
      const gap = x.side === "left" ? gapL : gapR;
      if (gap >= 220) {
        maxW = Math.min(full, gap - 48);
        const [qw] = setFit(1, maxW), offset = Math.min(72, Math.max(32, gap * 0.12));
        cx = x.side === "left" ? clock.left - offset - qw / 2 : clock.right + offset + qw / 2;
        cy = clock.top + clock.height / 2;
      } else {
        const [, qh] = setFit(1, maxW);
        const z = timerZone();
        cx = clock.left + clock.width / 2; cy = (z ? z.b : clock.bottom + 120) + qh / 2 + 2;
      }
    }
    let spot = solve(cx, cy, maxW);
    if (!spot && pinned) return placeQuote(true); // nowhere near where it was dragged: use the default spot for now
    // no room anywhere, even small (tiny or very short screens): hide it rather than cover anything
    box.classList.toggle("nofit", !spot);
    const [l, t] = spot || [cx - box.offsetWidth / 2, cy - box.offsetHeight / 2];
    box.style.left = l + "px";
    box.style.top = t + "px";
  }
  let drag = null;
  // Invisible keep-out zone around the timer: the quote can't be dropped inside it.
  // If it would overlap, it's pushed to the closest edge (left, right, above or below).
  const ZONE_PAD = 24;
  function timerZone() {
    let z = null;
    for (const sel of [".modes", "#clock", "#live-bar", ".task", ".controls", "#sessions", "#goal"]) {
      const el = document.querySelector(sel);
      if (!el || el.hidden || !el.offsetParent) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      z = z ? { l: Math.min(z.l, r.left), t: Math.min(z.t, r.top), r: Math.max(z.r, r.right), b: Math.max(z.b, r.bottom) } : { l: r.left, t: r.top, r: r.right, b: r.bottom };
    }
    return z && { l: z.l - ZONE_PAD, t: z.t - ZONE_PAD, r: z.r + ZONE_PAD, b: z.b + ZONE_PAD };
  }
  // Things a floating item (quote, music player) should not cover by default
  function obstacles(skip) {
    const list = [], z = timerZone(), pad = 12;
    if (z) list.push(z);
    const tb = document.querySelector(".topbar");
    if (tb) list.push({ l: 0, t: 0, r: innerWidth, b: tb.getBoundingClientRect().bottom });
    if (document.body.classList.contains("dock-open") && innerWidth >= 600)
      document.querySelectorAll(".dock .widget").forEach((el) => { const r = el.getBoundingClientRect(); if (r.width && r.height) list.push({ l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad }); });
    const mu = document.querySelector("#music");
    if (skip !== "music" && mu && !mu.hidden) { const r = mu.getBoundingClientRect(); if (r.width) list.push({ l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad }); }
    return list;
  }
  // the usable screen: 8px margins plus the notch / home bar insets (all zero on desktop)
  let saProbe = null;
  function safe() {
    if (!saProbe) { saProbe = document.createElement("div"); saProbe.setAttribute("aria-hidden", "true"); saProbe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;inset:var(--sa-t) var(--sa-r) var(--sa-b) var(--sa-l)"; document.body.appendChild(saProbe); }
    const q = saProbe.getBoundingClientRect();
    return { l: q.left + 8, t: q.top + 8, r: (q.right || innerWidth) - 8, b: (q.bottom || innerHeight) - 8 };
  }
  // nearest spot to (left, top) that is on screen and clear of every obstacle; null if there is none
  function freeSpot(left, top, w, h, obs) {
    const hit = (x, y) => obs.some((o) => x < o.r && x + w > o.l && y < o.b && y + h > o.t);
    const S = safe(), inView = (x, y) => x >= S.l && y >= S.t && x + w <= S.r && y + h <= S.b;
    if (inView(left, top) && !hit(left, top)) return [left, top];
    let best = null, bd = Infinity;
    for (let y = S.t; y + h <= S.b; y += 10) for (let x = S.l; x + w <= S.r; x += 10) {
      if (hit(x, y)) continue;
      const d = Math.hypot(x - left, y - top);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  }
  window.layout = { timerZone: () => timerZone(), obstacles, freeSpot };
  function overTimer(left, top, w, h) {
    const z = timerZone();
    return !!z && !(left + w <= z.l || left >= z.r || top + h <= z.t || top >= z.b);
  }
  function keepOut(left, top, w, h) {
    const z = timerZone();
    if (!z || left + w <= z.l || left >= z.r || top + h <= z.t || top >= z.b) return [left, top];
    const S = safe(), fitsX = (x) => x >= S.l && x + w <= S.r, fitsY = (y) => y >= S.t && y + h <= S.b;
    const options = [
      [z.l - w, top], [z.r, top], [left, z.t - h], [left, z.b],
    ].filter(([x, y]) => fitsX(x) && fitsY(y));
    if (!options.length) return null; // window too small to keep them apart
    options.sort((a, b) => Math.hypot(a[0] - left, a[1] - top) - Math.hypot(b[0] - left, b[1] - top));
    return options[0];
  }
  // keep the default spot right when the dock opens/closes or the clock changes size
  if (window.ResizeObserver) new ResizeObserver(() => { if (!drag) placeQuote(); }).observe(document.querySelector("#clock"));
  document.querySelector("#dock-btn")?.addEventListener("click", () => setTimeout(() => { if (!drag) placeQuote(); }, 350));
  // the clock font can finish loading after the first placement, widening the digits
  document.fonts?.ready.then(() => { if (!x.pos && !drag) placeQuote(); });
  addEventListener("load", () => { if (!x.pos && !drag) placeQuote(); });
  // the clock slides over when the dock opens; follow it once layout transitions settle
  document.addEventListener("transitionend", (e) => { if (!drag && e.target.contains?.(document.querySelector("#clock"))) placeQuote(); });
  box.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    e.preventDefault(); // stop the browser from starting a text selection or native drag
    const r = box.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, sx: e.clientX, sy: e.clientY, from: [r.left, r.top], obs: quoteObstacles() };
    box.classList.remove("returning");
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
    drag.moved = true;
    box.classList.add("dragging");
    const w = box.offsetWidth, h = box.offsetHeight;
    const S = safe(), left = Math.max(S.l, Math.min(S.r - w, e.clientX - drag.dx));
    const top = Math.max(S.t, Math.min(S.b - h, e.clientY - drag.dy));
    box.style.left = left + "px"; box.style.top = top + "px";
    // over the timer, the top buttons, the dock or the music player: that part frosts over and the quote stays crisp on top
    const under = hits(left, top, w, h, drag.obs).map((o) => o.el).filter(Boolean);
    document.body.classList.toggle("quote-over", under.some((el) => el.matches(".center")));
    for (const el of drag.obs.map((o) => o.el)) if (el && !el.matches(".center")) el.classList.toggle("q-under", under.includes(el));
  });
  const endDrag = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    box.classList.remove("dragging");
    document.body.classList.remove("quote-over");
    document.querySelectorAll(".q-under").forEach((el) => el.classList.remove("q-under"));
    if (moved) {
      const w = box.offsetWidth, h = box.offsetHeight;
      const l0 = parseFloat(box.style.left), t0 = parseFloat(box.style.top);
      // remember where it was dropped; if that spot is taken, glide to the best free spot nearby (smaller if it has to be)
      x.pos = { x: ((l0 + w / 2) / innerWidth) * 100, y: ((t0 + h / 2) / innerHeight) * 100 };
      save();
      if (hits(l0, t0, w, h, quoteObstacles()).length) {
        box.classList.add("returning");
        placeQuote();
        setTimeout(() => box.classList.remove("returning"), 520);
      }
    } else if (x.every === "never") nextQuote();
  };
  box.addEventListener("pointerup", endDrag);
  box.addEventListener("pointercancel", endDrag);
  box.addEventListener("dblclick", nextQuote);
  window.addEventListener("next-quote", () => { if (x.show) nextQuote(); });
  addEventListener("resize", () => { if (!drag) placeQuote(); });
  addEventListener("music-placed", () => { if (!drag) placeQuote(); });
  addEventListener("live-clock", () => setTimeout(() => { if (!drag) placeQuote(); }, 60));
  addEventListener("toggle-dock", () => setTimeout(() => { if (!drag) placeQuote(); }, 350));

  let timer = null;
  function schedule() {
    clearInterval(timer);
    const m = parseInt(x.every, 10);
    if (m > 0) timer = setInterval(nextQuote, m * 60000);
  }
  addEventListener("session-end", () => { if (x.every === "session") nextQuote(); });

  // ---------- Interface ----------
  function applyUI() {
    document.body.classList.toggle("no-brand", !x.ui.brand);
    document.body.classList.toggle("no-task", !x.ui.task);
    document.body.classList.toggle("no-dots", !x.ui.dots);
    document.documentElement.style.setProperty("--ui-opacity", x.ui.opacity / 100);
    localStorage.setItem("focus-timer:zen", x.ui.zen ? "on" : "off");
    window.refreshControls?.();
  }

  // ---------- Settings bindings ----------
  const bind = (id, key, kind) => {
    const el = $("#" + id);
    if (kind === "check") el.checked = x[key]; else el.value = x[key];
    el.addEventListener("input", () => {
      x[key] = kind === "check" ? el.checked : kind === "num" ? +el.value : el.value;
      save(); renderQuote();
      if (key === "every") schedule();
    });
  };
  bind("q-show", "show", "check"); bind("q-every", "every"); bind("q-style", "style");
  bind("q-size", "size", "num"); bind("q-width", "width", "num"); bind("q-opacity", "opacity", "num");
  bind("q-align", "align"); bind("q-author", "author", "check"); bind("q-builtin", "builtin", "check");
  bind("q-custom", "custom");
  { const box = $("#q-sets");
    if (box) {
      x.sets = x.sets || {};
      const draw = () => { box.innerHTML = Object.entries(COLLECTION_NAMES).map(([k, n]) => `<button type="button" class="q-set${x.sets[k] !== false ? " on" : ""}" data-set="${k}" aria-pressed="${x.sets[k] !== false}">${n} <small>${COLLECTIONS[k].length}</small></button>`).join(""); };
      box.onclick = (e) => { const b = e.target.closest("[data-set]"); if (!b) return; const k = b.dataset.set; x.sets[k] = x.sets[k] === false; if (!Object.keys(COLLECTIONS).some((c) => x.sets[c] !== false)) x.sets[k] = true; save(); draw(); nextQuote(); };
      draw();
    } }
  $("#q-side").value = x.side;
  $("#q-side").addEventListener("input", (e) => { x.side = e.target.value; x.pos = null; save(); renderQuote(); });
  $("#q-next").onclick = nextQuote;
  $("#q-reset").onclick = () => { x.pos = null; save(); placeQuote(); };

  const ui = { "ui-brand": "brand", "ui-task": "task", "ui-dots": "dots", "ui-zen": "zen", "ui-opacity": "opacity" };
  for (const [id, key] of Object.entries(ui)) {
    const el = $("#" + id);
    if (el.type === "checkbox") el.checked = x.ui[key]; else el.value = x.ui[key];
    el.addEventListener("input", () => { x.ui[key] = el.type === "checkbox" ? el.checked : +el.value; save(); applyUI(); });
  }

  applyUI();
  // New random quote on every page load (never the same as last time)
  { const n = pool().length; if (n > 1) { let i; do { i = Math.floor(Math.random() * n); } while (i === x.index % n); x.index = i; save(); } }
  renderQuote();
  schedule();
  document.fonts?.ready.then(() => { if (!drag) placeQuote(); });
})();
