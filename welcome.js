/* Quick setup for someone brand new: session length, look and daily goal. Shown once, and it can be skipped. */
(() => {
  "use strict";
  const setup = window.newcomer;
  if (!setup) return;
  const LOOKS = ["bloom", "sakura", "aurora", "lagoon", "sunset", "mist"];
  const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.onchange(); };
  const lengths = (f, s, l) => { set("d-focus", f); set("d-short", s); set("d-long", l); };

  const box = document.createElement("div");
  box.className = "welcome"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "welcome-title");
  box.innerHTML = `<div class="wl-card"><h2 id="welcome-title" tabindex="-1"></h2><p></p><div class="wl-opts"></div>
    <footer><span class="wl-dots"><i></i><i></i><i></i></span><button type="button" class="wl-link wl-back">Back</button><button type="button" class="wl-link wl-skip">Skip</button><button type="button" class="btn primary wl-next">Next</button></footer></div>`;
  const $ = (s) => box.querySelector(s), opts = $(".wl-opts");
  let step = 0, look = "bloom"; // the look a first visit starts on

  const option = (main, sub, pick) => {
    const b = document.createElement("button"), m = document.createElement("b");
    b.type = "button"; m.textContent = main; b.append(m);
    if (sub) { const s = document.createElement("small"); s.textContent = sub; b.append(s); }
    b.onclick = () => pick(b); opts.append(b);
    return b;
  };
  const STEPS = [
    { cls: "len", title: "How long do you like to focus?", note: "To change it later, click the time.", fill() {
      for (const [f, s, l] of [[15, 3, 10], [25, 5, 15], [50, 10, 20], [90, 15, 30]]) option(`${f} min`, `${s} min breaks`, () => { lengths(f, s, l); go(1); });
      option("No limit", "Counts up until you stop", () => { window.setNoLimit(); go(1); });
    } },
    { cls: "look", title: "Pick a look", note: "There are more in settings.", fill() {
      for (const key of LOOKS) {
        const L = setup.themes[key], b = option(L.name, "", () => { look = key; setup.setTheme(key); mark(b); });
        b.dataset.key = key;
        b.style.background = `radial-gradient(90% 90% at 15% 15%, ${L.blobs[0]}, transparent 70%), radial-gradient(90% 90% at 90% 20%, ${L.blobs[1]}, transparent 65%), radial-gradient(100% 90% at 60% 100%, ${L.blobs[2]}, transparent 70%), ${L.base}`;
      }
      mark(opts.querySelector(`[data-key="${look}"]`));
    } },
    { cls: "goal", title: "How much do you want to focus each day?", note: "A small goal you hit beats a big one you don't.", fill() {
      for (const h of [1, 2, 3, 4]) option(`${h} hour${h > 1 ? "s" : ""}`, "", () => { set("goal-h", h); close(); });
      option("No goal", "", () => { set("goal-h", 0); close(); });
    } },
  ];
  function mark(b) { for (const x of opts.children) x.setAttribute("aria-pressed", x === b); }
  function go(n) {
    step = n; const s = STEPS[n];
    box.dataset.step = s.cls; $("h2").textContent = s.title; $("p").textContent = s.note;
    opts.textContent = ""; s.fill();
    [...$(".wl-dots").children].forEach((d, i) => d.classList.toggle("on", i === n));
    $(".wl-back").hidden = !n; $(".wl-next").hidden = s.cls !== "look";
    $("h2").focus({ preventScroll: true });
  }
  function close() {
    box.classList.remove("show"); setTimeout(() => box.remove(), 300);
    window.toast("All set. Press Start when you're ready.");
  }
  $(".wl-back").onclick = () => go(step - 1);
  $(".wl-next").onclick = () => go(step + 1);
  $(".wl-skip").onclick = close;
  // the page's own shortcuts wait until this is closed
  box.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const all = [...box.querySelectorAll("button:not([hidden])")], i = all.indexOf(document.activeElement), to = e.shiftKey ? i - 1 : i + 1;
    if (i < 0 ? e.shiftKey : to < 0 || to >= all.length) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
  });
  document.body.append(box); go(0);
  requestAnimationFrame(() => { box.classList.add("show"); $("h2").focus({ preventScroll: true }); });
})();
