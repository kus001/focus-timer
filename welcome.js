/* Quick setup for someone brand new: session length, look and daily goal. Shown once, and it can be skipped. */
(() => {
  "use strict";
  const setup = window.newcomer;
  // New Year 2027: a short animation the first time the timer is opened in January (newyear27.js). #newyear plays it again.
  const now = new Date(), again = location.hash === "#newyear";
  if ((again || (!setup && now.getFullYear() === 2027 && now.getMonth() === 0 && !localStorage.getItem("focus-timer:newyear") && !window.liveFocus().on))
    && !matchMedia("(max-width: 600px) and (pointer: coarse), (max-height: 500px) and (pointer: coarse)").matches) {
    document.head.append(Object.assign(document.createElement("script"), { src: "newyear27.js" + new URL(document.currentScript.src).search }));
  }
  if (!setup) return;
  const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.onchange(); };

  const box = document.createElement("div");
  box.className = "welcome"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "welcome-title");
  box.innerHTML = `<div class="wl-bars" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="wl-q"><p></p><h2 id="welcome-title" tabindex="-1"></h2><div class="wl-opts"></div></div>
    <footer><button type="button" class="wl-back"></button><button type="button" class="wl-next"></button></footer>`;
  const $ = (s) => box.querySelector(s), opts = $(".wl-opts");
  const pick = { len: 25, look: "moss", goal: 2 }; // Moss is the look a first visit starts on
  let step = 0;

  const option = (key, value, label) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.setAttribute("aria-pressed", pick[key] === value);
    b.onclick = () => { pick[key] = value; for (const x of opts.querySelectorAll("button")) x.setAttribute("aria-pressed", x === b); if (key === "look") { setup.setTheme(value); $(".wl-name").textContent = b.title; } };
    opts.append(b); return b;
  };
  const BREAKS = { 15: [3, 10], 25: [5, 15], 50: [10, 20], 90: [15, 30] };
  const STEPS = [
    { cls: "len", over: "First", title: "How long do you like to focus?", fill() { for (const m of [15, 25, 50, 90]) option("len", m, m); option("len", 0, "No limit"); },
      done() { if (!pick.len) return window.setNoLimit(); set("d-focus", pick.len); set("d-short", BREAKS[pick.len][0]); set("d-long", BREAKS[pick.len][1]); } },
    { cls: "look", over: "Next", title: "Pick a look", fill() {
      let name = "";
      for (const L of window.themeLooks().filter((x) => x.calm)) {
        const b = option("look", L.key, ""); b.title = L.name; b.setAttribute("aria-label", L.name);
        b.style.setProperty("--x", L.accent); b.style.setProperty("--y", L.bg2); if (L.key === pick.look) name = L.name;
      }
      const n = document.createElement("div"); n.className = "wl-name"; n.textContent = name; opts.after(n);
    }, done() {} },
    { cls: "goal", over: "Last one", title: "How much each day?", fill() { for (const h of [1, 2, 3, 4]) option("goal", h, `${h}h`); option("goal", 0, "No goal"); }, done() { set("goal-h", pick.goal); } },
  ];
  function go(n) {
    step = n; const s = STEPS[n];
    box.dataset.step = s.cls; $("h2").textContent = s.title; $("p").textContent = s.over;
    opts.textContent = ""; $(".wl-name")?.remove(); s.fill();
    [...$(".wl-bars").children].forEach((d, i) => d.classList.toggle("on", i <= n));
    $(".wl-back").textContent = n ? "Back" : "Skip"; $(".wl-next").textContent = n === 2 ? "Done" : "Next";
    $("h2").focus({ preventScroll: true });
  }
  function close() {
    document.body.classList.remove("welcoming");
    box.classList.remove("show"); setTimeout(() => box.remove(), 300);
  }
  $(".wl-back").onclick = () => (step ? go(step - 1) : close());
  $(".wl-next").onclick = () => { STEPS[step].done(); if (step === 2) close(); else go(step + 1); };
  // the page's own shortcuts wait until this is closed
  box.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") return close();
    if (e.key === "Enter" && e.target.matches("h2")) return $(".wl-next").click();
    if (e.key !== "Tab") return;
    const all = [...box.querySelectorAll("button:not([hidden])")], i = all.indexOf(document.activeElement), to = e.shiftKey ? i - 1 : i + 1;
    if (i < 0 ? e.shiftKey : to < 0 || to >= all.length) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
  });
  document.body.classList.add("welcoming"); document.body.append(box); go(0);
  requestAnimationFrame(() => { box.classList.add("show"); $("h2").focus({ preventScroll: true }); });
})();
