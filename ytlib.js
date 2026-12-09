/* Your YouTube / YouTube Music playlists inside the music player.
   Sign in with Google (read-only YouTube access), pick a playlist or search, and it plays in the player.
   Needs a Google OAuth client ID (Settings > Extras > Music, Advanced). The token stays in this tab only. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const KEY = "focus-timer:ytlib:v1";
  const DEFAULT_CLIENT_ID = ""; // set this to bake a client ID into the site for everyone
  const SCOPE = "https://www.googleapis.com/auth/youtube.readonly";
  const API = "https://www.googleapis.com/youtube/v3/";
  let cfg; try { cfg = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cfg = {}; }
  const saveCfg = () => localStorage.setItem(KEY, JSON.stringify(cfg));
  const clientId = () => (cfg.clientId || DEFAULT_CLIENT_ID || "").trim();
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const panel = $("#music-lib-panel"), body = $("#ml-body"), btn = $("#music-lib"), box = $("#music");
  if (!panel || !btn) return;
  let tab = "lists", token = null, tokenExp = 0, tokenClient = null, cache = null;
  try { const t = JSON.parse(sessionStorage.getItem(KEY + ":token")); if (t && t.exp > Date.now() + 60000) { token = t.token; tokenExp = t.exp; } } catch { /* none */ }

  // ---------- panel open / close (only inside the music player) ----------
  function setOpen(open) {
    panel.hidden = !open;
    box.classList.toggle("lib-open", open);
    btn.classList.toggle("on", open);
    if (open) render();
    window.musicPlayer?.place();
  }
  btn.onclick = () => setOpen(panel.hidden);
  panel.addEventListener("click", (e) => {
    const t = e.target.closest("[data-ml]");
    if (t) { tab = t.dataset.ml; panel.querySelectorAll("[data-ml]").forEach((b) => b.classList.toggle("active", b === t)); render(); }
  });
  $("#ml-out").onclick = () => {
    if (token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token, () => {});
    token = null; cache = null; sessionStorage.removeItem(KEY + ":token"); render();
  };

  // ---------- settings: client id ----------
  const gid = $("#mu-gid");
  if (gid) { gid.value = cfg.clientId || ""; gid.addEventListener("change", () => { cfg.clientId = gid.value.trim(); saveCfg(); tokenClient = null; if (!panel.hidden) render(); }); }

  // ---------- sign in (Google Identity Services token flow) ----------
  const loadGis = () => new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error("Couldn't load Google sign-in. Check your connection or ad blocker."));
    document.head.appendChild(s);
  });
  async function signIn() {
    try {
      await loadGis();
      tokenClient = tokenClient || google.accounts.oauth2.initTokenClient({
        client_id: clientId(), scope: SCOPE,
        callback: (r) => {
          if (r.error) { message(r.error_description || "Sign-in was cancelled."); return; }
          token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
          sessionStorage.setItem(KEY + ":token", JSON.stringify({ token, exp: tokenExp }));
          render();
        },
        error_callback: (e) => message(e?.type === "popup_closed" ? "Sign-in window was closed." : "Sign-in didn't finish. Try again."),
      });
      tokenClient.requestAccessToken();
    } catch (e) { message(e.message); }
  }

  async function api(path, params) {
    if (!token || Date.now() > tokenExp - 30000) { token = null; throw Object.assign(new Error("signin"), { signin: true }); }
    const r = await fetch(API + path + "?" + new URLSearchParams(params), { headers: { Authorization: "Bearer " + token } });
    if (r.status === 401) { token = null; sessionStorage.removeItem(KEY + ":token"); throw Object.assign(new Error("signin"), { signin: true }); }
    if (!r.ok) {
      let why = ""; try { why = (await r.json())?.error?.errors?.[0]?.reason || ""; } catch { /* ignore */ }
      throw new Error(why === "quotaExceeded" ? "YouTube's daily limit for this app was reached. Try again tomorrow." : why === "accessNotConfigured" ? "Turn on YouTube Data API v3 in your Google Cloud project." : "YouTube didn't answer. Try again in a moment.");
    }
    return r.json();
  }

  // ---------- views ----------
  function message(text, action) {
    body.innerHTML = `<p class="ml-msg">${esc(text)}</p>${action || ""}`;
  }
  function row(kind, id, title, sub, thumb) {
    return `<button type="button" class="ml-row" data-kind="${kind}" data-id="${esc(id)}">
      ${thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : `<span class="ml-ph">${icon(kind === "list" ? "library" : "music")}</span>`}
      <span class="ml-text"><b>${esc(title)}</b><small>${esc(sub)}</small></span></button>`;
  }
  body.addEventListener("click", (e) => {
    const r = e.target.closest(".ml-row");
    if (r) {
      const url = r.dataset.kind === "list" ? `https://www.youtube.com/playlist?list=${r.dataset.id}` : `https://www.youtube.com/watch?v=${r.dataset.id}`;
      if (window.musicPlayer?.load(url) !== false) { const t = r.querySelector("b")?.textContent; if (t) document.getElementById("music-title").textContent = t; setOpen(false); }
      return;
    }
    if (e.target.closest("#ml-signin")) signIn();
    if (e.target.closest("#ml-setup")) { document.getElementById("settings-btn")?.click(); setTimeout(() => { document.querySelector('[data-setmode="advanced"]')?.click(); document.querySelector('[data-tab="extras"]')?.click(); document.getElementById("mu-gid")?.focus(); }, 200); }
  });

  async function render() {
    $("#ml-out").hidden = !token;
    $("#ml-search").hidden = tab !== "search" || !token;
    if (!clientId()) return message("To show your own playlists, add a Google client ID first.", `<button type="button" class="btn" id="ml-setup">Open music settings</button>`);
    if (!token) return message("Sign in to pick from your YouTube and YouTube Music playlists. Read-only: this can't change anything in your account.", `<button type="button" class="btn primary ml-google" id="ml-signin">Sign in with Google</button>`);
    if (tab === "search") { if (!body.dataset.searched) message("Search for a song, artist or album."); return; }
    try {
      if (!cache) {
        message("Loading your playlists…");
        const [ch, pl] = await Promise.all([
          api("channels", { part: "contentDetails", mine: "true" }).catch(() => null),
          api("playlists", { part: "snippet,contentDetails", mine: "true", maxResults: "50" }),
        ]);
        const likes = ch?.items?.[0]?.contentDetails?.relatedPlaylists?.likes;
        cache = (likes ? [{ id: likes, title: "Liked videos", count: null, thumb: "" }] : [])
          .concat((pl.items || []).map((p) => ({ id: p.id, title: p.snippet.title, count: p.contentDetails?.itemCount, thumb: p.snippet.thumbnails?.default?.url })));
      }
      if (tab !== "lists") return;
      body.innerHTML = cache.length ? cache.map((p) => row("list", p.id, p.title, p.count == null ? "Playlist" : `${p.count} item${p.count === 1 ? "" : "s"}`, p.thumb)).join("")
        : `<p class="ml-msg">No playlists on this account yet. Try Search.</p>`;
    } catch (e) { if (e.signin) render(); else message(e.message); }
  }
  $("#ml-search").onsubmit = async (e) => {
    e.preventDefault();
    const q = $("input", e.target).value.trim(); if (!q) return;
    body.dataset.searched = "1"; message("Searching…");
    try {
      const r = await api("search", { part: "snippet", type: "video", videoCategoryId: "10", maxResults: "15", q });
      body.innerHTML = (r.items || []).map((v) => row("video", v.id.videoId, decode(v.snippet.title), decode(v.snippet.channelTitle), v.snippet.thumbnails?.default?.url)).join("") || `<p class="ml-msg">Nothing found.</p>`;
    } catch (err) { if (err.signin) render(); else message(err.message); }
  };
  const decode = (t) => { const d = document.createElement("textarea"); d.innerHTML = t; return d.value; };

  // close the panel when the player itself is closed or squeezed
  new MutationObserver(() => { if (!panel.hidden && (box.hidden || box.classList.contains("collapsed"))) setOpen(false); })
    .observe(box, { attributes: true, attributeFilter: ["hidden", "class"] });
})();
