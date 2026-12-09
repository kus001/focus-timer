/* Music widget: a draggable mini player for Spotify, YouTube / YouTube Music, SoundCloud and Apple Music links.
   Uses each service's official embed. Saved in localStorage. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const KEY = "focus-timer:music:v1";
  let m;
  try { m = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { m = {}; }
  m = { show: true, link: "", collapsed: false, pos: null, ...m };
  const save = () => localStorage.setItem(KEY, JSON.stringify(m));

  const box = $("#music");
  const stage = $("#music-stage");
  const title = $("#music-title");
  const playBtn = $("#music-play"), prevBtn = $("#music-prev"), nextBtn = $("#music-next");
  let player = null; // { kind, toggle(), next?(), prev?(), destroy() }
  let playing = false;

  // ---------- Link parsing ----------
  function parse(link) {
    let u;
    try { u = new URL(link.trim()); } catch { return null; }
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "open.spotify.com") {
      const mm = u.pathname.match(/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);
      if (mm) return { kind: "spotify", uri: `spotify:${mm[1]}:${mm[2]}`, label: "Spotify " + mm[1] };
    }
    if (["youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) {
      const list = u.searchParams.get("list");
      let id = u.searchParams.get("v");
      if (host === "youtu.be") id = u.pathname.slice(1, 12);
      const p = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{11})/); if (p) id = p[2];
      if (id && !/^[\w-]{11}$/.test(id)) id = null;
      if (id || list) return { kind: "youtube", id, list, label: list ? "YouTube playlist" : "YouTube" };
    }
    if (host === "soundcloud.com" || host === "on.soundcloud.com") return { kind: "soundcloud", url: u.href, label: "SoundCloud" };
    if (host === "music.apple.com") return { kind: "apple", url: "https://embed.music.apple.com" + u.pathname + u.search, label: "Apple Music" };
    return null;
  }

  const loadScript = (src, id) => new Promise((res) => {
    if (document.getElementById(id)) return res();
    const s = document.createElement("script"); s.id = id; s.src = src; s.onload = () => res(); document.head.appendChild(s);
  });

  function setPlaying(v) {
    playing = v;
    playBtn.innerHTML = icon(v ? "pause" : "play");
    playBtn.title = v ? "Pause" : "Play";
    box.classList.toggle("is-playing", v);
  }

  // ---------- Players ----------
  function yt(src) {
    const el = document.createElement("div"); stage.appendChild(el);
    const make = () => {
      const p = new YT.Player(el, {
        width: "100%", height: "100%",
        videoId: src.id || undefined,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin, ...(src.list ? { listType: "playlist", list: src.list } : {}) },
        events: {
          onReady: () => { try { title.textContent = p.getVideoData().title || src.label; } catch {} },
          onStateChange: (e) => {
            setPlaying(e.data === YT.PlayerState.PLAYING);
            try { const t = p.getVideoData().title; if (t) title.textContent = t; } catch {}
          },
        },
      });
      player = { kind: "youtube", toggle: () => (playing ? p.pauseVideo() : p.playVideo()), next: () => p.nextVideo(), prev: () => p.previousVideo(), destroy: () => p.destroy() };
    };
    if (window.YT && YT.Player) make();
    else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); make(); };
      loadScript("https://www.youtube.com/iframe_api", "yt-api");
    }
  }

  let spotifyAPI = null;
  function spotify(src) {
    const el = document.createElement("div"); stage.appendChild(el);
    const make = (API) => API.createController(el, { uri: src.uri, width: "100%", height: 152 }, (c) => {
      c.addListener("playback_update", (e) => setPlaying(!e.data.isPaused));
      player = { kind: "spotify", toggle: () => c.togglePlay(), destroy: () => c.destroy() };
    });
    if (spotifyAPI) make(spotifyAPI);
    else {
      window.onSpotifyIframeApiReady = (API) => { spotifyAPI = API; make(API); };
      loadScript("https://open.spotify.com/embed/iframe-api/v1", "spotify-api");
    }
  }

  function soundcloud(src) {
    const f = document.createElement("iframe");
    f.allow = "autoplay"; f.title = "SoundCloud player";
    f.src = "https://w.soundcloud.com/player/?url=" + encodeURIComponent(src.url) + "&color=%23888888&visual=false&show_comments=false&show_teaser=false";
    stage.appendChild(f);
    loadScript("https://w.soundcloud.com/player/api.js", "sc-api").then(() => {
      const w = SC.Widget(f);
      w.bind(SC.Widget.Events.PLAY, () => setPlaying(true));
      w.bind(SC.Widget.Events.PAUSE, () => setPlaying(false));
      w.bind(SC.Widget.Events.FINISH, () => setPlaying(false));
      w.bind(SC.Widget.Events.READY, () => w.getCurrentSound((s) => { if (s && s.title) title.textContent = s.title; }));
      w.bind(SC.Widget.Events.PLAY, () => w.getCurrentSound((s) => { if (s && s.title) title.textContent = s.title; }));
      player = { kind: "soundcloud", toggle: () => w.toggle(), next: () => w.next(), prev: () => w.prev(), destroy: () => {} };
    });
  }

  function apple(src) {
    const f = document.createElement("iframe");
    f.allow = "autoplay *; encrypted-media *;"; f.title = "Apple Music player";
    f.setAttribute("sandbox", "allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation");
    f.src = src.url;
    stage.appendChild(f);
    player = { kind: "apple", destroy: () => {} }; // Apple's embed has no public play/pause API
  }

  function load() {
    try { player && player.destroy && player.destroy(); } catch {}
    player = null; setPlaying(false);
    stage.innerHTML = "";
    const src = m.link ? parse(m.link) : null;
    box.dataset.kind = src ? src.kind : "";
    box.classList.toggle("empty", !src);
    title.textContent = src ? src.label : "Paste a music link";
    $("#music-input").value = m.link;
    if (!src) return;
    ({ youtube: yt, spotify, soundcloud, apple })[src.kind](src);
    const custom = src.kind !== "apple";
    playBtn.hidden = !custom;
    prevBtn.hidden = nextBtn.hidden = !(src.kind === "youtube" || src.kind === "soundcloud");
    requestAnimationFrame(place);
  }

  function setLink(v) {
    const src = parse(v || "");
    if (v && !src) { flash("That link isn't from Spotify, YouTube, SoundCloud or Apple Music."); return false; }
    m.link = v || ""; save(); load(); return true;
  }
  function flash(msg) {
    const n = $("#music-msg"); n.textContent = msg; n.hidden = false;
    clearTimeout(flash.t); flash.t = setTimeout(() => (n.hidden = true), 3500);
  }

  // ---------- Controls ----------
  playBtn.onclick = () => player && player.toggle && player.toggle();
  window.addEventListener("music-toggle", () => player && player.toggle && player.toggle());
  nextBtn.onclick = () => player && player.next && player.next();
  prevBtn.onclick = () => player && player.prev && player.prev();
  $("#music-collapse").onclick = () => { m.collapsed = !m.collapsed; save(); applyShell(); };
  $("#music-close").onclick = () => { m.show = false; save(); applyShell(); syncSettings(); };
  $("#music-form").onsubmit = (e) => { e.preventDefault(); setLink($("#music-input").value.trim()); };
  $("#music-change").onclick = () => { box.classList.add("editing"); $("#music-input").focus(); };
  $("#music-input").addEventListener("blur", () => setTimeout(() => box.classList.remove("editing"), 150));

  function applyShell() {
    box.hidden = !m.show;
    box.classList.toggle("collapsed", m.collapsed);
    $("#music-collapse").innerHTML = icon(m.collapsed ? "expandv" : "collapsev");
    $("#music-collapse").title = m.collapsed ? "Show player" : "Hide player";
    requestAnimationFrame(place);
  }

  // ---------- Drag (by the top bar) ----------
  const phone = () => innerWidth < 600 || innerHeight < 560; // phones, incl. landscape
  // keep the "made by" credit just above the docked music bar on phones
  const credit = () => document.body.style.setProperty("--music-dock-h", (!box.hidden && box.classList.contains("docked") ? box.offsetHeight + 8 : 0) + "px");
  if (window.ResizeObserver) new ResizeObserver(credit).observe(box);
  new MutationObserver(credit).observe(box, { attributes: true, attributeFilter: ["hidden", "class"] });
  function place() {
    if (box.hidden) return;
    box.classList.toggle("docked", phone());
    if (phone()) { box.style.left = box.style.top = ""; return; } // phones: a bar along the bottom
    const w = box.offsetWidth, h = box.offsetHeight;
    const p = m.pos || { x: (innerWidth - w / 2 - 24) / innerWidth * 100, y: (innerHeight - h / 2 - 24) / innerHeight * 100 };
    const cx = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, (p.x / 100) * innerWidth));
    const cy = Math.max(h / 2 + 8, Math.min(innerHeight - h / 2 - 8, (p.y / 100) * innerHeight));
    box.style.left = cx - w / 2 + "px"; box.style.top = cy - h / 2 + "px";
  }
  const grip = $("#music-bar");
  let drag = null;
  grip.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest("button, input")) return;
    if (phone()) { if (box.classList.contains("empty")) box.classList.toggle("editing"); return; }
    const r = box.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    grip.setPointerCapture(e.pointerId); box.classList.add("dragging");
  });
  grip.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - drag.dx)) + "px";
    box.style.top = Math.max(8, Math.min(innerHeight - h - 8, e.clientY - drag.dy)) + "px";
  });
  const end = () => {
    if (!drag || phone()) { drag = null; box.classList.remove("dragging"); return; }
    drag = null; box.classList.remove("dragging");
    const r = box.getBoundingClientRect();
    m.pos = { x: (r.left + r.width / 2) / innerWidth * 100, y: (r.top + r.height / 2) / innerHeight * 100 };
    save();
  };
  grip.addEventListener("pointerup", end);
  grip.addEventListener("pointercancel", end);
  addEventListener("resize", place);

  // ---------- Settings ----------
  function syncSettings() {
    $("#mu-show").checked = m.show;
    $("#mu-link").value = m.link;
  }
  $("#mu-show").addEventListener("input", (e) => { m.show = e.target.checked; save(); applyShell(); });
  $("#mu-load").onclick = () => { if (setLink($("#mu-link").value.trim())) { m.show = true; save(); applyShell(); syncSettings(); } };
  $("#mu-reset").onclick = () => { m.pos = null; save(); place(); };

  syncSettings();
  applyShell();
  load();
})();
