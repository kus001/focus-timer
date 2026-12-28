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

  const DEFAULTS = {
    show: false, every: "session", style: "condensed", size: 24, width: 300, opacity: 60, align: "right",
    author: false, builtin: true, custom: "", index: 0,
    ui: { brand: true, task: true, dots: true, zen: true, opacity: 100 }, sets: {},
  };
  let x = store.like(DEFAULTS, store.read(KEY) || {});
  if (!x.condensedMigrated) { x.style = "condensed"; x.size = 24; x.width = 300; x.align = "right"; x.author = false; x.opacity = 60; x.condensedMigrated = true; }
  if (!x.sideMigrated) { x.pos = null; x.sideMigrated = true; } // move existing users to the new beside-the-timer spot once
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
  const changed = () => window.dispatchEvent(new Event("quote-changed"));
  function renderQuote() {
    box.hidden = !x.show;
    if (!x.show) return changed();
    const list = pool();
    const [text, who] = list[((x.index % list.length) + list.length) % list.length];
    $("#quote-text").textContent = x.style === "condensed" ? `\u201C${text}\u201D` : text;
    const cap = $("#quote-author");
    cap.textContent = who ? who : "";
    cap.hidden = !x.author || !who;
    box.className = "quote quote-" + x.style; if (x.style === "mono") window.syncFonts?.();
    box.style.setProperty("--q-size", x.size + "px");
    box.style.setProperty("--q-width", x.width + "px");
    box.style.opacity = x.opacity / 100;
    box.style.textAlign = x.align;
    changed();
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

  // shrink the box to the widest wrapped line so alignment hugs the text
  function shrinkToText() {
    box.style.width = "";
    const r = document.createRange();
    r.selectNodeContents($("#quote-text"));
    const rects = [...r.getClientRects()];
    if (!rects.length) return;
    const lifted = parseFloat(getComputedStyle(box.closest(".pw") || box).scale) || 1; // still scaled up while it's being dropped
    const widest = Math.max(...rects.map((q) => q.width)) / lifted;
    const cs = getComputedStyle(box);
    box.style.width = Math.ceil(widest + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) + 1 + "px";
  }
  // Wrap the quote into the room it gets, with smaller text only when it's too tall
  function fitQuote(maxW, maxH, cap = x.width) {
    box.style.fontSize = "";
    box.style.maxWidth = Math.min(maxW, cap) + "px";
    const base = parseFloat(getComputedStyle(box).fontSize);
    for (const k of [1, .88, .76, .66]) {
      box.style.fontSize = k < 1 ? (base * k).toFixed(2) + "px" : "";
      shrinkToText();
      if (box.offsetHeight <= maxH) break;
    }
    return [box.offsetWidth, box.offsetHeight];
  }
  // The same at one given text scale and width, for trying out spots
  let baseFont = 0;
  function measure(k, maxW) {
    box.style.fontSize = "";
    if (!baseFont || k === 1) baseFont = parseFloat(getComputedStyle(box).fontSize);
    if (k < 1) box.style.fontSize = (baseFont * k).toFixed(2) + "px";
    box.style.maxWidth = maxW + "px";
    shrinkToText();
    return [box.offsetWidth, box.offsetHeight];
  }
  // The quote is a page widget: pagewidgets.js decides where it goes, this file what it says and how it looks
  window.quoteBox = {
    el: box,
    get on() { return x.show; },
    set(on) {
      if (x.show === on) return;
      const c = $("#q-show"); c.checked = on;
      for (const ev of ["input", "change"]) c.dispatchEvent(new Event(ev, { bubbles: true }));
    },
    get width() { return x.width; },
    fit: fitQuote, measure,
    tap() { if (x.every === "never") nextQuote(); },
  };
  // Room taken by the timer, with some air around it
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
    if (!z) { const r = document.querySelector(".center").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; z = { l: x, t: y, r: x, b: y }; } // nothing drawn yet: its middle
    return { l: z.l - ZONE_PAD, t: z.t - ZONE_PAD, r: z.r + ZONE_PAD, b: z.b + ZONE_PAD };
  }
  window.layout = { timerZone };
  box.addEventListener("dblclick", nextQuote);
  window.addEventListener("next-quote", () => { if (x.show) nextQuote(); });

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
      const draw = () => { box.innerHTML = Object.entries(COLLECTION_NAMES).map(([k, n]) => `<button type="button" class="q-set${x.sets[k] !== false ? " on" : ""}" data-set="${k}" aria-pressed="${x.sets[k] !== false}">${n}</button>`).join(""); };
      box.onclick = (e) => { const b = e.target.closest("[data-set]"); if (!b) return; const k = b.dataset.set; x.sets[k] = x.sets[k] === false; if (!Object.keys(COLLECTIONS).some((c) => x.sets[c] !== false)) x.sets[k] = true; save(); draw(); nextQuote(); };
      draw();
    } }
  $("#q-next").onclick = nextQuote;
  $("#q-reset").onclick = () => window.dispatchEvent(new Event("quote-home"));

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
  store.onOtherTab(KEY, () => { x = { ...store.like(DEFAULTS, store.read(KEY) || {}), index: x.index }; renderQuote(); applyUI(); });
})();
