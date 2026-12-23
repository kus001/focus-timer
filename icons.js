/* Small line-icon set (24x24, stroke based). Use icon("name"). */
(() => {
  const P = {
    menu: '<path d="M4 7h16M4 12h10M4 17h16"/>',
    expand: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    muted: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/>',
    skip: '<path d="M6 6l8 6-8 6z"/><path d="M18 6v12"/>',
    flag: '<path d="M6 21V4"/><path d="M6 4.5h10.5l-2 4 2 4H6"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    library: '<path d="M4 6h12M4 11h12M4 16h7"/><path d="M15 14.5v5.2"/><circle cx="17.5" cy="19.5" r="2.2"/><path d="M15 14.5l5-1.5"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    logout: '<path d="M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M5.6 18.4l1.3-1.3M17.1 6.9l1.3-1.3"/>',
    moon: '<path d="M19.5 14.6A7.6 7.6 0 0 1 9.4 4.5a7.6 7.6 0 1 0 10.1 10.1z"/>',
    headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6.5" rx="1.5"/><rect x="16.5" y="14" width="4" height="6.5" rx="1.5"/>',
    rain: '<path d="M7 15.5a4 4 0 0 1-.6-7.9A5.5 5.5 0 0 1 17 8a3.8 3.8 0 0 1 .5 7.5"/><path d="M8.5 18l-1 2.5M12.5 17l-1 3M16.5 18l-1 2.5"/>',
    coffee: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3.5v2.5M12 3.5v2.5"/>',
    wave: '<path d="M3 15c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2"/><path d="M3 10c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2" opacity=".55"/>',
    noise: '<path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10"/>',
    download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
    upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 19.5h14"/>',
    tag: '<path d="M4 12.2V5.5A1.5 1.5 0 0 1 5.5 4h6.7a1.5 1.5 0 0 1 1.06.44l6.3 6.3a1.5 1.5 0 0 1 0 2.12l-6.7 6.7a1.5 1.5 0 0 1-2.12 0l-6.3-6.3A1.5 1.5 0 0 1 4 12.2z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
    chart: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>',
    trend: '<path d="M4 20h16"/><path d="M4 15.5l4.5-5 4 3 6.5-7.5"/>',
    heat: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    keyboard: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><path d="M7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17 10.5h.01M8 14h8"/>',
    flame: '<path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.6-8.4 1.9 1.3 2.6 3 2.6 4.6 1-.6 1.6-1.7 1.8-2.9C16.4 10.4 18 12.7 18 15.4 18 18.6 15.6 21 12 21z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    list: '<path d="M9 7h11M9 12h11M9 17h11"/><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    minus: '<path d="M5 12h14"/>',
    pause: '<path d="M9 5.5v13M15 5.5v13"/>',
    prev: '<path d="M18 6l-8 6 8 6z"/><path d="M6 6v12"/>',
    collapsev: '<path d="M6 15l6-6 6 6"/>',
    expandv: '<path d="M6 9l6 6 6-6"/>',
    music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M8 5.5l10 6.5-10 6.5z"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    left: '<path d="M15 6l-6 6 6 6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    ring: '<circle cx="12" cy="12" r="8.5" opacity=".35"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/>',
    edit: '<path d="M14.5 5.5l4 4L9 19H5v-4z"/><path d="M12.5 7.5l4 4"/>',
    trash: '<path d="M4.5 7h15M10 7V4.5h4V7"/><path d="M6.5 7l1 12.5h9l1-12.5"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.6-2.1-.5-1.4.3-2.4 1.8-2.4h1.9a3.2 3.2 0 0 0 3.2-3.3C20.3 7.4 16.6 3.5 12 3.5z"/><path d="M7.8 12h.01M10.3 8h.01M15 8.6h.01"/>',
    image: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M4 16.5l4.5-4.5 4 4 2.5-2.5 5 4.5"/><circle cx="15.5" cy="9.2" r="1.2"/>',
    quote: '<path d="M10 7c-3 .8-4.5 2.8-4.5 6v3.5h5v-5H7.7M19 7c-3 .8-4.5 2.8-4.5 6v3.5h5v-5h-2.8"/>',
    progress: '<rect x="3" y="9" width="18" height="6" rx="3"/><path d="M6.5 12h6"/>',
    timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2 1.5M10 3h4"/>',
  };
  // The same icons as characters, only shown in the secret ASCII mode (ascii.css)
  const CH = { menu: "=", settings: "%", sound: "))", muted: "x)", reset: "<-", skip: ">>", flag: "!", chevron: ">", plus: "+", sun: "*", moon: "(", tag: "#", chart: "|l", trend: "/\\", heat: "::", keyboard: "?", lock: "[]", list: "=", check: "v", minus: "-", pause: "||", close: "x", play: "|>", calendar: "31", left: "<", right: ">", clock: "@", ring: "()", edit: "~", trash: "x", palette: "%", image: "^^", quote: "&quot;", progress: "==", timer: "o'", download: "v_", upload: "^_", collapsev: "^", expandv: "v" };
  window.icon = (name, cls = "") =>
    `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}<text class="ax" x="12" y="18" text-anchor="middle">${CH[name] || "*"}</text></svg>`;
  // Fill any element marked with data-icon="name"
  const fill = () => document.querySelectorAll("[data-icon]").forEach((el) => {
    el.insertAdjacentHTML("afterbegin", window.icon(el.dataset.icon));
    el.removeAttribute("data-icon");
  });
  fill();
  window.fillIcons = fill;
})();
