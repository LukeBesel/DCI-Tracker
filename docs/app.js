/* Cadence SPA — Scoreboard · Shows · Corps · Stats (hash-routed, no build) */
(function () {
  const app = document.getElementById("app");
  const { lineChart, sparkline, PALETTE, esc } = window.CCViz;
  const cache = new Map();

  async function data(path) {
    if (window.CadPlus.protected(path)) return window.CadPlus.read(path);
    if (cache.has(path)) return cache.get(path);
    const p = CadPublic("data/"+path,()=>fetch("data/" + path).then(r => {
      if (!r.ok) throw new Error(path + " " + r.status);
      return r.json();
    }));
    if(path==="news.json"||path==="upcoming.json")setTimeout(()=>{if(cache.get(path)===p)cache.delete(path);},55000);
    cache.set(path, p);
    try { return await p; } catch (e) { cache.delete(path); throw e; }
  }

  // ---- live-show detection: which corps / shows are performing RIGHT NOW ----
  // Reads the published schedule (per-corps ET performance times) + today's
  // posted scores. A corps is "live" for a tight window around its slot (15 min
  // either side — roughly on-deck through walk-off), unless its score for today
  // is already in. A whole show goes dark the moment its full results land, even
  // if the clock is still inside the window. DCI championship venues run on
  // Eastern time; August is EDT (UTC-4).
  // The decision rules live in docs/lib/live-core.js (pure + unit-tested);
  // this module owns the fetching, 30-second cache, and lookup API.
  const LIVE = (() => {
    const CORE = window.CadLiveCore;
    let cache = null, cacheAt = 0;
    const etToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    async function refresh(force) {
      const now = Date.now();
      if (!force && cache && now - cacheAt < 30000) return cache;
      const today = etToday();
      let up = [], season = null;
      try { up = await data("upcoming.json"); } catch (e) {}
      try { season = await data(`seasons/${+today.slice(0, 4)}.json`); } catch (e) {}
      cache = { ...CORE.compute(up, season, today, now), today }; cacheAt = now;
      return cache;
    }
    return {
      refresh,
      corpsLive: n => !!(cache && cache.corpsLive.has(n)),
      showLive: ev => !!(cache && ev && cache.showLive.has(ev.name)),
      // a show whose full results are in — nothing about it is live any more
      isComplete: name => !!(cache && cache.complete.has(name)),
      scored: n => !!(cache && cache.scored.has(n)),
      // is a specific schedule slot inside its ±15-min live window right now?
      // (corps and logistics rows alike — the caller gates on show-completeness)
      slotLiveAt: (dateISO, timeStr) => CORE.slotLiveAt(dateISO, timeStr, Date.now()),
      today: () => cache && cache.today,
      // signature of the current live sets — lets a view repaint only on change
      sig: () => cache ? [...cache.corpsLive].sort().join("|") + "#" + [...cache.showLive].sort().join("|") : "",
    };
  })();
  const LIVE_BADGE = '<span class="pill live" title="Performing now — scores landing"><span class="livedot"></span>LIVE</span>';

  const score3 = v => v == null ? "—" : (+v).toFixed(3);
  const h = (strings, ...vals) => strings.map((s, i) => s + (vals[i] == null ? "" : vals[i])).join("");

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${d}`;
  }
  function fmtDateY(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${d}, ${y}`;
  }
  // stacked date for table cells: "Jul 10" with the year underneath
  function fmtDate2(iso, fallback) {
    if (!iso) return fallback == null ? "" : esc(String(fallback));
    const [y, m, d] = iso.split("-").map(Number);
    return `<span class="dstack">${MONTHS[m - 1]} ${d}<small>${y}</small></span>`;
  }
  function dayOfSeason(iso) { // days since May 31 of that year
    const [y, m, d] = iso.split("-").map(Number);
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 4, 31)) / 86400000);
  }
  function dayLabel(day) { // inverse for a non-leap reference
    const dt = new Date(Date.UTC(2001, 4, 31 + Math.round(day)));
    return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
  }

  function deltaHtml(d) {
    if (d == null) return '<span class="delta flat">—</span>';
    if (Math.abs(d) < 0.001) return '<span class="delta flat">±0.0</span>';
    return `<span class="delta ${d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(2)}</span>`;
  }
  const slugOf = name => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  /* ===== stable per-corps colors =====
     Identity-informed for the marquee corps (blues separated into navy /
     cyan / indigo, reds into scarlet / crimson so nothing reads alike),
     stable hash into a spread 16-color palette for everyone else.
     The same corps gets the same color on every page, chart and filter. */
  const CORPS_COLORS = {
    "Blue Devils": "#1c4a99",        // navy
    "Bluecoats": "#0c8599",          // cyan-teal
    "Blue Knights": "#3b5bdb",       // indigo
    "Carolina Crown": "#9c36b5",     // crown purple
    "Santa Clara Vanguard": "#f03e3e", // scarlet
    "Boston Crusaders": "#a61e1e",   // dark crimson
    "The Cavaliers": "#2f9e44",      // kelly green
    "Madison Scouts": "#1e6b30",     // forest green
    "Phantom Regiment": "#343a40",   // graphite (black & white corps)
    "The Cadets": "#85144b",         // maroon
    "Mandarins": "#e8590c",          // orange
    "Colts": "#b35c00",              // burgundy-brown
    "Blue Stars": "#d6336c",         // red side of their red/blue
    "Crossmen": "#846358",           // bronze
    "Blue Devils B": "#356fc4",      // lighter than the A corps
  };
  const EXT_PALETTE = [
    "#e8590c", "#1971c2", "#2f9e44", "#6741d9", "#c2255c", "#0c8599",
    "#a61e4d", "#495057", "#b35c00", "#66a80f", "#f03e3e", "#9c36b5",
    "#3b5bdb", "#d6336c", "#087f5b", "#846358",
  ];
  function corpsColor(name) {
    const n = String(name || "");
    if (CORPS_COLORS[n]) return CORPS_COLORS[n];
    let hsum = 0;
    for (let i = 0; i < n.length; i++) hsum = (hsum * 31 + n.charCodeAt(i)) >>> 0;
    return EXT_PALETTE[hsum % EXT_PALETTE.length];
  }

  /* ===== corps color themes =====
     Pick your corps in Settings and the whole app takes on its colors. Each
     corps is a TWO-color identity — a dark brand color (bar: the topbar and
     dark UI) and a bright accent (buttons, links, active tab). Two colors is
     what keeps same-hue corps apart: Boston, Phantom and Santa Clara are all
     "red", but Boston reads maroon/red, Phantom black/red, and Vanguard
     red/green — clearly different. From the pair we derive ink, wash, a
     light-bg link tint and legible on-color text. Unlisted corps fall back to
     their stable chart color, darkened for the bar. (These are separate from
     the chart-legend colors, which optimize for line separation, not identity.) */
  const CORPS_THEME = {
    // [ bar (dark brand), accent (bright) ]
    "Blue Devils": ["#0f2f66", "#2f6fd0"], "Bluecoats": ["#0a3f6b", "#1aa6c9"],
    "Boston Crusaders": ["#5e1119", "#d2222d"], "Carolina Crown": ["#3f1d6b", "#f0b429"],
    "The Cadets": ["#5c162c", "#e0a92e"], "The Cavaliers": ["#123019", "#2fa14a"],
    "Phantom Regiment": ["#1b1b1e", "#d81f26"], "Santa Clara Vanguard": ["#8f1620", "#2e9e46"],
    "Blue Knights": ["#14224f", "#3b5bdb"], "Blue Stars": ["#123a7a", "#f0b429"],
    "Crossmen": ["#1a1a1a", "#d4a017"], "Madison Scouts": ["#0e4423", "#e6c02e"],
    "Mandarins": ["#6f1512", "#eab308"], "Colts": ["#8a1626", "#4da3e0"],
    "Spirit of Atlanta": ["#8a1626", "#2f6fd0"], "The Academy": ["#182a5e", "#c9a227"],
    "Pacific Crest": ["#0c4f45", "#e8590c"], "Music City": ["#33206b", "#12a5b0"],
    "Genesis": ["#0a3a40", "#12a0a0"], "Seattle Cascades": ["#0e4a3d", "#2fa14a"],
    "Jersey Surf": ["#123a5e", "#14aabd"], "Troopers": ["#8a1626", "#2b6cd4"],
    "Gold": ["#1c1c18", "#c9a227"], "Raiders": ["#1a1a1a", "#c8202f"],
    "The Battalion": ["#152a52", "#e8590c"], "Golden Empire": ["#1c1c18", "#c9a227"],
    "Guardians": ["#14224f", "#8a94a6"], "Colt Cadets": ["#8a1626", "#4da3e0"],
    "Vessel": ["#123a5e", "#14aabd"], "Impulse": ["#1a1a1a", "#e8590c"],
    "Legends": ["#123019", "#d4a017"], "River City Rhythm": ["#33206b", "#12a5b0"],
    "Les Stentors": ["#0f2f66", "#d2222d"], "7th Regiment": ["#5e1119", "#c9a227"],
    "Southwind": ["#0c4f45", "#e6c02e"], "Heat Wave": ["#8a1626", "#e8590c"],
  };
  // marquee corps to surface as one-tap color chips (only those with data show)
  const THEME_FEATURED = [
    "Blue Devils", "Bluecoats", "Boston Crusaders", "Carolina Crown", "The Cavaliers",
    "Phantom Regiment", "The Cadets", "Blue Knights", "Blue Stars", "Mandarins",
    "Colts", "Crossmen", "Madison Scouts", "Santa Clara Vanguard",
  ];
  const _hx = s => {
    s = String(s || "").replace("#", "");
    if (s.length === 3) s = [...s].map(c => c + c).join("");
    const n = parseInt(s, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const _mix = (a, b, t) => a.map((c, i) => Math.round(c * (1 - t) + b[i] * t));
  const _rgb = a => "#" + a.map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0")).join("");
  const _lum = a => { // WCAG relative luminance 0..1
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(a[0]) + 0.7152 * f(a[1]) + 0.0722 * f(a[2]);
  };
  const _onColor = a => { // black or white — whichever reads better on `a`
    const L = _lum(a);
    return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? "#15130f" : "#ffffff";
  };
  // resolve a corps to its {bar, accent} pair (curated, or derived from its
  // chart color for the long tail)
  function corpsPair(name) {
    const p = CORPS_THEME[name];
    if (p) return { bar: p[0], accent: p[1] };
    const base = corpsColor(name);
    return { bar: _rgb(_mix(_hx(base), [16, 18, 26], 0.6)), accent: base };
  }
  const corpsAccent = name => corpsPair(name).accent;
  // build the full CSS-variable set from any {bar, accent} pair — shared by the
  // curated corps themes and the custom color picker
  function themeVarsFromPair(barHex, accentHex) {
    let barRgb = _hx(barHex);
    if (_lum(barRgb) > 0.26) barRgb = _mix(barRgb, [14, 16, 24], 0.5); // topbar must stay dark for white text
    const acc = _hx(accentHex);
    return {
      accent: accentHex,
      bar: _rgb(barRgb),
      ink: _rgb(_mix(acc, [10, 10, 10], 0.34)),
      light: _rgb(_mix(acc, [255, 255, 255], 0.36)),
      onAccent: _onColor(acc),
      wash: `rgba(${acc[0]},${acc[1]},${acc[2]},0.15)`,
    };
  }
  function corpsThemeVars(name) {
    const pair = corpsPair(name);
    let barRgb = _hx(pair.bar);
    if (_lum(barRgb) > 0.26) barRgb = _mix(barRgb, [14, 16, 24], 0.5); // topbar must stay dark for white text
    const acc = _hx(pair.accent);
    return {
      accent: pair.accent,
      bar: _rgb(barRgb),
      ink: _rgb(_mix(acc, [10, 10, 10], 0.34)),   // darker accent for text on light
      light: _rgb(_mix(acc, [255, 255, 255], 0.36)), // brighter link on dark bg
      onAccent: _onColor(acc),                    // legible text on the bright accent
      wash: `rgba(${acc[0]},${acc[1]},${acc[2]},0.15)`,
    };
  }
  function corpsThemeCSSFromVars(v) {
    const base = `--navy:${v.bar};--gold:${v.accent};--accent:${v.accent};--accent-ink:${v.ink};--accent-wash:${v.wash};--on-accent:${v.onAccent};--link:${v.bar};--heading:${v.bar};`;
    const dark = `--link:${v.light};--heading:#e8ecf5;`;
    const light = `--link:${v.bar};--heading:${v.bar};`;
    // Doubled [data-corps] lifts specificity above app.css's own theme rules so
    // the override wins regardless of stylesheet order; paired with .viz-root so
    // it reaches content inside <main> the same way the base theme does.
    const S = "[data-corps][data-corps]";
    return `:root${S},:root${S} .viz-root{${base}}`
      + `@media (prefers-color-scheme:dark){:root${S}:not([data-theme="light"]),:root${S}:not([data-theme="light"]) .viz-root{${dark}}}`
      + `:root${S}[data-theme="dark"],:root${S}[data-theme="dark"] .viz-root{${dark}}`
      + `:root${S}[data-theme="light"],:root${S}[data-theme="light"] .viz-root{${light}}`;
  }
  // write a theme (curated corps, custom pair, or none) to the page + storage
  function writeTheme(slug, css, bar, extra) {
    let el = document.getElementById("corpsTheme");
    if (!el) { el = document.createElement("style"); el.id = "corpsTheme"; document.head.appendChild(el); }
    const root = document.documentElement;
    ["cad-corps-theme", "cad-corps-css", "cad-corps-bar", "cad-corps-custom"].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    if (!slug) {
      el.textContent = "";
      root.removeAttribute("data-corps");
    } else {
      el.textContent = css;
      root.setAttribute("data-corps", slug);
      try {
        localStorage.setItem("cad-corps-theme", extra && extra.name != null ? extra.name : slug);
        localStorage.setItem("cad-corps-css", css);
        localStorage.setItem("cad-corps-bar", bar);
        if (extra && extra.custom) localStorage.setItem("cad-corps-custom", JSON.stringify(extra.custom));
      } catch (e) {}
    }
    if (window.CadTheme && window.CadTheme.paintMeta) window.CadTheme.paintMeta();
  }
  function applyCorpsTheme(name) {
    if (!name) return writeTheme(null);
    const v = corpsThemeVars(name);
    writeTheme(slugOf(name), corpsThemeCSSFromVars(v), v.bar, { name });
  }
  // custom user-chosen primary (bar) + accent — "__custom__" is its stored name
  function applyCustomTheme(barHex, accentHex) {
    const v = themeVarsFromPair(barHex, accentHex);
    writeTheme("custom", corpsThemeCSSFromVars(v), v.bar, { name: "__custom__", custom: [barHex, accentHex] });
  }
  const currentCorpsTheme = () => { try { return localStorage.getItem("cad-corps-theme") || ""; } catch (e) { return ""; } };
  const currentCustom = () => { try { const c = JSON.parse(localStorage.getItem("cad-corps-custom") || "null"); return Array.isArray(c) && c.length === 2 ? c : null; } catch (e) { return null; } };
  window.CadCorps = { apply: applyCorpsTheme, custom: applyCustomTheme, current: currentCorpsTheme, vars: corpsThemeVars, accent: corpsAccent };
  // whole-app text scaling — zoom on the root reflows like browser zoom, so
  // the mobile layout still adapts and nothing overflows sideways
  function applyFontSize(scale) {
    const s = String(scale || "1");
    const de = document.documentElement;
    de.style.zoom = s === "1" ? "" : s;
    // zoom shrinks the layout viewport but NOT vw/vh units or media queries, so
    // publish the scale: `calc(<n>vw / var(--fs))` converts a visual-pixel size
    // into the layout units the zoomed page actually has, and [data-fs] lets the
    // CSS tighten up where the breakpoints can no longer see the real width.
    de.style.setProperty("--fs", s);
    if (s === "1") de.removeAttribute("data-fs"); else de.setAttribute("data-fs", s);
    try { s === "1" ? localStorage.removeItem("cad-fontsize") : localStorage.setItem("cad-fontsize", s); } catch (e) {}
  }
  window.CadFontSize = applyFontSize;
  // Profile photos are not an identity registry. Use exact, approved marks.
  const logoOf = name => window.CadMarks.url(name, "DCI");
  const corpsHasLogo = name => !!logoOf(name);
  function corpsLogo(name, size) {
    const s = size || 24;
    const v = corpsThemeVars(name);
    const img = logoOf(name);
    const inner = img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">` : "";
    const code = window.CadMarks.code(name,"DCI");
    return `<span class="corpslogo" aria-hidden="true" style="width:${s}px;height:${s}px;--c1:${v.bar};--c2:${v.accent};font-size:${Math.round(s*(code.length>2?.33:.4))}px">${esc(code)}${inner}</span>`;
  }
  window.corpsLogo = corpsLogo;
  const FAVS = (() => {
    let set;
    try { set = new Set(JSON.parse(localStorage.getItem("cad-favs") || "[]")); }
    catch (e) { set = new Set(); }
    return {
      has: n => set.has(n),
      list: () => [...set],
      toggle: n => {
        set.has(n) ? set.delete(n) : set.add(n);
        localStorage.setItem("cad-favs", JSON.stringify([...set]));
      },
    };
  })();

  function corpsLink(name) {
    const fav = FAVS.has(name);
    return `<a href="#/corps/${slugOf(name)}"${fav ? ' class="favname"' : ""}>${fav ? "★ " : ""}${esc(name)}</a>`;
  }

  /* ===== first-run onboarding: "Who do you follow?" =====
     One skippable sheet, shown once. Picking corps just drives the existing
     ★ favorites store — no separate preference model. After a pick, offers
     score alerts (existing CadPush) behind an explicit tap, never an
     automatic permission prompt. Reopenable any time from Settings. */
  const CadOnboard = (() => {
    const KEY = "cad-onboard";           // versioned: bump the value to re-run
    const DONE_VAL = "1";
    const storageOK = (() => {
      try { localStorage.setItem("cad-t", "1"); localStorage.removeItem("cad-t"); return true; }
      catch (e) { return false; }
    })();
    const seen = () => { try { return localStorage.getItem(KEY) === DONE_VAL; } catch (e) { return true; } };
    const markSeen = () => { try { localStorage.setItem(KEY, DONE_VAL); } catch (e) {} };
    // Claim the first-visit popup slot NOW, at script-eval time — recap.js and
    // install.js load after app.js and check these before auto-popping, so
    // onboarding goes first and their nudges wait for a later visit.
    const due = !window.CadConfig?.PREVIEW && storageOK && !seen() && !FAVS.list().length;
    if (due) {
      try { sessionStorage.setItem("cad-rc-session", "1"); } catch (e) {}
      try {
        const cur = +(localStorage.getItem("cad-install-snooze") || 0);
        if (cur < Date.now() + 864e5) localStorage.setItem("cad-install-snooze", String(Date.now() + 864e5));
      } catch (e) {}
    }

    let ov = null, lastFocus = null, onClose = null;
    function close() {
      if (!ov) return;
      ov.remove(); ov = null;
      document.documentElement.style.overflow = "";
      if (lastFocus && lastFocus.isConnected) { try { lastFocus.focus(); } catch (e) {} }
      // the Following strip may need to appear/refresh with the new stars
      if ((location.hash || "#/") === "#/") route();
      const cb = onClose; onClose = null;
      if (cb) { try { cb(); } catch (e) {} }
    }

    function chipHtml(name) {
      const on = FAVS.has(name);
      return `<button type="button" class="ob-chip${on ? " on" : ""}" data-corps="${esc(name)}"
        aria-pressed="${on}">${corpsLogo(name, 22)}<span class="ob-chip-n">${esc(name)}</span></button>`;
    }

    async function open(replay, closedCb) {
      if (ov) return;
      onClose = closedCb || null;
      let rk;
      try { rk = await data("rankings.json"); } catch (e) { if (!replay) markSeen(); return; }
      const groups = sortClasses(Object.keys(rk.standings || {}))
        .map(c => ({ cls: c, rows: (rk.standings[c].rows || []).slice().sort((a, b) => a.rank - b.rank) }))
        .filter(g => g.rows.length);
      if (!groups.length) { if (!replay) markSeen(); return; }

      lastFocus = document.activeElement;
      ov = document.createElement("div");
      ov.className = "ob-ov";
      ov.innerHTML = `
        <div class="ob-sheet" role="dialog" aria-modal="true" aria-labelledby="obTitle">
          <h2 id="obTitle">Who do you follow?</h2>
          <p class="ob-sub">Star your corps — the scoreboard and score alerts get personalized around them.</p>
          <input class="ctrl ob-search" type="search" placeholder="Search corps…" aria-label="Search corps">
          <div class="ob-list">${groups.map(g =>
            `<div class="ob-cls">${esc(g.cls)}</div><div class="ob-grid">${g.rows.map(r => chipHtml(r.corps)).join("")}</div>`).join("")}
          </div>
          <div class="ob-foot">
            <button type="button" class="tab" id="obSkip">${replay ? "Close" : "Skip"}</button>
            <button type="button" class="tab on" id="obDone">Done</button>
          </div>
        </div>`;
      document.body.appendChild(ov);
      document.documentElement.style.overflow = "hidden";
      const sheet = ov.querySelector(".ob-sheet");
      const doneBtn = ov.querySelector("#obDone");
      const paintDone = () => {
        const n = FAVS.list().length;
        doneBtn.textContent = n ? `Done · following ${n}` : "Done";
      };
      paintDone();
      ov.addEventListener("click", e => {
        if (e.target === ov) { finish(); return; }              // backdrop = skip
        const chip = e.target.closest(".ob-chip");
        if (chip) {
          FAVS.toggle(chip.dataset.corps);
          chip.classList.toggle("on");
          chip.setAttribute("aria-pressed", chip.classList.contains("on"));
          paintDone();
        }
      });
      ov.querySelector(".ob-search").addEventListener("input", e => {
        const q = e.target.value.trim().toLowerCase();
        ov.querySelectorAll(".ob-chip").forEach(c => {
          c.hidden = !!q && !c.dataset.corps.toLowerCase().includes(q);
        });
        ov.querySelectorAll(".ob-cls").forEach(hd => {
          const grid = hd.nextElementSibling;
          const any = grid && [...grid.children].some(c => !c.hidden);
          hd.hidden = !any; if (grid) grid.hidden = !any;
        });
      });
      ov.addEventListener("keydown", e => { if (e.key === "Escape") finish(); });
      ov.querySelector("#obSkip").onclick = finish;
      doneBtn.onclick = async () => {
        if (!replay) markSeen();
        // contextual alerts offer — only when it could actually work and the
        // user just chose someone to follow. Never triggers the permission
        // prompt itself; that stays behind its own explicit tap below.
        const favs = FAVS.list();
        const P = window.CadPush;
        let show = false;
        if (favs.length && P) {
          try {
            // status() waits on serviceWorker.ready — race it so an
            // environment with no service worker can't hang the sheet
            const st = await Promise.race([P.status(), new Promise(r => setTimeout(() => r("unknown"), 1200))]);
            show = st !== "on" && st !== "unknown"
              && (!("Notification" in window) || Notification.permission !== "denied");
          } catch (e) {}
        }
        if (!show) { close(); return; }
        sheet.innerHTML = `
          <h2 id="obTitle">Want a ping when ${esc(favs[0])} scores post?</h2>
          <p class="ob-sub">Score alerts are free and sent the moment results land — your starred
            corps lead the notification. You can turn them off any time in Settings.</p>
          <div class="ob-foot">
            <button type="button" class="tab" id="obLater">Not now</button>
            <button type="button" class="tab on" id="obAlerts">Turn on score alerts</button>
          </div>
          <p class="ob-note" id="obNote" role="status"></p>`;
        sheet.querySelector("#obLater").onclick = close;
        sheet.querySelector("#obAlerts").onclick = async () => {
          const note = sheet.querySelector("#obNote");
          note.textContent = "Setting up…";
          try {
            const r = await P.enable();
            if (r && r.ok) {
              note.textContent = "Alerts are on — a test ping lands in ~15 seconds.";
              setTimeout(close, 2200);
            } else {
              note.textContent = (r && r.reason) || "Notifications weren't allowed — you can change that in your browser settings.";
            }
          } catch (e) { note.textContent = "Couldn't reach the alert server — try again from Settings later."; }
        };
      };
      try { sheet.focus({ preventScroll: true }); } catch (e) {}
      sheet.setAttribute("tabindex", "-1");
      sheet.focus();
      function finish() { if (!replay) markSeen(); close(); }
    }

    function maybeShow() {
      if (!storageOK || seen()) return;
      if (FAVS.list().length) { markSeen(); return; }   // existing users: never nag
      if (document.querySelector(".sr-overlay,.rc-overlay,.ar-overlay,.in-ov,.ob-ov")) return;
      // take this session's popup slot so the recap catch-up waits for the
      // next visit instead of stacking on top of onboarding
      try { sessionStorage.setItem("cad-rc-session", "1"); } catch (e) {}
      open(false);
    }
    return { maybeShow, open };
  })();
  // ---- inline icon set — the nav's stroke style, sized for running text ----
  const icoSvg = (paths, size = 15) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px">${paths}</svg>`;
  const ICO_TROPHY = '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v4a5 5 0 0 1-10 0V4z"/><path d="M7 5H4v2a3 3 0 0 0 3 3"/><path d="M17 5h3v2a3 3 0 0 1-3 3"/>';
  const ICO_TARGET = '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r=".6"/>';
  const ICO_TICKET = '<path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6z"/><path d="M13 5v2M13 11v2M13 17v2"/>';
  const ICO_PHONE = '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18.5h2"/>';
  const TARGET_SVG = icoSvg(ICO_TARGET);
  // ---- share: native share sheet, clipboard fallback -----------------------
  const SHARE_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>';
  function flashBtn(btn, msg) {
    if (!btn) return;
    if (btn.dataset.orig == null) btn.dataset.orig = btn.innerHTML;
    btn.innerHTML = msg;
    clearTimeout(btn._ft);
    btn._ft = setTimeout(() => { btn.innerHTML = btn.dataset.orig; delete btn.dataset.orig; }, 1500);
  }
  async function shareView(btn, title, url) {
    const u = url || location.href;
    if (navigator.share) { try { await navigator.share({ title: title || "Cadence", url: u }); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(u); flashBtn(btn, "Link copied ✓"); }
    catch (e) { try { window.prompt("Copy this link:", u); } catch (e2) {} }
  }
  // attach a share button (rendered elsewhere) to share the current deep link
  function wireShare(id, title) {
    const sb = document.getElementById(id);
    if (sb) sb.addEventListener("click", () => shareView(sb, title, location.href));
  }
  // stable per-show key — the same event keeps its key across data refreshes
  const pinKeyOf = ev => (ev.date || "") + "|" + (ev.name || "");

  // ---- Predictions: call a show's World Class finish before scores post ----
  // Guesses live in localStorage (survive refresh, close, restart — per
  // device, like favorites), keyed by date|name. Scored automatically the
  // moment the show's results land.
  const PREDS = (() => {
    let m;
    try { m = JSON.parse(localStorage.getItem("cad-preds") || "{}"); }
    catch (e) { m = {}; }
    const save = () => { try { localStorage.setItem("cad-preds", JSON.stringify(m)); } catch (e) {} };
    return {
      get: k => m[k] || null,
      set: (k, order) => { m[k] = { order, ts: Date.now() }; save(); },
      del: k => { delete m[k]; save(); },
      all: () => m,
    };
  })();
  // World Class finish order (corps, best→worst) from a scored event, else []
  function wcOrder(ev) {
    const wc = (ev.classes || []).find(c => c.class === "World Class");
    if (!wc || !(wc.results || []).length) return [];
    return wc.results.slice().sort((a, b) => (a.place || 99) - (b.place || 99)).map(r => r.corps);
  }
  function wcScoreMap(ev) {
    const wc = (ev.classes || []).find(c => c.class === "World Class");
    const m = new Map();
    if (wc) (wc.results || []).forEach(r => { if (r.score != null) m.set(r.corps, r.score); });
    return m;
  }
  // grading rules live in docs/lib/season-utils.js (pure + unit-tested)
  const scorePred = window.CadSeasonUtils.scorePred;
  // Render the prediction UI into a mount div: the scored result if the show
  // is in, otherwise the tap-to-rank card (or the locked pick). Self-contained
  // — manages its own re-renders and click handling.
  // the graded result card (head + you-vs-real table), reused inline on the
  // event card and on the My Calls page
  function predResultHtml(order, actual, scores) {
    const s = scorePred(order, actual);
    const apos = new Map(actual.map((c, i) => [c, i]));
    // side by side: at each finishing spot, the corps YOU put there and the
    // corps that ACTUALLY landed there (with its final score) — so the guess
    // and the result read straight across. Row tints green when they match
    // (exact), amber when your pick was one spot off.
    const rows = order.map((corps, i) => {
      const ap = apos.get(corps);
      const d = ap == null ? null : Math.abs(ap - i);
      const st = d === 0 ? "hit" : d === 1 ? "near" : "miss";
      const real = actual[i];
      const tick = d === 0 ? ' <span class="pr-tick">✓</span>' : "";
      const sv = real && scores && scores.get(real) != null ? `<div class="pr-score">${score3(scores.get(real))}</div>` : "";
      return `<tr class="pr-${st}"><td class="num">${i + 1}</td>`
        + `<td class="pr-you">${corpsLink(corps)}${tick}</td>`
        + `<td class="pr-real">${real ? corpsLink(real) + sv : "—"}</td></tr>`;
    }).join("");
    return h`<div class="pr-head">${TARGET_SVG} Your call: <b>${s.pct}%</b> <span class="kicker">${s.exact}/${s.n} exact · ${s.pts}/${s.max} pts</span></div>
      <table class="t pr-table"><thead><tr><th class="num">#</th><th>Your pick</th><th>Actual finish</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function mountPredict(container, ev, wcCorps, wcRank) {
    const key = pinKeyOf(ev);
    const actual = wcOrder(ev);
    const pred = PREDS.get(key);

    if (actual.length) {                       // show is scored → grade the call
      if (!pred) { container.innerHTML = ""; return; }
      container.innerHTML = `<div class="predict done">${predResultHtml(pred.order, actual, wcScoreMap(ev))}</div>`;
      return;
    }

    if (!ev.future) { container.innerHTML = ""; return; }
    let lineup = (ev.lineup || []).filter(c => wcCorps.has(c));
    if (lineup.length < 2) lineup = (ev.lineup || []).slice();   // early-season fallback
    if (lineup.length < 2) {
      container.innerHTML = `<div class="predict"><div class="pr-head">${TARGET_SVG} Call the finish</div>`
        + `<div class="pr-empty">Opens once the lineup is posted.</div></div>`;
      return;
    }

    let draft = pred ? pred.order.filter(c => lineup.includes(c)) : [];
    let locked = !!pred;
    const draw = () => {
      const rest = lineup.filter(c => !draft.includes(c));
      if (locked) {
        container.innerHTML = h`<div class="predict">
          <div class="pr-head">${TARGET_SVG} Your call is in <span class="kicker">edit anytime until scores post</span></div>
          <ol class="pr-list locked">${draft.map(c => `<li>${corpsLink(c)}</li>`).join("")}</ol>
          <div class="pr-actions"><button class="tab" data-act="edit">Edit pick</button></div></div>`;
      } else {
        container.innerHTML = h`<div class="predict">
          <div class="pr-head">${TARGET_SVG} Call the finish <span class="kicker">tap them in the order you think they'll place</span></div>
          <ol class="pr-list">${draft.map((c, i) => `<li><button class="pr-pick" data-drop="${i}">${esc(c)}<span class="pr-x">✕</span></button></li>`).join("")
            || '<li class="pr-hint">Tap a corps below to start ranking…</li>'}</ol>
          ${rest.length ? `<div class="pr-pool">${rest.map(c => `<button class="pr-chip" data-add="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
          <div class="pr-actions">
            ${rest.length ? `<button class="tab" data-act="auto">Auto-fill rest</button>` : ""}
            ${draft.length ? `<button class="tab" data-act="reset">Reset</button>` : ""}
            ${draft.length >= 2 ? `<button class="tab pr-lock" data-act="lock">Lock it in ✓</button>` : ""}
          </div></div>`;
      }
    };
    container.onclick = e => {
      const add = e.target.closest("[data-add]"), drop = e.target.closest("[data-drop]"), act = e.target.closest("[data-act]");
      if (add) { draft.push(add.dataset.add); draw(); return; }
      if (drop) { draft.splice(+drop.dataset.drop, 1); draw(); return; }
      if (!act) return;
      const a = act.dataset.act;
      if (a === "reset") draft = [];
      else if (a === "auto") lineup.filter(c => !draft.includes(c))
        .sort((x, y) => (wcRank[x] ?? 999) - (wcRank[y] ?? 999)).forEach(c => draft.push(c));
      else if (a === "lock") { PREDS.set(key, draft); locked = true; }
      else if (a === "edit") locked = false;
      draw();
    };
    draw();
  }

  // "My Calls" — every prediction you've made: graded ones (with the
  // right/wrong breakdown) and pending ones awaiting results.
  async function viewPredictions(_m, stale) {
    setNav("events");
    const all = PREDS.all();
    const keys = Object.keys(all);
    app.innerHTML = h`<div class="crumbs"><a href="#/events">Shows</a> / My Calls</div>
      <h1 class="page">My Calls</h1>`;
    if (!keys.length) {
      // Off-season this used to read "open an upcoming show and tap Call the
      // finish" — an instruction nobody can follow for the ~8 months when
      // upcoming.json is empty. Check first, and when there's nothing to call,
      // say so and point at something that actually exists.
      let hasUpcoming = false;
      try {
        const up = await data("upcoming.json");
        if (stale()) return;
        hasUpcoming = Array.isArray(up) ? up.length > 0 : !!(up && (up.events || []).length);
      } catch (e) { /* treat an unreachable list as "nothing to call" */ }
      app.innerHTML += hasUpcoming
        ? `<div class="card"><div class="empty">You haven't called a show yet — open an upcoming show in <a href="#/events">Shows</a> and tap “Call the finish.”</div></div>`
        : `<div class="card"><div class="empty">No shows to call right now — the season's a wrap.<br>
             When the next one starts, open a show in <a href="#/events">Shows</a> and tap “Call the finish” to predict the order.<br>
             <span class="kicker">In the meantime: <a href="#/">this season's final standings</a> · <a href="#/records">the all-time book</a></span></div></div>`;
      return;
    }
    // pull the seasons we need to grade against, plus upcoming for pending shows
    const years = [...new Set(keys.map(k => (k.slice(0, 4))).filter(y => /^\d{4}$/.test(y)))];
    const byKey = new Map();
    for (const y of years) {
      try {
        const evs = await data(`seasons/${y}.json`);
        if (stale()) return;
        evs.forEach(ev => byKey.set(pinKeyOf(ev), ev));
      } catch (e) { /* season not built */ }
    }
    try {
      const up = await data("upcoming.json");
      if (stale()) return;
      up.forEach(u => {
        const k = (u.date || "") + "|" + (u.name || "");
        if (!byKey.has(k)) byKey.set(k, { name: u.name, date: u.date, location: u.location, future: true });
      });
    } catch (e) { /* no upcoming */ }

    const graded = [], pending = [];
    for (const k of keys) {
      const pred = all[k];
      const date = k.slice(0, 10);
      const name = k.slice(k.indexOf("|") + 1);
      const ev = byKey.get(k);
      const actual = ev ? wcOrder(ev) : [];
      if (actual.length) graded.push({ date, name, pred, actual, scores: wcScoreMap(ev), s: scorePred(pred.order, actual) });
      else pending.push({ date, name, pred, ev });
    }
    graded.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    pending.sort((a, b) => (a.date || "").localeCompare(b.date || ""));

    const avg = graded.length ? Math.round(graded.reduce((s, g) => s + g.s.pct, 0) / graded.length) : 0;
    const best = graded.length ? Math.max(...graded.map(g => g.s.pct)) : 0;
    const exactTot = graded.reduce((s, g) => s + g.s.exact, 0);

    const statCard = graded.length ? h`<div class="card prstats">
      <div class="prstat"><div class="prstat-n">${graded.length}</div><div class="prstat-l">graded</div></div>
      <div class="prstat"><div class="prstat-n">${avg}%</div><div class="prstat-l">avg</div></div>
      <div class="prstat"><div class="prstat-n">${best}%</div><div class="prstat-l">best</div></div>
      <div class="prstat"><div class="prstat-n">${exactTot}</div><div class="prstat-l">exact hits</div></div>
    </div>` : "";

    // most recent graded call opens expanded so you land on your latest result
    const gradedHtml = graded.map((g, i) => h`
      <div class="prcall${i === 0 ? " open" : ""}">
        <button class="prcall-head" data-toggle="${i}">
          <span class="prcall-date">${esc(fmtDateY(g.date) || g.date)}</span>
          <span class="prcall-name">${esc(g.name)}</span>
          <span class="prcall-pct">${g.s.pct}%</span>
        </button>
        <div class="prcall-body"${i === 0 ? "" : " hidden"}>${predResultHtml(g.pred.order, g.actual, g.scores)}</div>
      </div>`).join("");

    const pendingHtml = pending.length ? h`
      <h2 class="prsec">Awaiting results</h2>
      ${pending.map(pn => h`<div class="prcall pending">
        <div class="prcall-head static">
          <span class="prcall-date">${esc(fmtDateY(pn.date) || pn.date)}</span>
          <span class="prcall-name">${esc(pn.name)}</span>
          <span class="prcall-pct muted">${pn.pred.order.length} ranked</span>
        </div></div>`).join("")}` : "";

    app.innerHTML += h`${statCard}
      ${graded.length ? `<h2 class="prsec">Your calls</h2>${gradedHtml}` : ""}
      ${pendingHtml}`;

    app.querySelectorAll(".prcall-head[data-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const body = btn.nextElementSibling;
        body.hidden = !body.hidden;
        btn.parentElement.classList.toggle("open", !body.hidden);
      });
    });
  }

  let showMemberData=false;
  function setNav(route) {
    document.querySelectorAll("#nav a, #statsBtn, #mapBtn").forEach(a =>
      a.classList.toggle("active", a.dataset.route === route));
    // Every view routes through here, so this is the one place that can keep
    // the footer's source credit honest: WGI pages credit WGI, everything
    // else credits DCI. Leaving a WGI credit up on the Stats page would
    // misattribute DCI's own data.
    const credit = document.getElementById("srcCredit");
    if (credit) {
      const key = currentMode().id === "boa" ? "boa" : /^#\/wgi\b/.test(location.hash) ? "wgi" : "";
      if (credit.dataset.circuit !== key) {
        credit.dataset.circuit = key;
        credit.innerHTML = window.CadConfig?.PREVIEW ? "Interactive preview · All results, routes and performers are fictional." : CREDIT[key];
      }
    }
    paintBrandMode();
    applyNavMode();
    const scoring = ["rankings","events","corps","captions","data"].includes(route)
      && !/^#\/(?:news|predictions)/.test(location.hash) && currentMode().id!=="boa";
    document.getElementById("updated").hidden = !scoring;
    document.getElementById("statsBtn").hidden = route !== "captions" || !showMemberData;
    document.getElementById("mapBtn").hidden = route !== "rankings" || currentMode().id !== "dci";
  }

  /* A mode you can leave by tapping the next tab isn't a mode. While a WGI
     circuit is selected the four nav tabs stay inside it; on DCI they point
     back at the DCI views. The hrefs are rewritten rather than duplicated so
     every deep link keeps working. */
  const NAV_MODE = {
    boa: { rankings: ["#/boa", "Finals"], events: "#/boa/shows",
           corps: ["#/boa/bands","Bands"], captions: null, data: null },
    dci: { rankings: "#/", events: "#/events", corps: ["#/corps", "Corps"],
           captions: "#/captions", data: "#/stats" },
    // WGI's Captions tab is served by the verified recaps (scrape_wgi_recaps)
    wgi: { rankings: "#/wgi", events: "#/wgi/events", corps: ["#/wgi/units", "Units"],
           captions: "#/wgi/captions", data: "#/wgi/stats" },
  };
  function applyNavMode() {
    const m = currentMode();
    const wgi = m.id.startsWith("wgi");
    const d = wgi && m.id.startsWith("wgi:") ? m.id.slice(4) : null;
    const selection = new URLSearchParams(location.hash.split("?")[1]);
    const filters = new URLSearchParams();
    if(d)filters.set("d",d);
    if(wgi && /^\d{4}$/.test(selection.get("y")))filters.set("y",selection.get("y"));
    const qs = filters.size ? "?" + filters.toString() : "";
    const map = NAV_MODE[wgi ? "wgi" : m.id] || NAV_MODE.dci;
    document.querySelectorAll("#nav a, #statsBtn, #mapBtn").forEach(a => {
      if(a.dataset.route==="community"){a.href="#/community";return;}
      if (a.dataset.route === "map") {
        const query = new URLSearchParams({from:"app",tour:"1"});
        const year = new URLSearchParams(location.hash.split("?")[1]).get("y");
        if (/^\d{4}$/.test(year)) query.set("year",year);
        // Pages redirects index.html. Link straight to the directory so
        // installed workers never have to serve a redirected navigation.
        a.href = (window.Capacitor?.isNativePlatform?.() || location.protocol === "file:"
          ? "planner/index.html?" : "planner/?") + query;
        return;
      }
      const spec = map[a.dataset.route];
      if (spec === undefined) return;
      if (spec === null) { a.hidden = true; return; }
      a.hidden = false;
      const [href, label] = Array.isArray(spec) ? spec : [spec, null];
      a.setAttribute("href", href + (href.startsWith("#/wgi") ? qs : ""));
      const span = a.querySelector("span");
      if (span) span.textContent = label || DEFAULT_NAV_LABEL[a.dataset.route] || span.textContent;
    });
  }
  const DEFAULT_NAV_LABEL = { rankings: "Scoreboard", events: "Shows", corps: "Corps",
                              captions: "Captions", data: "Stats" };
  // Collapse long tables to the first `n` rows with a Show-all toggle.
  // Safe to call again after a re-render (replaces its own button).
  function collapseRows(tbody, n, noun) {
    const host = tbody.closest(".tscroll") || tbody.closest("table").parentElement;
    const old = host.nextElementSibling;
    if (old && old.classList && old.classList.contains("expandwrap")) old.remove();
    const rows = [...tbody.rows];
    if (rows.length <= n + 3) return;
    let open = false;
    // when collapsed, keep any starred favorite visible in its real position so
    // it's still easy to find (other overflow rows hide as usual)
    const applyRows = () => rows.slice(n).forEach(r => r.classList.toggle("hid", !open && !r.classList.contains("favrow")));
    const wrap = document.createElement("div");
    wrap.className = "expandwrap";
    const btn = document.createElement("button");
    btn.className = "tab";
    btn.onclick = () => {
      open = !open;
      applyRows();
      btn.textContent = open ? `Show top ${n} ▴` : `Show all ${rows.length} ${noun} ▾`;
      // collapsing from deep in a long table: bring the table top back on screen
      if (!open && host.getBoundingClientRect().top < 0) host.scrollIntoView({ block: "start" });
    };
    btn.textContent = `Show all ${rows.length} ${noun} ▾`;
    wrap.appendChild(btn);
    host.insertAdjacentElement("afterend", wrap);
    applyRows();
  }

  const CAP_KEY_NOTE = "<p class='capkey'>GE General Effect · VP Visual Proficiency · VA Visual Analysis · CG Color Guard · BR Brass · MA Music Analysis · PC Percussion</p>";

  // underline sub-tabs inside the Data tab (Stats)
  /* Captions is what most people come for, and it used to sit one level down
     inside a Stats tab that had grown to seven sub-tabs. It is now a tab of
     its own holding the three caption-derived views, and Stats keeps the
     general reference tools. Two shallow groups beat one deep pile. */
  const CAP_SUBS = [["captions", "Sheets"], ["breakdown", "Breakdown"], ["judges", "Judges"]];
  const DATA_SUBS = [["champions", "Champions"], ["records", "Records"], ["compare", "Compare"], ["database", "Database"]];
  // the strip scrolls horizontally on a narrow screen; once the view's
  // innerHTML lands, nudge the active view into view so landing on "Database"
  // (the rightmost tab) never leaves it clipped off the right edge
  function centerSubtab() {
    const strip = app.querySelector(".subtabs");
    const on = strip && strip.querySelector("a.on");
    if (!strip || !on) return;
    const sr = strip.getBoundingClientRect(), ar = on.getBoundingClientRect();
    strip.scrollLeft += (ar.left - sr.left) - (sr.width - ar.width) / 2;
  }
  const subNav = (subs, active) => {
    requestAnimationFrame(centerSubtab);
    return `<div class="subtabs">${subs.map(([k, l]) =>
      `<a href="#/${k}" class="${k === active ? "on" : ""}">${l}</a>`).join("")}</div>`;
  };
  const dataSubNav = active => subNav(
    CAP_SUBS.some(([k]) => k === active) ? CAP_SUBS : DATA_SUBS, active);

  // one-choice slicer with the same look as the checkbox pickers
  function singleSelect(mount, cfg) {
    const selected = new Set(cfg.value != null ? [String(cfg.value)] : []);
    const ms = multiSelect(mount, {
      label: cfg.label || "", single: true, searchable: cfg.searchable, searchHint: cfg.searchHint,
      options: cfg.options, selected,
      onChange: v => cfg.onChange(v[0]),
    });
    return {
      get: () => [...selected][0],
      set: v => { selected.clear(); if (v != null) selected.add(String(v)); ms.refresh(); },
      setOptions: opts => ms.setOptions(opts),
      refresh: () => ms.refresh(),
    };
  }

  const CLASS_ORDER = ["World Class", "Open Class", "All-Age", "International"];
  const sortClasses = names => names.sort((a, b) => {
    const ia = CLASS_ORDER.indexOf(a), ib = CLASS_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  const COMBINABLE_SCORE_CLASSES = new Set(["World Class", "Open Class"]);

  /* Each class's standings are built independently, so a corps' row only knows
     that class's history. Corps routinely cross classes in one season (Open
     Class corps run World Class prelims at Championships), which left their row
     reading "—" for vs-prev, a season high equal to that single score, and an
     empty sparkline. Stitch every class's history for a corps together so the
     delta, 3-show average, season high and trend describe their ACTUAL season —
     while the row itself (score, date, event, ranking) stays true to the class
     being shown. */
  const stitchSeasonHistory = window.CadSeasonUtils.stitchSeasonHistory;

  function combinedStandings(standings, selected) {
    // one row per corps: their most recent result across the selected classes,
    // so a corps that ran two classes never appears twice
    const groups = new Map();
    selected.forEach(cls => (standings[cls].rows || []).forEach(r => {
      const g = groups.get(r.corps) || [];
      g.push({ ...r, class: cls });
      groups.set(r.corps, g);
    }));
    const picked = [...groups.values()].map(g => g.length === 1 ? g[0]
      : g.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")
        || (b.score ?? -Infinity) - (a.score ?? -Infinity))[0]);
    const rows = stitchSeasonHistory(standings, picked)
      .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || a.corps.localeCompare(b.corps))
      .map((r, i) => ({ ...r, rank: i + 1 }));
    const movers = rows.filter(r => Number.isFinite(r.delta))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.rank - b.rank).slice(0, 3);
    const battles = rows.slice(1).map((r, i) => {
      const prev = rows[i];
      return { a: prev.corps, b: r.corps, ra: prev.rank, rb: r.rank,
        sa: prev.score, sb: r.score, gap: +Math.abs(prev.score - r.score).toFixed(3) };
    }).sort((a, b) => a.gap - b.gap || a.ra - b.ra);
    return { rows, movers, battles };
  }

  /* ============ multiselect dropdown ============ */
  // Document-level listeners: outside click / Escape close any open panel.
  function closeMsels() {
    document.querySelectorAll(".msel.open").forEach(ms => {
      ms.classList.remove("open");
      const b = ms.querySelector(".msel-btn");
      if (b) b.setAttribute("aria-expanded", "false");
    });
  }
  document.addEventListener("click", e => {
    document.querySelectorAll(".msel.open").forEach(ms => {
      if (!ms.contains(e.target)) {
        ms.classList.remove("open");
        const b = ms.querySelector(".msel-btn");
        if (b) b.setAttribute("aria-expanded", "false");
      }
    });
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeMsels(); });

  function multiSelect(mount, cfg) {
    // cfg: {label, options:[{value,label,hint?}], selected:Set<string>, onChange, searchable?}
    mount.classList.add("msel");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ctrl msel-btn";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    const panel = document.createElement("div");
    panel.className = "msel-panel";
    panel.setAttribute("role", "listbox");
    let q = "";

    function summary() {
      // a view can name well-known selections ("Top 12"); null falls through
      if (cfg.summary) {
        const s = cfg.summary();
        if (s != null) return s;
      }
      const n = cfg.selected.size;
      if (!n) return cfg.label;
      const lbls = [...cfg.selected].map(v =>
        (cfg.options.find(o => String(o.value) === String(v)) ||
          { label: cfg.labelFor ? cfg.labelFor(v) : v }).label);
      return n <= 2 ? lbls.join(", ") : `${lbls[0]}, ${lbls[1]} +${n - 2}`;
    }
    function renderBtn() {
      btn.innerHTML = `<span class="msel-sum">${esc(summary())}</span><span class="msel-caret">▾</span>`;
    }
    function renderPanel() {
      panel.innerHTML = "";
      if (cfg.bulk) {
        const bar = document.createElement("div");
        bar.className = "msel-bulk";
        const mk = (txt, fn) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "msel-bulk-btn";
          b.textContent = txt;
          b.onclick = e => {
            e.stopPropagation();
            fn();
            renderBtn();
            renderPanel();
            cfg.onChange([...cfg.selected]);
          };
          return b;
        };
        if (cfg.bulkAll !== false) bar.appendChild(mk("Select all", () => cfg.options.forEach(o => cfg.selected.add(String(o.value)))));
        (cfg.presets || []).forEach(p => bar.appendChild(mk(p.label, () => {
          cfg.selected.clear();
          p.values().forEach(v => cfg.selected.add(String(v)));
        })));
        bar.appendChild(mk("None", () => cfg.selected.clear()));
        panel.appendChild(bar);
      }
      if (cfg.searchable) {
        const inp = document.createElement("input");
        inp.className = "ctrl msel-search";
        inp.placeholder = "Search…";
        inp.value = q;
        inp.oninput = () => { q = inp.value.toLowerCase(); renderList(); };
        inp.onclick = e => e.stopPropagation();
        panel.appendChild(inp);
        // don't auto-focus on touch devices — focusing pops the keyboard
        if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => inp.focus(), 0);
      }
      const list = document.createElement("div");
      list.className = "msel-list";
      panel.appendChild(list);

      function renderList() {
        list.innerHTML = "";
        const opts = cfg.options.filter(o => !q || o.label.toLowerCase().includes(q) || (cfg.searchHint && (o.hint || "").toLowerCase().includes(q)));
        if (!opts.length) list.innerHTML = "<div class='empty' style='padding:10px'>No matches</div>";
        opts.forEach(o => {
          const row = document.createElement("label");
          row.className = `msel-opt${o.exclusive ? " exclusive" : ""}`;
          const cb = document.createElement("input");
          cb.type = o.exclusive ? "radio" : "checkbox";
          if (o.exclusive) cb.name = `${mount.id || "msel"}-exclusive`;
          cb.checked = cfg.selected.has(String(o.value));
          cb.onchange = () => {
            const k = String(o.value);
            if (cfg.single) {
              cfg.selected.clear();
              cfg.selected.add(k);
              closeMsels();
            } else {
              cb.checked ? cfg.selected.add(k) : cfg.selected.delete(k);
            }
            renderBtn();
            cfg.onChange([...cfg.selected]);
          };
          row.appendChild(cb);
          const sp = document.createElement("span");
          sp.textContent = o.label;
          row.appendChild(sp);
          if (o.hint) {
            const ht = document.createElement("span");
            ht.className = "hint";
            ht.textContent = o.hint;
            row.appendChild(ht);
          }
          row.onclick = e => e.stopPropagation();
          list.appendChild(row);
        });
      }
      renderList();
    }
    btn.onclick = e => {
      e.stopPropagation();
      const open = mount.classList.contains("open");
      closeMsels();
      if (!open) {
        mount.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
        q = "";
        renderPanel();
      }
    };
    renderBtn();
    mount.append(btn, panel);
    return {
      refresh: renderBtn,
      setOptions: opts => {
        cfg.options = opts;
        renderBtn();
        if (mount.classList.contains("open")) renderPanel();
      },
    };
  }

  /* ===== "Following" strip — the starred corps, pinned atop the Scoreboard.
     Compact by design: one row per favorite with the facts a fan checks first
     (rank, latest score and movement, LIVE state, next show when one is
     verified). Never duplicates the standings table below it. */
  const ord = n => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const followSeen = {
    read() { try { return JSON.parse(localStorage.getItem("cad-follow-seen") || "{}") || {}; } catch (e) { return {}; } },
    write(m) { try { localStorage.setItem("cad-follow-seen", JSON.stringify(m)); } catch (e) {} },
  };
  async function renderFollowStrip(mount, rk) {
    if (!mount) return;
    const favs = FAVS.list();
    if (!favs.length) {
      // onboarding was skipped — one quiet, dismissible pointer, never a big card
      let dismissed = true;
      try { dismissed = !!localStorage.getItem("cad-follow-hint") || localStorage.getItem("cad-onboard") !== "1"; } catch (e) {}
      mount.innerHTML = dismissed ? "" : `
        <div class="folhint">★ Star a corps to pin it here —
          <button type="button" class="linklike" id="folPick">choose favorites</button>
          <button type="button" class="folhint-x" aria-label="Dismiss">×</button></div>`;
      const pick = mount.querySelector("#folPick");
      if (pick) pick.onclick = () => CadOnboard.open(true);
      const x = mount.querySelector(".folhint-x");
      if (x) x.onclick = () => { try { localStorage.setItem("cad-follow-hint", "1"); } catch (e) {} mount.innerHTML = ""; };
      return;
    }
    // latest row per favorite across every class (a corps that moved between
    // classes keeps its most recent result)
    const rows = new Map();
    for (const [cls, block] of Object.entries(rk.standings || {})) {
      for (const r of block.rows || []) {
        if (!favs.includes(r.corps)) continue;
        const prev = rows.get(r.corps);
        if (!prev || (r.date || "") > (prev.date || "")) rows.set(r.corps, { ...r, cls });
      }
    }
    // next verified appearance, when the upcoming feed has one (off-season:
    // usually nothing — the line simply doesn't render; never fabricated)
    let nexts = new Map();
    try {
      const up = await data("upcoming.json");
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
      for (const name of favs) {
        const ev = (up || []).find(e => (e.date || "") >= today && !e.kind
          && ((e.lineup || []).includes(name) || e.corps === name));
        if (ev) nexts.set(name, ev);
      }
    } catch (e) {}
    const seen = followSeen.read();
    let seeded = false;
    const cards = favs.map(name => {
      const r = rows.get(name);
      if (!r) {
        return `<a class="fol-card" href="#/corps/${slugOf(name)}">${corpsLogo(name, 30)}
          <span class="fol-main"><b>${esc(name)}</b>
          <span class="fol-sub">No ${esc(String(rk.season))} scores yet</span></span></a>`;
      }
      const cur = `${r.date}|${r.score}`;
      let isNew = false;
      if (seen[name] == null) { seen[name] = cur; seeded = true; }        // first sight: seed silently
      else if (seen[name] !== cur) isNew = true;
      const live = LIVE.corpsLive(r.corps);
      const nx = nexts.get(name);
      const rankBit = r.rank ? `${ord(r.rank)} · ${esc(r.cls.replace(" Class", ""))}` : esc(r.cls);
      return `<a class="fol-card" href="#/corps/${slugOf(name)}" data-fol="${esc(name)}" data-cur="${esc(cur)}">
        ${corpsLogo(name, 30)}
        <span class="fol-main">
          <span class="fol-top"><b>${esc(name)}</b>${live ? " " + LIVE_BADGE : ""}${isNew ? ' <span class="fol-new">New score</span>' : ""}<span class="fol-rank">${rankBit}</span></span>
          <span class="fol-sub">${score3(r.score)}${r.delta != null ? " " + deltaHtml(r.delta) : ""} · ${esc(fmtDate(r.date))} · ${esc(r.event || "")}</span>
          ${nx ? `<span class="fol-sub fol-next">Next · ${esc(fmtDate(nx.date))} — ${esc(nx.name || "")}</span>` : ""}
        </span></a>`;
    });
    if (seeded) followSeen.write(seen);
    mount.innerHTML = `<div class="folwrap"><div class="folhead">Following</div>
      <div class="folgrid">${cards.join("")}</div></div>`;
    mount.querySelectorAll("[data-fol]").forEach(a => a.addEventListener("click", () => {
      const m = followSeen.read();
      m[a.dataset.fol] = a.dataset.cur;
      followSeen.write(m);
    }));
  }

  const daysSinceLastScore = rk => window.CadSeasonUtils.daysSinceLastScore(rk, Date.now());

  // The date key follows the fan's calendar, not the UTC publication date.
  let archiveIndex;
  async function dailyHistory(today=new Date()) {
    if(!archiveIndex)archiveIndex=fetch("onthisday.json").then(r=>{
      if(!r.ok)throw Error("History unavailable");
      return r.json();
    }).catch(e=>{archiveIndex=null;throw e;});
    const index=await archiveIndex;
    const key=[today.getMonth()+1,today.getDate()].map(n=>String(n).padStart(2,"0")).join("-");
    const day=Math.floor(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())/86400000);
    const keys=Object.keys(index).filter(k=>index[k]?.length).sort();
    if(!keys.length)return null;
    const month=keys.filter(k=>k.slice(0,2)===key.slice(0,2));
    const pool=month.length?month:keys;
    const date=index[key]?.length?key:pool[day%pool.length];
    const rows=index[date], fact=rows[day%rows.length];
    return {...fact,date:fact.y+"-"+date,label:date===key?"On this day":month.length?"This month in history":"From the archives"};
  }
  async function dailyFact(host){
    if(!host||window.CadConfig?.PREVIEW)return;
    const fact=await dailyHistory().catch(()=>null);
    if(!fact||!host.isConnected)return;
    host.hidden=false;
    host.innerHTML=`<h2>Daily fun fact</h2><p>On ${fmtDateY(fact.date)}, <b>${esc(fact.c)}</b> scored ${Number(fact.s).toFixed(3)} at ${esc(fact.e)}.</p>
    <a href="#/events?y=${fact.y}">See ${fact.y} shows →</a>`;
  }

  async function renderOffseasonHome(mount, rk) {
    if (!mount) return;
    if (daysSinceLastScore(rk) <= 7) { mount.innerHTML = ""; return; }
    const etNow = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    let next = null;
    try {
      const up = await data("upcoming.json");
      next = (up || []).filter(e => !e.kind && (e.date || "") >= etNow)
        .sort((a, b) => (a.date || "").localeCompare(b.date || ""))[0] || null;
    } catch (e) {}
    if (!next) { mount.innerHTML = ""; return; }
    const days = Math.max(0, Math.ceil((new Date(next.date + "T12:00:00") - Date.now()) / 86400000));
    const nextLine = `Next season starts <b>${esc(fmtDateY(next.date))}</b> — ${esc(next.name || "")}${days ? ` · in ${days} day${days === 1 ? "" : "s"}` : " · today"}`;
    mount.innerHTML = `
      <div class="card offszn">
        <p class="offnext">${nextLine}</p>
      </div>`;
  }

  /* ===== season picker — the year in the Scoreboard heading IS the control.
     A grid of years beats a 53-item dropdown: every season is one tap, and
     the reader can see the whole span of the archive at once. */
  const CHEVRON_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  // the tappable, gold-underlined season control — reused verbatim by the
  // Scoreboard heading and the Shows heading so both switch years the same way
  function yearPickerHtml(year) {
    return `<span class="yearwrap" id="yearWrap">`
      + `<button type="button" class="yearpick" aria-haspopup="listbox" aria-expanded="false" title="Change season">${esc(String(year))}${CHEVRON_SVG}</button>`
      + `<div class="yearpanel" role="listbox" aria-label="Season" hidden></div>`
      + `</span>`;
  }
  function yearHeaderHtml(year) {
    return `<h1 class="page">${yearPickerHtml(year)} Scoreboard</h1>`;
  }
  function wireYearPicker(years, value, onPick) {
    const wrap = document.getElementById("yearWrap");
    if (!wrap) return;
    const btn = wrap.querySelector(".yearpick");
    const panel = wrap.querySelector(".yearpanel");
    let open = false, built = false;
    const onDown = e => {
      // a route change can swap the whole view out from under an open panel;
      // drop the listener rather than acting on a detached node
      if (!wrap.isConnected) { document.removeEventListener("pointerdown", onDown, true); return; }
      if (!wrap.contains(e.target)) setOpen(false);
    };
    function setOpen(v) {
      // built on first open: the heading keeps a clean text content, and the
      // common case (never touching the picker) never builds 53 buttons
      if (v && !built) {
        // tabindex="-1": the grid is walked with arrows (below), so 53 seasons
        // never become 53 tab stops between the heading and the board
        panel.innerHTML = years.map(y =>
          `<button type="button" role="option" tabindex="-1" class="yearopt${y === value ? " on" : ""}" data-y="${y}" aria-selected="${y === value}">${y}</button>`).join("");
        built = true;
      }
      open = v;
      panel.hidden = !v;
      wrap.classList.toggle("open", v);
      btn.setAttribute("aria-expanded", v ? "true" : "false");
      if (!v) { document.removeEventListener("pointerdown", onDown, true); return; }
      document.addEventListener("pointerdown", onDown, true);
      const cur = panel.querySelector(".yearopt.on") || panel.firstElementChild;
      if (cur) {
        // scroll the panel itself — never the page out from under the reader
        panel.scrollTop = Math.max(0, cur.offsetTop - panel.clientHeight / 2 + cur.offsetHeight / 2);
        cur.focus({ preventScroll: true });
      }
    }
    btn.onclick = () => setOpen(!open);
    panel.onclick = e => {
      const opt = e.target.closest("[data-y]");
      if (!opt) return;
      setOpen(false);
      btn.focus();
      onPick(+opt.dataset.y);
    };
    wrap.addEventListener("keydown", e => {
      if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); btn.focus(); return; }
      if (!open) return;
      // Tab closes and hands focus back to the trigger, so the panel can never
      // trap keyboard users or linger open behind them
      if (e.key === "Tab") { e.preventDefault(); setOpen(false); btn.focus(); return; }
      // arrow/Home/End walk the grid — 53 seasons is far too many to Tab through
      const nav = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0, Home: 0, End: 0 };
      if (!(e.key in nav)) return;
      const opts = [...panel.querySelectorAll(".yearopt")];
      const i = opts.indexOf(document.activeElement);
      if (i < 0) return;
      const cols = getComputedStyle(panel).gridTemplateColumns.split(/\s+/).filter(Boolean).length || 4;
      let n = e.key === "Home" ? 0
        : e.key === "End" ? opts.length - 1
        : e.key === "ArrowDown" ? i + cols
        : e.key === "ArrowUp" ? i - cols
        : i + nav[e.key];
      if (n < 0 || n >= opts.length || n === i) return;
      e.preventDefault();
      const el = opts[n];
      el.focus({ preventScroll: true });
      if (el.offsetTop < panel.scrollTop) panel.scrollTop = el.offsetTop - 8;
      else if (el.offsetTop + el.offsetHeight > panel.scrollTop + panel.clientHeight)
        panel.scrollTop = el.offsetTop + el.offsetHeight - panel.clientHeight + 8;
    });
  }

  /* A season's own archive occasionally holds one stray event months away
     from the tour — 2007's World Class block, for instance, includes an
     indoor mini-corps contest in March, 91 days before the first real show.
     Plotted literally, that lone point stretches the axis across an empty
     quarter of the year and squashes the actual season into a corner.

     So squeeze any stretch of EMPTY calendar wider than TREND_MAX_GAP down
     to that width, mapping dates through a piecewise-linear scale. Every
     point still appears, in date order, and tick labels stay truthful
     because the chart formats them back through the inverse. Returns null
     when nothing needs squeezing, which is the normal case. */
  const TREND_MAX_GAP = 12;   // days of empty axis worth showing at most
  function compressTrendGaps(series, maxGap) {
    const gapMax = maxGap || TREND_MAX_GAP;
    const xs = [...new Set(series.flatMap(s => s.points.map(p => p.x)))].sort((a, b) => a - b);
    if (xs.length < 2) return null;
    const segs = [];
    let v = xs[0], squeezed = false;
    for (let i = 1; i < xs.length; i++) {
      const x0 = xs[i - 1], x1 = xs[i], gap = x1 - x0;
      const w = gap > gapMax ? gapMax : gap;
      if (gap > gapMax) squeezed = true;
      segs.push({ x0, x1, v0: v, v1: v + w });
      v += w;
    }
    if (!squeezed) return null;
    const first = segs[0], last = segs[segs.length - 1];
    const fwd = x => {
      if (x <= first.x0) return first.v0 + (x - first.x0);
      for (const s of segs) if (x <= s.x1) return s.v0 + (x - s.x0) / (s.x1 - s.x0) * (s.v1 - s.v0);
      return last.v1 + (x - last.x1);
    };
    const back = t => {
      if (t <= first.v0) return first.x0 + (t - first.v0);
      for (const s of segs) if (t <= s.v1) return s.x0 + (t - s.v0) / (s.v1 - s.v0) * (s.x1 - s.x0);
      return last.x1 + (t - last.v1);
    };
    return {
      series: series.map(s => ({ ...s, points: s.points.map(p => ({ ...p, x: fwd(p.x) })) })),
      fwd,
      xFmt: t => dayLabel(back(t)),
    };
  }

  /* ============ RANKINGS (home) ============ */
  // archived boards are pure functions of a season file, and the class filter
  // re-renders the view — memoise so toggling a class on 1972 (211 events,
  // 322 corps) doesn't rebuild the whole season each time
  const archiveBoards = new Map();
  const archiveClassPick = new Map();   // year -> classes picked, this visit only
  async function viewRankings(qs, stale) {
    setNav("rankings");
    const meta = await data("meta.json");
    if (stale()) return;
    const years = (meta.seasons || []).map(s => s.year).filter(y => Number.isFinite(y)).sort((a, b) => b - a);
    const latest = years[0] || new Date().getUTCFullYear();
    const asked = +parseHashQuery(qs).y;
    const choices=CadBoard.selectable(years);
    const year = choices.includes(asked) ? asked : latest;
    // only the newest season is "live" — past seasons are settled history, so
    // they skip the live-tracking, Following and off-season modules entirely
    const isCurrent = year === latest;
    const header = yearHeaderHtml(year) + (isCurrent && !window.CadConfig?.PREVIEW ? `
      <details id="scoreFreshness">
        <summary>Score updates</summary>
        <div><span></span><button type="button" class="tab" id="checkScores">Check now</button></div>
        <small role="status"></small>
      </details>` : "");
    const pickYear = () => {
      paintUpdated();
      wireYearPicker(choices, year, y => {
        location.hash = y === latest ? "#/" : `#/?y=${y}`;
      });
    };

    const prev=years.find(y=>y<year);
    const opening=count=>CadBoard.opening(year,count,prev,"#/?y="+prev);
    if(!years.includes(year)){
      app.innerHTML=header+opening(0);pickYear();
      const schedule=await data("upcoming.json").catch(()=>[]);
      if(!stale()&&schedule.some(e=>Number(e.date?.slice(0,4))===year))
        app.insertAdjacentHTML("beforeend",`<a class="nextSchedule" href="#/events?y=${year}">See the ${year} schedule →</a>`);
      return;
    }
    let rk;
    try {
      // the current season reads the pipeline's own rankings.json; past
      // seasons are rebuilt from their events file with the identical
      // algorithm (see CadSeasonUtils.rankingsFromEvents)
      if (isCurrent) {
        rk = await data("rankings.json");
        if(+rk.season!==year)rk=window.CadSeasonUtils.rankingsFromEvents(await data(`seasons/${year}.json`),{season:year});
      }
      else {
        if (!archiveBoards.has(year)) {
          archiveBoards.set(year,
            window.CadSeasonUtils.rankingsFromEvents(await data(`seasons/${year}.json`), { season: year }));
        }
        rk = archiveBoards.get(year);
      }
    } catch (e) {
      if (stale()) return;
      app.innerHTML = header
        + `<div class="card"><div class="empty">Couldn't load the ${esc(String(year))} season right now.<br>Pick another season above, or try again in a minute.</div></div>`;
      pickYear();
      return;
    }
    if (stale()) return;
    if (isCurrent) { await LIVE.refresh().catch(() => {}); if (stale()) return; }
    // an archived board keeps every class in `standings` so season-stitching
    // sees a corps' whole year, but only offers the rankable ones as boards
    const classes = sortClasses((rk.listClasses || Object.keys(rk.standings || {})).slice());
    const scored=Object.values(rk.standings||{}).reduce((n,g)=>n+g.rows.filter(r=>Number.isFinite(r.score)).length,0);
    if(isCurrent&&!scored){app.innerHTML=header+opening(0);pickYear();return;}
    if (!classes.length) {
      app.innerHTML = header + `<div class="card"><div class="empty">${isCurrent
        ? `No scores yet for ${esc(String(year))} — check back after the first show.`
        : `No scores on file for ${esc(String(year))}.`}</div></div>`;
      pickYear();
      return;
    }
    const defaults = classes.includes("World Class") ? ["World Class"] : [classes[0]];
    // The current season's class choice is remembered on the device. An
    // archived season's is remembered only for this visit: its class names
    // ("Class B", "All-Girl") are meaningless to the live board and must
    // never overwrite the saved preference — but the choice still has to
    // survive the re-render the picker triggers, hence the in-memory map.
    let saved = [];
    try {
      const src = isCurrent
        ? JSON.parse(localStorage.getItem("dt-classes") || "[]")
        : archiveClassPick.get(year);
      if (Array.isArray(src)) saved = src.filter(c => classes.includes(c));
    } catch (e) {}
    let selected = sortClasses([...(saved.length ? new Set(saved) : new Set(defaults.length ? defaults : [classes[0]]))]);
    const savedExclusive = selected.find(c => !COMBINABLE_SCORE_CLASSES.has(c));
    if (savedExclusive) selected = [savedExclusive];
    const selectedSet = new Set(selected);
    app.innerHTML = h`
      ${header}
      ${isCurrent ? opening(scored) : ""}
      <div class="filters"><div id="clsSel"></div></div>
      <div class="rk-grid">
        <div class="card rk-trend">
          <h2 id="trendTitle">Season Progression <span class="sub" id="trendSub">score by date · top 12</span></h2>
          <div class="filters" style="margin:2px 0 8px"><div id="trendCorpsSel"></div><button class="tab" id="trendReset" hidden>Top 12</button><button class="tab" id="trendShare" title="Share this progression as an image">${SHARE_SVG} Share</button></div>
          <div class="chartwrap" id="trendChart"></div>

        </div>
        ${isCurrent ? '<div id="followMount"></div>' : ""}
        <div class="card rk-stand">
          <h2 id="standTitle"></h2>
          <div id="standings"></div>
        </div>
        <div class="card rk-move" id="moveCard"></div>
        <div class="card rk-battle" id="battleCard"></div>
        <aside id="dailyFact" class="card" hidden></aside>
      </div>
      ${isCurrent ? '<div id="offSznMount"></div>' : ""}`;

    pickYear();
    dailyFact(document.getElementById("dailyFact"));
    if (isCurrent) {
      renderFollowStrip(document.getElementById("followMount"), rk); // async, never blocks the board
      renderOffseasonHome(document.getElementById("offSznMount"), rk);
    }

    const previousSelection = new Set(selected);
    multiSelect(document.getElementById("clsSel"), {
      label: "Class",
      options: classes.map(c => ({ value: c, label: c, hint: `${rk.standings[c].rows.length} corps`,
        exclusive: !COMBINABLE_SCORE_CLASSES.has(c) })),
      selected: selectedSet,
      summary: () => selectedSet.has("World Class") && selectedSet.has("Open Class")
        ? "World + Open Class" : null,
      onChange: values => {
        const added = values.find(c => !previousSelection.has(c));
        if (added && !COMBINABLE_SCORE_CLASSES.has(added)) {
          selectedSet.clear();
          selectedSet.add(added);
        } else if (added) {
          [...selectedSet].filter(c => !COMBINABLE_SCORE_CLASSES.has(c)).forEach(c => selectedSet.delete(c));
        }
        if (!selectedSet.size) previousSelection.forEach(c => selectedSet.add(c));
        const picked = sortClasses([...selectedSet]);
        if (isCurrent) localStorage.setItem("dt-classes", JSON.stringify(picked));
        else archiveClassPick.set(year, picked);   // this visit only
        viewRankings(qs, stale);   // re-render, staying on the season being viewed
      },
    });

    selected = sortClasses([...selectedSet]);
    const block = combinedStandings(rk.standings, selected);
    const classLabel = selected.length > 1 ? "World + Open Class" : selected[0];
    const showClassTags = selected.length > 1;

    // progression chart: top 12 pre-selected — open the picker to tweak
    const top12 = block.rows.slice(0, 12).map(r => r.corps);
    const trendPick = new Set(top12);
    const isDefaultPick = () => trendPick.size === top12.length && top12.every(c => trendPick.has(c));
    function drawTrend() {
      const el = document.getElementById("trendChart");
      if (!el) return;
      const rows = block.rows.filter(r => trendPick.has(r.corps));
      document.getElementById("trendSub").textContent =
        isDefaultPick() ? "score by date · top 12" : `score by date · ${rows.length} selected`;
      document.getElementById("trendReset").hidden = isDefaultPick();
      const raw = rows.map(r => ({ name: r.corps, color: corpsColor(r.corps),
        points: r.trend.map(t => ({ x: dayOfSeason(t[0]), y: t[1] })) }));
      const squeeze = compressTrendGaps(raw);
      lineChart(el, {
        linearX: true,
        series: squeeze ? squeeze.series : raw,
        height: 340, xFmt: squeeze ? squeeze.xFmt : dayLabel, yFmt: v => v.toFixed(1),
      });
    }
    const msTrend = multiSelect(document.getElementById("trendCorpsSel"), {
      label: "Pick corps to chart…", searchable: block.rows.length > 12,
      summary: () => isDefaultPick() ? "Top 12" : null,
      bulk: true, bulkAll: false,
      presets: [{ label: "Top 12", values: () => top12 }],
      options: block.rows.map(r => ({ value: r.corps, label: r.corps, hint: `#${r.rank}` })),
      selected: trendPick,
      onChange: drawTrend,
    });
    document.getElementById("trendReset").onclick = () => {
      trendPick.clear();
      top12.forEach(c => trendPick.add(c));
      msTrend.refresh();
      drawTrend();
    };
    const trendShareBtn = document.getElementById("trendShare");
    if (trendShareBtn) trendShareBtn.onclick = () => {
      if (!window.CadWrapped || !window.CadWrapped.standingsCard) return;
      // share exactly what's charted right now (the selected corps, in rank order)
      const picked = block.rows.filter(r => trendPick.has(r.corps));
      const src = picked.length ? picked : block.rows;
      // same axis squeeze as the on-screen chart, so a shared card of a
      // season with a stray off-tour date isn't crammed into a corner either
      const squeeze = compressTrendGaps(src.map(r => ({
        points: (r.trend || []).filter(t => t[1] != null).map(t => ({ x: dayOfSeason(t[0]), y: t[1] })) })));
      const mapX = squeeze ? squeeze.fwd : (x => x);
      const rows = src.map(r => ({
        corps: r.corps, color: corpsColor(r.corps), rank: r.rank, last: r.score,
        trend: (r.trend || []).filter(t => t[1] != null).map(t => [mapX(dayOfSeason(t[0])), t[1]]),
      }));
      window.CadWrapped.standingsCard({ year: rk.season, cls: classLabel, rows });
    };
    drawTrend();

    const seasonOver = daysSinceLastScore(rk) > 7;

    function renderStandings() {
      // keep true ranking order — favorites are starred/highlighted in place,
      // not pulled to the top
      const sorted = block.rows.slice().sort((a, b) => a.rank - b.rank);
      // "final scores" implied a championship result, but this board ranks each
      // corps' LAST score — and a handful of archived seasons end with corps at
      // different late-season shows, so the top row isn't always the champion
      document.getElementById("standTitle").innerHTML =
        `${esc(classLabel)} Standings <span class="sub">${seasonOver
          ? `each corps' last score of the ${rk.season} season · your favorites are starred`
          : "each corps' most recent score · your favorites are starred"}</span>`;
      document.getElementById("standings").innerHTML = `
        <div class="tscroll"><table class="t standings"><thead><tr><th>#</th><th>Corps · last event</th><th class="num">Score</th><th class="num col-high">3-show avg</th><th class="num col-high">Season high</th><th class="num">vs prev</th><th class="col-trend">Trend</th></tr></thead><tbody>
        ${sorted.map(r => h`<tr${FAVS.has(r.corps) ? ' class="favrow"' : ""}>
          <td class="rank">${r.rank}</td>
          <td><span class="corpscell">${corpsLogo(r.corps, 26)}<span class="corpscell-body"><span class="corpscell-name">${corpsLink(r.corps)}${isCurrent && LIVE.corpsLive(r.corps) ? LIVE_BADGE : ""}${showClassTags ? `<span class="classbadge ${r.class === "Open Class" ? "open" : "world"}" title="${esc(r.class)}">${r.class === "Open Class" ? "Open" : "World"}</span>` : ""}</span><div class="lastev">${esc(fmtDateY(r.date))} · ${esc(r.event)}</div></span></span></td>
          <td class="num score">${score3(r.score)}</td>
          <td class="num col-high" data-tip="${r.trend.length === 1 ? "Their only scored show this season"
            : `Average of the last ${Math.min(3, r.trend.length)} shows — smooths out one judging panel`}">${score3(r.trend.slice(-3).reduce((a, t) => a + t[1], 0) / Math.min(3, r.trend.length))}</td>
          <td class="num col-high" data-tip="${esc(`${score3(r.high)} — ${r.high_event || ""} · ${fmtDateY(r.high_date) || ""}`)}">${score3(r.high)}</td>
          <td class="num">${deltaHtml(r.delta)}</td>
          <td class="col-trend"><span class="sparkcell" data-trend="${r.trend.map(t => t[1]).join(",")}"></span></td>
        </tr>`).join("")}</tbody></table></div>`;
      document.querySelectorAll(".sparkcell").forEach(elm => {
        sparkline(elm, elm.dataset.trend.split(",").map(Number).filter(n => !isNaN(n)), "#97a2b3");
      });
      collapseRows(document.querySelector("#standings tbody"), 5, "corps");
    }
    renderStandings();

    const jump = block.movers && block.movers[0];
    document.getElementById("moveCard").innerHTML = jump ? h`
      <h2>Biggest Move <span class="sub">${seasonOver ? `final two shows of ${rk.season}` : "latest show vs previous"}</span></h2>
      <div style="font-size:20px;font-weight:650">${corpsLink(jump.corps)}</div>
      <div style="color:var(--text-secondary)">${score3(jump.prev_score)} → <b>${score3(jump.score)}</b> ${deltaHtml(jump.delta)}</div>
      ${block.movers.slice(1).map(m => `<div style="font-size:13px;margin-top:6px">${corpsLink(m.corps)} ${deltaHtml(m.delta)}</div>`).join("")}
      <div style="margin-top:10px;font-size:13px"><a href="#/corps/${slugOf(jump.corps)}">Their full season →</a></div>`
      : "<h2>Biggest Move</h2><div class='empty'>Needs two shows.</div>";

    const b = block.battles && block.battles[0];
    document.getElementById("battleCard").innerHTML = b ? h`
      <h2>Closest Battle <span class="sub">${seasonOver ? `closest finish of ${rk.season}` : "smallest gap in standings"}</span></h2>
      <table class="t">
        <tr><td class="rank">${b.ra}</td><td>${corpsLink(b.a)}</td><td class="num score">${score3(b.sa)}</td></tr>
        <tr><td class="rank">${b.rb}</td><td>${corpsLink(b.b)}</td><td class="num score">${score3(b.sb)}</td></tr>
      </table>
      <div style="margin-top:8px;font-size:13px;color:var(--text-secondary)">Gap: <b style="color:var(--bad)">${b.gap.toFixed(3)}</b></div>
      <div style="margin-top:8px;font-size:13px"><a href="#/compare?c=${slugOf(b.a)},${slugOf(b.b)}&y=${rk.season}">Compare head-to-head →</a></div>`
      : "<h2>Closest Battle</h2><div class='empty'>Needs two corps within striking distance.</div>";
  }

  /* ============ WGI ============
     WGI is a second circuit, not a second class: it runs Jan-May (DCI runs
     Jun-Aug), splits into three divisions — Color Guard, Percussion, Winds —
     and each division has its own classes. Its data lives under data/wgi/,
     built separately so DCI's own output is untouched.

     Coverage is honest about itself: 2024+ comes from WGI's API and carries
     every show; 1980-2023 comes from their historical pages and is the World
     Championship finals only, which the year is labelled with. */
  /* The wordmark is the circuit picker. It reads as what you're looking at —
     "Cadence - DCI", "Cadence - WGI", "Cadence - WGI Percussion" — and opens a menu of
     every mode. WGI itself is selectable (all three activities together), as
     well as each activity on its own. */
  const WGI_DIVS = ["Color Guard", "Percussion", "Winds"];
  const MODES = [
    { group: "Drum Corps", items: [
      { id: "dci", label: "DCI", desc: window.CadConfig?.PREVIEW ? "Sample scores and tour replay" : "Live scores & history back to 1972",
        hash: "#/", mark: "DCI", suffix: " - DCI" },
    ] },
    { group: "WGI · Sport of the Arts", items: [
      { id: "wgi", label: "WGI", desc: "Start with Color Guard", hash: "#/wgi",
        mark: "WGI", wgi: true, suffix: " - WGI" },
      ...WGI_DIVS.map(d => ({
        id: "wgi:" + d, label: d, hash: `#/wgi?d=${encodeURIComponent(d)}`,
        mark: d.split(" ").map(w => w[0]).join(""), sub: true, suffix: " - WGI " + d,
      })),
    ] },
    { group: "Marching Band", items: [
      { id: "boa", label: "BOA", desc: "Finals, bands and 2027 schedule",
        hash: "#/boa", mark: "BOA", suffix: " - BOA" },
    ] },
  ];
  const ALL_MODES = MODES.flatMap(g => g.items);

  // which mode the current URL is in
  function currentMode() {
    if(location.hash.startsWith("#/community"))return ALL_MODES.find(m=>m.id===sessionStorage.getItem("cad-last-circuit"))||ALL_MODES[0];
    if (/^#\/boa\b/.test(location.hash)) return ALL_MODES.find(m => m.id === "boa");
    if (!/^#\/wgi\b/.test(location.hash)) return ALL_MODES[0];
    const d = new URLSearchParams((location.hash.split("?")[1] || "")).get("d");
    return ALL_MODES.find(m => m.id === "wgi:" + d) || ALL_MODES.find(m => m.id === "wgi");
  }

  function paintBrandMode() {
    const m = currentMode();
    const el = document.getElementById("brandMode");
    if(!location.hash.startsWith("#/community"))sessionStorage.setItem("cad-last-circuit",m.id);
    const suffix = location.hash.startsWith("#/community") ? " - Community" : m.suffix;
    if (el) el.textContent = suffix;
    document.title = "Cadence" + suffix;

    const wrap = document.getElementById("brandWrap");
    if (wrap) wrap.dataset.mode = m.id;
  }

  function buildModeMenu() {
    const here = currentMode().id;
    return MODES.map(g => `<div class="modegroup">${esc(g.group)}</div>` +
      (g.items.some(i => i.sub)
        ? g.items.filter(i => !i.sub).map(i => modeItemHtml(i, here)).join("") +
          `<div class="modesub">${g.items.filter(i => i.sub).map(i => modeItemHtml(i, here)).join("")}</div>`
        : g.items.map(i => modeItemHtml(i, here)).join(""))).join("") +
      '<a class="modeitem" href="#/settings" role="menuitem"><span class="mi-mark" aria-hidden="true">⚙</span><span class="mi-txt">Settings<small>Appearance, favorites and alerts</small></span></a>';
  }
  function modeItemHtml(m, here) {
    return `<a class="modeitem ${m.id === here ? "on" : ""}" href="${m.hash}" role="menuitem" data-mode="${esc(m.id)}">
      <span class="mi-mark ${m.wgi ? "wgi" : ""}">${esc(m.mark)}</span>
      <span class="mi-txt">${esc(m.label)}${m.desc ? `<small>${esc(m.desc)}</small>` : ""}</span>
      ${m.id === here ? `<span class="mi-tick" aria-hidden="true">✓</span>` : ""}
    </a>`;
  }

  function wireModeMenu() {
    const wrap = document.getElementById("brandWrap");
    const btn = document.getElementById("brandBtn");
    const menu = document.getElementById("modeMenu");
    if (!wrap || !btn || !menu) return;
    const close = () => {
      wrap.classList.remove("open"); menu.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    };
    btn.addEventListener("click", e => {
      e.preventDefault();
      if (!menu.hidden) return close();
      menu.innerHTML = buildModeMenu();
      menu.hidden = false; wrap.classList.add("open");
      btn.setAttribute("aria-expanded", "true");
    });
    menu.addEventListener("click", e => { if (e.target.closest(".modeitem")) close(); });
    document.addEventListener("click", e => {
      if (!menu.hidden && !wrap.contains(e.target)) close();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && !menu.hidden) { close(); btn.focus(); }
    });
  }

  // The footer credits whoever's scores are actually on screen — crediting
  // DCI.org under a page of WGI results would be plainly wrong.
  const CREDIT = {
    boa: `Independent coverage · <a href="https://marching.musicforall.org/results/">Bands of America / Music for All</a>`,
    "": `Scores from <a href="https://www.dci.org/scores" rel="noopener">DCI.org</a> · Update times vary by show`,
    wgi: `Scores from <a href="https://www.wgi.org/scores/" rel="noopener">WGI</a> · WGI competes January–May`,
  };

  function wgiClassSort(names) {
    const TIER = ["World", "Open", "A"];
    const key = n => [
      TIER.findIndex(t => new RegExp(`\\b${t}\\b`).test(n)) + 1 || 99,
      n.startsWith("Independent") ? 0 : 1, n];
    return [...names].sort((a, b) => {
      const ka = key(a), kb = key(b);
      return ka[0] - kb[0] || ka[1] - kb[1] || ka[2].localeCompare(kb[2]);
    });
  }

  /* Shared setup for every WGI view: resolve the season, the division and the
     class from the URL, with the data loaded once. Returns null when it has
     already painted a failure state, so callers just bail. */
  async function wgiContext(query, stale,board=false) {
    const q = new URLSearchParams(query || "");
    let meta;
    try {
      meta = await data("wgi/meta.json");
    } catch (e) {
      app.innerHTML = `<h1 class="page">WGI</h1>
        <div class="card"><div class="empty">WGI scores aren't available right now.
        <br><span class="kicker">Scores come from <a href="https://www.wgi.org/scores/" target="_blank" rel="noopener">WGI</a> — if this persists the feed may be down.</span></div></div>`;
      return null;
    }
    if (stale()) return null;
    const seasons = (meta.seasons || []);
    if (!seasons.length) {
      app.innerHTML = `<h1 class="page">WGI</h1>
        <div class="card"><div class="empty">No WGI seasons have been published yet.</div></div>`;
      return null;
    }
    const years = seasons.map(s => s.year);
    const supported = q.get("d") ? seasons.filter(s => s.divisions?.includes(q.get("d"))).map(s=>s.year) : years;
    if (supported.length) years.splice(0,years.length,...supported);
    const latest=years[0];
    if(board)years.splice(0,years.length,...CadBoard.selectable(years));
    const year = years.includes(+q.get("y")) ? +q.get("y") : latest;
    const srec = seasons.find(s => s.year === year) || {};

    let season = [];
    if(srec.year)try { season = await data(`wgi/seasons/${year}.json`); } catch (e) {
      if(!stale())app.innerHTML='<p>Couldn’t load WGI scores. Please try again.</p>';
      return null;
    }
    if (stale()) return null;

    // divisions actually present in THIS season (Winds only exists from 2015,
    // and the pre-2024 archive is Color Guard alone)
    const divisions = srec.divisions && srec.divisions.length
      ? srec.divisions
      : [...new Set(season.flatMap(ev => (ev.classes || []).map(c => c.division)))].filter(Boolean);
    if(!srec.year)divisions.push("Color Guard","Percussion","Winds");
    const division = divisions.includes(q.get("d")) ? q.get("d") : divisions[0];

    const classesInDiv = wgiClassSort([...new Set(season.flatMap(ev =>
      (ev.classes || []).filter(c => c.division === division).map(c => c.class)))].filter(Boolean));
    const cls = classesInDiv.includes(q.get("c")) ? q.get("c") : classesInDiv[0];
    return { q, meta, seasons, years, year, srec, season, divisions, division,
             classesInDiv, cls, finalsOnly: !!srec.finals_only };
  }

  // every WGI route carries the active division (and year) so the mode
  // survives a tab tap and a shared link lands where the sender was
  const wgiQS = (c, extra) => `?y=${c.year}&d=${encodeURIComponent(c.division)}${extra || ""}`;

  async function viewWgi(query, stale) {
    setNav("rankings");
    const ctx = await wgiContext(query, stale,true);
    if (!ctx) return;
    const { years, year, season, divisions, division, classesInDiv, cls, finalsOnly } = ctx;

    const link = (d, c, y) => `#/wgi?y=${y ?? year}` +
      `&d=${encodeURIComponent(d ?? division)}` + (c === null ? "" : `&c=${encodeURIComponent(c ?? cls)}`);

    // the division is chosen from the wordmark menu, so the heading names it
    // rather than repeating a strip of tabs under it
    app.innerHTML = `
      <h1 class="page">${yearPickerHtml(year)} WGI ${esc(division)} <span class="kicker" id="wgiCount"></span></h1>
      ${finalsOnly ? `<div class="evdone">${year} is the World Championship recap — WGI doesn't publish the full season this far back.</div>` : ""}
      <div id="wgiBody"></div>`;

    document.getElementById("wgiCount").textContent =
      `· ${divisionLabelCount(season, division)}`;
    wireYearPicker(years, year, y => { location.hash = link(null, null, y); });

    const body = document.getElementById("wgiBody");
    const prev=ctx.seasons.find(s=>s.year<year&&s.divisions?.includes(division))?.year;
    const scored=season.flatMap(e=>e.classes||[]).filter(g=>g.division===division).reduce((n,g)=>n+(g.results||[]).filter(r=>Number.isFinite(r.score)).length,0);
    const opening=year>=new Date().getFullYear()?CadBoard.opening(year,scored,prev,link(null,null,prev)):"";
    if(!scored&&opening){body.innerHTML=opening;return;}
    if (!classesInDiv.length) {
      body.innerHTML = `<div class="card"><div class="empty">No ${esc(division)} results for ${year}.</div></div>`;
      return;
    }

    const history = new Map();
    for (const ev of season) for (const g of ev.classes || []) {
      if (g.division !== division || g.class !== cls) continue;
      for (const r of g.results || []) {
        if (!Number.isFinite(r.score)) continue;
        if (!history.has(r.corps)) history.set(r.corps, []);
        history.get(r.corps).push({corps:r.corps,score:r.score,event:ev.name,date:ev.date,display:ev.date_display});
      }
    }
    for(const list of history.values())list.sort((a,b)=>(a.date||"").localeCompare(b.date||""));
    const unitLink = r => "#/wgi/unit/"+encodeURIComponent(wgiSlug(r.corps))+wgiQS(ctx);
    const board = window.CadBoard;
    body.innerHTML = opening+`<div class="card">
      <div class="wgBar">
        <select id="wgDivisionClass" class="ctrl" aria-label="Competition class" title="${esc(cls)}">${classesInDiv.map(c =>
          `<option data-full="${esc(c)}" value="${esc(link(null,c))}" ${c===cls?"selected":""}>${esc(c.replace("Independent ","Ind. ").replace("Scholastic ","Sch. ").replace("Marching ","M. ").replace("Concert ","C. "))}</option>`).join("")}</select>
        <input class="ctrl" type="search" id="wgFind" placeholder="Find a unit" aria-label="Find a unit">
        <button class="tab" id="wgStars" aria-pressed="false" aria-label="Following only" title="Following only">★</button>
      </div>
      <div id="wgResults"></div></div>${wgiEventsCard(season, division, year, finalsOnly)}`;
    const el=id=>document.getElementById(id);
    el("wgDivisionClass").onchange=e=>{location.hash=e.target.value;};
    let starred=false;
    function draw(){
      const query=el("wgFind").value.toLowerCase().trim();
      const sorted=[...history.values()].map(list=>{
        const best=list.reduce((a,b)=>a.score>b.score?a:b);
        return {...best,values:list.map(r=>r.score)};
      }).sort((a,b)=>b.score-a.score||a.corps.localeCompare(b.corps));
      let rank=0;
      sorted.forEach((r,i)=>{if(!i||sorted[i-1].score!==r.score)rank=i+1;r.rank=rank;});
      const rows=sorted.filter(r=>r.corps.toLowerCase().includes(query)&&(!starred||board.follows(r.corps,division)));
      const label="Highest scores";
      el("wgResults").innerHTML=(!starred&&!query?board.podium(rows,division,label,unitLink):"")+
        (rows.length?`<div class="tscroll"><table class="boardRows"><thead><tr><th>#</th><th>Unit and show</th><th class="traceCol">Season</th><th class="num" title="Highest score across rounds">High</th><th aria-label="Follow"></th></tr></thead>
        <tbody>${rows.map(r=>`<tr><td class="rank">${board.badge(r.rank)}</td>
          <td><div class="teamLine">${board.icon(r.corps,division,true)}<div><a href="${unitLink(r)}"><strong>${esc(r.corps)}</strong></a>
          <time>${esc(fmtDateY(r.date)||r.display||"Date unavailable")}</time><small>${esc(r.event)}</small></div></div></td>
          <td class="traceCol">${board.trend(r.values)||"—"}</td>
          <td class="num"><b>${score3(r.score)}</b><small>${r.rank===1?"Leader":score3(sorted[0].score-r.score)+" back"}</small></td>
          <td>${board.star(r.corps,division)}</td></tr>`).join("")}</tbody></table></div>`:
          '<p class="empty">'+(starred?"Star a unit in the full standings to follow it here.":"No matching units.")+'</p>');
      if(rows.length)collapseRows(el("wgResults").querySelector("tbody"),10,"units");
      el("wgStars").setAttribute("aria-pressed",starred);
    }
    el("wgStars").onclick=()=>{starred=!starred;draw();};
    el("wgFind").oninput=draw;
    body.addEventListener("click",e=>{if(starred&&e.target.closest("[data-star]"))setTimeout(()=>{if(!stale())draw();},0);});
    draw();
  }

  function divisionLabelCount(season, division) {
    const n = season.filter(ev => (ev.classes || []).some(c => c.division === division)).length;
    return `${n.toLocaleString()} ${n === 1 ? "show" : "shows"}`;
  }

  /* ---- WGI Shows: every show in the season for the active division ---- */
  async function viewWgiEvents(query, stale) {
    setNav("events");
    const ctx = await wgiContext(query, stale);
    if (!ctx) return;
    const { years, year, season, division, finalsOnly } = ctx;
    const evs = season.filter(ev => (ev.classes || []).some(c => c.division === division));

    app.innerHTML = `
      <h1 class="page">${yearPickerHtml(year)} WGI ${esc(division)} Shows
        <span class="kicker">· ${evs.length.toLocaleString()} ${evs.length === 1 ? "show" : "shows"}</span></h1>
      ${finalsOnly ? `<div class="evdone">${year} is the World Championship recap — WGI doesn't publish the full season this far back.</div>` : ""}
      ${evs.length ? [...evs].reverse().map(ev => {
        const groups = (ev.classes || []).filter(c => c.division === division);
        const units = groups.reduce((n, g) => n + (g.results || []).length, 0);
        return `<div class="card">
          <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
            <h2 style="margin:0">${ev.url ? `<a href="${encodeURI(ev.url)}" target="_blank" rel="noopener">${esc(ev.name)}</a>` : esc(ev.name)}</h2>
            <span class="kicker" style="white-space:nowrap">${esc(ev.date_display || ev.date || "")}</span>
          </div>
          <div class="evdone">${groups.length} ${groups.length === 1 ? "class" : "classes"} · ${units} units${
            ev.recap_url ? ` · <a href="#/wgi/captions${wgiQS(ctx)}">Judge sheets →</a>` : ""}</div>
          ${groups.map(g => `<div style="margin-top:8px">
            <div class="evdone" style="font-weight:700;color:var(--text-primary)">${esc(g.class)}</div>
            <div class="tscroll"><table class="t"><tbody>${(g.results || []).map((r, i) => `<tr>
              <td class="rank">${r.place ?? i + 1}</td>
              <td><a href="#/wgi/unit/${encodeURIComponent(wgiSlug(r.corps))}${wgiQS(ctx)}">${esc(r.corps)}</a></td>
              <td class="num score">${score3(r.score)}</td></tr>`).join("")}</tbody></table></div>
          </div>`).join("")}
        </div>`;
      }).join("") : `<div class="card"><div class="empty">No ${esc(division)} shows listed for ${year}.</div></div>`}`;
    wireYearPicker(years, year, y => { location.hash = `#/wgi/events?y=${y}&d=${encodeURIComponent(division)}`; });
  }

  // units are identified by name — WGI has no stable public id, and the name
  // is what every one of their own pages keys on
  const wgiSlug = name => slugOf(name);

  /* ---- WGI Units: the directory, and one unit's season ---- */
  async function viewWgiUnits(query, stale) {
    setNav("corps");
    const ctx = await wgiContext(query, stale);
    if (!ctx) return;
    const { years, year, season, division, classesInDiv } = ctx;
    const byClass = new Map();
    season.forEach(ev => (ev.classes || []).forEach(g => {
      if (g.division !== division) return;
      const set = byClass.get(g.class) || new Map();
      (g.results || []).forEach(r => {
        const cur = set.get(r.corps);
        if (!cur || r.score > cur) set.set(r.corps, r.score);
      });
      byClass.set(g.class, set);
    }));
    const total = new Set([...byClass.values()].flatMap(m => [...m.keys()])).size;

    app.innerHTML = `
      <h1 class="page">${yearPickerHtml(year)} WGI ${esc(division)} Units
        <span class="kicker">· ${total.toLocaleString()} ${total === 1 ? "unit" : "units"}</span></h1>
      <input type="search" id="unitSearch" class="ctrl" aria-label="Find a WGI unit" placeholder="Find a unit or class">
      <p id="unitMatches" role="status"></p>
      ${classesInDiv.filter(c => byClass.has(c)).map(c => {
        const rows = [...byClass.get(c).entries()].sort((a, b) => b[1] - a[1]);
        return `<div class="card"><h2>${esc(c)}</h2>
          <div class="tscroll"><table class="t"><tbody>${rows.map(([name, sc], i) => `<tr>
            <td class="rank">${i + 1}</td>
            <td><a href="#/wgi/unit/${encodeURIComponent(wgiSlug(name))}${wgiQS(ctx)}">${esc(name)}</a></td>
            <td class="num score">${score3(sc)}</td></tr>`).join("")}</tbody></table></div></div>`;
      }).join("") || `<div class="card"><div class="empty">No ${esc(division)} units for ${year}.</div></div>`}`;
    document.getElementById("unitSearch").oninput = e => {
      const term=e.target.value.trim().toLowerCase();
      let count=0;
      for(const card of app.querySelectorAll(".card")){
        const rows=card.querySelectorAll("tbody tr");
        const group=card.querySelector("h2")?.textContent.toLowerCase()||"";
        for(const row of rows){
          row.hidden=!group.includes(term)&&!row.cells[1].textContent.toLowerCase().includes(term);
          if(!row.hidden)count++;
        }
        card.hidden=rows.length>0&&!card.querySelector("tr:not([hidden])");
      }
      document.getElementById("unitMatches").textContent=term?count+" matching entries":"";
    };
    wireYearPicker(years, year, y => { location.hash = `#/wgi/units?y=${y}&d=${encodeURIComponent(division)}`; });
  }

  async function viewWgiUnit(slug, query, stale) {
    setNav("corps");
    const ctx = await wgiContext(query, stale);
    if (!ctx) return;
    const { years, year, season, division } = ctx;
    const perfs = [];
    let name = null;
    season.forEach(ev => (ev.classes || []).forEach(g => {
      if (g.division !== division) return;
      (g.results || []).forEach(r => {
        if (wgiSlug(r.corps) !== slug) return;
        name = name || r.corps;
        perfs.push({ event: ev.name, date: ev.date, date_display: ev.date_display,
                     url: ev.url, recap: ev.recap_url, cls: g.class,
                     place: r.place, score: r.score });
      });
    }));
    if (!name) {
      app.innerHTML = `<h1 class="page">WGI ${esc(division)}</h1>
        <div class="card"><div class="empty">No ${year} results for that unit in ${esc(division)}.
        <br><a href="#/wgi/units${wgiQS(ctx)}">Back to units →</a></div></div>`;
      return;
    }
    perfs.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const best = perfs.reduce((m, p) => (p.score > m.score ? p : m), perfs[0]);
    app.innerHTML = `
      <div class="crumbs"><a href="#/wgi/units${wgiQS(ctx)}">WGI ${esc(division)} Units</a> / ${esc(name)}</div>
      <h1 class="page">${yearPickerHtml(year)} ${esc(name)}</h1>
      <div class="card">
        <div class="evdone">${esc(perfs[perfs.length - 1].cls)} · ${perfs.length} ${perfs.length === 1 ? "show" : "shows"} in ${year}
          · season best <b>${score3(best.score)}</b> at ${esc(best.event)}</div>
        <div class="tscroll"><table class="t"><thead><tr>
          <th>Date</th><th>Show</th><th class="m-hide">Class</th><th class="num">Place</th><th class="num">Score</th>
        </tr></thead><tbody>${perfs.slice().reverse().map(p => `<tr>
          <td style="color:var(--muted);white-space:nowrap">${esc(p.date_display || p.date || "")}</td>
          <td class="ev-cell">${p.url ? `<a href="${encodeURI(p.url)}" target="_blank" rel="noopener">${esc(p.event)}</a>` : esc(p.event)}</td>
          <td class="m-hide">${esc(p.cls)}</td>
          <td class="num">${p.place ?? "—"}</td>
          <td class="num score">${score3(p.score)}</td></tr>`).join("")}</tbody></table></div>
      </div>`;
    wireYearPicker(years, year, y => { location.hash = `#/wgi/unit/${encodeURIComponent(slug)}?y=${y}&d=${encodeURIComponent(division)}`; });
  }

  /* ---- WGI Stats: champions by year, and the all-time high scores ---- */
  async function viewWgiStats(query, stale) {
    setNav("data");
    const ctx = await wgiContext(query, stale);
    if (!ctx) return;
    const { meta, division } = ctx;
    const relevant = (meta.seasons || []).filter(s => (s.divisions || []).includes(division));
    app.innerHTML = `<h1 class="page">WGI ${esc(division)} Stats</h1>
      <div class="card"><div class="empty">Loading ${relevant.length} seasons…</div></div>`;

    // every season this division appears in, so champions and records are
    // drawn from the whole archive rather than the season in the URL
    const loaded = await Promise.all(relevant.map(s =>
      data(`wgi/seasons/${s.year}.json`).then(ev => [s.year, ev]).catch(() => [s.year, []])));
    if (stale()) return;

    const champs = [];
    const all = [];
    loaded.forEach(([yr, evs]) => {
      const byClass = new Map();
      evs.forEach(ev => (ev.classes || []).forEach(g => {
        if (g.division !== division) return;
        (g.results || []).forEach(r => {
          all.push({ year: yr, corps: r.corps, score: r.score, cls: g.class, event: ev.name });
          const cur = byClass.get(g.class);
          if (!cur || r.score > cur.score)
            byClass.set(g.class, { corps: r.corps, score: r.score, event: ev.name });
        });
      }));
      wgiClassSort([...byClass.keys()]).forEach(c =>
        champs.push({ year: yr, cls: c, ...byClass.get(c) }));
    });
    champs.sort((a, b) => (b.year - a.year) || (a.cls === b.cls ? 0 : wgiClassSort([a.cls, b.cls])[0] === a.cls ? -1 : 1));
    all.sort((a, b) => b.score - a.score);

    const titles = new Map();
    champs.forEach(c => titles.set(c.corps, (titles.get(c.corps) || 0) + 1));
    const mostTitles = [...titles.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);

    app.innerHTML = `<h1 class="page">WGI ${esc(division)} Stats
        <span class="kicker">· ${relevant.length} seasons</span></h1>
      <div class="card"><h2>Highest Scores</h2>
        <div class="evdone">${esc(division)} · every season on record</div>
        <div class="tscroll"><table class="t"><thead><tr><th class="rank">#</th><th>Unit</th>
          <th class="m-hide">Class</th><th class="num">Year</th><th class="num">Score</th></tr></thead>
          <tbody>${all.slice(0, 100).map((r, i) => `<tr><td class="rank">${i + 1}</td>
            <td><a href="#/wgi/unit/${encodeURIComponent(wgiSlug(r.corps))}?y=${r.year}&d=${encodeURIComponent(division)}">${esc(r.corps)}</a></td>
            <td class="m-hide">${esc(r.cls)}</td><td class="num">${r.year}</td>
            <td class="num score">${score3(r.score)}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="card"><h2>Most Class Wins</h2>
        <div class="tscroll"><table class="t"><tbody>${mostTitles.map(([n, c], i) => `<tr>
          <td class="rank">${i + 1}</td>
          <td><a href="#/wgi/units${wgiQS(ctx)}">${esc(n)}</a></td>
          <td class="num score">${c}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="card"><h2>Class Winners by Year</h2>
        <div class="tscroll"><table class="t"><thead><tr><th class="num">Year</th><th>Class</th>
          <th>Winner</th><th class="num">Score</th></tr></thead>
          <tbody>${champs.map(c => `<tr><td class="num">${c.year}</td><td class="ev-cell">${esc(c.cls)}</td>
            <td><a href="#/wgi/unit/${encodeURIComponent(wgiSlug(c.corps))}?y=${c.year}&d=${encodeURIComponent(division)}">${esc(c.corps)}</a></td>
            <td class="num score">${score3(c.score)}</td></tr>`).join("")}</tbody></table></div></div>`;
    app.querySelectorAll("tbody").forEach(tb => { if (tb.rows.length > 14) collapseRows(tb, 12, "rows"); });
  }

  /* ---- WGI Captions: Sheets, Breakdown, Judges ----
     Built on the verified recaps (every row's captions sum to its sub-total,
     sub-total less penalty is its total, and that total is the score WGI
     published). The sub-tabs carry the division so the mode never drops. */
  const WGI_CAP_SUBS = [["wgi/captions", "Sheets"], ["wgi/breakdown", "Breakdown"], ["wgi/judges", "Judges"]];
  function wgiCapNav(active, division) {
    requestAnimationFrame(centerSubtab);
    const qs = `?d=${encodeURIComponent(division)}`;
    return `<div class="subtabs">${WGI_CAP_SUBS.map(([k, l]) =>
      `<a href="#/${k}${qs}" class="${k === active ? "on" : ""}">${l}</a>`).join("")}</div>`;
  }

  async function wgiCaptionData(q, stale) {
    let idx;
    try { idx = await data("wgi/captions/index.json"); } catch (e) { idx = null; }
    if (stale()) return null;
    const seasons = ((idx && idx.seasons) || []).filter(s => s.rows > 0);
    const allDivs = [...new Set(seasons.flatMap(s => s.divisions || []))];
    const division = allDivs.includes(q.get("d")) ? q.get("d") : (allDivs[0] || "Color Guard");
    const years = seasons.filter(s => (s.divisions || []).includes(division)).map(s => s.year).sort((a, b) => b - a);
    if (!years.length) return { division, years: [], sheets: [] };
    const year = years.includes(+q.get("y")) ? +q.get("y") : years[0];
    let doc;
    try { doc = await data(`wgi/captions/${year}.json`); } catch (e) { doc = null; }
    if (stale()) return null;
    const sheets = ((doc && doc.sheets) || []).filter(s => s.v === division);
    return { division, years, year, sheets };
  }

  async function viewWgiCaptions(query, stale) {
    setNav("captions");
    const q = new URLSearchParams(query || "");
    const ctx = await wgiCaptionData(q, stale);
    if (!ctx) return;
    const { division, years, year, sheets } = ctx;
    const nav = wgiCapNav("wgi/captions", division);
    if (!sheets.length) {
      app.innerHTML = `${nav}<h1 class="page">WGI ${esc(division)} Sheets</h1>
        <div class="card"><div class="empty">No verified ${esc(division)} caption sheets yet.</div></div>`;
      return;
    }
    // one entry per show, newest first
    const shows = [];
    sheets.forEach(s => { const k = `${s.d}|${s.e}`; if (!shows.some(x => x.k === k)) shows.push({ k, d: s.d, e: s.e }); });
    shows.sort((a, b) => (b.d || "").localeCompare(a.d || ""));
    const showKey = shows.some(s => s.k === q.get("e")) ? q.get("e") : shows[0].k;
    const atShow = sheets.filter(s => `${s.d}|${s.e}` === showKey);
    const classes = wgiClassSort(atShow.map(s => s.c));
    const cls = classes.includes(q.get("c")) ? q.get("c") : classes[0];
    const sh = atShow.find(s => s.c === cls);
    const link = o => `#/wgi/captions?d=${encodeURIComponent(division)}&y=${o.y ?? year}` +
      `&e=${encodeURIComponent(o.e ?? showKey)}&c=${encodeURIComponent(o.c ?? cls)}`;

    // caption winners at this show: who topped each column. A unit can win the
    // night and still lose captions, which is exactly what a sheet should show.
    const best = sh.caps.map((_c, i) => Math.max(...sh.rows.map(r => (typeof r[1][i] === "number" ? r[1][i] : -1))));
    const wins = new Map();
    sh.caps.forEach((_c, i) => sh.rows.forEach(r => {
      if (r[1][i] === best[i] && best[i] >= 0) wins.set(r[0], (wins.get(r[0]) || 0) + 1);
    }));
    const winnerLine = [...wins.entries()].sort((a, b) => b[1] - a[1])
      .map(([u, n]) => `${esc(u)} ${n}`).join(" · ");
    const leaderSwept = sh.rows.length && wins.get(sh.rows[0][0]) === sh.caps.length;

    app.innerHTML = `${nav}
      <h1 class="page">${yearPickerHtml(year)} WGI ${esc(division)} Sheets</h1>
      <div class="filters" style="margin-bottom:10px">
        <select class="ctrl" id="wsShow">${shows.map(s => `<option value="${esc(s.k)}"${s.k === showKey ? " selected" : ""}>${esc(fmtDate(s.d))} · ${esc(s.e)}</option>`).join("")}</select>
      </div>
      ${classes.length > 1 ? `<div class="chiprow">${classes.map(c =>
        `<a class="yearopt ${c === cls ? "on" : ""}" href="${link({ c })}">${esc(c)}</a>`).join("")}</div>` : ""}
      <div class="card">
        <h2>${esc(cls)} <span class="sub">${sh.rows.length} ${sh.rows.length === 1 ? "unit" : "units"}</span></h2>
        <div class="evdone"><b>Caption wins:</b> ${winnerLine || "—"}${leaderSwept && sh.rows.length > 1 ? " — a clean sweep" : ""}.
          Every row here reconciles: its captions add to the sub-total, the penalty explains the total, and the total is
          the score WGI published.${sh.r ? ` <a href="${encodeURI(sh.r)}" target="_blank" rel="noopener">Original recap →</a>` : ""}</div>
        <div class="tscroll dense"><table class="t"><thead><tr><th class="rank">#</th><th>Unit</th>
          ${sh.caps.map(c => `<th class="num" title="${esc((sh.panel[c] || []).join(", "))}">${esc(c)}
            <div class="kicker" style="font-weight:500;text-transform:none;letter-spacing:0">${esc((sh.panel[c] || []).join(" · "))}</div></th>`).join("")}
          <th class="num m-hide">Pen</th><th class="num">Total</th></tr></thead>
          <tbody>${sh.rows.map((r, i) => `<tr><td class="rank">${i + 1}</td>
            <td><a href="#/wgi/unit/${encodeURIComponent(wgiSlug(r[0]))}?y=${year}&d=${encodeURIComponent(division)}">${esc(r[0])}</a></td>
            ${r[1].map((v, k) => `<td class="num${v === best[k] ? " score" : ""}"${v === best[k] ? ' style="color:var(--accent-ink,var(--link))"' : ""}>${typeof v === "number" ? v.toFixed(3) : "—"}</td>`).join("")}
            <td class="num m-hide">${r[3] ? "−" + r[3].toFixed(1) : ""}</td>
            <td class="num score">${typeof r[2] === "number" ? r[2].toFixed(3) : "—"}</td></tr>`).join("")}</tbody></table></div>
      </div>`;
    wireYearPicker(years, year, y => { location.hash = `#/wgi/captions?d=${encodeURIComponent(division)}&y=${y}`; });
    const sel = document.getElementById("wsShow");
    if (sel) sel.onchange = () => { location.hash = link({ e: sel.value, c: "" }); };
  }

  async function viewWgiBreakdown(query, stale) {
    setNav("captions");
    const q = new URLSearchParams(query || "");
    const ctx = await wgiCaptionData(q, stale);
    if (!ctx) return;
    const { division, years, year, sheets } = ctx;
    const nav = wgiCapNav("wgi/breakdown", division);
    if (!sheets.length) return breakdownEmpty(nav, `No verified ${esc(division)} caption sheets yet.`);
    const capOrder = [];
    sheets.forEach(s => s.caps.forEach(c => { if (!capOrder.includes(c)) capOrder.push(c); }));
    const rows = sheets.flatMap(s => s.rows.map(r => ({
      date: s.d, event: s.e, cls: s.c, unit: r[0], total: r[2],
      s: Object.fromEntries(s.caps.map((c, i) => [c, r[1][i]])),
    })));
    renderBreakdown({
      q, years, year, rows, noun: "unit", subnav: nav,
      caps: capOrder.map(label => ({ label, group: false })),
      defaultClass: null, sortClasses: wgiClassSort, title: `WGI ${division} Breakdown`,
      href: o => `#/wgi/breakdown?d=${encodeURIComponent(division)}&y=${o.y}&cl=${encodeURIComponent(o.cl)}` +
        `&c=${encodeURIComponent(o.c)}&v=${encodeURIComponent(o.v)}`,
    });
  }

  async function viewWgiJudges(query, stale) {
    setNav("captions");
    const q = new URLSearchParams(query || "");
    let division = q.get("d");
    if (!WGI_DIVS.includes(division)) division = "Color Guard";
    const pre = `${division} · `;
    return renderJudges(query, stale, {
      prefix: "wgi/", noun: "unit", subnav: wgiCapNav("wgi/judges", division),
      title: `WGI ${division} Judges`,
      yearOk: y => (y.divisions || []).includes(division),
      href: o => `#/wgi/judges?d=${encodeURIComponent(division)}&y=${o.y}&c=${encodeURIComponent(o.c)}&s=${o.s}`,
      capFilter: c => c.startsWith(pre), capLabel: c => c.slice(pre.length),
      rooms: doc => (doc.rooms_by && doc.rooms_by[division]) || 0,
      vsText: `whether this seat scored above or below the OTHER judge on the same caption, for the same unit,
        at the same show. WGI's captions are scored on different scales, so comparing a judge with the rest of the
        panel would measure the scale rather than the judge; the only fair comparison is a second judge doing the
        same job. That exists wherever WGI doubles a panel — usually finals and larger classes — so seats that
        always judged alone show no figure here rather than an invented one. One consequence worth knowing: two
        judges who usually sit together will show near mirror-image figures. That tells you they see the caption
        differently — it cannot tell you which of them is right.`,
    });
  }

  function wgiEventsCard(season, division, year, finalsOnly) {
    const evs = season.filter(ev => (ev.classes || []).some(c => c.division === division));
    if (!evs.length || finalsOnly) return "";
    const list = [...evs].reverse().map(ev => {
      const groups = (ev.classes || []).filter(c => c.division === division);
      const units = groups.reduce((n, g) => n + (g.results || []).length, 0);
      return `<tr><td style="color:var(--muted);white-space:nowrap">${esc(ev.date_display || ev.date || "")}</td>
        <td>${ev.url ? `<a href="${encodeURI(ev.url)}" target="_blank" rel="noopener">${esc(ev.name)}</a>` : esc(ev.name)}</td>
        <td class="num m-hide">${units}</td></tr>`;
    }).join("");
    return `<div class="card"><h2>${year} Shows <span class="sub">${esc(division)}</span></h2>
      <div class="tscroll"><table class="t"><thead><tr><th>Date</th><th>Show</th><th class="num m-hide">Units</th></tr></thead>
      <tbody>${list}</tbody></table></div></div>`;
  }

  /* ============ CORPS HUB (directory + compare) ============ */
  const YEAR_DASHES = ["", "6 4", "2 4", "9 3 2 3"]; // newest → oldest

  function parseHashQuery(qs) {
    const out = {};
    (qs || "").split("&").forEach(kv => {
      const [k, v] = kv.split("=");
      if (k && v != null) {
        try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = ""; }
      }
    });
    return out;
  }

  // corps "type" = the class it most recently competed in, folded into the
  // major families (historical junior divisions etc. group under Historical)
  const TYPE_FAMILIES = ["World Class", "Open Class", "All-Age", "International"];
  const corpsClass = c => {
    for (let i = (c.series || []).length - 1; i >= 0; i--) {
      const k = c.series[i][2];
      if (k) return TYPE_FAMILIES.includes(k) ? k : "Historical";
    }
    return "Historical";
  };

  async function viewCorpsHub(qs, stale) {
    setNav("data");
    const [meta, idx] = await Promise.all([
      data("meta.json"), data("corps_index.json")]);
    if (stale()) return;
    const allYears = meta.seasons.map(s => s.year).sort((a, b) => b - a);
    const bySlug = new Map(idx.map(c => [c.slug, c]));
    const classList = sortClasses([...new Set(idx.map(corpsClass))]);
    const savedCls = localStorage.getItem("dt-corpsclass");
    let clsFilter = savedCls != null && (savedCls === "" || classList.includes(savedCls))
      ? savedCls
      : (classList.includes("World Class") ? "World Class" : "");
    const classMatch = c => !clsFilter || corpsClass(c) === clsFilter;

    // --- selection state: hash query > session > sensible default ---
    const params = parseHashQuery(qs);
    const explicit = params.c != null || params.y != null;
    let corpsSel, yearsSel;
    if (explicit) {
      corpsSel = (params.c || "").split(",").filter(s => bySlug.has(s));
      yearsSel = (params.y || "").split(",").map(Number).filter(y => allYears.includes(y));
    } else {
      try {
        corpsSel = JSON.parse(sessionStorage.getItem("cmp-corps") || "null") || [];
        yearsSel = JSON.parse(sessionStorage.getItem("cmp-years") || "null") || [];
      } catch (e) { corpsSel = []; yearsSel = []; }
      if (!Array.isArray(corpsSel)) corpsSel = [];
      if (!Array.isArray(yearsSel)) yearsSel = [];
      corpsSel = corpsSel.filter(s => bySlug.has(s));
      yearsSel = yearsSel.filter(y => allYears.includes(y));
    }
    // nothing chosen yet? seed a real comparison so the hub never opens empty:
    //   2+ favorites → compare your favorites
    //   1 favorite   → that corps vs the current top corps
    //   no favorites → the current top 3
    if (!explicit && !corpsSel.length) {
      const byName = new Map(idx.map(c => [c.name, c]));
      const favSlugs = FAVS.list().map(n => byName.get(n)).filter(Boolean).map(c => c.slug);
      const topSlugs = async () => {
        try {
          const rk = await data("rankings.json");
          const st = rk.standings || {};
          const order = rk.listClasses || Object.keys(st);
          const cl = order.includes("World Class") ? "World Class" : order[0];
          return ((st[cl] || {}).rows || []).map(r => byName.get(r.corps)).filter(Boolean).map(c => c.slug);
        } catch (e) { return []; }
      };
      if (favSlugs.length >= 2) {
        corpsSel = favSlugs;
      } else if (favSlugs.length === 1) {
        const top = await topSlugs();
        corpsSel = [favSlugs[0], ...top.filter(s => s !== favSlugs[0]).slice(0, 1)];
      } else {
        corpsSel = (await topSlugs()).slice(0, 3);
      }
      if (stale()) return;
      // don't let the corps-type filter hide any corps we just seeded
      const seeded = corpsSel.map(s => bySlug.get(s)).filter(Boolean);
      if (clsFilter && seeded.some(c => corpsClass(c) !== clsFilter)) clsFilter = "";
    }
    // corps otherwise start empty on purpose — you pick who to compare — but the
    // current season rides pre-selected so one corps pick draws a line
    // (a shared URL or the session's last selection still restores itself)
    if (!yearsSel.length && allYears.length) yearsSel = [Math.max(...allYears)];

    function persist() {
      if (stale()) return; // never rewrite the URL of a view we've left
      sessionStorage.setItem("cmp-corps", JSON.stringify(corpsSel));
      sessionStorage.setItem("cmp-years", JSON.stringify(yearsSel));
      const q = `c=${corpsSel.join(",")}&y=${yearsSel.slice().sort((a, b) => b - a).join(",")}`;
      history.replaceState(null, "", `#/compare?${q}`);
    }

    app.innerHTML = `
      ${dataSubNav("compare")}
      <h1 class="page">Compare <span class="kicker">· any corps, any seasons</span></h1>
      <div class="card">
        <h2>Score Progression <span class="sub">pick several corps and seasons — every corps-season gets its own line</span></h2>
        <div class="filters" style="margin-bottom:10px">
          <div id="fClass"></div>
          <div id="corpsSel"></div>
          <div id="yearSel"></div>
          <button class="tab" id="clearSel" title="Reset selection">Clear</button>
        </div>
        <div id="cmpNotice"></div>
        <div class="chartwrap" id="cmpChart"><div class="loading">Loading…</div></div>
        <div id="cmpTable" style="margin-top:12px"></div>
      </div>`;

    // --- multiselects ---
    const corpsSet = new Set(corpsSel);
    const yearSet = new Set(yearsSel.map(String));
    const corpsOptions = () => idx.filter(classMatch)
      .sort((a, b) => b.last - a.last || a.name.localeCompare(b.name))
      .map(c => ({ value: c.slug, label: c.name, hint: c.first === c.last ? String(c.first) : `${c.first}–${c.last}` }));
    const msCorps = multiSelect(document.getElementById("corpsSel"), {
      label: "Add corps — pick as many as you like…", searchable: true,
      labelFor: v => (bySlug.get(v) || { name: v }).name,
      bulk: true, bulkAll: false,
      options: corpsOptions(),
      selected: corpsSet,
      onChange: v => { corpsSel = v; persist(); draw(); },
    });

    // corps-type filter drives both the dropdown and the directory
    singleSelect(document.getElementById("fClass"), {
      label: "Type",
      options: [{ value: "", label: "All types" }, ...classList.map(c => ({ value: c, label: c }))],
      value: clsFilter,
      onChange: v => {
        clsFilter = v || "";
        localStorage.setItem("dt-corpsclass", clsFilter);
        msCorps.setOptions(corpsOptions());
      },
    });
    const msYears = multiSelect(document.getElementById("yearSel"), {
      label: "Select seasons…", searchable: allYears.length > 15, bulk: true,
      presets: [{ label: "Past 5", values: () => allYears.slice(0, 5) }],
      options: allYears.map(y => ({ value: String(y), label: String(y) })),
      selected: yearSet,
      onChange: v => { yearsSel = v.map(Number).sort((a, b) => b - a); persist(); draw(); },
    });
    document.getElementById("clearSel").onclick = () => {
      corpsSet.clear(); yearSet.clear();
      corpsSel = [];
      yearsSel = allYears.length ? [Math.max(...allYears)] : [];
      yearsSel.forEach(y => yearSet.add(String(y)));
      msCorps.refresh(); msYears.refresh();
      persist();
      draw();
    };

    // --- chart ---
    const MAX_SERIES = 12;
    let drawGen = 0;
    async function draw() {
      const gen = ++drawGen;
      const chartEl = document.getElementById("cmpChart");
      const tableEl = document.getElementById("cmpTable");
      const noticeEl = document.getElementById("cmpNotice");
      if (!chartEl) return;
      noticeEl.innerHTML = "";
      if (!corpsSel.length || !yearsSel.length) {
        chartEl.innerHTML = `<div class='empty' style="padding:52px 16px">
          <div style="line-height:0;color:var(--muted)" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg></div>
          <div style="font-weight:650;color:var(--text-primary);margin:8px 0 4px">Pick corps to compare — this season is already selected</div>
          Select as many corps as you like — each corps-season draws its own line,<br>
          and its row below expands into the full show-by-show log.</div>`;
        tableEl.innerHTML = "";
        return;
      }
      // snapshot BOTH selections before awaiting so a stale run can't mix
      // old years with new corps
      const corps = corpsSel.slice();
      const years = yearsSel.slice().sort((a, b) => b - a);
      const seasons = await Promise.all(years.map(y => data(`seasons/${y}.json`).catch(() => null)));
      if (gen !== drawGen || stale()) return; // selection changed or view left while loading
      const multiCorps = corps.length > 1, multiYears = years.length > 1;
      const series = [], summary = [];
      let combos = 0, truncated = false;
      for (let ci = 0; ci < corps.length; ci++) {
        const name = bySlug.get(corps[ci]).name;
        for (let yi = 0; yi < years.length; yi++) {
          if (combos >= MAX_SERIES) { truncated = true; break; }
          const evs = seasons[yi];
          if (!evs) continue;
          const pts = [];
          for (const ev of evs) {
            if (!ev.date) continue;
            for (const c of ev.classes || []) {
              for (const r of c.results || []) {
                if (r.corps === name && r.score) pts.push({ x: dayOfSeason(ev.date), y: r.score, ev: ev.name, d: ev.date });
              }
            }
          }
          pts.sort((a, b) => a.x - b.x);
          if (!pts.length) continue;
          combos++;
          const label = multiYears || !multiCorps ? `${name} ’${String(years[yi]).slice(2)}` : name;
          // colors and dashes key off the calendar year itself, not its
          // position in the selection — filtering never recolors a line
          series.push({
            name: label, points: pts,
            color: multiCorps ? corpsColor(name) : PALETTE[years[yi] % PALETTE.length],
            dash: multiCorps && multiYears ? YEAR_DASHES[years[yi] % YEAR_DASHES.length] : "",
          });
          const scores = pts.map(p => p.y);
          const hiPt = pts.reduce((m, p) => p.y > m.y ? p : m, pts[0]);
          const tipOf = p => `${score3(p.y)} — ${p.ev} · ${fmtDateY(p.d)}`;
          summary.push({
            corps: name, year: years[yi], shows: pts.length, list: pts,
            first: scores[0], latest: scores[scores.length - 1],
            high: hiPt.y,
            firstTip: tipOf(pts[0]), latestTip: tipOf(pts[pts.length - 1]), highTip: tipOf(hiPt),
            gain: (scores[scores.length - 1] - scores[0]).toFixed(2),
          });
        }
        if (truncated) break;
      }
      if (truncated) {
        noticeEl.innerHTML = `<div class="notice" style="margin-bottom:10px">Showing the first ${MAX_SERIES} corps-season lines — trim the selection for a cleaner read.</div>`;
      }
      if (!series.length) {
        chartEl.innerHTML = "<div class='empty'>No scored shows for this selection — try other seasons.</div>";
        tableEl.innerHTML = "";
        return;
      }
      lineChart(chartEl, { linearX: true, series, height: 360, xFmt: dayLabel, yFmt: v => v.toFixed(1) });
      summary.sort((a, b) => b.year - a.year || (b.latest || 0) - (a.latest || 0));
      // each corps-season row expands into its full show-by-show log
      tableEl.innerHTML = `
        <div class="tscroll"><table class="t"><thead><tr><th style="width:26px"></th><th>Corps</th><th class="num">Season</th><th class="num m-hide">First</th><th class="num">Latest / Final</th><th class="num m-hide">High</th><th class="num">Gain</th></tr></thead><tbody id="cmpRows">
        ${summary.map((s, si) => h`<tr class="rowlink cmpsum" data-si="${si}" title="Tap for every show that season">
          <td class="cmpcaret" style="color:var(--muted)">▸</td>
          <td>${corpsLink(s.corps)}</td><td class="num">${s.year}</td><td class="num m-hide" data-tip="${esc(s.firstTip)}">${score3(s.first)}</td><td class="num score" data-tip="${esc(s.latestTip)}">${score3(s.latest)}</td><td class="num m-hide" data-tip="${esc(s.highTip)}">${score3(s.high)}</td><td class="num">${s.gain > 0 ? "+" : ""}${s.gain}</td></tr>
        <tr class="cmpdet hid"><td></td><td colspan="6" style="padding:0 8px 12px">
          <table class="t" style="font-size:13px">${s.list.map(p => `<tr><td style="color:var(--muted);white-space:nowrap;width:70px">${fmtDate(p.d)}</td><td>${esc(p.ev)}</td><td class="num score">${score3(p.y)}</td></tr>`).join("")}</table>
        </td></tr>`).join("")}
        </tbody></table></div>`;
      tableEl.querySelectorAll("tr.cmpsum").forEach(tr => tr.onclick = e => {
        if (e.target.closest("a")) return; // the corps link still navigates
        const det = tr.nextElementSibling;
        det.classList.toggle("hid");
        tr.querySelector(".cmpcaret").textContent = det.classList.contains("hid") ? "▸" : "▾";
      });
    }

    persist();
    draw();
  }

  /* ============ CORPS (single-corps tab) ============ */
  async function viewCorpsPage(slug, stale) {
    setNav("corps");
    const idx = await data("corps_index.json");
    if (stale()) return;
    const bySlug = new Map(idx.map(c => [c.slug, c]));
    const classList = sortClasses([...new Set(idx.map(corpsClass))]);
    const savedCls = localStorage.getItem("dt-corpsclass");
    let clsFilter = savedCls != null && (savedCls === "" || classList.includes(savedCls))
      ? savedCls
      : (classList.includes("World Class") ? "World Class" : "");

    // a deep link picks the corps; otherwise a favorited one; otherwise
    // whoever currently leads the board — the page should always land on a
    // real corps rather than an empty "pick one" prompt
    const byName = new Map(idx.map(c => [c.name, c]));
    const favSlug = (() => { for (const n of FAVS.list()) { const c = byName.get(n); if (c) return c.slug; } return null; })();
    let topSlug = null;
    if (!(slug && bySlug.has(slug)) && !favSlug) {
      try {
        const rk = await data("rankings.json");
        if (stale()) return;
        const st = rk.standings || {};
        const order = rk.listClasses || Object.keys(st);
        const cl = order.includes("World Class") ? "World Class" : order[0];
        for (const r of ((st[cl] || {}).rows || [])) {
          const c = byName.get(r.corps);
          if (c) { topSlug = c.slug; break; }
        }
      } catch (e) { /* no live board — the prompt below still catches it */ }
    }
    const current0 = (slug && bySlug.has(slug) ? slug : favSlug) || topSlug;
    let current = current0;
    // the deep-linked corps drives the type filter, not vice versa
    if (current) {
      const t = corpsClass(bySlug.get(current));
      if (clsFilter && t !== clsFilter) clsFilter = t;
    }

    app.innerHTML = `
      <h1 class="page" id="corpsPageTitle">Corps</h1>
      <div class="filters">
        <div id="cpCls"></div>
        <div id="cpCorps"></div>
      </div>
      <div id="corpsDetail"><div class="loading">Loading…</div></div>`;


    const corpsOpts = () => idx
      .filter(c => !clsFilter || corpsClass(c) === clsFilter)
      .sort((a, b) => b.last - a.last || a.name.localeCompare(b.name))
      .map(c => ({ value: c.slug, label: c.name, hint: c.first === c.last ? String(c.first) : `${c.first}–${c.last}` }));
    const pickSet = new Set(current ? [current] : []);
    const msPick = multiSelect(document.getElementById("cpCorps"), {
      label: "Pick a corps…", searchable: true, single: true,
      labelFor: v => (bySlug.get(v) || { name: v }).name,
      options: corpsOpts(),
      selected: pickSet,
      onChange: v => { if (v[0] && v[0] !== current) { current = v[0]; load(); } },
    });
    singleSelect(document.getElementById("cpCls"), {
      label: "Type",
      options: [{ value: "", label: "All types" }, ...classList.map(c => ({ value: c, label: c }))],
      value: clsFilter,
      onChange: v => {
        clsFilter = v || "";
        localStorage.setItem("dt-corpsclass", clsFilter);
        msPick.setOptions(corpsOpts());
      },
    });

    let detailGen = 0;
    async function load() {
      const gen = ++detailGen;
      const mount = document.getElementById("corpsDetail");
      if (!mount) return;
      mount.innerHTML = "<div class='loading'>Loading…</div>";
      history.replaceState(null, "", `#/corps/${current}`);
      await renderCorpsDetail(current, () => stale() || gen !== detailGen);
    }
    if (current) await load();
    else {
      const favs = FAVS.list().filter(n => bySlug.has(slugOf(n)));
      document.getElementById("corpsDetail").innerHTML = h`<div class="card" style="text-align:center;padding:44px 20px">
        <div style="font-size:34px" aria-hidden="true">🥁</div>
        <h2 style="margin:10px 0 6px">Pick a Corps</h2>
        <div style="color:var(--muted);font-size:14px;max-width:44ch;margin:0 auto">Choose any corps above to see season charts, the full performance log, and championship titles — back to 1972.</div>
        ${favs.length ? `<div style="margin-top:14px;font-size:15px">${favs.map(n => corpsLink(n)).join(" · ")}</div>` : ""}
      </div>`;
    }
  }

  async function renderCorpsDetail(slug, stale) {
    const mount = () => document.getElementById("corpsDetail");
    let detail;
    try { detail = await data(`corps/${slug}.json`); }
    catch (e) {
      if (stale() || !mount()) return;
      mount().innerHTML = `<div class="card" style="text-align:center;padding:36px 20px">
        <div class="empty" style="padding:0 0 10px">No scores on record for this corps yet.</div>
        <a href="#/compare">Browse all corps →</a></div>`;
      return;
    }
    const [champs, profs] = await Promise.all([
      data("champions.json").catch(() => ({})),
      data("profiles.json").catch(() => ({}))]);
    if (stale() || !mount()) return;
    await LIVE.refresh().catch(() => {});
    if (stale() || !mount()) return;
    const prof = ["cadence","cadets-2","blue-devils-b","blue-devils-c","devils"].includes(slug) ? null : profs[slug];
    const perfs = detail.performances;
    const titles = [];
    for (const [yr, byCls] of Object.entries(champs))
      for (const [cls, w] of Object.entries(byCls))
        if (w.corps.split(" & ").includes(detail.name)) titles.push(`${yr} ${cls}`);
    const byYear = new Map();
    perfs.forEach(p => { (byYear.get(p.y) || byYear.set(p.y, []).get(p.y)).push(p); });
    const years = [...byYear.keys()].sort();
    const bestByYear = years.map(y => Math.max(0, ...byYear.get(y).map(p => p.s || 0)) || null);
    const scored = perfs.filter(p => p.s);
    // show-over-show score change within each season — the first scored show of
    // a season is the baseline (0.0), every later show is measured vs the one
    // before it (same idea as the scoreboard's "vs prev" column). Keyed by the
    // perf object so the log can look each one up.
    const deltaByPerf = new Map();
    byYear.forEach(ps => {
      const ordered = ps.filter(p => p.s != null).slice()
        .sort((a, b) => (a.d || "").localeCompare(b.d || ""));
      ordered.forEach((p, i) => deltaByPerf.set(p, i === 0 ? 0 : +(p.s - ordered[i - 1].s).toFixed(3)));
    });
    const cmpYears = years.slice(-3).reverse().join(",");

    const bestPerf = scored.length ? scored.reduce((m, p) => p.s > m.s ? p : m, scored[0]) : null;
    // the plain page title is replaced by the "wrapped"-style hero below
    const pt = document.getElementById("corpsPageTitle");
    if (pt) pt.hidden = true;

    // ---- wrapped-style hero (mirrors the shareable season card, but live) ----
    const favLabel = () => FAVS.has(detail.name) ? "★ Favorited" : "☆ Favorite";
    const heroPair = corpsPair(detail.name);
    const _hbar = _hx(heroPair.bar), _hacc = _hx(heroPair.accent);
    const heroVars =
      `--ch-bar1:${_rgb(_mix(_hbar, [255, 255, 255], .06))};` +
      `--ch-bar2:${_rgb(_mix(_hbar, [6, 7, 10], .6))};` +
      `--ch-accent:${heroPair.accent};` +
      `--ch-glow:rgba(${_hacc[0]},${_hacc[1]},${_hacc[2]},.36)`;
    const primaryCls = perfs.length ? perfs[perfs.length - 1].cls : "";
    const ordinal = n => {
      if (n == null) return "—";
      const s = ["th", "st", "nd", "rd"], v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    };
    // season stats for the focus year — the same four the share card shows
    function seasonAgg(yr) {
      const ps = (byYear.get(yr) || []).filter(p => p.s != null)
        .slice().sort((a, b) => (a.d || "").localeCompare(b.d || ""));
      if (!ps.length) return null;
      const sc = ps.map(p => p.s);
      return {
        high: Math.max(...sc), avg: sc.reduce((a, b) => a + b, 0) / sc.length,
        gained: +(sc[sc.length - 1] - sc[0]).toFixed(3), shows: ps.length,
      };
    }
    const heroHtml = h`
      <div class="corpshero" style="${heroVars}">
        <div class="corpshero-top">
          ${corpsLogo(detail.name, 74)}
          <div class="corpshero-id">
            <div class="corpshero-kicker">${esc(primaryCls || "Drum Corps")}${titles.length ? ` · ${titles.length} title${titles.length > 1 ? "s" : ""}` : ""}</div>
            <div class="corpshero-name">${esc(detail.name)}${LIVE.corpsLive(detail.name) ? " " + LIVE_BADGE : ""}</div>
            <div class="corpshero-sub" id="heroSub"></div>
          </div>
        </div>
        <div class="corpshero-stats" id="heroStats"></div>
        <div class="corpshero-actions">
          <button id="corpFav" class="ch-btn${FAVS.has(detail.name) ? " on" : ""}">${favLabel()}</button>
          <button id="corpCard" class="ch-btn" title="Share this corps' season card">${SHARE_SVG} Share</button>
        </div>
      </div>`;
    // profile card: who this corps is, straight from Wikipedia
    const factRow = (label, v) => v ? `<span><b>${label}</b> ${esc(v)}</span>` : "";
    const site = prof && prof.website ? (/^https?:/i.test(prof.website) ? prof.website : "https://" + prof.website) : null;
    const profHtml = prof ? h`
      <div class="card profcard" style="margin-bottom:14px">
        <div style="min-width:0">
          <p style="margin:0 0 8px">${esc(prof.summary || "")}</p>
          <div class="facts">
            ${factRow("Founded", prof.founded)}
            ${factRow("Home", prof.location)}
            ${factRow("Division", prof.division)}
            ${prof.disbanded ? factRow("Disbanded", prof.disbanded) : ""}
            ${factRow("Director", prof.director)}
            ${site ? `<span><a href="${encodeURI(site)}" target="_blank" rel="noopener">Website ↗</a></span>` : ""}
            ${prof.wiki ? `<span><a href="${encodeURI(prof.wiki)}" target="_blank" rel="noopener">Wikipedia ↗</a></span>` : ""}
          </div>
        </div>
      </div>` : "";

    mount().innerHTML = h`
      ${heroHtml}
      <div class="filters corps-filters"><div id="yearSel2"></div></div>
      <div class="card corps-chart"><h2 id="corpsChartTitle"></h2><div class="chartwrap" id="corpsChart"></div></div>
      <div class="card corps-perf" style="margin-top:14px"><h2 id="perfTitle">Performance Log</h2>
        <div id="perfTable"></div></div>
      <div class="card corps-champs" style="margin-top:14px"><h2>Championships <span class="sub">each year's last score & championship finish</span></h2>
        <div id="corpChampTable"></div></div>
      <div class="grid cols-tiles corps-tiles" style="margin-top:14px">
        <div class="tile click" id="tilePerfs" role="button" title="Open the full performance log">
          <div class="label">Performances</div><div class="value">${perfs.length}</div>
          <div class="sub">${years.length} seasons · see every show →</div></div>
        <div class="tile click" id="tileBest" role="button" title="Jump to that season">
          <div class="label">Best score</div><div class="value">${bestPerf ? score3(bestPerf.s) : "—"}</div>
          <div class="sub">${bestPerf ? esc(`${bestPerf.ev || ""} · ${bestPerf.y}`) + " →" : ""}</div></div>
        <div class="tile click" id="tileTitles" role="button" title="The full record book">
          <div class="label">Titles</div><div class="value">${titles.length}</div>
          <div class="sub">${esc(titles.length <= 6 ? titles.join(" · ") || "—" : titles.slice(-3).join(" · ") + ` · +${titles.length - 3} more`)} →</div></div>
        <a class="tile click" href="#/captions?corps=${encodeURIComponent(detail.name)}">
          <div class="label">Caption Scores</div><div class="value">GE · VIS · MUS</div>
          <div class="sub">judge-by-judge breakdowns →</div></a>
      </div>
      ${profHtml ? `<div class="corps-prof" style="margin-top:14px">${profHtml}</div>` : ""}`;

    // hero action buttons — favorite (in-place rank), share, and season card
    const fb = document.getElementById("corpFav");
    if (fb) fb.onclick = () => {
      FAVS.toggle(detail.name);
      fb.classList.toggle("on", FAVS.has(detail.name));
      fb.textContent = favLabel();
    };
    const cardBtn = document.getElementById("corpCard");
    if (cardBtn) cardBtn.onclick = async () => {
      if (!window.CadWrapped) return;
      const sel = selYears(), yr = sel.length === 1 ? sel[0] : years[years.length - 1];
      const orig = cardBtn.innerHTML; cardBtn.innerHTML = "Creating…"; cardBtn.disabled = true;
      try { await window.CadWrapped.seasonCard(detail.name, yr); } catch (e) {}
      cardBtn.innerHTML = orig; cardBtn.disabled = false;
    };
    // the hero's season tiles follow the focus year (the latest selected season)
    function renderHero() {
      const yr = selYears().slice(-1)[0] || years[years.length - 1];
      const agg = seasonAgg(yr);
      const subEl = document.getElementById("heroSub");
      const statsEl = document.getElementById("heroStats");
      if (subEl) subEl.textContent = agg ? `${yr} season · by the numbers` : `${years.length} season${years.length > 1 ? "s" : ""} on record`;
      if (!statsEl) return;
      const cell = (v, l, id) => `<div class="corpshero-stat"${id ? ` id="${id}"` : ""}><div class="b"></div><div class="v">${v}</div><div class="l">${l}</div></div>`;
      statsEl.innerHTML = agg
        ? cell(score3(agg.high), "Season high")
          + cell("…", "Class rank", "heroRank")
          + cell((agg.gained >= 0 ? "+" : "") + agg.gained.toFixed(2), "Points gained")
          + cell(agg.shows, "Shows")
        : cell(bestPerf ? score3(bestPerf.s) : "—", "Best score")
          + cell(titles.length, "Titles")
          + cell(perfs.length, "Performances")
          + cell(years.length, "Seasons");
      // current standing needs every corps in the class — fill it once it loads
      if (agg && window.CadWrapped && window.CadWrapped.standing) {
        window.CadWrapped.standing(detail.name, yr).then(st => {
          const tile = document.getElementById("heroRank");
          if (!tile || (selYears().slice(-1)[0] || years[years.length - 1]) !== yr) return;
          if (st) { tile.querySelector(".v").textContent = ordinal(st.rank); tile.querySelector(".l").textContent = "Class rank"; }
          else { tile.querySelector(".v").textContent = score3(agg.avg); tile.querySelector(".l").textContent = "Season avg"; }
        });
      }
    }

    // the year filter drives BOTH the chart and the log; one year shows the
    // full season show-by-show, several show top score per year. Default to
    // the corps' most recent season (the current year for an active corps) so
    // clicking in from the scoreboard lands on this season, not all-time.
    const yearSet = new Set(years.length ? [String(years[years.length - 1])] : []);
    const msYears = multiSelect(document.getElementById("yearSel2"), {
      label: "All years", searchable: years.length > 15, bulk: true, bulkAll: false,
      presets: [{ label: "Past 5", values: () => years.slice(-5).map(String) }],
      options: years.slice().reverse().map(y => ({ value: String(y), label: String(y) })),
      selected: yearSet,
      onChange: () => { renderChart(); renderPerfs(); renderHero(); },
    });
    function selYears() { return [...yearSet].map(Number).sort((a, b) => a - b); }
    function renderChart() {
      const sel = selYears();
      const title = document.getElementById("corpsChartTitle");
      if (sel.length === 1) {
        const yv = sel[0];
        title.innerHTML = `${yv} Season Progression <span class="sub">score by date · <a href="#/compare?c=${slug}&y=${cmpYears}">compare seasons →</a></span>`;
        const pts = (byYear.get(yv) || []).filter(p => p.s && p.d)
          .map(p => ({ x: dayOfSeason(p.d), y: p.s })).sort((a, b) => a.x - b.x);
        lineChart(document.getElementById("corpsChart"), {
          linearX: true, series: [{ name: String(yv), points: pts, color: corpsColor(detail.name) }],
          height: 260, xFmt: dayLabel, yFmt: v => v.toFixed(1),
        });
        return;
      }
      // a handful of chosen seasons: overlay each season's full progression,
      // one color per year, on a shared season-day axis
      if (sel.length > 1 && sel.length <= 8) {
        const series = sel.map(yv => ({
          name: String(yv), color: PALETTE[yv % PALETTE.length],
          points: (byYear.get(yv) || []).filter(p => p.s && p.d)
            .map(p => ({ x: dayOfSeason(p.d), y: p.s })).sort((a, b) => a.x - b.x),
        })).filter(sr => sr.points.length);
        if (series.length) {
          title.innerHTML = `Season Progression — ${sel[0]}–${sel[sel.length - 1]} <span class="sub">one line per season · <a href="#/compare?c=${slug}&y=${cmpYears}">compare vs other corps →</a></span>`;
          lineChart(document.getElementById("corpsChart"), {
            linearX: true, series,
            height: 260, xFmt: dayLabel, yFmt: v => v.toFixed(1),
          });
          return;
        }
      }
      // top score per season — the line only connects consecutive seasons,
      // so years the corps didn't march show as real gaps and an in-progress
      // season sits as its own point instead of dragging the line
      const range = sel.length ? `${sel[0]}–${sel[sel.length - 1]}` : "";
      title.innerHTML = `Top Score by Year${range ? ` — ${range}` : ""} <span class="sub">gaps = seasons not yet in the database · <a href="#/compare?c=${slug}&y=${cmpYears}">compare seasons →</a></span>`;
      const ptsAll = years.map((y, i) => ({ x: y, y: bestByYear[i] }))
        .filter(p => p.y && (!sel.length || yearSet.has(String(p.x))));
      const segs = [];
      let cur = [];
      for (const p of ptsAll) {
        if (cur.length && p.x - cur[cur.length - 1].x > 1) { segs.push(cur); cur = []; }
        cur.push(p);
      }
      if (cur.length) segs.push(cur);
      lineChart(document.getElementById("corpsChart"), {
        linearX: true, noLegend: true,
        series: segs.map(pts => ({ name: "Top score", points: pts, color: corpsColor(detail.name) })),
        height: 260, yFmt: v => v.toFixed(0), xFmt: v => String(Math.round(v)),
      });
    }

    function renderPerfs() {
      const sel = selYears();
      const selNote = sel.length === 0 ? "" : sel.length === 1 ? `${sel[0]} only` : `${sel.length} seasons`;
      document.getElementById("perfTitle").innerHTML =
        `Performance Log${selNote ? ` <span class="sub">${esc(selNote)}</span>` : ""}`;
      const list = perfs.filter(p => !sel.length || yearSet.has(String(p.y)))
        .sort((a, b) => (b.d || "").localeCompare(a.d || "") || b.y - a.y);
      document.getElementById("perfTable").innerHTML = `<div class="tscroll"><table class="t">
        <thead><tr><th>Date</th><th>Event</th><th class="m-hide">Class</th><th class="num">Place</th><th class="num">Score</th><th class="num" title="Change from this corps' previous show that season">vs prev</th></tr></thead>
        <tbody id="perfRows">${list.slice(0, 600).map(p => h`<tr>
          <td style="color:var(--muted);white-space:nowrap">${fmtDate2(p.d, p.y)}</td>
          <td>${esc(p.ev || "")}</td>
          <td class="m-hide"><span class="pill">${esc(p.cls || "")}</span></td>
          <td class="num">${p.p ?? "—"}</td><td class="num score">${score3(p.s)}</td>
          <td class="num">${p.s == null ? '<span class="delta flat">—</span>' : deltaHtml(deltaByPerf.get(p))}</td></tr>`).join("")}</tbody></table></div>`;
      collapseRows(document.getElementById("perfRows"), 3, "performances");
    }

    // Championships table: one row per year — the season's last score and where
    // they finished at the World Championships (their latest championship round
    // that year: Finals when they made it, else Semifinals / Prelims). Newest
    // first; the last three years show, the rest expand.
    function renderCorpChamps() {
      const roundOf = ev => /semi/i.test(ev) ? "Semifinals" : /quarter/i.test(ev) ? "Quarterfinals"
        : /prelim/i.test(ev) ? "Prelims" : /final/i.test(ev) ? "Finals" : "";
      const rows = years.slice().reverse().map(y => {
        const ps = (byYear.get(y) || []).filter(p => p.s != null)
          .slice().sort((a, b) => (a.d || "").localeCompare(b.d || ""));
        if (!ps.length) return null;
        const last = ps[ps.length - 1];
        const champs = ps.filter(p => /world championship/i.test(p.ev || "") && p.p != null);
        const fin = champs.length ? champs[champs.length - 1] : null;
        return { y, last, fin };
      }).filter(Boolean);
      document.getElementById("corpChampTable").innerHTML = `<div class="tscroll"><table class="t">
        <thead><tr><th>Year</th><th class="num">Last score</th><th>Championship finish</th></tr></thead>
        <tbody id="corpChampRows">${rows.map(r => h`<tr>
          <td><a href="#/season/${r.y}"><b>${r.y}</b></a></td>
          <td class="num score">${score3(r.last.s)}</td>
          <td>${r.fin ? h`<b>${ordinal(r.fin.p)}</b> <span class="kicker">· ${roundOf(r.fin.ev || "")}${r.fin.cls ? ` · ${esc(r.fin.cls)}` : ""}</span>` : '<span style="color:var(--muted)">—</span>'}</td>
        </tr>`).join("")}</tbody></table></div>`;
      collapseRows(document.getElementById("corpChampRows"), 3, "years");
    }
    renderChart();
    renderPerfs();
    renderCorpChamps();
    renderHero();

    // stat tiles double as drill-downs
    document.getElementById("tilePerfs").onclick = () => {
      // "see every show" — clear the season filter so the whole career shows
      yearSet.clear();
      msYears.refresh();
      renderChart();
      renderPerfs();
      renderHero();
      const btn = document.querySelector("#perfTable .expandwrap .tab");
      if (btn && document.querySelector("#perfRows tr.hid")) btn.click();
      document.getElementById("perfTitle").scrollIntoView({ block: "start", behavior: "smooth" });
    };
    document.getElementById("tileBest").onclick = () => {
      if (!bestPerf) return;
      yearSet.clear();
      yearSet.add(String(bestPerf.y));
      msYears.refresh();
      renderChart();
      renderPerfs();
      renderHero();
      document.getElementById("corpsChartTitle").scrollIntoView({ block: "start", behavior: "smooth" });
    };
    document.getElementById("tileTitles").onclick = () => { location.hash = "#/seasons"; };
  }

  /* ============ SEASONS ============ */
  async function viewSeasons(_m, stale) {
    setNav("data");
    const [meta, champs] = await Promise.all([
      data("meta.json"), data("champions.json").catch(() => ({}))]);
    if (stale()) return;
    const years = meta.seasons.slice().sort((a, b) => b.year - a.year);
    // COVID years appear as labeled rows inside the era they interrupt
    const yrNums = years.map(s => s.year);
    [2020, 2021].forEach(cy => {
      if (yrNums.some(n => n > cy) && yrNums.some(n => n < cy))
        years.push({ year: cy, covid: true });
    });
    years.sort((a, b) => b.year - a.year);
    app.innerHTML = h`
      ${dataSubNav("champions")}
      <h1 class="page">Champions <span class="kicker">· the record book, 1972–today</span></h1>
      <div class="card"><h2>Past Champions <span class="sub" id="champSub"></span></h2>
      <div class="filters" style="margin-bottom:8px"><div id="champCls"></div></div>
      <div class="tscroll"><table class="t" id="champT"></table></div>
      <p style="color:var(--muted);font-size:12.5px;margin:10px 2px 0">Tap a year for that season — every show, every score, full recaps.</p>
      <div id="champChartWrap" hidden style="margin-top:16px">
        <h2>Winning Score by Year <span class="sub" id="champChartSub"></span></h2>
        <div class="chartwrap" id="champChart"></div>
      </div></div>`;

    // one table: every season, its champion, click through to the year
    const clsSet = new Set();
    Object.values(champs).forEach(byCls => Object.keys(byCls).forEach(c => clsSet.add(c)));
    const clsList = sortClasses([...clsSet]);
    let champCls = clsList.includes("World Class") ? "World Class" : clsList[0];
    const currentYear = Math.max(...years.map(s => s.year));
    let ssChampCls = null;
    function renderChamps() {
      if (!ssChampCls) {
        ssChampCls = singleSelect(document.getElementById("champCls"), {
          label: "Class", options: clsList.map(c => ({ value: c, label: c })), value: champCls,
          onChange: v => { champCls = v; renderChamps(); },
        });
      }
      document.getElementById("champSub").textContent = `${champCls} · every season on record`;
      // World Class shows every scraped season; other classes show the
      // seasons they actually crowned a champion (plus the running season)
      const withChamp = new Set(Object.keys(champs).filter(y => champs[y][champCls]).map(Number));
      const rowsList = [];
      years.forEach(s => {
        if (s.covid) return; // inserted after, only if this class spans the gap
        const w = champs[String(s.year)] && champs[String(s.year)][champCls];
        if (champCls === "World Class" || w || s.year === currentYear)
          rowsList.push({ y: s.year, w, events: s.events });
      });
      const clsYears = rowsList.map(r => r.y);
      [2020, 2021].forEach(cy => {
        if (clsYears.some(y => y > cy) && clsYears.some(y => y < cy))
          rowsList.push({ y: cy, covid: true });
      });
      rowsList.sort((a, b) => b.y - a.y);
      document.getElementById("champT").innerHTML = `
        <thead><tr><th>Year</th><th>Champion</th><th class="num">Score</th></tr></thead><tbody id="champRows">
        ${rowsList.map(r => {
          if (r.covid) return `<tr><td style="color:var(--muted)">${r.y}</td><td colspan="2" style="color:var(--muted)">COVID-19 — ${r.y === 2020 ? "season canceled, no championships" : "no championships held"}</td></tr>`;
          const label = r.w
            ? `<b>${esc(r.w.corps)}</b>`
            : (r.y === currentYear
              ? "<span style='color:var(--muted)'>season in progress…</span>"
              : "<span style='color:var(--muted)'>—</span>");
          return `<tr class="rowlink" data-y="${r.y}"><td><a href="#/season/${r.y}"><b>${r.y}</b></a>${r.events ? ` <span class="kicker">${r.events} events</span>` : ""}</td><td>${label}</td><td class="num score">${r.w && r.w.score ? score3(r.w.score) : "—"}</td></tr>`;
        }).join("")}</tbody>`;
      document.querySelectorAll("#champRows tr[data-y]").forEach(tr => {
        tr.onclick = e => {
          if (e.target.closest("a")) return;
          location.hash = `#/season/${tr.dataset.y}`;
        };
      });
      collapseRows(document.getElementById("champRows"), 5, "seasons");

      // the winning score, year over year — gaps stay gaps
      const pts = rowsList.filter(r => r.w && r.w.score)
        .map(r => ({ x: r.y, y: r.w.score })).sort((a, b) => a.x - b.x);
      const segs = [];
      let seg = [];
      pts.forEach(pt => {
        if (seg.length && pt.x - seg[seg.length - 1].x > 1) { segs.push(seg); seg = []; }
        seg.push(pt);
      });
      if (seg.length) segs.push(seg);
      const wrap = document.getElementById("champChartWrap");
      if (pts.length >= 3) {
        wrap.hidden = false;
        document.getElementById("champChartSub").textContent = `${champCls} title score by season`;
        lineChart(document.getElementById("champChart"), {
          linearX: true, noLegend: true,
          series: segs.map(sg => ({ name: "Winning score", points: sg, color: "#d97706" })),
          height: 240, yFmt: v => v.toFixed(1), xFmt: v => String(Math.round(v)),
        });
      } else {
        wrap.hidden = true;
      }
    }
    renderChamps();
  }

  function eventWinner(ev) {
    let winner = null;
    for (const c of ev.classes || []) {
      const r0 = (c.results || []).find(r => r.score);
      if (r0 && (!winner || (r0.score || 0) > (winner.score || 0))) winner = r0;
    }
    return winner;
  }

  /* ===== venue-local schedule times → the viewer's own clock =====
     DCI event pages print wall-clock venue time with no zone; the venue's
     state gives us its IANA zone, Intl does the DST-correct conversion. */
  const STATE_TZ = (() => {
    const m = {};
    const put = (tz, sts) => sts.split(" ").forEach(st => { m[st] = tz; });
    put("America/New_York", "CT DE DC FL GA IN KY MA MD ME MI NC NH NJ NY OH PA RI SC VA VT WV");
    put("America/Chicago", "AL AR IA IL KS LA MN MO MS ND NE OK SD TN TX WI");
    put("America/Denver", "CO ID MT NM UT WY");
    put("America/Phoenix", "AZ");
    put("America/Los_Angeles", "CA NV OR WA");
    put("America/Anchorage", "AK");
    put("Pacific/Honolulu", "HI");
    return m;
  })();
  function venueZone(location) {
    const m = /,\s*([A-Z]{2})\b/.exec(location || "");
    return m ? STATE_TZ[m[1]] : null;
  }
  function tzOffsetMin(tz, date) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hour12: false, year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(date).map(p => [p.type, p.value]));
    const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
    return (asUTC - date.getTime()) / 60000;
  }
  function tzAbbr(tz, date) {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" })
      .formatToParts(date).find(x => x.type === "timeZoneName");
    return p ? p.value : "";
  }
  // "7:52 PM" at the venue on isoDate → the same instant on the viewer's clock
  function localizeVenueTime(t, isoDate, tz) {
    const m = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i.exec((t || "").trim());
    if (!m || !isoDate || !tz) return null;
    let h = +m[1] % 12;
    if (/pm/i.test(m[3])) h += 12;
    const [y, mo, d] = isoDate.split("-").map(Number);
    const min = +(m[2] || 0);
    let utc = Date.UTC(y, mo - 1, d, h, min);
    utc -= tzOffsetMin(tz, new Date(utc)) * 60000;
    utc = Date.UTC(y, mo - 1, d, h, min) - tzOffsetMin(tz, new Date(utc)) * 60000;
    return new Date(utc).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  // the timed running order for a show — a LIVE pill rides next to whichever
  // corps are inside their ±15-min window right now. Split out so a live view
  // can repaint just these rows as the running order advances.
  function scheduleRowsHtml(ev) {
    const tz = venueZone(ev.location);
    const sameZone = !tz || tz === Intl.DateTimeFormat().resolvedOptions().timeZone;
    const abbr = tz ? tzAbbr(tz, ev.date ? new Date(ev.date + "T12:00:00") : new Date()) : "";
    const done = LIVE.isComplete(ev.name); // scores all in → nothing here is live
    return (ev.schedule || []).map(([t, entry]) => {
      const isCorps = (ev.lineup || []).includes(entry) && !NON_CORPS.test(entry);
      const shown = sameZone ? t : (localizeVenueTime(t, ev.date, tz) || t);
      // any slot inside its ±15-min window is live — corps and logistics rows
      // alike — until the show completes, and a corps that already scored drops
      const live = !done && LIVE.slotLiveAt(ev.date, t) && !(isCorps && LIVE.scored(entry));
      return `<tr${live ? ' class="evlive"' : ""}><td class="num" style="color:var(--muted);white-space:nowrap"${shown !== t ? ` title="${esc(t)} ${esc(abbr)} at the venue"` : ""}>${esc(shown || "")}</td><td>${isCorps ? corpsLink(entry) : `<span style="color:var(--muted)">${esc(entry)}</span>`}${live ? " " + LIVE_BADGE : ""}</td></tr>`;
    }).join("");
  }

  function eventBodyHtml(ev, year, i) {
    // off-season entry (camp / auditions): a details card, not a scoreboard
    if (ev.kind) {
      const range = ev.end && ev.end !== ev.date
        ? `${fmtDateY(ev.date)} – ${fmtDateY(ev.end)}` : fmtDateY(ev.date);
      return h`
        <div class="offbody">
          <div>${esc(range)}${ev.location ? " · " + esc(ev.location) : ""}</div>
          ${ev.corps ? h`<div style="margin-top:6px">Hosted by ${corpsLink(ev.corps)}</div>` : ""}
          ${ev.url ? `<a class="tab" style="margin-top:10px;display:inline-block" href="${encodeURI(ev.url)}" target="_blank" rel="noopener">Details &amp; registration ↗</a>` : ""}
        </div>`;
    }
    if (ev.future) {
      const mapLink = (ev.venue ? `<div class="venueName">${esc(ev.venue)}</div>` : "") + (ev.location
        ? `<p style="font-size:12.5px;color:var(--muted);margin:8px 0 0"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.venue || (ev.name || "") + " " + ev.location)}" target="_blank" rel="noopener">Venue map ↗</a></p>`
        : "") + (ev.url
        ? `<p style="font-size:12.5px;color:var(--muted);margin:6px 0 0"><a href="${encodeURI(ev.url)}" target="_blank" rel="noopener">${icoSvg(ICO_TICKET, 13)} Venue info — bag policy, tickets, parking ↗</a></p>`
        : "");
      if (ev.schedule && ev.schedule.length) {
        // show the viewer their own clock; note the venue's zone when it differs
        const tz = venueZone(ev.location);
        const sameZone = !tz || tz === Intl.DateTimeFormat().resolvedOptions().timeZone;
        const abbr = tz ? tzAbbr(tz, ev.date ? new Date(ev.date + "T12:00:00") : new Date()) : "";
        const kick = sameZone
          ? `${ev.lineup.length} corps · ${abbr ? "local time (" + abbr + ")" : "venue time"}`
          : `${ev.lineup.length} corps · shown in your time — venue is on ${abbr}`;
        return h`<h3 class="evcls">Schedule <span class="kicker">${kick}</span></h3>
          <table class="t"><tbody class="evsched" data-i="${i}">
          ${scheduleRowsHtml(ev)}
          </tbody></table>
          <div class="predictmount"></div>
          ${mapLink}`;
      }
      return (ev.lineup || []).length
        ? h`<h3 class="evcls">Scheduled Lineup <span class="kicker">${ev.lineup.length} corps</span></h3>
            <table class="t"><tbody>
            ${ev.lineup.map(c => { const live = LIVE.corpsLive(c);
              return `<tr${live ? ' class="evlive"' : ""}><td>${corpsLink(c)}${live ? " " + LIVE_BADGE : ""}</td><td class="num" style="color:var(--muted)">${live ? "" : "upcoming"}</td></tr>`; }).join("")}
            </tbody></table>
            <div class="predictmount"></div>
            ${mapLink}`
        : `<div class='empty'>Lineup not announced yet.</div>${mapLink}`;
    }
    // full page / caption sheet is the most-wanted jump — sit it up top, right
    // of the first class heading, so it's the first thing you see and tap
    const fullLink = `<a href="#/event/${year}/${i}" class="evfull">${ev.has_recap ? icoSvg(ICO_TROPHY, 13) + " Captions & full page →" : "Full event page →"}</a>`;
    return h`
      ${(ev.classes || []).map((c, ci) => h`
        <h3 class="evcls evcls-row">${esc(c.label || c.class)} <span class="kicker">${c.results.length} corps</span>${ci === 0 ? fullLink : ""}</h3>
        <table class="t"><tbody>
        ${c.results.map(r => `<tr><td class="rank">${r.place ?? "—"}</td><td>${corpsLink(r.corps)}</td><td class="num score">${score3(r.score)}</td></tr>`).join("")}
        </tbody></table>`).join("")}
      <div class="predictmount"></div>`;
  }

  async function viewEvents(qs, stale) {
    setNav("events");
    const [meta, schedule] = await Promise.all([data("meta.json"), data("upcoming.json").catch(()=>[])]);
    if (stale()) return;
    const params = parseHashQuery(qs);
    const scored = meta.seasons.filter(sn=>sn.events).map(sn=>Number(sn.year));
    const planned = schedule.filter(e=>e.date && !e.kind);
    const years = [...new Set([...scored,...planned.map(e=>Number(e.date.slice(0,4))).filter(Number.isFinite)])].sort((a,b)=>b-a);
    const year = years.includes(+params.y) ? +params.y : (scored.length ? Math.max(...scored) : years.at(-1) || new Date().getFullYear());
    const next = years.filter(y=>y>year).at(-1);
    const shortcut = next && !scored.includes(next) ? `<a class="nextSchedule" href="#/events?y=${next}">${next} schedule →</a>`
      : scored.length && !scored.includes(year) ? `<a class="nextSchedule" href="#/events?y=${Math.max(...scored)}">${Math.max(...scored)} results →</a>` : "";
    app.innerHTML = `
      <div class="showHeading"><h1 class="page">${yearPickerHtml(year)} Shows</h1>
        <button class="tab" id="fToggle" aria-expanded="false">Filters ▾</button></div>
      <div class="showMeta"><span class="kicker" id="evCount"></span>${shortcut}</div>
      <div id="seasonMount"><div class="loading">Loading…</div></div>`;
    let gen = 0;
    async function load() {
      const g = ++gen;
      history.replaceState(null, "", `#/events?y=${year}`);
      const mount = document.getElementById("seasonMount");
      if (mount) mount.innerHTML = "<div class='loading'>Loading…</div>";
      await renderSeason(year, () => stale() || g !== gen, schedule, scored.includes(year), year === Math.max(...scored));
    }
    // the year IS the control (same component as the Scoreboard). Picking a
    // season re-routes, so the whole view rebuilds with the new heading —
    // exactly how the Scoreboard picker behaves.
    wireYearPicker(years, year, y => { location.hash = `#/events?y=${y}`; });
    await load();
  }

  /* An auditions row used to render "<b>Corps</b> — blurb", but every blurb
     already opens with the corps name ("The Academy’s 2027 interest form…"),
     so a phone showed the name twice and truncated everything that mattered:
     "The Academy — The Acade…". When the blurb already names the corps, let it
     speak for itself; only prefix the name when the blurb doesn't carry it. */
  function campLabel(n) {
    const sq = s => String(s || "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
    const corps = sq(n.corps), blurb = sq(n.blurb);
    if (!blurb) return `<b>${esc(n.corps || "")}</b>`;
    if (!corps) return esc(n.blurb);
    const lead = blurb.slice(0, corps.length + 24).toLowerCase();
    const tail = corps.toLowerCase().split(" ").filter(w => w.length > 3).pop() || corps.toLowerCase();
    // blurb opens with the corps (in full, or by its distinctive last word)
    if (lead.startsWith(corps.toLowerCase()) || lead.split(/\s+/).slice(0, 3).join(" ").includes(tail))
      return esc(n.blurb);
    return `<b>${esc(n.corps)}</b> — ${esc(n.blurb)}`;
  }

  /* News & Announcements: DCI.org headlines + the weekly per-corps roundup
     (auditions, camps, next-season reveals), scraped into news.json. Items
     newer than the last visit get a NEW pill — the in-app "notification". */
  function renderNews(mountEl, news) {
    if (!mountEl) return;
    if(news)mountEl.dataset.newsStamp=news.updated||"";
    // The presentation the owner chose and asked to keep: an always-open
    // "Latest from DCI" card — photo rail of headlines, then a short
    // "Auditions & camps" list. What CHANGED underneath is the honesty of
    // that list: it now draws from DCI's per-corps announcement roundup
    // (items whose kind really is auditions), never from headline articles —
    // the old article-level tagging once labeled a video-shoot feature story
    // AUDITIONS because its body mentioned auditions in passing.
    const items = (news && news.items) || [];
    const articles = ((news && news.articles) || []).filter(a => !/corps-news-and-announcements/.test(a.url));
    if (!items.length && !articles.length) { mountEl.innerHTML = ""; return; }
    const allNews = (news && news.source && news.source.url) || "https://www.dci.org/news";
    // Keep new headlines even when the publisher omits the photo.
    const cards = articles.slice(0, 8).map(a => h`<a class="newsart" href="${encodeURI(a.url)}" target="_blank" rel="noopener">
        ${a.image ? `<img src="${encodeURI(a.image)}" alt="" loading="lazy" onerror="this.remove()">` : ""}
        <span class="newsart-in"><time>${esc(fmtDate(a.date))}</time><b>${esc(a.title)}</b></span>
      </a>`).join("");
    // starred corps' announcements first, newest first within that
    const camps = items.filter(i => i.kind === "auditions")
      .sort((a, b) => ((a.corps && FAVS.has(a.corps)) ? 0 : 1) - ((b.corps && FAVS.has(b.corps)) ? 0 : 1) ||
                      (b.date || "").localeCompare(a.date || ""))
      .slice(0, 4);
    mountEl.innerHTML = `
      <div class="card" style="margin-bottom:14px">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:10px">
          <h2 style="margin:0">Latest from DCI</h2>
          <a href="#/news" style="font-size:12.5px;font-weight:650">All news →</a>
        </div>
        ${cards ? `<div class="newsrail">${cards}</div>` : ""}
        ${camps.length ? `
        <div class="newscamps">
          <h3>Auditions &amp; camps</h3>
          ${camps.map(n => h`<a href="${encodeURI(n.link || allNews)}" target="_blank" rel="noopener">
            <span class="newstag">Auditions</span><span>${campLabel(n)}</span>
            <time>${esc(fmtDate(n.date))}</time></a>`).join("")}
          <p class="newsnote">Announcements straight from DCI and the corps — dates and details live in each article.</p>
        </div>` : ""}
      </div>`;
  }

  /* The full news page (#/news): every headline and every per-corps
     announcement, browsed inside the app. Individual stories still open on
     DCI.org — the articles are theirs — but the index never leaves Cadence. */
  async function refreshHeadlines(){
    const mount=app.querySelector("[data-news-stamp]");
    if(document.hidden||!mount)return;
    const news=await data("news.json").catch(()=>null);
    if(!mount.isConnected||!news?.updated||news.updated<=mount.dataset.newsStamp)return;
    if(mount.id==="newsMount")renderNews(mount,news);
    else if(location.hash==="#/news")viewNews();
  }
  setInterval(refreshHeadlines,60000);
  document.addEventListener("visibilitychange",refreshHeadlines);
  async function viewNews() {
    setNav("events");
    let news = null;
    try { news = await data("news.json"); } catch (e) {}
    if(location.hash!=="#/news")return;
    const articles = ((news && news.articles) || []).filter(a => !/corps-news-and-announcements/.test(a.url));
    const items = (news && news.items) || [];
    if (!articles.length && !items.length) {
      app.innerHTML = `<h1 class="page" data-news-stamp="${esc(news?.updated||'')}">News</h1>
        <div class="card"><div class="empty">No news yet — check back soon.</div></div>`;
      return;
    }
    const KIND_LABEL = { auditions: "Auditions", announcement: "Announcement", news: "News" };
    const cards = articles.map(a => h`<a class="newsart" href="${encodeURI(a.url)}" target="_blank" rel="noopener">
        ${a.image ? `<img src="${encodeURI(a.image)}" alt="" loading="lazy" onerror="this.remove()">` : ""}
        <span class="newsart-in"><time>${esc(fmtDate(a.date))}</time><b>${esc(a.title)}</b></span>
      </a>`).join("");
    // starred corps' announcements first, newest first within that
    const anns = items.slice()
      .sort((a, b) => ((a.corps && FAVS.has(a.corps)) ? 0 : 1) - ((b.corps && FAVS.has(b.corps)) ? 0 : 1) ||
                      (b.date || "").localeCompare(a.date || ""))
      .map(n => h`<div class="newscard">
        ${n.logo ? `<img class="newslogo" src="${encodeURI(n.logo)}" alt="" loading="lazy" onerror="this.remove()">` : ""}
        <div class="newsbody">
          <div class="newstop"><b>${esc(n.corps)}</b><span class="newstag">${esc(KIND_LABEL[n.kind] || "News")}</span>
            <time class="kicker">${esc(fmtDate(n.date))}</time></div>
          <div class="newstxt">${esc(n.blurb)}</div>
          ${n.link ? `<a class="newsgo" href="${encodeURI(n.link)}" target="_blank" rel="noopener">Read more ↗</a>` : ""}
        </div>
      </div>`).join("");
    app.innerHTML = `
      <h1 class="page" data-news-stamp="${esc(news?.updated||'')}">News</h1>
      ${cards ? `<div class="card" style="margin-bottom:14px"><h2>Headlines</h2>
        <div class="newsgrid">${cards}</div></div>` : ""}
      ${anns ? `<div class="card"><h2>Corps announcements <span class="kicker">${items.length}</span></h2>
        <div class="newsanns">${anns}</div>
        <p class="newsnote">Announcements straight from DCI and the corps — dates and details live in each article.</p></div>` : ""}`;
  }

  async function renderSeason(year, stale, schedule, hasScores, latestResults) {
    const mount = () => document.getElementById("seasonMount");
    let events;
    try { events = hasScores ? await data(`seasons/${year}.json`) : []; }
    catch (e) {
      if (!stale() && mount()) mount().innerHTML = "<div class='card'><div class='empty'>No data for this season yet.</div></div>";
      return;
    }
    if (stale() || !mount()) return;
    await LIVE.refresh().catch(() => {});
    if (stale() || !mount()) return;

    // running season: the schedule's future events join the list, marked
    // "upcoming" — the season page is the one place with the whole summer
    events = events.slice(); // never mutate the array shared by the data() cache
    let news = null;
    if (!hasScores || +year >= new Date().getFullYear()) {
      const up = schedule;
      if (stale()) return;
      const seen = new Set(events.map(e => (e.date || "") + "|" + (e.name || "").toLowerCase()));
      for (const u of up) {
        if (!u.date || !String(u.date).startsWith(String(year))) continue;
        if (seen.has(u.date + "|" + (u.name || "").toLowerCase())) continue;
        events.push({ name: u.name, date: u.date, location: u.location, venue:u.venue,
          lineup: u.lineup || [], schedule: u.schedule, url: u.url, future: true });
      }
      // off-season calendar: camps / auditions / special events with confirmed
      // dates. They ride in the same list but are styled apart, so real
      // competitive shows keep the spotlight.
      const off = await data("offseason.json").catch(() => []);
      if (stale()) return;
      for (const o of off || []) {
        if (!o.date || !String(o.date).startsWith(String(year))) continue;
        if (seen.has(o.date + "|" + (o.name || "").toLowerCase())) continue;
        events.push({ name: o.name, date: o.date, end: o.end, location: o.location,
          url: o.url, corps: o.corps, kind: o.kind || "camp", future: true });
      }
    }
    if (latestResults || +year >= new Date().getFullYear() || !hasScores) {
      // Keep news on the default Shows page while waiting for the first new score.
      news = await data("news.json").catch(() => null);
      if (stale()) return;
    }

    // filter option sets from the actual data
    const clsSet = new Set();
    events.forEach(ev => (ev.classes || []).forEach(c => clsSet.add(c.class)));
    const clsList = sortClasses([...clsSet]);

    // World Class corps this season (+ a rank by season-best score) so the
    // prediction game knows which lineup names to rank and can auto-fill
    const wcCorps = new Set();
    const wcBest = {};
    events.forEach(ev => (ev.classes || []).forEach(c => {
      if (c.class !== "World Class") return;
      (c.results || []).forEach(r => {
        wcCorps.add(r.corps);
        wcBest[r.corps] = Math.max(wcBest[r.corps] || 0, r.score || 0);
      });
    }));
    const wcRank = {};
    Object.keys(wcBest).sort((a, b) => wcBest[b] - wcBest[a]).forEach((c, i) => { wcRank[c] = i; });
    // this season's graded calls, for the little record strip
    const graded = [];
    events.forEach(ev => {
      const p = PREDS.get(pinKeyOf(ev)), ord = wcOrder(ev);
      if (p && ord.length) graded.push(scorePred(p.order, ord).pct);
    });
    const recordStrip = graded.length
      ? `<a class="pr-record" href="#/predictions">${TARGET_SVG} Your calls · ${graded.length} show${graded.length > 1 ? "s" : ""} · `
        + `avg ${Math.round(graded.reduce((a, b) => a + b, 0) / graded.length)}% · best ${Math.max(...graded)}% <span class="pr-record-go">See all →</span></a>`
      : "";

    const cnt = document.getElementById("evCount");
    if (cnt) cnt.textContent = hasScores ? `${events.filter(e => !e.future).length} results` : `${events.length} scheduled`;
    mount().innerHTML = h`
      <div class="filters fpanel" id="fPanel" hidden>
        <div id="fCls"></div>
        <div id="fCorps"></div>
        <input class="ctrl" id="fQ" aria-label="Find a show" placeholder="Show, city or venue">
        <button class="tab" id="toggleAll">Expand all ▾</button>
      </div>
      <div id="evcount" class="kicker" style="margin:0 0 10px"></div>
      ${recordStrip}
      <div id="newsMount"></div>
      <div id="evlist"></div>`;

    const list = document.getElementById("evlist");
    renderNews(document.getElementById("newsMount"), news);

    function toggle(row, force) {
      const body = row.querySelector(".evbody");
      const head = row.querySelector(".evhead");
      const open = force != null ? force : body.hidden;
      if (open && !body.dataset.filled) {
        const i = +row.dataset.i;
        body.innerHTML = eventBodyHtml(events[i], year, i);
        body.querySelectorAll(".predictmount").forEach(mnt => mountPredict(mnt, events[i], wcCorps, wcRank));
        body.dataset.filled = "1";
      }
      body.hidden = !open;
      row.classList.toggle("open", open);
      head.setAttribute("aria-expanded", String(open));
    }

    function matches(ev, cls, q) {
      if (cls && !(ev.classes || []).some(c => c.class === cls)) return false;
      if (corpsPick.size) {
        const featured = (ev.lineup || []).some(c => corpsPick.has(c)) ||
          (ev.corps && corpsPick.has(ev.corps)) ||
          (ev.classes || []).some(c => (c.results || []).some(r => corpsPick.has(r.corps)));
        if (!featured) return false;
      }
      if (cls && ev.future) return false;
      if (q) {
        const hay = [ev.name,ev.location,ev.venue].join(" ").toLowerCase();
        const inCorps = (ev.classes || []).some(c =>
          (c.results || []).some(r => (r.corps || "").toLowerCase().includes(q)))
          || (ev.lineup || []).some(c => c.toLowerCase().includes(q));
        if (!hay.includes(q) && !inCorps) return false;
      }
      return true;
    }

    // off-season entries (camps, auditions) carry a `kind`; real shows don't.
    // Shows keep the strong gold-edged card so competition always stands out.
    const KIND_PILL = { camp: '<span class="pill kpill kcamp">Camp</span>',
      auditions: '<span class="pill kpill kaud">Auditions</span>',
      special: '<span class="pill kpill kspec">Event</span>' };
    function rowHtml([ev, i]) {
      const winner = eventWinner(ev);
      const live = LIVE.showLive(ev); // currently performing (schedule window, scores not in)
      const off = !!ev.kind;
      return h`<div class="evrow card ${off ? "evoff" : "evshow"}${live ? " evlive" : ""}" data-i="${i}">
        <button class="evhead" aria-expanded="false">
          <span class="evwhen">${fmtDate2(ev.date, ev.date_display)}</span>
          <span class="evmain"><b>${esc(ev.name)}<span class="evhdr-live">${live ? " " + LIVE_BADGE : ""}</span>${ev.has_recap ? ' <span class="pill evpill">recap</span>' : ""}</b><span class="evloc">${esc(ev.location || "")}</span></span>
          <span class="evwin">${off ? (KIND_PILL[ev.kind] || KIND_PILL.special) : live ? "" : ev.future ? '<span class="pill">upcoming</span>' : winner ? h`${esc(winner.corps)}<b>${score3(winner.score)}</b>` : ""}</span>
          <span class="caret">▸</span>
        </button>
        <div class="evbody" hidden></div>
      </div>`;
    }
    const sectionBtn = (sec, label, open) =>
      `<button type="button" class="tab evsection" data-sec="${sec}">${esc(label)} ${open ? "▴" : "▾"}</button>`;

    function render() {
      const cls = fClsVal;
      const q = document.getElementById("fQ").value.trim().toLowerCase();
      const matched = events.map((ev, i) => [ev, i]).filter(([ev]) => matches(ev, cls, q));
      const filtering = !!(cls || corpsPick.size || q);
      const isCurrentYear = +year === new Date().getFullYear();
      const today = LIVE.today() || new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
      // a show is "finished" once its day is past, or (today) once it has results
      // and is no longer live — those drop to the results section below
      const finished = ([ev]) => ev.date < today || (ev.date === today && !ev.future && !LIVE.showLive(ev));

      const cnt = document.getElementById("evcount");
      let html;
      if (filtering || !isCurrentYear || !hasScores) {
        // filtered / past-season browse: a single flat list, newest first
        const sorted = matched.slice().sort(([a], [b]) =>
          (hasScores ? -1 : 1) * (a.date || "").localeCompare(b.date || "") || a.name.localeCompare(b.name));
        html = sorted.map(rowHtml).join("");
        cnt.textContent = filtering ? `${matched.length} of ${events.length} events match` : "";
      } else {
        // the "what's on" view: the next show-day up front, then a tap-to-open
        // stack of the rest of the upcoming shows, then recent results right
        // beneath them (so last night's scores are one glance away), then the
        // rest of the season behind one more button.
        const unfinished = matched.filter(e => !finished(e))
          .sort(([a], [b]) => (a.date || "").localeCompare(b.date || ""));
        const past = matched.filter(finished)
          .sort(([a], [b]) => (b.date || "").localeCompare(a.date || ""));
        const curDate = unfinished.length ? unfinished[0][0].date : null;
        const current = unfinished.filter(([ev]) => ev.date === curDate);
        const upcoming = unfinished.filter(([ev]) => ev.date !== curDate);
        const recent = past.slice(0, 2), older = past.slice(2);
        const plur = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
        html =
          (current.length ? current.map(rowHtml).join("")
            : "") +
          (upcoming.length ? sectionBtn("up", `${plur(upcoming.length, "more upcoming event")}`, upOpen)
            + (upOpen ? upcoming.map(rowHtml).join("") : "") : "") +
          (recent.length ? `<div class="evsectlabel">Recent results</div>` + recent.map(rowHtml).join("") : "") +
          (older.length ? sectionBtn("past", `${plur(older.length, "earlier show")}`, pastOpen)
            + (pastOpen ? older.map(rowHtml).join("") : "") : "");
        cnt.textContent = "";
      }
      list.innerHTML = html || "<div class='card'><div class='empty'>No events match those filters.</div></div>";
      list.querySelectorAll(".evsection").forEach(b => b.onclick = () => {
        if (b.dataset.sec === "up") upOpen = !upOpen; else pastOpen = !pastOpen;
        render();
      });
      list.querySelectorAll(".evrow").forEach(row => {
        row.querySelector(".evhead").onclick = () => toggle(row);
      });
      if (allOpen) list.querySelectorAll(".evrow").forEach(row => toggle(row, true));
    }

    let allOpen = false;
    let upOpen = false, pastOpen = false;
    // filters survive tab switches for the session
    let savedF = {};
    try { savedF = JSON.parse(sessionStorage.getItem("cad-shows-f") || "{}"); } catch (e) {}
    const corpsPick = new Set();
    let fClsVal = clsList.includes(savedF.cls) ? savedF.cls : "";
    const fQEl = document.getElementById("fQ");
    if (savedF.q) fQEl.value = savedF.q;
    const persistF = () => {
      try {
        sessionStorage.setItem("cad-shows-f",
          JSON.stringify({ cls: fClsVal, corps: [...corpsPick], q: fQEl.value || "" }));
      } catch (e) {}
    };
    singleSelect(document.getElementById("fCls"), {
      label: "All classes",
      options: [{ value: "", label: "All classes" }, ...clsList.map(c => ({ value: c, label: c }))],
      value: fClsVal,
      onChange: v => { fClsVal = v || ""; persistF(); allOpen = false; syncToggle(); render(); },
    });
    fQEl.addEventListener("input", () => { persistF(); allOpen = false; syncToggle(); render(); });
    // corps picker: see just one corps' summer (favorites are one tap away)
    const seasonCorps = [...new Set(events.flatMap(ev => [
      ...(ev.lineup || []),
      ...(ev.classes || []).flatMap(c => (c.results || []).map(r => r.corps)),
    ]))].sort();
    (savedF.corps || []).filter(c => seasonCorps.includes(c)).forEach(c => corpsPick.add(c));
    multiSelect(document.getElementById("fCorps"), {
      label: "All corps", searchable: seasonCorps.length > 12, bulk: true, bulkAll: false,
      presets: FAVS.list().length ? [{ label: "★ Favorites", values: () => FAVS.list().filter(c => seasonCorps.includes(c)) }] : [],
      options: seasonCorps.map(c => ({ value: c, label: c })),
      selected: corpsPick,
      onChange: () => { persistF(); allOpen = false; syncToggle(); render(); },
    });
    const toggleBtn = document.getElementById("toggleAll");
    function syncToggle() { toggleBtn.textContent = allOpen ? "Collapse all ▴" : "Expand all ▾"; }
    toggleBtn.onclick = () => {
      allOpen = !allOpen;
      upOpen = pastOpen = allOpen; // reveal (or hide) every section too
      render();                    // repaint reveals the sections; render opens the bodies when allOpen
      if (!allOpen) list.querySelectorAll(".evrow").forEach(r => toggle(r, false));
      syncToggle();
    };
    // filters collapse behind a toggle — default is just the show list
    const fPanel = document.getElementById("fPanel");
    document.getElementById("fCls").hidden=!clsList.length;
    const fToggleBtn = document.getElementById("fToggle");
    const anyFilter = () => !!(fClsVal || corpsPick.size || (fQEl.value || "").trim());
    function syncFilterBtn() {
      fToggleBtn.setAttribute("aria-expanded", String(!fPanel.hidden));
      fToggleBtn.textContent = (anyFilter() ? "Filters ● " : "Filters ") + (fPanel.hidden ? "▾" : "▴");
    }
    fToggleBtn.onclick = () => { fPanel.hidden = !fPanel.hidden; syncFilterBtn(); };
    if (anyFilter()) fPanel.hidden = false; // reveal it so an active filter isn't a mystery
    syncFilterBtn();
    render();

    // Live running-order tracker: while a show runs today, keep the LIVE pills
    // in any open schedule current — the badge walks down the running order as
    // each corps takes the field. Repaints only the schedule rows (leaving the
    // rest of the card untouched) and only when the performing set changes.
    // Self-stops once the Shows view is torn down.
    const todayET = LIVE.today() || new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    if (events.some(e => Array.isArray(e.schedule) && e.schedule.length && e.date === todayET)) {
      const tick = setInterval(async () => {
        if (stale() || !document.body.contains(list)) { clearInterval(tick); return; }
        await LIVE.refresh(true).catch(() => {});
        // keep every row's header LIVE badge honest (drops when a show completes),
        // and repaint any open running order so the pills track the clock
        list.querySelectorAll(".evrow").forEach(row => {
          const ev = events[+row.dataset.i]; if (!ev) return;
          const on = LIVE.showLive(ev);
          const hdr = row.querySelector(".evhdr-live");
          if (hdr) hdr.innerHTML = on ? " " + LIVE_BADGE : "";
          row.classList.toggle("evlive", on);
          const tb = row.querySelector("tbody.evsched");
          if (tb && !row.querySelector(".evbody").hidden) tb.innerHTML = scheduleRowsHtml(ev);
        });
      }, 30000);
    }
  }

  /* ===== judge-level recap sheets =====
     The official sheet at full fidelity: every judge's sub-scores with the
     sheet's own per-caption ranks. recaps/<year>.json is built straight from
     the published header hierarchy — nothing here is derived. */
  async function recapEvent(year, evName, evDate) {
    if (+year < 2013) return null; // sheets only exist for the DCI.org era
    let rec;
    try { rec = await data(`recaps/${year}.json`); } catch (e) { return null; }
    return (rec.events || []).find(e => e.e === evName && (!evDate || e.d === evDate)) || null;
  }

  /* ===== "Caption Winners Card" call-to-action =====
     The shareable card is the best thing in the captions data, so it gets a
     loud, obvious entry point — the same treatment the corps page gives its
     season card — at the TOP of every captions block. */
  const CAP_CTA_INNER =
    `<span class="capcta-ic">${icoSvg(ICO_TROPHY, 19)}</span>` +
    '<span class="capcta-t"><b>Caption Winners Card</b></span>' +
    '<span class="capcta-go">Open →</span>';
  const capCta = (attrs = "") => `<button type="button" class="capcta"${attrs}>${CAP_CTA_INNER}</button>`;
  // `info` may be a function so the button can read the currently-picked show
  function wireCapCta(btn, info) {
    if (!btn) return;
    const note = msg => `<span class="capcta-ic">${icoSvg(ICO_TROPHY, 19)}</span><span class="capcta-t"><b>${esc(msg)}</b></span>`;
    btn.onclick = () => {
      if (!window.CadWrapped || !window.CadWrapped.captionsCard) return;
      const i = typeof info === "function" ? info() : info;
      if (!i) return;
      btn.disabled = true;
      btn.innerHTML = note("Creating card…");
      const restore = () => { btn.disabled = false; btn.innerHTML = CAP_CTA_INNER; };
      window.CadWrapped.captionsCard(i).then(ok => {
        if (ok) return restore();
        btn.disabled = false;
        btn.innerHTML = note("No caption sheet for this show yet");
        setTimeout(() => { if (btn.isConnected) restore(); }, 1900);
      }).catch(restore);
    };
  }

  // Hierarchical sheet: caption group → judge sub-caption → sub-scores.
  // Rank sits under every value; gold marks each column's leader. Tap a
  // caption, judge, or column header to re-rank the sheet by it.
  function renderRecapSheet(host, cd, opts = {}) {
    const cols = [];   // flat column meta; index i addresses vals[i] / ranks[i]
    const groups = [];
    for (const g of cd.groups) {
      const gm = { n: g.n, subs: [], first: cols.length };
      for (const s of g.subs) {
        const sm = { n: s.n, j: s.j, first: cols.length };
        for (const cl of s.cols) cols.push({ label: cl, kind: "c" });
        sm.totI = cols.length;
        cols.push({ label: "Tot", kind: "st" });
        gm.subs.push(sm);
      }
      gm.totI = cols.length;
      cols.push({ label: "Tot", kind: "gt" });
      gm.span = cols.length - gm.first;
      groups.push(gm);
    }
    const iSub = cols.length; cols.push({ label: "Sub", kind: "sub" });
    const iPen = cols.length; cols.push({ label: "Pen", kind: "pen" });
    const iTot = cols.length; cols.push({ label: "Total", kind: "tot" });

    // who won each caption — the sheet's headline, stated plainly.
    // Always computed over the FULL sheet, not the filtered view.
    const shortSub = n => n.replace(/^General Effect/, "GE")
      .replace(/^Visual\s*[-–]\s*/, "Visual ").replace(/^Music\s*[-–]\s*Analysis/, "Music Analysis")
      .replace(/^Music\s*[-–]\s*/, "");
    const winnerOf = i => {
      let hi = -1, names = [];
      for (const r of cd.rows) {
        const v = r[1][i];
        if (v == null) continue;
        if (v > hi) { hi = v; names = [r[0]]; }
        else if (v === hi && !names.includes(r[0])) names.push(r[0]);
      }
      return hi > 0 ? names.join(" & ") : null;
    };
    // the caption-winners strip is redundant wherever the shareable Winners
    // Card sits above the sheet (the captions page), so it can be suppressed
    let winStrip = "";
    if (!opts.hideWins) {
      const winChips = [];
      for (const g of groups) {
        const w = winnerOf(g.totI);
        if (w) winChips.push(`<span class="cw-main"><b>${esc(g.n)}</b> ${esc(w)}</span>`);
        for (const s of g.subs) {
          const ws = winnerOf(s.totI);
          if (ws) winChips.push(`<span><b>${esc(shortSub(s.n))}</b> ${esc(ws)}</span>`);
        }
      }
      winStrip = winChips.length
        ? `<div class="capwins" title="Caption winners on this sheet"><span class="cw-ico">${icoSvg(ICO_TROPHY, 14)}</span>${winChips.join("")}</div>` : "";
    }
    // heavier rule where a caption group starts, so the blocks read at a glance
    const gb = new Set(groups.map(g => g.first));
    gb.add(iSub);
    let sortI = iTot;

    const fmt = (v, kind) => v == null ? "—"
      : kind === "c" || kind === "st" ? (+v).toFixed(2)
      : kind === "pen" ? (+v ? (+v).toFixed(2) : "—")
      : (+v).toFixed(3);

    function paint() {
      let rows = cd.rows;
      if (opts.pick && opts.pick.size) rows = rows.filter(r => opts.pick.has(r[0]));
      rows = rows.slice().sort((a, b) => (b[1][sortI] ?? -1) - (a[1][sortI] ?? -1));
      const best = cols.map((c, i) => c.kind === "pen" ? null
        : Math.max(...rows.map(r => (r[1][i] == null ? -1 : r[1][i]))));
      // quick-jump chips: the sheet is wide, so hop straight to a caption block
      const chips = `<div class="rjump">${groups.map((g, gi) =>
        `<button type="button" class="rjbtn" data-g="${gi}">${esc(g.n)}</button>`).join("")}<button type="button" class="rjbtn" data-g="end">Totals</button></div>`;
      host.innerHTML = `${winStrip}${chips}<div class="tscroll"><table class="t sticky1 rt"><thead>
        <tr><th rowspan="3">Corps</th>${groups.map(g =>
          `<th colspan="${g.span}" class="rgrp gb" data-c="${g.totI}">${esc(g.n)}</th>`).join("")}<th rowspan="3" class="num gb" data-c="${iSub}">Sub</th><th rowspan="3" class="num" data-c="${iPen}">Pen</th><th rowspan="3" class="num" data-c="${iTot}">Total</th></tr>
        <tr>${groups.map(g => g.subs.map(s =>
          `<th colspan="${s.totI - s.first + 1}" class="rsub${s.first === g.first ? " gb" : ""}" data-c="${s.totI}">${esc(s.n)}${s.j && s.j !== "." ? `<small>${esc(s.j)}</small>` : ""}</th>`).join("") +
          `<th rowspan="2" class="num${g.subs.length ? "" : " gb"}" data-c="${g.totI}">Tot</th>`).join("")}</tr>
        <tr>${groups.map(g => g.subs.map(s =>
          cols.slice(s.first, s.totI).map((c, k) =>
            `<th class="num${s.first + k === g.first ? " gb" : ""}" data-c="${s.first + k}">${esc(c.label)}</th>`).join("") +
          `<th class="num" data-c="${s.totI}">Tot</th>`).join("")).join("")}</tr>
        </thead><tbody>
        ${rows.map(r => `<tr><td>${corpsLink(r[0])}</td>${cols.map((c, i) => {
          const v = r[1][i], rk = r[2][i];
          const win = c.kind !== "pen" && v != null && (rk == null ? v === best[i] && best[i] > 0 : rk === 1);
          return `<td class="num${win ? " capwin" : ""}${gb.has(i) ? " gb" : ""}"><b>${fmt(v, c.kind)}</b><i>${rk == null ? "" : rk}</i></td>`;
        }).join("")}</tr>`).join("")}
        </tbody></table></div>`;
      host.querySelectorAll("th[data-c]").forEach(th => {
        if (+th.dataset.c === sortI) th.classList.add("on");
        th.onclick = () => { sortI = +th.dataset.c; paint(); };
      });
      const sc = host.querySelector(".tscroll");
      host.querySelectorAll(".rjbtn").forEach(bt => bt.onclick = () => {
        const firstTd = sc.querySelector("tbody td:first-child");
        const stickyW = firstTd ? firstTd.offsetWidth : 120;
        if (bt.dataset.g === "end") {
          sc.scrollTo({ left: sc.scrollWidth, behavior: "smooth" });
          return;
        }
        const th = sc.querySelectorAll("th.rgrp")[+bt.dataset.g];
        if (th) sc.scrollTo({ left: Math.max(0, th.offsetLeft - stickyW - 6), behavior: "smooth" });
      });
    }
    paint();
    return { repaint: paint };
  }

  async function viewEvent(year, idx, stale, qs) {
    setNav("events");
    // ?c=<corps> — set by score-alert deep links: emphasize that corps' row
    // and bring it into view so a tapped notification lands on the result
    const focus = (() => { try { return new URLSearchParams(qs || "").get("c") || ""; } catch (e) { return ""; } })();
    const events = await data(`seasons/${year}.json`);
    if (stale()) return;
    const ev = events[+idx];
    if (!ev) { app.innerHTML = "<div class='empty'>Event not found.</div>"; return; }

    // judge-level recap when available; verified caption summary as fallback
    // (recaps only exist for the DCI.org era — skip the fetch for old years)
    let capRows = [];
    let recEv = null;
    const canSeeCaptions = +year >= 2013 && await window.CadPlus.active();
    try {
      if (canSeeCaptions) {
        recEv = await recapEvent(year, ev.name, ev.date);
        const all = await data(`captions/${year}.json`);
        capRows = all.filter(r => r[1] === ev.name && (!ev.date || r[0] === ev.date));
      }
    } catch (e) { /* captions not built for this season */ }
    if (stale()) return; // bail whether the captions fetch succeeded or not
    const recByClass = new Map(((recEv && recEv.classes) || []).map(c => [c.c, c]));
    const capByClass = new Map();
    capRows.forEach(r => {
      const arr = capByClass.get(r[2]) || [];
      arr.push(r);
      capByClass.set(r[2], arr);
    });
    const CAP_HEAD = [["ge", "GE"], ["vp", "VP"], ["va", "VA"], ["cg", "CG"], ["br", "BR"], ["ma", "MA"], ["pc", "PC"], ["tot", "Total"]];
    const CIDX = { date: 0, event: 1, cls: 2, corps: 3, ge1: 4, ge2: 5, ge: 6, vp: 7, va: 8, cg: 9, vis: 10, br: 11, ma: 12, pc: 13, mus: 14, pen: 15, tot: 16 };
    const capTable = (cls, ci) => {
      const rows = (capByClass.get(cls) || []).slice().sort((a, b) => b[CIDX.tot] - a[CIDX.tot]);
      if (!rows.length) return "";
      // gold on each caption's best so the winner reads at a glance
      const best = {};
      CAP_HEAD.forEach(([k]) => { best[k] = Math.max(...rows.map(r => r[CIDX[k]] == null ? -1 : r[CIDX[k]])); });
      const FLAT_WINS = [["ge", "GE"], ["vp", "Visual Prof."], ["va", "Visual Analysis"], ["cg", "Color Guard"], ["br", "Brass"], ["ma", "Music Analysis"], ["pc", "Percussion"]];
      const winChips = FLAT_WINS.map(([k, label]) => {
        const names = rows.filter(r => r[CIDX[k]] != null && r[CIDX[k]] === best[k] && best[k] > 0).map(r => r[CIDX.corps]);
        return names.length ? `<span${k === "ge" ? ' class="cw-main"' : ""}><b>${esc(label)}</b> ${esc([...new Set(names)].join(" & "))}</span>` : "";
      }).join("");
      return h`<h3 class="evcls" style="margin-top:14px">Caption Breakdown <span class="kicker">verified against the official recap · gold marks the caption winner · tap a column to sort</span></h3>
        ${winChips ? `<div class="capwins"><span class="cw-ico">${icoSvg(ICO_TROPHY, 14)}</span>${winChips}</div>` : ""}
        <div class="tscroll"><table class="t sticky1 capsort"><thead><tr><th>Corps</th>${CAP_HEAD.map(([k, l]) => `<th class="num" data-sort="${k}">${l}</th>`).join("")}</tr></thead><tbody class="evcap" data-ci="${ci}">
        ${rows.map(r => `<tr><td>${corpsLink(r[CIDX.corps])}</td>${CAP_HEAD.map(([k]) => {
          const v = r[CIDX[k]];
          const win = v != null && v === best[k] && best[k] > 0;
          return `<td class="num${k === "tot" ? " score" : ""}${win ? " capwin" : ""}">${v == null ? "—" : (+v).toFixed(k === "tot" ? 3 : 2)}</td>`;
        }).join("")}</tr>`).join("")}
        </tbody></table></div>${CAP_KEY_NOTE}`;
    };
    // the full official sheet beats the summary — show it whenever it parsed.
    // The shareable card leads the block so it's the first thing you see.
    const capSection = (cls, ci) => {
      const sheet = recByClass.has(cls)
        ? h`<h3 class="evcls" style="margin-top:14px">Official Recap <span class="kicker">every judge, every caption · rank under each score · gold marks the leader · tap a judge or column to sort</span></h3>
           <div class="rcmount" data-cls="${esc(cls)}"></div>`
        : capTable(cls, ci);
      if (!sheet) return "";
      return `<div class="capctawrap">${capCta(` data-cls="${esc(cls)}"`)}</div>` + sheet;
    };

    app.innerHTML = h`
      <div class="crumbs"><a href="#/events?y=${year}">Shows</a> / <a href="#/events?y=${year}">${year}</a> / ${esc(ev.name)}</div>
      <h1 class="page">${esc(ev.name)}</h1>
      <p class="lede">${esc(fmtDateY(ev.date) || ev.date_display || "")}${ev.location ? " · " + esc(ev.location) : ""}${ev.url ? h` · <a href="${encodeURI(ev.url)}" target="_blank" rel="noopener">source ↗</a>` : ""}</p>
      ${!canSeeCaptions && ev.has_recap ? window.CadPlus.card() : ""}
      <button id="evShare" class="favtoggle" style="margin:0 0 12px" title="Share this show">${SHARE_SVG} Share</button>
      ${(ev.classes || []).map((c, ci) => h`
        <div class="card cardgap"><h2>${esc(c.label || c.class)}</h2>
        <div class="tscroll"><table class="t"><thead><tr><th>#</th><th>Corps</th><th class="num">Score</th></tr></thead><tbody class="evres" data-ci="${ci}">
        ${c.results.map(r => `<tr${FAVS.has(r.corps) || r.corps === focus ? ` class="favrow"${r.corps === focus ? ' data-focus="1"' : ""}` : ""}><td class="rank">${r.place ?? "—"}</td><td>${corpsLink(r.corps)}</td><td class="num score">${score3(r.score)}</td></tr>`).join("")}
        </tbody></table></div>
        ${capSection(c.class, ci)}</div>`).join("")}
      ${canSeeCaptions && ev.recap_url ? `<p style="font-size:12.5px;color:var(--muted)"><a href="${encodeURI(ev.recap_url)}" target="_blank" rel="noopener">Official recap on DCI.org ↗</a></p>` : ""}
      ${ev.location ? `<p style="font-size:12.5px;color:var(--muted)"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.venue || (ev.name || "") + " " + ev.location)}" target="_blank" rel="noopener">Venue map ↗</a></p>` : ""}`;
    wireShare("evShare", `${ev.name} · Cadence`);
    document.querySelectorAll(".capcta").forEach(btn => wireCapCta(btn,
      () => ({ year: +year, date: ev.date, event: ev.name, cls: btn.dataset.cls })));
    document.querySelectorAll(".rcmount").forEach(m => {
      const rc = recByClass.get(m.dataset.cls);
      if (rc) renderRecapSheet(m, rc);
    });
    document.querySelectorAll(".evres, .evcap").forEach(tb => collapseRows(tb, 5, "corps"));
    // deep-linked corps: expand its table if the collapse hid it, then bring
    // the row into view (instant — no animation to fight reduced-motion)
    const focusRow = focus && document.querySelector('tr[data-focus="1"]');
    if (focusRow) {
      if (focusRow.classList.contains("hid")) {
        const wrap = (focusRow.closest(".tscroll") || {}).nextElementSibling;
        const btn = wrap && wrap.querySelector && wrap.querySelector("button");
        if (btn) btn.click();
      }
      setTimeout(() => { try { focusRow.scrollIntoView({ block: "center" }); } catch (e) {} }, 60);
    }
    // tap a caption header to re-rank the sheet by that caption
    document.querySelectorAll(".capsort").forEach(table => {
      table.querySelectorAll("th[data-sort]").forEach(th => th.onclick = () => {
        const k = th.dataset.sort;
        const tb = table.tBodies[0];
        const rowsArr = [...tb.rows];
        const idx = [...table.tHead.rows[0].cells].indexOf(th);
        rowsArr.sort((a, b) => {
          const av = parseFloat(a.cells[idx].textContent) || -1;
          const bv = parseFloat(b.cells[idx].textContent) || -1;
          return bv - av;
        });
        rowsArr.forEach(r => tb.appendChild(r));
        rowsArr.forEach(r => r.classList.remove("hid"));
        const wrap = (tb.closest(".tscroll") || {}).nextElementSibling;
        if (wrap && wrap.classList && wrap.classList.contains("expandwrap")) wrap.remove();
      });
    });
  }

  /* ============ CAPTIONS ============ */
  async function viewCaptions(qs, stale) {
    setNav("captions");
    let cindex;
    try { cindex = await data("captions/index.json"); }
    catch (e) {
      if (!stale()) app.innerHTML = "<div class='card'><div class='empty'>Caption data builds with the next data run.</div></div>";
      return;
    }
    if (stale()) return;
    if (!cindex.seasons?.length) { app.innerHTML = dataSubNav("captions") + "<div class=card>No caption sheets are available yet.</div>"; return; }
    const cols = cindex.cols;
    const seasons = cindex.seasons.map(s => s.year).sort((a, b) => b - a);
    const params = Object.fromEntries(new URLSearchParams(qs));
    let year = +params.y && seasons.includes(+params.y) ? +params.y : seasons[0];

    app.innerHTML = `
      ${dataSubNav("captions")}
      <h1 class="page">Caption Scores</h1>
      <div class="filters">
        <div id="capYear"></div>
        <div id="capCls"></div>
      </div>
      <div class="card">
        <h2 id="showCmpTitle">Show Recap <span class="sub">the official judge-by-judge sheet — rank under each score, gold marks each caption's leader</span></h2>
        <div class="filters" style="margin:2px 0 8px"><div id="showSel"></div><div id="showCorpsSel"></div></div>
        <div class="capctawrap">${capCta(' id="showCapCta"')}</div>
        <div id="showCmpBody"><div class="empty">Pick a show above.</div></div>
      </div>
      <div class="secdiv">All-Time</div>
      <div class="card">
        <h2 class="collhead"><button type="button" class="collbtn" id="titlesTog" aria-controls="titlesWrap" aria-expanded="false">
          <span class="collttl">Caption Titles <span class="sub" id="titlesSub"></span></span>
          <span class="collchev" aria-hidden="true">${CHEVRON_SVG}</span>
        </button></h2>
        <div id="titlesWrap" hidden>
          <div class="filters" style="margin:2px 0 8px">
            <div id="titlesCaps"></div>
            <button class="tab" id="titlesMode">Career totals</button>
          </div>
          <div id="titlesBody"><div class="loading">Loading…</div></div>
          ${CAP_KEY_NOTE}
          <p class="capkey">* one or more recap rows for that night couldn't be fully verified — the winner shown leads among verified scores</p>
        </div>
      </div>`;


    // the card follows whatever show + class is picked above it
    wireCapCta(document.getElementById("showCapCta"), () => {
      const v = ssShow && ssShow.get();
      if (!v) return null;
      const [d, evName] = String(v).split("|");
      return { year, date: d, event: evName, cls };
    });

    let rows = [];
    let recapsYr = []; // judge-level sheets for the picked year
    let cls = params.c || "";
    let loadGen = 0; // guards against out-of-order season loads

    const iDate = () => cols.indexOf("date"), iEv = () => cols.indexOf("event"),
      iCls = () => cols.indexOf("class"), iCorps = () => cols.indexOf("corps");

    function classesIn(rs) { return sortClasses([...new Set(rs.map(r => r[iCls()]))]); }

    // --- show recap sheet: one show, all corps, judge by judge ---
    let ssShow = null;
    let msShowCorps = null;
    const showPick = new Set();
    let showPickKey = ""; // reseed the corps filter when the show changes
    let showCorpsN = 0;   // sheet size backing the "All corps" summary
    function renderShowCmp() {
      const body = document.getElementById("showCmpBody");
      if (!body) return;
      const shows = [];
      const seen = new Set();
      const judged = new Set(); // shows with a full judge-level sheet
      for (const e of recapsYr) {
        if (!e.d || !(e.classes || []).some(c => c.c === cls)) continue;
        const key = e.d + "|" + e.e;
        judged.add(key);
        if (!seen.has(key)) { seen.add(key); shows.push({ d: e.d, ev: e.e }); }
      }
      for (const r of rows) {
        if (r[iCls()] !== cls || !r[iDate()]) continue;
        const key = r[iDate()] + "|" + r[iEv()];
        if (!seen.has(key)) { seen.add(key); shows.push({ d: r[iDate()], ev: r[iEv()] }); }
      }
      shows.sort((a, b) => b.d.localeCompare(a.d));
      const corpsSel = document.getElementById("showCorpsSel");
      const ctaWrap = document.querySelector("#showCapCta") && document.querySelector("#showCapCta").parentElement;
      if (ctaWrap) ctaWrap.hidden = !shows.length; // nothing to card up without a sheet
      if (!shows.length) {
        body.innerHTML = "<div class='empty'>No verified recaps for this class yet.</div>";
        if (ssShow) ssShow.setOptions([]);
        if (corpsSel) corpsSel.style.display = "none";
        return;
      }
      const opts = shows.map(sh => ({ value: sh.d + "|" + sh.ev, label: sh.ev, hint: fmtDateY(sh.d) }));
      if (!ssShow) {
        ssShow = singleSelect(document.getElementById("showSel"), {
          label: "Pick a show…", searchable: shows.length > 6, searchHint: true,
          options: opts, value: opts.some(o=>o.value===params.e) ? params.e : opts[0].value,
          onChange: renderShowCmp,
        });
      } else {
        ssShow.setOptions(opts);
        if (!opts.some(o => o.value === ssShow.get())) ssShow.set(opts[0].value);
      }
      const [d, evName] = String(ssShow.get()).split("|");

      const selected = new URLSearchParams({y:year,e:ssShow.get(),c:cls});
      if(showPickKey==="" && params.performer)selected.set("performer",params.performer);
      history.replaceState(null,"","#/captions?"+selected);

      // full judge-level sheet when the official recap parsed
      const rev = recapsYr.find(e => e.d === d && e.e === evName);
      const rc = rev && (rev.classes || []).find(c => c.c === cls);
      if (rc) {
        const names = rc.rows.map(r => r[0]);
        showCorpsN = names.length;
        const key = d + "|" + evName + "|" + cls;
        if (showPickKey !== key) {
          const requested=!showPickKey && params.e===ssShow.get() && names.includes(params.performer);
          showPickKey = key;
          showPick.clear();
          if(requested)showPick.add(params.performer);
          else names.forEach(n => showPick.add(n));
        }
        const corpsOpts = names.map(n => ({ value: n, label: n }));
        if (corpsSel) {
          corpsSel.style.display = "";
          if (!msShowCorps) {
            msShowCorps = multiSelect(corpsSel, {
              label: "All corps", bulk: true,
              summary: () => !showPick.size || showPick.size === showCorpsN ? "All corps" : null,
              options: corpsOpts, selected: showPick,
              onChange: renderShowCmp,
            });
          } else {
            msShowCorps.setOptions(corpsOpts);
          }
        }
        body.innerHTML = "";
        const mount = document.createElement("div");
        body.appendChild(mount);
        // the Winners Card above the sheet already states who took each caption
        renderRecapSheet(mount, rc, { pick: showPick, hideWins: true });
        const foot = document.createElement("p");
        foot.className = "capkey";
        foot.style.marginTop = "8px";
        foot.textContent = `${evName} · ${fmtDateY(d)} · ${rc.rows.length} corps · rank under each score · tap a caption, judge, or column to sort`;
        body.appendChild(foot);
        return;
      }
      if (corpsSel) corpsSel.style.display = "none";

      // fallback: reconciled caption totals (older sheets the parser passed on)
      const iTot = cols.indexOf("tot");
      const sheet = rows.filter(r => r[iCls()] === cls && r[iDate()] === d && r[iEv()] === evName)
        .sort((a, b) => (b[iTot] || 0) - (a[iTot] || 0));
      const HEAD = [["ge1", "GE1"], ["ge2", "GE2"], ["ge", "GE"], ["vp", "VP"], ["va", "VA"], ["cg", "CG"], ["vis", "VIS"],
        ["br", "BR"], ["ma", "MA"], ["pc", "PC"], ["mus", "MUS"], ["pen", "Pen"], ["tot", "Total"]];
      // the best value in each caption wins the gold cell (penalty: no winner)
      const best = {};
      for (const [k] of HEAD) {
        if (k === "pen") continue;
        const i = cols.indexOf(k);
        best[k] = Math.max(...sheet.map(r => r[i] == null ? -1 : r[i]));
      }
      // (no caption-winners strip here — the Winners Card above covers it)
      body.innerHTML = `<div class="tscroll"><table class="t sticky1 showcmp"><thead><tr><th>Corps</th>${HEAD.map(([k, l]) =>
          `<th class="num" data-c="${cols.indexOf(k)}">${l}</th>`).join("")}</tr></thead><tbody>
        ${sheet.map(r => `<tr><td>${corpsLink(r[iCorps()])}</td>${HEAD.map(([k]) => {
          const i = cols.indexOf(k);
          const v = r[i];
          const win = k !== "pen" && v != null && v === best[k] && best[k] >= 0;
          return `<td class="num${k === "tot" ? " score" : ""}${win ? " capwin" : ""}">${v == null ? "—" : (+v).toFixed(k === "tot" ? 3 : 2)}</td>`;
        }).join("")}</tr>`).join("")}
      </tbody></table></div>
      <p class="capkey" style="margin-top:8px">${esc(evName)} · ${esc(fmtDateY(d))} · ${sheet.length} corps · tap a column to sort</p>${CAP_KEY_NOTE}`;
      body.querySelectorAll("th[data-c]").forEach(th => th.onclick = () => {
        const i = +th.dataset.c;
        const tb = body.querySelector("tbody");
        [...tb.rows].sort((a, b) => {
          const idx = [...th.parentNode.children].indexOf(th);
          return (parseFloat(b.cells[idx].textContent) || -1) - (parseFloat(a.cells[idx].textContent) || -1);
        }).forEach(rw => tb.appendChild(rw));
      });
    }

    let ssCls = null;
    function renderClassTabs() {
      const cl = classesIn(rows);
      const opts = cl.map(c => ({ value: c, label: c }));
      if (!ssCls) {
        ssCls = singleSelect(document.getElementById("capCls"), {
          label: "Class", options: opts, value: cls,
          onChange: v => { cls = v; renderShowCmp(); renderTitles(); },
        });
      } else {
        ssCls.setOptions(opts);
        ssCls.set(cls);
      }
    }

    async function loadYear() {
      const gen = ++loadGen;
      let got, gotRec;
      try { got = await data(`captions/${year}.json`); }
      catch (e) { got = []; }
      try { gotRec = ((await data(`recaps/${year}.json`)) || {}).events || []; }
      catch (e) { gotRec = []; }
      if (stale() || gen !== loadGen) return; // navigated away or picked another year
      rows = got;
      recapsYr = gotRec;
      const cl = classesIn(rows);
      cls = cl.includes(cls) ? cls : (cl[0] || "");
      renderClassTabs();
      renderShowCmp();
      renderTitles();

    }

    // ---- caption titles: who took each caption at the championships ----
    // [key, column code, picker label]
    const TITLE_CAPS = [["ge", "GE", "General Effect"], ["vis", "VIS", "Visual Total"], ["vp", "VP", "Visual Proficiency"], ["va", "VA", "Visual Analysis"],
      ["cg", "CG", "Color Guard"], ["mus", "MUS", "Music Total"], ["br", "BR", "Brass"], ["ma", "MA", "Music Analysis"], ["pc", "PC", "Percussion"]];
    const titleSel = new Set(["ge", "br", "pc", "cg"]);
    let titlesMode = "years";
    let titlesData = null;
    let titlesOpen = false; // Caption Titles is collapsed by default
    multiSelect(document.getElementById("titlesCaps"), {
      label: "Pick captions…", bulk: true,
      options: TITLE_CAPS.map(([k, , full]) => ({ value: k, label: full })),
      selected: titleSel, onChange: renderTitles,
    });
    document.getElementById("titlesMode").onclick = () => {
      titlesMode = titlesMode === "years" ? "career" : "years";
      document.getElementById("titlesMode").textContent = titlesMode === "years" ? "Career totals" : "By year";
      renderTitles();
    };
    const titlesTog = document.getElementById("titlesTog");
    const titlesWrap = document.getElementById("titlesWrap");
    titlesTog.closest(".card").classList.add("collapsed");
    titlesTog.onclick = () => {
      titlesOpen = !titlesOpen;
      titlesWrap.hidden = !titlesOpen;
      titlesTog.setAttribute("aria-expanded", titlesOpen ? "true" : "false");
      titlesTog.closest(".card").classList.toggle("collapsed", !titlesOpen);
      if (titlesOpen) renderTitles();
    };
    async function renderTitles() {
      if (!titlesOpen) return; // collapsed by default — build the table only when opened
      if (!titlesData) titlesData = await data("caption_titles.json").catch(() => ({}));
      const el = document.getElementById("titlesBody");
      if (stale() || !el) return;
      const list = (titlesData[cls] || []).slice().sort((a, b) => b.y - a.y);
      const capsShown = TITLE_CAPS.filter(([k]) => titleSel.has(k));
      const sub = document.getElementById("titlesSub");
      if (sub) sub.textContent = `${cls} · best caption score at the championships, every year`;
      if (!list.length || !capsShown.length) {
        el.innerHTML = `<div class='empty'>${capsShown.length ? "No championship recaps for this class yet." : "Pick at least one caption."}</div>`;
        return;
      }
      if (titlesMode === "years") {
        el.innerHTML = `<div class="tscroll"><table class="t"><thead><tr><th>Year</th>${capsShown.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead><tbody id="titleRows">
          ${list.map(e => `<tr><td style="white-space:nowrap"><a href="#/season/${e.y}"><b>${e.y}</b></a>${e.round !== "finals" ? ` <span class="kicker">${esc(e.round)}</span>` : ""}${e.partial ? ` <span class="kicker" title="recap missing: ${esc(e.partial.join(", "))}">partial</span>` : ""}</td>
            ${capsShown.map(([k]) => { const w = e.w[k]; return w ? `<td style="white-space:nowrap"><b>${esc(w[0])}</b> <span class="kicker">${(+w[1]).toFixed(2)}${w[2] ? "*" : ""}</span></td>` : "<td style='color:var(--muted)'>—</td>"; }).join("")}</tr>`).join("")}
        </tbody></table></div>`;
      } else {
        const count = new Map();
        list.forEach(e => capsShown.forEach(([k]) => {
          const w = e.w[k];
          if (!w) return;
          w[0].split(" & ").forEach(name => {
            const c = count.get(name) || { total: 0, per: {} };
            c.total++;
            c.per[k] = (c.per[k] || 0) + 1;
            count.set(name, c);
          });
        }));
        const rowsC = [...count.entries()].sort((a, b) => b[1].total - a[1].total);
        el.innerHTML = `<div class="tscroll"><table class="t"><thead><tr><th>Corps</th>${capsShown.map(([, l]) => `<th class="num">${l}</th>`).join("")}<th class="num">Total</th></tr></thead><tbody id="titleRows">
          ${rowsC.map(([n, c]) => `<tr><td>${corpsLink(n)}</td>${capsShown.map(([k]) => `<td class="num">${c.per[k] || "—"}</td>`).join("")}<td class="num score">${c.total}</td></tr>`).join("")}
        </tbody></table></div>`;
      }
      collapseRows(document.getElementById("titleRows"), 5, titlesMode === "years" ? "seasons" : "corps");
    }

    singleSelect(document.getElementById("capYear"), {
      label: "Season", options: seasons.map(y => ({ value: String(y), label: String(y) })),
      value: String(year),
      onChange: v => { year = +v; loadYear(); },
    });
    await loadYear();
  }

  /* ============ DATABASE ============ */
  const DB = { scores: null, sort: [0, -1] };
  async function loadScores() {
    if (DB.scores) return DB.scores;
    const idx = await data("db/index.json");
    const parts = await Promise.all(idx.map(d => data(`db/perfs_${d.decade}.json`)));
    DB.scores = parts.flat();
    return DB.scores;
  }
  async function loadCaptionRows() {

    const idx = await data("captions/index.json");
    const parts = await Promise.all(idx.seasons.map(s =>
      data(`captions/${s.year}.json`).then(rows => rows.map(r => [s.year, ...r]))));
    return parts.flat();
  }

  // dataset configs: column labels, key row indices, loader
  const DB_SETS = {
    scores: {
      label: "Scores",
      cols: ["Year", "Date", "Event", "Corps", "Class", "Place", "Score"],
      // Place yields the phone's last ~50px to Score: on a 390px screen the
      // two together don't fit, and a score with no place still answers the
      // question; the place is one tap away on the event page.
      corpsIdx: 3, clsIdx: 4, evIdx: 2, dateIdx: 1, scoreCols: [6], narrowHideIdx: [5],
      // On a phone the visible columns get fixed shares of the width, so the
      // table fits by construction. Sizing them to the text instead fitted
      // with 0px to spare in one environment's fonts and overflowed by 10px in
      // CI's — and real phones (SF Pro, Roboto) differ again.
      fitWidths: { 1: 23, 2: 25, 3: 35, 6: 17 },
      load: loadScores,
    },
    captions: {
      label: "Caption Scores",
      cols: ["Year", "Date", "Event", "Class", "Corps",
             "GE1", "GE2", "GE", "VP", "VA", "CG", "VIS",
             "BR", "MA", "PC", "MUS", "Pen", "Total"],
      corpsIdx: 4, clsIdx: 3, evIdx: 2, dateIdx: 1, scoreCols: [17],
      load: loadCaptionRows,
    },
  };

  async function viewDatabase(_m, stale) {
    setNav("data");
    app.innerHTML = `${dataSubNav("database")}<h1 class="page">Database <span id="dbcount" class="kicker"></span></h1>
      <div class="filters" id="dbFilters">
        <div id="dbSet"></div>
        <div id="dbCorps"></div>
        <div id="dbYears"></div>
        <div id="fcls"></div>
        <input class="ctrl" id="fq" placeholder="Search event or corps…">
        <button class="tab" id="dbReset" title="Clear all filters">Reset</button>
        <button class="tab" id="csv">Export CSV</button>
      </div>
      <div class="card"><div id="dbtable"><div class="loading">Loading…</div></div></div>`;

    let setKey = "scores";
    let cfg = DB_SETS[setKey];
    const CHUNK0 = 10;
    let shown = CHUNK0;
    let rows = [];
    let filtered = [];
    const corpsSet = new Set();
    const yearSet = new Set();
    let msDbCorps = null, msDbYears = null;
    let dbGen = 0;

    let fclsVal = "";
    let ssFcls = null;
    const ssSet = singleSelect(document.getElementById("dbSet"), {
      label: "Dataset",
      options: Object.entries(DB_SETS).map(([k, v]) => ({ value: k, label: v.label })),
      value: setKey,
      onChange: v => { setKey = v; initDataset(); },
    });

    async function initDataset() {
      const gen = ++dbGen;
      document.getElementById("dbtable").innerHTML = "<div class='loading'>Loading…</div>";
      cfg = DB_SETS[setKey];
      rows = filtered = [];
      if (setKey === "captions" && !await window.CadPlus.active()) {
        if (!stale() && gen === dbGen) document.getElementById("dbtable").innerHTML = window.CadPlus.card();
        return;
      }
      let got;
      try { got = await cfg.load(); }
      catch (e) {
        const el = document.getElementById("dbtable");
        if (!stale() && el && gen === dbGen) el.innerHTML = "<div class='empty'>This dataset builds with the next data run.</div>";
        return;
      }
      if (stale() || gen !== dbGen || !document.getElementById("dbtable")) return;
      rows = got;
      DB.sort = [cfg.dateIdx, -1];   // freshest shows first
      corpsSet.clear(); yearSet.clear();
      document.getElementById("fq").value = "";

      const years = [...new Set(rows.map(r => r[0]))].sort((a, b) => b - a);
      const classes = sortClasses([...new Set(rows.map(r => r[cfg.clsIdx]).filter(Boolean))]);
      const corpsNames = [...new Set(rows.map(r => r[cfg.corpsIdx]).filter(Boolean))].sort();
      const clsOpts = [{ value: "", label: "All classes" }, ...classes.map(c => ({ value: c, label: c }))];
      fclsVal = "";
      if (!ssFcls) {
        ssFcls = singleSelect(document.getElementById("fcls"), {
          label: "All classes", options: clsOpts, value: "",
          onChange: v => { fclsVal = v || ""; apply(); },
        });
      } else {
        ssFcls.setOptions(clsOpts);
        ssFcls.set("");
      }

      const corpsOpts = corpsNames.map(n => ({ value: n, label: n }));
      const yearOpts = years.map(y => ({ value: String(y), label: String(y) }));
      if (!msDbCorps) {
        msDbCorps = multiSelect(document.getElementById("dbCorps"), {
          label: "All corps", searchable: true, bulk: true, bulkAll: false,
          options: corpsOpts, selected: corpsSet, onChange: apply,
        });
        msDbYears = multiSelect(document.getElementById("dbYears"), {
          label: "All seasons", searchable: years.length > 15, bulk: true,
          presets: [{ label: "Past 5", values: () => years.slice(0, 5) }],
          options: yearOpts, selected: yearSet, onChange: apply,
        });
      } else {
        msDbCorps.setOptions(corpsOpts);
        msDbYears.setOptions(yearOpts);
        msDbCorps.refresh(); msDbYears.refresh();
      }
      apply();
    }

    function apply() {
      shown = CHUNK0;
      const q = document.getElementById("fq").value.trim().toLowerCase();
      const cls = fclsVal;
      filtered = rows.filter(r =>
        (!yearSet.size || yearSet.has(String(r[0]))) &&
        (!corpsSet.size || corpsSet.has(r[cfg.corpsIdx])) &&
        (!cls || r[cfg.clsIdx] === cls) &&
        (!q || (r[cfg.evIdx] || "").toLowerCase().includes(q)
          || (r[cfg.corpsIdx] || "").toLowerCase().includes(q)));
      const [ci, dir] = DB.sort;
      filtered = filtered.slice().sort((a, b) => {
        const av = a[ci], bv = b[ci];
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        return (typeof av === "number" ? av - bv : String(av).localeCompare(String(bv))) * dir;
      });
      render();
    }

    function cellHtml(r, i) {
      if (i === 0) return `<td class="num m-hide" style="text-align:left">${r[0]}</td>`;
      if (i === cfg.dateIdx) return `<td style="color:var(--muted);white-space:nowrap">${fmtDate2(r[i])}</td>`;
      if (i === cfg.corpsIdx) return `<td>${corpsLink(r[i])}</td>`;
      if (i === cfg.clsIdx) return `<td class="m-hide"><span class="pill">${esc(r[i] || "")}</span></td>`;
      if (i === cfg.evIdx) return `<td class="ev-cell">${esc(r[i] || "")}</td>`;
      const hide = (cfg.narrowHideIdx || []).includes(i) ? " m-hide" : "";
      const v = r[i];
      if (typeof v === "number") {
        const strong = cfg.scoreCols.includes(i) ? " score" : "";
        return `<td class="num${strong}${hide}">${cfg.scoreCols.includes(i) ? score3(v) : v.toFixed(v % 1 ? 2 : 0)}</td>`;
      }
      return `<td class="num${hide}">${v ?? "—"}</td>`;
    }

    function render() {
      document.getElementById("dbcount").textContent =
        `· ${filtered.length.toLocaleString()} rows`;
      const [ci, dir] = DB.sort;
      const more = filtered.length - shown;
      document.getElementById("dbtable").innerHTML =
        `<div class="tscroll dense"><table class="t${cfg.fitWidths ? " dbfit" : ""}"><thead><tr>${cfg.cols.map((c, i) =>
          `<th style="cursor:pointer;user-select:none${cfg.fitWidths && cfg.fitWidths[i] ? `;--w:${cfg.fitWidths[i]}%` : ""}" class="${i === 0 || i === cfg.clsIdx || (cfg.narrowHideIdx || []).includes(i) ? "m-hide" : ""}" data-c="${i}">${c}${i === ci ? (dir > 0 ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead><tbody>
        ${filtered.slice(0, shown).map(r =>
          `<tr>${cfg.cols.map((c, i) => cellHtml(r, i)).join("")}</tr>`).join("")}</tbody></table></div>` +
        (more > 0 ? `<div class="expandwrap"><button class="tab" id="dbMore">Show ${Math.min(100, more).toLocaleString()} more ▾ <span class="kicker">(${(shown).toLocaleString()} of ${filtered.length.toLocaleString()})</span></button></div>` : "");
      const mb = document.getElementById("dbMore");
      if (mb) mb.onclick = () => { shown += 100; render(); };
      document.querySelectorAll("#dbtable th").forEach(th => th.onclick = () => {
        const c = +th.dataset.c;
        DB.sort = DB.sort[0] === c
          ? [c, -DB.sort[1]]
          : [c, c === 0 || c === cfg.dateIdx || cfg.scoreCols.includes(c) ? -1 : 1];
        apply();
      });
    }

    document.getElementById("fq").addEventListener("input", apply);
    document.getElementById("dbReset").onclick = () => {
      corpsSet.clear(); yearSet.clear();
      fclsVal = "";
      if (ssFcls) ssFcls.set("");
      document.getElementById("fq").value = "";
      if (msDbCorps) { msDbCorps.refresh(); msDbYears.refresh(); }
      apply();
    };
    document.getElementById("csv").onclick = () => {
      const lines = [cfg.cols.join(",")].concat(filtered.map(r =>
        cfg.cols.map((c, i) => {
          const v = r[i];
          return v == null ? "" : /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
        }).join(",")));
      const blob = new Blob([lines.join("\n")], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `dci-tracker-${setKey}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    };
    await initDataset();
  }

  /* ============ RECORDS ============ */
  /* ============ JUDGES ============
     Every recap names the judge behind each sub-caption and carries their
     score for every corps in the room, which is enough to say three things a
     scoreboard never shows: whether a judge scores above or below the rest of
     the panel on the same corps (tendency), whether they ORDER the field the
     way the panel does (agreement), and how far they spread it.

     These numbers are easy to misread, so the view says what they mean and
     refuses the comparison that would be meaningless: captions carry their own
     offsets (General Effect sits above Color Guard on most sheets), so judges
     are only ever ranked against others of the SAME caption. */
  async function viewJudges(query, stale) {
    setNav("captions");
    return renderJudges(query, stale, {
      prefix: "", noun: "corps", subnav: dataSubNav("judges"),
      href: (o) => `#/judges?y=${o.y}&c=${encodeURIComponent(o.c)}&s=${o.s}`,
      capFilter: () => true, capLabel: c => c,
      vsText: `whether this seat scored above or below the rest of the panel on the same corps at the
        same show, measured against what that caption normally runs. Captions carry their own offsets,
        so judges are only compared with others doing the same job.`,
    });
  }

  /* One Judges view for both circuits; cfg supplies the data prefix, the
     division filter and — because the two circuits are measured differently —
     the plain-language explanation of what "vs caption" means. */
  async function renderJudges(query, stale, cfg) {
    const q = new URLSearchParams(query || "");
    let idx;
    try { idx = await data(`${cfg.prefix}judges/index.json`); } catch (e) { idx = null; }
    if (stale()) return;
    const yearsAll = ((idx && idx.years) || []).filter(y => y.judges > 0 && (!cfg.yearOk || cfg.yearOk(y)));
    if (!yearsAll.length) {
      app.innerHTML = `${cfg.subnav}<h1 class="page">Judges</h1>
        <div class="card"><div class="empty">Judge analysis needs the official recaps, which aren't available yet.</div></div>`;
      return;
    }
    const years = yearsAll.map(y => y.year);
    const year = years.includes(+q.get("y")) ? +q.get("y") : years[0];
    let doc;
    try { doc = await data(`${cfg.prefix}judges/${year}.json`); } catch (e) { doc = null; }
    if (stale()) return;
    if (!doc) {
      app.innerHTML = `${cfg.subnav}<h1 class="page">Judges</h1>
        <div class="card"><div class="empty">No judge data for ${year}.</div></div>`;
      return;
    }
    const all = (doc.judges || []).filter(j => cfg.capFilter(j.caption));
    const captions = Object.keys(doc.captions || {}).filter(cfg.capFilter).sort();
    const cap = captions.includes(q.get("c")) ? q.get("c") : "";
    const sort = ["agreement", "rel", "shows", "spread"].includes(q.get("s")) ? q.get("s") : "agreement";
    const rows = all.filter(j => !cap || j.caption === cap);
    rows.sort((a, b) => {
      const av = a[sort], bv = b[sort];
      if (av == null && bv == null) return b.shows - a.shows || a.judge.localeCompare(b.judge);
      if (av == null) return 1;
      if (bv == null) return -1;
      return bv - av || b.shows - a.shows || a.judge.localeCompare(b.judge);
    });
    const link = (c, s, y) => cfg.href({ y: y ?? year, c: c === null ? cap : c, s: s ?? sort });
    const num = (v, plus) => v == null ? "—" : (plus && v > 0 ? "+" : "") + v.toFixed(plus ? 3 : 2);
    const noVs = all.length && all.every(j => j.rel == null);

    app.innerHTML = `${cfg.subnav}
      <h1 class="page">${yearPickerHtml(year)} ${cfg.title || "Judges"} <span class="kicker">· ${rows.length} of ${all.length} panel seats</span></h1>
      <div class="card">
        <div class="evdone">Built from ${(cfg.rooms ? cfg.rooms(doc) : doc.rooms).toLocaleString()} judged rooms in ${year}. A seat appears once it has
          judged ${doc.floors.shows}+ shows and ${doc.floors.scores}+ ${cfg.noun === "corps" ? "corps" : "units"}.</div>
        ${captions.length ? `<div class="chiprow">
          <a class="yearopt ${cap ? "" : "on"}" href="${link("", null)}">All captions</a>
          ${captions.map(c => `<a class="yearopt ${c === cap ? "on" : ""}" href="${link(c, null)}">${esc(cfg.capLabel(c))}</a>`).join("")}
        </div>` : ""}
        <div class="chiprow">${[["agreement", "Agreement"], ["rel", "Runs high"], ["spread", "Spread"], ["shows", "Shows"]]
          .map(([k, l]) => `<a class="yearopt ${k === sort ? "on" : ""}" href="${link(null, k)}">${l}</a>`).join("")}</div>
        ${rows.length ? `<div class="tscroll"><table class="t"><thead><tr>
          <th>Judge</th><th class="m-hide">Caption</th>
          <th class="num" title="Shows judged">Shows</th>
          <th class="num" title="Score relative to comparable judges — see How to read this">vs caption</th>
          <th class="num" title="How closely this judge's ordering of the field matches the room's">Agreement</th>
          <th class="num m-hide" title="How widely they spread the field">Spread</th>
        </tr></thead><tbody>${rows.map(j => `<tr>
          <td><b>${esc(j.judge)}</b>${cap ? "" : `<div class="evdone" style="padding:0">${esc(cfg.capLabel(j.caption))}</div>`}</td>
          <td class="m-hide">${esc(cfg.capLabel(j.caption))}</td>
          <td class="num">${j.shows}</td>
          <td class="num ${j.rel > 0.05 ? "delta up" : j.rel < -0.05 ? "delta down" : ""}">${j.rel == null
            ? `<span class="kicker" title="No comparable judge sat beside this seat">—</span>` : num(j.rel, true)}</td>
          <td class="num score">${j.agreement == null
            ? `<span class="kicker" title="Needs ${doc.floors.agreement_rooms}+ full rooms; this seat has ${j.agreement_rooms}">—</span>`
            : j.agreement.toFixed(3)}</td>
          <td class="num m-hide">${num(j.spread)}</td>
        </tr>`).join("")}</tbody></table></div>`
        : `<div class="empty">No seats meet the sample floor for ${esc(cfg.title || "this view")} in ${year}.</div>`}
      </div>
      <div class="card">
        <h2>How to read this</h2>
        <p style="margin:0 0 8px"><b>vs caption</b> — ${cfg.vsText}${noVs ? ` <b>No seat this season sat on a
          doubled panel often enough to measure, so this column is empty rather than guessed.</b>` : ""}</p>
        <p style="margin:0 0 8px"><b>Agreement</b> — how closely their ordering of the field matched the room's.
          1.000 means they placed the ${cfg.noun === "corps" ? "corps" : "units"} exactly as the room's final totals did.
          A lower number isn't a mistake: a specialist caption legitimately sees a different show. It is only shown once a
          seat has ${doc.floors.agreement_rooms}+ full rooms behind it — over one or two rooms a perfect score is easy to
          hit by chance and would top this table while meaning nothing.</p>
        <p style="margin:0 0 8px"><b>Spread</b> — how far apart they placed the field. A narrow spread
          compresses the gaps; a wide one separates them.</p>
        <p class="newsnote" style="margin:0">These are descriptive, not a verdict on anyone's judging. They
          come from ${esc(String(cfg.rooms ? cfg.rooms(doc) : doc.rooms))} rooms of published recaps and nothing else.</p>
      </div>`;
    wireYearPicker(years, year, y => { location.hash = link(null, null, y); });
  }

  /* ============ BREAKDOWN ============
     The question a staff member actually asks: where are we losing points,
     to whom, and is it getting better or worse? Everything here comes from
     captions/<year>.json, which already carries each corps' caption line for
     every show, so this is analysis rather than another build step.

     Three answers, in the order they get asked:
       1. Where do we stand, caption by caption, against the class?
       2. Which captions are moving, and which way, across the season?
       3. Against one rival, which captions decide the gap? */
  const CAP_COLS = [
    // [label, row index, is a group total]
    ["GE 1", 4], ["GE 2", 5], ["General Effect", 6, true],
    ["Visual Prof.", 7], ["Visual Analysis", 8], ["Color Guard", 9], ["Visual", 10, true],
    ["Brass", 11], ["Music Analysis", 12], ["Percussion", 13], ["Music", 14, true],
  ];
  const TOTAL_IDX = 16;

  /* One Breakdown for both circuits. Each adapter turns its own caption
     data into rows of {date, event, cls, unit, s: {caption: score}, total} and
     a caption list; everything below that is shared, so a fix to how a rank
     or a margin is computed lands on DCI and WGI at once. */
  async function viewBreakdown(query, stale) {
    setNav("captions");
    const q = new URLSearchParams(query || "");
    let idx;
    try { idx = await data("captions/index.json"); } catch (e) { idx = null; }
    if (stale()) return;
    const seasons = ((idx && idx.seasons) || []).filter(s => s.rows > 0);
    const years = seasons.map(s => s.year).sort((a, b) => b - a);
    if (!years.length) return breakdownEmpty(dataSubNav("breakdown"), "Caption sheets aren't available yet.");
    const year = years.includes(+q.get("y")) ? +q.get("y") : years[0];
    let raw;
    try { raw = await data(`captions/${year}.json`); } catch (e) { raw = []; }
    if (stale()) return;
    const rows = raw.map(r => ({
      date: r[0], event: r[1], cls: r[2], unit: r[3], total: r[TOTAL_IDX],
      s: Object.fromEntries(CAP_COLS.map(([label, i]) => [label, r[i]])),
    }));
    renderBreakdown({
      q, years, year, rows, noun: "corps", subnav: dataSubNav("breakdown"),
      caps: CAP_COLS.map(([label, _i, group]) => ({ label, group: !!group })),
      defaultClass: "World Class", title: "Breakdown",
      href: o => `#/breakdown?y=${o.y}&cl=${encodeURIComponent(o.cl)}&c=${encodeURIComponent(o.c)}&v=${encodeURIComponent(o.v)}`,
    });
  }

  function breakdownEmpty(subnav, msg) {
    app.innerHTML = `${subnav}<h1 class="page">Breakdown</h1><div class="card"><div class="empty">${msg}</div></div>`;
  }

  function renderBreakdown(cfg) {
    const { q, years, year, rows, noun, subnav, title } = cfg;
    const found = [...new Set(rows.map(r => r.cls).filter(Boolean))];
    const classes = cfg.sortClasses ? cfg.sortClasses(found) : found;
    const cls = classes.includes(q.get("cl")) ? q.get("cl")
      : (classes.includes(cfg.defaultClass) ? cfg.defaultClass : classes[0]);
    const inClass = rows.filter(r => r.cls === cls).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    // the caption columns this class actually carries (WGI's concert and
    // marching percussion classes don't share a sheet)
    const caps = cfg.caps.filter(c => inClass.some(r => typeof r.s[c.label] === "number"));
    const names = [...new Set(inClass.map(r => r.unit))].sort();
    const lastTotal = n => { const rs = inClass.filter(r => r.unit === n); return rs.length ? rs[rs.length - 1].total : 0; };
    const fav = FAVS.list().find(n => names.includes(n));
    const leader = [...names].sort((a, b) => lastTotal(b) - lastTotal(a))[0];
    const unit = names.includes(q.get("c")) ? q.get("c") : (fav || leader);
    const rival = names.includes(q.get("v")) && q.get("v") !== unit ? q.get("v") : "";
    const link = (o = {}) => cfg.href({ y: o.y ?? year, cl: o.cl ?? cls, c: o.c ?? unit,
                                        v: o.v === undefined ? rival : o.v });
    const head = `${subnav}<h1 class="page">${yearPickerHtml(year)} ${esc(title)} <span class="kicker">· ${esc(unit || "")}</span></h1>`;
    const mine = inClass.filter(r => r.unit === unit);
    if (!mine.length) {
      app.innerHTML = `${head}<div class="card"><div class="empty">No ${year} caption sheets for ${esc(unit || "anyone")} in ${esc(cls || "this class")}.</div></div>`;
      wireYearPicker(years, year, y => { location.hash = link({ y, c: "", v: "" }); });
      return;
    }

    const latest = mine[mine.length - 1];
    // rank against each rival's most recent sheet on or before that show
    const fieldAt = new Map();
    inClass.forEach(r => {
      if ((r.date || "") > (latest.date || "")) return;
      const cur = fieldAt.get(r.unit);
      if (!cur || (r.date || "") >= (cur.date || "")) fieldAt.set(r.unit, r);
    });
    const num = v => (typeof v === "number" && isFinite(v)) ? v : null;
    // a caption the sheet doesn't carry stays as a blank rather than vanishing:
    // a diagnostic that quietly omits the line someone came to check is worse
    // than one that admits the gap
    const standing = caps.map(({ label, group }) => {
      const mv = num(latest.s[label]);
      const field = [...fieldAt.values()].map(r => num(r.s[label])).filter(v => v != null);
      if (mv == null || !field.length) return { label, group, missing: true };
      const sorted = [...field].sort((a, b) => b - a);
      return { label, group, mine: mv, best: sorted[0], rank: sorted.findIndex(v => v <= mv) + 1,
               of: sorted.length, gap: +(mv - sorted[0]).toFixed(3) };
    });
    const absent = standing.filter(s => s.missing).map(s => s.label);

    // Strongest / weakest is judged by RANK, never by raw score: captions sit on
    // different scales, so the biggest number is just the biggest caption.
    // Group totals are left out — they restate their parts.
    const ranked = standing.filter(s => !s.missing && !s.group);
    const byRank = [...ranked].sort((a, b) => a.rank - b.rank || b.gap - a.gap);
    const strong = byRank[0], weak = byRank[byRank.length - 1];
    const ord = n => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
    const profile = !ranked.length ? ""
      : ranked.every(s => s.rank === 1)
        ? `<div class="evdone" style="color:var(--text-primary)"><b>Leads every caption</b> in ${esc(cls)} at this point of the season.</div>`
      : ranked.length > 1 && strong.rank !== weak.rank
        ? `<div class="evdone" style="color:var(--text-primary)">${(() => {
             // name every caption that shares the best rank: picking one of three
             // firsts and calling it "strongest" would be arbitrary
             const tops = ranked.filter(s => s.rank === strong.rank).map(s => esc(s.label));
             const list = tops.length > 1 ? tops.slice(0, -1).join(", ") + " and " + tops[tops.length - 1] : tops[0];
             return strong.rank === 1 ? `<b>Leads</b> ${list}` : `<b>Strongest:</b> ${list}, ${ord(strong.rank)} of ${strong.of}`;
           })()}
           · <b>Weakest:</b> ${esc(weak.label)}, ${ord(weak.rank)} of ${weak.of}
           ${weak.gap < 0 ? `(${Math.abs(weak.gap).toFixed(3)} off the lead)` : ""}</div>` : "";

    const first = mine[0];
    const movement = mine.length > 1 ? caps.map(({ label, group }) => {
      const a = num(first.s[label]), b = num(latest.s[label]);
      return a == null || b == null ? null : { label, group, from: a, to: b, delta: +(b - a).toFixed(3) };
    }).filter(Boolean) : [];

    let h2h = null;
    if (rival) {
      const theirs = inClass.filter(r => r.unit === rival);
      const shared = [...mine].reverse().find(m => theirs.some(t => t.date === m.date && t.event === m.event));
      if (shared) {
        const t = theirs.find(x => x.date === shared.date && x.event === shared.event);
        h2h = { date: shared.date, event: shared.event, total: +(shared.total - t.total).toFixed(3),
          caps: caps.map(({ label, group }) => {
            const a = num(shared.s[label]), b = num(t.s[label]);
            return a == null || b == null ? null : { label, group, mine: a, theirs: b, delta: +(a - b).toFixed(3) };
          }).filter(Boolean) };
      }
    }

    const sgn = v => (v > 0 ? "+" : "") + v.toFixed(3);
    const cl2 = v => v > 0.001 ? "delta up" : v < -0.001 ? "delta down" : "delta flat";
    const pick = (id, items, sel, ph) => `<select class="ctrl" id="${id}">
      ${items.map(v => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(v || ph)}</option>`).join("")}</select>`;
    const bold = g => g ? ' style="font-weight:700"' : "";

    app.innerHTML = `${head}
      <div class="filters" style="margin-bottom:10px">
        ${pick("bdClass", classes, cls)}${pick("bdCorps", names, unit)}
        ${pick("bdRival", ["", ...names.filter(n => n !== unit)], rival, "Compare with…")}
      </div>
      <div class="card">
        <h2>Where they stand <span class="sub">${esc(fmtDate(latest.date))} · ${esc(latest.event)}</span></h2>
        ${profile}
        <div class="evdone">Rank is against every ${esc(cls)} ${noun === "corps" ? "corps'" : "unit's"} most recent sheet on or before this show.
          Gap is to the best score in that caption.</div>
        <div class="tscroll"><table class="t"><thead><tr><th>Caption</th>
          <th class="num">Score</th><th class="num">Rank</th><th class="num">Gap to best</th></tr></thead>
          <tbody>${standing.map(s => s.missing
            ? `<tr style="color:var(--muted)"><td class="ev-cell">${esc(s.label)}</td>
                 <td class="num" colspan="3"><span class="kicker">not on this sheet</span></td></tr>`
            : `<tr${bold(s.group)}><td class="ev-cell">${esc(s.label)}</td>
                 <td class="num score">${s.mine.toFixed(3)}</td>
                 <td class="num">${s.rank}<span class="kicker"> / ${s.of}</span></td>
                 <td class="num ${cl2(s.gap)}">${s.gap === 0 ? "—" : sgn(s.gap)}</td></tr>`).join("")}
          </tbody></table></div>
        ${absent.length ? `<p class="newsnote" style="margin:8px 0 0">${esc(absent.join(", "))}
          ${absent.length === 1 ? "isn't" : "aren't"} on this recap — the published sheet didn't carry
          ${absent.length === 1 ? "it" : "them"}, so there is nothing to rank.</p>` : ""}
      </div>
      ${movement.length ? `<div class="card">
        <h2>What moved <span class="sub">first show to latest</span></h2>
        <div class="evdone">${esc(fmtDate(first.date))} → ${esc(fmtDate(latest.date))} · ${mine.length} sheets.
          Caption scores drift upward across a season, so read these against each other rather than as absolute gains.</div>
        <div class="tscroll"><table class="t"><thead><tr><th>Caption</th>
          <th class="num m-hide">First</th><th class="num m-hide">Latest</th><th class="num">Change</th></tr></thead>
          <tbody>${[...movement].sort((a, b) => b.delta - a.delta).map(m => `<tr${bold(m.group)}>
            <td class="ev-cell">${esc(m.label)}</td><td class="num m-hide">${m.from.toFixed(3)}</td>
            <td class="num m-hide">${m.to.toFixed(3)}</td><td class="num ${cl2(m.delta)}">${sgn(m.delta)}</td></tr>`).join("")}
          </tbody></table></div></div>` : ""}
      ${rival ? (h2h ? `<div class="card">
        <h2>Against ${esc(rival)} <span class="sub">${esc(fmtDate(h2h.date))} · ${esc(h2h.event)}</span></h2>
        <div class="evdone">The most recent show both attended. Total margin
          <b class="${cl2(h2h.total)}">${sgn(h2h.total)}</b> — the captions below are what makes it up, widest first.</div>
        <div class="tscroll"><table class="t"><thead><tr><th>Caption</th>
          <th class="num m-hide">${esc(unit)}</th><th class="num m-hide">${esc(rival)}</th><th class="num">Margin</th></tr></thead>
          <tbody>${[...h2h.caps].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).map(c => `<tr${bold(c.group)}>
            <td class="ev-cell">${esc(c.label)}</td><td class="num m-hide">${c.mine.toFixed(3)}</td>
            <td class="num m-hide">${c.theirs.toFixed(3)}</td><td class="num ${cl2(c.delta)}">${sgn(c.delta)}</td></tr>`).join("")}
          </tbody></table></div></div>`
        : `<div class="card"><div class="empty">${esc(unit)} and ${esc(rival)} have no ${year} show in common yet.</div></div>`) : ""}`;

    wireYearPicker(years, year, y => { location.hash = link({ y, c: "", v: "" }); });
    const on = (id, f) => { const el = document.getElementById(id); if (el) el.onchange = () => f(el.value); };
    on("bdClass", v => { location.hash = link({ cl: v, c: "", v: "" }); });
    on("bdCorps", v => { location.hash = link({ c: v, v: v === rival ? "" : rival }); });
    on("bdRival", v => { location.hash = link({ v }); });
  }

  async function viewRecords(_m, stale) {
    setNav("data");
    const [rec, idx] = await Promise.all([data("records.json"), data("corps_index.json")]);
    if (stale()) return;
    const classes = sortClasses(Object.keys(rec));
    if (!classes.length) {
      app.innerHTML = "<div class='card'><div class='empty'>The record book builds with the next data run.</div></div>";
      return;
    }
    const savedCls = localStorage.getItem("dt-reccls");
    let cls = classes.includes(savedCls) ? savedCls : (classes.includes("World Class") ? "World Class" : classes[0]);
    let marginMode = "closest";

    app.innerHTML = `
      ${dataSubNav("records")}
      <h1 class="page">Records <span class="kicker">· the all-time book</span></h1>
      <div class="filters">
        <div id="recCls"></div>
        <div id="recEra"></div>
        <div id="recCorps"></div>
      </div>
      <div id="recBody"></div>`;

    let era = "all";
    const corpsSet = new Set();
    let msCorps = null;
    let ssEra = null;
    const ssCls = singleSelect(document.getElementById("recCls"), {
      label: "Class", options: classes.map(c => ({ value: c, label: c })), value: cls,
      onChange: v => {
        cls = v;
        localStorage.setItem("dt-reccls", cls);
        rebuildFilters();
        render();
      },
    });

    function rebuildFilters() {
      const d = rec[cls];
      const ys = [...new Set([...d.top.map(r => r[0]), ...Object.keys(d.finals).map(Number)])].sort((a, b) => a - b);
      const eraOpts = [{ value: "all", label: "All-time" }];
      if (ys.some(y => y >= 2013) && ys.some(y => y < 2013)) eraOpts.push({ value: "modern", label: "Modern era (2013–now)" });
      const decades = [...new Set(ys.map(y => Math.floor(y / 10) * 10))].sort((a, b) => b - a);
      if (decades.length > 1) decades.forEach(dd => eraOpts.push({ value: String(dd), label: `${dd}s` }));
      if (!eraOpts.some(o => o.value === era)) era = "all";
      if (!ssEra) {
        ssEra = singleSelect(document.getElementById("recEra"), {
          label: "Era", options: eraOpts, value: era,
          onChange: v => { era = v; render(); },
        });
      } else {
        ssEra.setOptions(eraOpts);
        ssEra.set(era);
      }
      const names = [...new Set([
        ...d.top.map(r => r[2]),
        ...Object.values(d.finals).flat().map(r => r[0]),
      ])].sort();
      const opts = names.map(n => ({ value: n, label: n }));
      if (!msCorps) {
        msCorps = multiSelect(document.getElementById("recCorps"), {
          label: "All corps", searchable: true, bulk: true, bulkAll: false,
          options: opts, selected: corpsSet, onChange: render,
        });
      } else {
        [...corpsSet].forEach(n => { if (!names.includes(n)) corpsSet.delete(n); });
        msCorps.setOptions(opts);
        msCorps.refresh();
      }
    }

    const inEra = y => {
      if (era === "all") return true;
      if (era === "modern") return y >= 2013;
      return Math.floor(y / 10) * 10 === +era;
    };
    const inCorps = n => !corpsSet.size || corpsSet.has(n);
    const yearLink = y => `<a href="#/season/${y}">${y}</a>`;

    function card(title, sub, body) {
      return `<div class="card"><h2>${title}${sub ? ` <span class="sub">${sub}</span>` : ""}</h2>${body}</div>`;
    }
    const emptyNote = "<div class='empty'>Nothing in this slice — widen the era or corps filter.</div>";

    function render() {
      const d = rec[cls];

      // finals per year, rows kept sorted by score
      const champBy = {};
      const champsOf = {};   // year -> every corps sharing the winning score
      Object.entries(d.finals).forEach(([y, rows]) => {
        if (!inEra(+y)) return;
        const sorted = rows.slice().sort((a, b) => (b[1] || 0) - (a[1] || 0));
        champBy[+y] = sorted;
        champsOf[+y] = sorted.filter(r => r[1] === sorted[0][1]).map(r => r[0]);
      });
      const champYears = Object.keys(champBy).map(Number).sort((a, b) => a - b);

      // 1 — highest single-show scores
      const top = d.top.filter(r => inEra(r[0]) && inCorps(r[2])).slice(0, 100);
      const topHtml = top.length ? `<div class="tscroll"><table class="t"><thead><tr><th>#</th><th>Corps</th><th class="num">Score</th><th class="m-hide">Event</th><th>Date</th></tr></thead><tbody id="recTop">
        ${top.map((r, i) => `<tr><td class="rank">${i + 1}</td><td>${corpsLink(r[2])}</td><td class="num score">${score3(r[3])}</td><td class="m-hide" style="color:var(--muted);font-size:12.5px">${esc(r[4] || "")}</td><td style="white-space:nowrap">${fmtDate2(r[1], r[0])}</td></tr>`).join("")}
      </tbody></table></div>` : emptyNote;

      // 2 — championship titles
      const titleBy = new Map();
      champYears.forEach(y => {
        champsOf[y].forEach(c => {
          if (!inCorps(c)) return;
          const t = titleBy.get(c) || { n: 0, years: [] };
          t.n++;
          t.years.push(y);
          titleBy.set(c, t);
        });
      });
      const titles = [...titleBy.entries()].sort((a, b) => b[1].n - a[1].n || b[1].years[b[1].years.length - 1] - a[1].years[a[1].years.length - 1]);
      const titlesHtml = titles.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Corps</th><th class="num">Titles</th><th>Years</th></tr></thead><tbody id="recTitles">
        ${titles.map(([n, t]) => `<tr><td>${corpsLink(n)}</td><td class="num score">${t.n}</td><td class="kicker" style="max-width:260px">${t.years.join(" · ")}</td></tr>`).join("")}
      </tbody></table></div>` : emptyNote;

      // 3 — dynasties: consecutive titles over contested seasons
      const streaks = [];
      const running = new Map();   // corps -> current run
      champYears.forEach((y, yi) => {
        const prevChamps = yi > 0 ? champsOf[champYears[yi - 1]] : [];
        champsOf[y].forEach(c => {
          const run = running.get(c);
          if (run && prevChamps.includes(c)) { run.end = y; run.len++; }
          else running.set(c, { corps: c, start: y, end: y, len: 1 });
        });
        // close out runs that didn't continue this year
        [...running.entries()].forEach(([c, run]) => {
          if (!champsOf[y].includes(c) && run.end !== y) {
            if (run.len >= 2 && inCorps(c)) streaks.push(run);
            running.delete(c);
          }
        });
      });
      running.forEach((run, c) => { if (run.len >= 2 && inCorps(c)) streaks.push(run); });
      streaks.sort((a, b) => b.len - a.len || b.end - a.end);
      const streaksHtml = streaks.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Corps</th><th class="num">In a row</th><th>Span</th></tr></thead><tbody id="recStreaks">
        ${streaks.map(t => `<tr><td>${corpsLink(t.corps)}</td><td class="num score">${t.len}</td><td class="kicker">${t.start}–${t.end}</td></tr>`).join("")}
      </tbody></table></div>` : "<div class='empty'>No back-to-back champions in this slice.</div>";

      // 4 — finals margins
      const margins = [];
      champYears.forEach(y => {
        const rows = champBy[y];
        if (rows.length < 2 || rows[0][1] == null || rows[1][1] == null) return;
        if (corpsSet.size && !inCorps(rows[0][0]) && !inCorps(rows[1][0])) return;
        margins.push({ y, c1: rows[0][0], s1: rows[0][1], c2: rows[1][0], s2: rows[1][1], m: +(rows[0][1] - rows[1][1]).toFixed(3) });
      });
      margins.sort((a, b) => marginMode === "closest" ? a.m - b.m : b.m - a.m);
      const marginsHtml = margins.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Year</th><th>Champion</th><th class="num">Score</th><th>Runner-up</th><th class="num m-hide">Score</th><th class="num">Margin</th></tr></thead><tbody id="recMargins">
        ${margins.map(g => `<tr><td>${yearLink(g.y)}</td><td><b>${esc(g.c1)}</b></td><td class="num score">${score3(g.s1)}</td><td>${esc(g.c2)}</td><td class="num m-hide">${score3(g.s2)}</td><td class="num" style="font-weight:650">${g.m.toFixed(3)}</td></tr>`).join("")}
      </tbody></table></div>` : emptyNote;

      // 5 — biggest one-season leaps (best score, year over year)
      const leaps = [];
      for (const c of idx) {
        if (!inCorps(c.name)) continue;
        const series = (c.series || []).slice().sort((a, b) => a[0] - b[0]);
        for (let i = 1; i < series.length; i++) {
          const [y1, b1, k1] = series[i - 1], [y2, b2, k2] = series[i];
          if (y2 !== y1 + 1 || k2 !== cls || k1 !== cls || b1 == null || b2 == null || !inEra(y2)) continue;
          const dlt = +(b2 - b1).toFixed(3);
          if (dlt > 0) leaps.push({ corps: c.name, y1, y2, b1, b2, d: dlt });
        }
      }
      leaps.sort((a, b) => b.d - a.d);
      const leapsHtml = leaps.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Corps</th><th>Seasons</th><th class="num m-hide">From</th><th class="num m-hide">To</th><th class="num">Jump</th></tr></thead><tbody id="recLeaps">
        ${leaps.slice(0, 50).map(l => `<tr><td>${corpsLink(l.corps)}</td><td class="kicker">${l.y1} → ${l.y2}</td><td class="num m-hide">${score3(l.b1)}</td><td class="num m-hide">${score3(l.b2)}</td><td class="num score">+${l.d.toFixed(3)}</td></tr>`).join("")}
      </tbody></table></div>` : emptyNote;

      // 6 — most championship-finals appearances
      const appBy = new Map();
      champYears.forEach(y => {
        champBy[y].forEach(([c]) => {
          if (!inCorps(c)) return;
          const a = appBy.get(c) || { n: 0, first: y, last: y };
          a.n++;
          a.first = Math.min(a.first, y);
          a.last = Math.max(a.last, y);
          appBy.set(c, a);
        });
      });
      const apps = [...appBy.entries()].sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last);
      const appsHtml = apps.length ? `<div class="tscroll"><table class="t"><thead><tr><th>Corps</th><th class="num">Finals</th><th>First – Last</th></tr></thead><tbody id="recApps">
        ${apps.map(([n, a]) => `<tr><td>${corpsLink(n)}</td><td class="num score">${a.n}</td><td class="kicker">${a.first}–${a.last}</td></tr>`).join("")}
      </tbody></table></div>` : emptyNote;

      const finalsSpan = champYears.length ? `${champYears[0]}–${champYears[champYears.length - 1]}` : "";
      document.getElementById("recBody").innerHTML = `
        ${card("Highest Scores Ever", "the best single performances on record", topHtml)}
        <div class="grid cols-2" style="margin-top:14px">
          ${card("Championship Titles", finalsSpan, titlesHtml)}
          ${card("Dynasties", "back-to-back champions", streaksHtml)}
        </div>
        <div class="card" style="margin-top:14px">
          <h2>Finals Margins <span class="sub">champion vs runner-up on the last night</span></h2>
          <div class="filters" style="margin:2px 0 8px">
            <button class="tab${marginMode === "closest" ? " on" : ""}" data-mm="closest">Closest ever</button>
            <button class="tab${marginMode === "biggest" ? " on" : ""}" data-mm="biggest">Biggest blowouts</button>
          </div>
          ${marginsHtml}
        </div>
        <div class="grid cols-2" style="margin-top:14px">
          ${card("Biggest One-Season Leaps", "season best vs the year before", leapsHtml)}
          ${card("Most Finals Made", "championship-finals appearances", appsHtml)}
        </div>`;

      ["recTop", "recTitles", "recStreaks", "recMargins", "recLeaps", "recApps"].forEach(id => {
        const el = document.getElementById(id);
        if (el) collapseRows(el, 5, "rows");
      });
      document.querySelectorAll("[data-mm]").forEach(bt => bt.onclick = () => {
        marginMode = bt.dataset.mm;
        render();
      });
    }

    rebuildFilters();
    render();
  }

  async function viewSettings(_m, stale) {
    setNav("");
    const themeMode = (window.CadTheme && window.CadTheme.mode()) || (localStorage.getItem("cad-theme") || "auto");
    const curCorps = currentCorpsTheme();

    // corps to offer: everyone in the current season, every curated theme, and
    // whatever's currently applied — a relevant, searchable pool
    let all = [];
    try {
      const rk = await data("rankings.json");
      if (stale()) return;
      const st = rk.standings || {};
      ["World Class", "Open Class", "All-Age"].forEach(c => (st[c] && st[c].rows || []).forEach(r => r.corps && all.push(r.corps)));
    } catch (e) {}
    Object.keys(CORPS_THEME).forEach(n => all.push(n));
    if (curCorps) all.push(curCorps);
    all = [...new Set(all)].sort((a, b) => a.localeCompare(b));
    if (stale()) return;
    const featured = THEME_FEATURED.filter(n => all.includes(n) || CORPS_THEME[n]);
    const fontSize = (() => { try { return localStorage.getItem("cad-fontsize") || "1"; } catch (e) { return "1"; } })();
    const custInit = currentCustom() || ["#0a3f6b", "#f0b429"]; // Cadence navy + gold to start

    const segBtn = (val, label) => `<button class="segbtn${themeMode === val ? " on" : ""}" data-theme-set="${val}">${label}</button>`;
    const fsBtn = (val, label) => `<button class="segbtn${fontSize === val ? " on" : ""}" data-fs-set="${val}">${label}</button>`;
    const twoTone = n => { const v = corpsThemeVars(n); return `--c1:${v.bar};--c2:${v.accent}`; };
    const chip = n => `<button class="corpschip${curCorps === n ? " on" : ""}" data-corps-set="${esc(n)}">${corpsLogo(n, 18)}${esc(n)}</button>`;
    // logo (or color-swatch fallback) on the left; when a real logo shows, the
    // color swatch still appears on the right as the theme preview
    const corpsRow = n => `<button class="corpsrow${curCorps === n ? " on" : ""}" data-corps-set="${esc(n)}" data-name="${esc(n.toLowerCase())}">`
      + corpsLogo(n, 24) + `<span class="corpsrow-name">${esc(n)}</span>`
      + (corpsHasLogo(n) ? `<span class="corpsrow-sw" style="${twoTone(n)}"></span>` : "") + `</button>`;
    const scope = (window.CadPush && CadPush.scope()) || "all";
    const predsOn = (() => { try { return (localStorage.getItem("cad-notify-preds") || "on") === "on"; } catch (e) { return true; } })();
    const selClasses = (window.CadPush && CadPush.classes) ? CadPush.classes() : null; // null = all
    const CLASS_OPTS = ["World Class", "Open Class", "All-Age"];
    const clsOn = c => !selClasses || selClasses.includes(c);

    app.innerHTML = h`
      <h1 class="page">Settings</h1>
      ${sessionStorage.getItem("cad-session")?'<div class="card setcard"><h2>Cadence account</h2><div id="profileSettings"></div><button class="tab" id="cadSignOut" type="button">Sign out</button></div>':""}

      ${(window.CadInstall && !window.CadInstall.standalone()) ? `
      <div class="card setcard" id="installCard">
        <h2>${icoSvg(ICO_PHONE, 16)} Add to Home Screen</h2>
        <p class="setnote">Install Cadence like a real app — full screen, works offline, and it's how you get score alerts on iPhone.</p>
        <button class="tab" id="installOpen" type="button" style="font-weight:800;padding:11px 20px;font-size:14.5px">Show me how →</button>
      </div>` : ""}

      <div class="card setcard">
        <h2>Favorites</h2>
        <p class="setnote" id="favSummary">${FAVS.list().length
          ? `Following ${FAVS.list().map(n => `<b>${esc(n)}</b>`).join(", ")} — starred everywhere, first in score alerts.`
          : "Star corps to pin them on the Scoreboard and lead your score alerts."}</p>
        <button class="tab" id="favPick" type="button">Choose favorites</button>
      </div>

      <div class="dsk2">
        <div class="card setcard">
          <h2>Appearance</h2>
          <p class="setnote">Pick a light or dark look — or follow your device.</p>
          <div class="seg" id="themeSeg">${segBtn("auto", "Auto")}${segBtn("light", "Light")}${segBtn("dark", "Dark")}</div>
        </div>
        <div class="card setcard">
          <h2>Text Size</h2>
          <p class="setnote">Make everything a little easier to read.</p>
          <div class="seg" id="fsSeg">${fsBtn("1", "Default")}${fsBtn("1.1", "Large")}${fsBtn("1.2", "Larger")}</div>
        </div>
      </div>

      <div class="card setcard">
        <h2>Team Colors</h2>
        <p class="setnote">Paint Cadence in your corps' colors — or keep the classic Cadence look.</p>
        <button class="setreset${curCorps ? " armed" : " on"}" data-corps-set="">
          <span class="corpschip-sw" style="background:#f0b429"></span>
          <span class="setreset-label">Cadence</span>
          <span class="setreset-hint">${curCorps ? "Reset to default" : "Default look"}</span>
          <svg class="setreset-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/></svg>
        </button>
        <div class="chipwrap">
          ${featured.map(chip).join("")}
        </div>
        <div class="corpsearch">
          <input type="search" id="corpsSearch" class="ctrl" placeholder="Search all corps…" autocomplete="off" autocapitalize="off" spellcheck="false">
          <div class="corpslist" id="corpsList">${all.map(corpsRow).join("")}</div>
          <div class="corpslist-empty" id="corpsEmpty" hidden>No corps match “<span id="corpsEmptyQ"></span>”.</div>
        </div>
        <div class="custombuild">
          <div class="custombuild-h">Or build your own <span class="kicker">just for fun</span></div>
          <div class="customrow">
            <label class="custompick"><input type="color" id="custBar" value="${custInit[0]}"><span>Primary</span></label>
            <label class="custompick"><input type="color" id="custAcc" value="${custInit[1]}"><span>Accent</span></label>
            <span class="corpsrow-sw custpreview" id="custPreview" style="--c1:${custInit[0]};--c2:${custInit[1]}"></span>
            <button class="tab pr-lock" id="custApply" type="button">Use these</button>
          </div>
        </div>
      </div>

      <div class="card setcard">
        <h2>Notifications</h2>
        <p class="setnote">Get a ping the moment new scores drop.</p>
        <div class="setrow">
          <div><b>Score alerts</b><div class="setsub" id="pushStatus">Checking…</div></div>
          <button class="toggle" id="pushToggle" aria-pressed="false" aria-label="Score alerts"></button>
        </div>
        <div class="setrow">
          <div><b>Only my favorites</b><div class="setsub">Alert just for your ★ corps</div></div>
          <button class="toggle${scope === "favs" ? " on" : ""}" id="scopeToggle" aria-pressed="${scope === "favs"}" aria-label="Favorites only"></button>
        </div>
        <div class="setrow setrow-classes">
          <div><b>Which classes</b><div class="setsub">Only alert me for the classes I follow</div></div>
        </div>
        <div class="classchips" id="classChips">
          ${CLASS_OPTS.map(c => `<button class="classchip${clsOn(c) ? " on" : ""}" data-cls="${esc(c)}" aria-pressed="${clsOn(c)}">${esc(c)}</button>`).join("")}
        </div>
        <div class="setrow">
          <div><b>Prediction results</b><div class="setsub">Nudge me to check my Call the Finish score after a show posts</div></div>
          <button class="toggle${predsOn ? " on" : ""}" id="predsToggle" aria-pressed="${predsOn}" aria-label="Prediction reminders"></button>
        </div>
      </div>

      <p class="setfoot">Preferences are saved on this device. Created by Lucas Besel.</p>`;
    if (stale()) return;

    // appearance
    app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => {
      if (window.CadTheme) window.CadTheme.set(b.dataset.themeSet);
      app.querySelectorAll("[data-theme-set]").forEach(x => x.classList.toggle("on", x === b));
    }));

    // text size — scale the whole app (like browser zoom, layout-safe)
    app.querySelectorAll("[data-fs-set]").forEach(b => b.addEventListener("click", () => {
      applyFontSize(b.dataset.fsSet);
      app.querySelectorAll("[data-fs-set]").forEach(x => x.classList.toggle("on", x === b));
    }));

    // team colors — live preview, no full re-render (keeps scroll position)
    function pickCorps(name) {
      applyCorpsTheme(name);
      app.querySelectorAll("[data-corps-set]").forEach(x => x.classList.toggle("on", (x.dataset.corpsSet || "") === (name || "")));
      const reset = app.querySelector(".setreset");
      if (reset) {
        reset.classList.toggle("armed", !!name);
        const hint = reset.querySelector(".setreset-hint");
        if (hint) hint.textContent = name ? "Reset to default" : "Default look";
      }
    }
    // attach to each control (all live in this render's fresh innerHTML, so
    // they're replaced — not leaked — on the next visit)
    app.querySelectorAll("[data-corps-set]").forEach(btn =>
      btn.addEventListener("click", () => pickCorps(btn.dataset.corpsSet || "")));
    // search the corps list
    const search = document.getElementById("corpsSearch");
    const list = document.getElementById("corpsList");
    const empty = document.getElementById("corpsEmpty");
    if (search && list) search.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      list.querySelectorAll(".corpsrow").forEach(row => {
        const hit = !q || (row.dataset.name || "").includes(q);
        row.hidden = !hit;
        if (hit) shown++;
      });
      if (empty) {
        empty.hidden = shown > 0;
        const qs = document.getElementById("corpsEmptyQ");
        if (qs) qs.textContent = search.value.trim();
      }
    });
    // custom primary + accent — just for fun
    const custBar = document.getElementById("custBar");
    const custAcc = document.getElementById("custAcc");
    const custPrev = document.getElementById("custPreview");
    const custApply = document.getElementById("custApply");
    const paintCustPreview = () => {
      if (custPrev && custBar && custAcc) { custPrev.style.setProperty("--c1", custBar.value); custPrev.style.setProperty("--c2", custAcc.value); }
    };
    if (custBar) custBar.addEventListener("input", paintCustPreview);
    if (custAcc) custAcc.addEventListener("input", paintCustPreview);
    if (custApply) custApply.addEventListener("click", () => {
      applyCustomTheme(custBar.value, custAcc.value);
      app.querySelectorAll("[data-corps-set]").forEach(x => x.classList.remove("on"));
      const reset = app.querySelector(".setreset");
      if (reset) {
        reset.classList.add("armed"); reset.classList.remove("on");
        const hint = reset.querySelector(".setreset-hint");
        if (hint) hint.textContent = "Reset to default";
      }
    });

    // add to home screen
    if(document.getElementById("profileSettings"))CadProfile(document.getElementById("profileSettings"),true);
    document.getElementById("cadSignOut")?.addEventListener("click",window.cadSignOut);
    const installOpen = document.getElementById("installOpen");
    if (installOpen) installOpen.addEventListener("click", () => { if (window.CadInstall) window.CadInstall.open(); });

    // favorites picker — same sheet as first-run onboarding; re-render the
    // page on close so the summary (and alert personalization notes) refresh
    const favPick = document.getElementById("favPick");
    if (favPick) favPick.addEventListener("click", () => CadOnboard.open(true, () => {
      if ((location.hash || "") === "#/settings") route();
    }));

    // notifications
    const pushToggle = document.getElementById("pushToggle");
    const pushStatus = document.getElementById("pushStatus");
    // is the alert relay answering? Any HTTP response (even 404 from an older
    // build without /healthz) proves the server is up — only a network-level
    // failure counts as down. Never blocks the page; 2.5 s cap.
    async function relayUp() {
      const base = (window.CadConfig || {}).RELAY_URL;
      if (!base) return false;
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 2500);
        const r = await fetch(base + "/healthz", { signal: ctl.signal });
        clearTimeout(t);
        return r.status > 0;
      } catch (e) { return false; }
    }
    async function paintPush() {
      if (!window.CadPush) { pushStatus.textContent = "Not available"; pushToggle.disabled = true; return; }
      const s = await CadPush.status();
      if (s === "unsupported") { pushStatus.textContent = "Not supported in this browser"; pushToggle.disabled = true; pushToggle.classList.remove("on"); return; }
      if (s === "ios-install") { pushStatus.textContent = "On iPhone, install the app first (Share → Add to Home Screen), then reopen Cadence"; pushToggle.disabled = true; pushToggle.classList.remove("on"); return; }
      if (s !== "on" && "Notification" in window && Notification.permission === "denied") {
        pushStatus.textContent = "Blocked — allow notifications for this site in your browser settings, then reopen Cadence";
        pushToggle.disabled = true; pushToggle.classList.remove("on");
        return;
      }
      pushToggle.disabled = false;
      pushToggle.classList.toggle("on", s === "on");
      pushToggle.setAttribute("aria-pressed", s === "on");
      pushStatus.textContent = s === "on" ? "On — you'll get a ping when scores drop" : "Off";
      // relay trouble is worth a heads-up only when alerts are meant to be on
      if (s === "on") relayUp().then(up => {
        if (!up && pushStatus.isConnected && pushToggle.classList.contains("on"))
          pushStatus.textContent = "On — but the alert server isn't responding right now, so alerts may be delayed";
      });
    }
    if (pushToggle) pushToggle.addEventListener("click", async () => {
      if (!window.CadPush || pushToggle.disabled) return;
      const s = await CadPush.status();
      pushToggle.disabled = true;
      pushStatus.textContent = "…";
      if (s === "on") await CadPush.disable();
      else { const r = await CadPush.enable(); if (r && !r.ok && r.reason) alert(r.reason); }
      await paintPush();
    });
    const scopeToggle = document.getElementById("scopeToggle");
    if (scopeToggle) scopeToggle.addEventListener("click", () => {
      const next = scopeToggle.classList.toggle("on") ? "favs" : "all";
      scopeToggle.setAttribute("aria-pressed", next === "favs");
      if (window.CadPush) CadPush.setScope(next);
    });
    const predsToggle = document.getElementById("predsToggle");
    if (predsToggle) predsToggle.addEventListener("click", () => {
      const on = predsToggle.classList.toggle("on");
      predsToggle.setAttribute("aria-pressed", on);
      try { localStorage.setItem("cad-notify-preds", on ? "on" : "off"); } catch (e) {}
    });
    const clsChips = [...app.querySelectorAll("#classChips .classchip")];
    clsChips.forEach(ch => ch.addEventListener("click", () => {
      ch.classList.toggle("on");
      ch.setAttribute("aria-pressed", ch.classList.contains("on"));
      const picked = clsChips.filter(c => c.classList.contains("on")).map(c => c.dataset.cls);
      if (window.CadPush && CadPush.setClasses) CadPush.setClasses(picked);
    }));
    paintPush();
  }

  // Ask Cadence — natural-language questions answered from the official scores.
  // The thread persists across navigation within a session so follow-ups work.
  let askThread = []; // [{ role: "user"|"assistant", content }]
  async function viewAsk(_m, stale) {
    setNav("");
    // real feature flag, not just a hidden button: the assistant renders an
    // honest unavailable state until BOTH this flag and the relay's own
    // server-side gate are switched on
    if (!(window.CadConfig || {}).ASK_ENABLED) {
      app.innerHTML = `
        <h1 class="page">Ask Cadence <span class="kicker">· scores assistant</span></h1>
        <div class="card"><div class="empty">The scores assistant is switched off right now.<br>
          Everything else works without it — try the <a href="#/">Scoreboard</a> or <a href="#/stats">Stats</a>.</div></div>`;
      return;
    }
    let year = new Date().getUTCFullYear();
    try {
      const meta = await data("meta.json");
      if (stale()) return;
      year = Math.max(...meta.seasons.map(s => s.year));
    } catch (e) {}
    const SUGGEST = [
      "Who's winning World Class this season?",
      "Did Boston Crusaders pass the Bluecoats this year, and when?",
      "Show me Carolina Crown's scores this season",
      "Who won the most recent show?",
    ];
    const sendIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>`;
    app.innerHTML = h`
      <h1 class="page">Ask Cadence <span class="kicker">· scores assistant</span></h1>
      <p class="lede">Ask anything about the ${year} DCI season in plain English — head-to-heads, a corps' run of scores, who won a show. Every answer comes straight from the official scores.</p>
      <div class="card askcard">
        <div id="askLog" class="asklog" aria-live="polite"></div>
        <div id="askChips" class="askchips"></div>
        <form id="askForm" class="askform" autocomplete="off">
          <input id="askInput" class="askinput" type="text" maxlength="500" placeholder="e.g. Did Pacific Crest pass Madison Scouts, and when?" aria-label="Ask a question about DCI scores" />
          <button class="asksend" type="submit" aria-label="Ask">${sendIcon}</button>
        </form>
        <p class="asknote">Grounded in the published scores — but the assistant can still make mistakes, so double-check anything important against the scoreboard.</p>
      </div>`;
    const log = document.getElementById("askLog");
    const chips = document.getElementById("askChips");
    const form = document.getElementById("askForm");
    const input = document.getElementById("askInput");
    const send = form.querySelector(".asksend");

    function bubble(role, html, cls) {
      const div = document.createElement("div");
      div.className = "askmsg " + role + (cls ? " " + cls : "");
      div.innerHTML = html;
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
      return div;
    }
    const asText = t => esc(t).replace(/\n/g, "<br>");
    // repaint any prior thread from this session
    askThread.forEach(m => bubble(m.role === "user" ? "user" : "bot", asText(m.content)));
    if (!askThread.length)
      chips.innerHTML = SUGGEST.map(s => `<button class="askchip" type="button">${esc(s)}</button>`).join("");

    let busy = false;
    async function submit(q) {
      q = (q || "").trim();
      if (!q || busy) return;
      busy = true; send.disabled = true;
      chips.innerHTML = "";
      input.value = "";
      bubble("user", asText(q));
      askThread.push({ role: "user", content: q });
      const typing = bubble("bot", '<span class="askdots"><i></i><i></i><i></i></span>');
      try {
        const r = await CadAsk.ask(q, { year, history: askThread.slice(0, -1).slice(-6) });
        typing.remove();
        bubble("bot", asText(r.answer));
        askThread.push({ role: "assistant", content: r.answer });
      } catch (e) {
        typing.remove();
        bubble("bot", asText(e.message || "Something went wrong — try again in a moment."), "err");
      } finally {
        busy = false; send.disabled = false; input.focus();
      }
    }
    form.addEventListener("submit", e => { e.preventDefault(); submit(input.value); });
    chips.addEventListener("click", e => {
      const b = e.target.closest(".askchip");
      if (b) submit(b.textContent);
    });
    input.focus();
  }

  // notification deep-link resolver: #/go?y=&d=&e= -> the show's event page.
  // Turns a show's name+date (all the relay knows) into its event index,
  // falling back to that year's Shows list if the data hasn't caught up yet.
  async function viewGo(qs) {
    const p = new URLSearchParams(qs || "");
    const y = p.get("y"), d = p.get("d"), e = p.get("e"), c = p.get("c");
    if (!y) { location.replace("#/"); return; }
    try {
      const events = await data(`seasons/${y}.json`);
      let idx = -1;
      if (e) idx = events.findIndex(ev => ev.date === d && ev.name === e);
      if (idx < 0 && d) idx = events.findIndex(ev => ev.date === d);
      // carry the alert's corps through so the event page lands on their row
      if (idx >= 0) { location.replace(`#/event/${y}/${idx}${c ? `?c=${encodeURIComponent(c)}` : ""}`); return; }
    } catch (err) {}
    location.replace(`#/events?y=${y}`);
  }

  // About, data sources, non-affiliation, and privacy — the app's honest
  // self-description. Everything stated here must stay true to the actual
  // implementation (account features are described separately from /subscribe
  // is sent). Update this page whenever that reality changes.
  function viewAbout() {
    setNav("");
    const cfg = window.CadConfig || {};
    if (cfg.PREVIEW) {
      app.innerHTML = `<h1 class="page">About Cadence</h1><section class="card">
        <h2>Interactive preview</h2><p>All performers, competitions, scores and routes in this preview are fictional. No scores or schedules are being collected by this site. Map travel is illustrative.</p>
        <p>Cadence is independent and is not affiliated with DCI, WGI, Bands of America or CompetitionSuite. The map uses US Census Bureau and Natural Earth data with Leaflet.</p>
        <p>Preferences stay in this browser. Score alerts, payments and accounts are off. GitHub Pages serves this site and may log requests.</p></section>`;
      return;
    }
    app.innerHTML = `
      <h1 class="page">About Cadence</h1>
      <div class="card cardgap">
        <h2>What This Is</h2>
        <p class="abouttxt">Cadence is a free scores dashboard for Drum Corps International (DCI)
          competition: live season standings, judge-level caption recaps, corps histories, and
          historical results back to 1972. It covers DCI's World Class, Open Class, and
          All-Age divisions. The <a href="#/wgi">WGI section</a> covers Color Guard, Percussion and Winds, with limited historical coverage.</p>
        <p class="abouttxt"><b>Cadence is an independent fan project.</b> It is not affiliated with,
          sponsored by, or endorsed by Drum Corps International, Winter Guard International, CompetitionSuite, or any corps.
          All corps names and event names belong to their respective organizations.</p>
      </div>
      <div class="card cardgap">
        <h2>Where the Scores Come From</h2>
        <p class="abouttxt">Scores are collected from publicly published sources and credited:
          <a href="https://www.dci.org/scores" target="_blank" rel="noopener">DCI.org</a> (primary, with caption recaps),
          <a href="https://www.drum-corps.net" target="_blank" rel="noopener">drum-corps.net</a>,
          <a href="https://downbeatdesigns.com" target="_blank" rel="noopener">Downbeat Designs</a>,
          CompetitionSuite's public score feeds,
          <a href="https://www.wgi.org/" target="_blank" rel="noopener">WGI</a>,
          <a href="https://www.dcxmuseum.org/" target="_blank" rel="noopener">MPAM + DCX Museum</a>, and
          <a href="https://www.soundmachine.org/dci/dcihistory.htm" target="_blank" rel="noopener">The Sound Machine</a> historical archive.
          Collection is rate-limited and cached to keep load on those sites minimal, and every
          caption sheet is re-verified arithmetically before it's published here. Scores can be
          corrected at the source; Cadence picks up corrections on its next update cycle.</p>
      </div>
      <div class="card cardgap">
        <h2>Privacy</h2>
        <p class="abouttxt">You can browse overall scores without an account. Community profiles and main feed posts are visible to signed-in members by default. Change profile visibility in Community → Account → Edit profile.</p>
        <p class="abouttxt">Read the <a href="privacy/">Cadence Privacy Policy</a> for Google sign-in, storage, alerts and account deletion.</p>
        <p class="abouttxt">External links (venue pages, news articles, GitHub) lead to third-party
          sites with their own policies. The "Ask Cadence" assistant is currently unavailable.</p>
      </div>
      <div class="card">
        <h2>Contact &amp; Source</h2>
        <p class="abouttxt">For questions or corrections, visit the public
          <a href="https://github.com/LukeBesel/DCI-Tracker/issues" target="_blank" rel="noopener">GitHub issue tracker</a>. Keep private details out of public issues.</p>
        <p class="abouttxt" style="margin-bottom:0">Created by Lucas Besel${cfg.RELEASE ? ` · release <span class="mono">${esc(String(cfg.RELEASE))}</span>` : ""}</p>
      </div>`;
  }

  /* ============ router ============ */
  const routes = [
    [/^#\/community(?:\?.*)?$/,()=>{setNav("community");return window.communityView(app);}],
    [/^#\/boa(?:\/(shows|bands))?(?:\?y=(\d{4}))?$/,(m,st)=>{
      setNav(m[1]==="shows"?"events":m[1]==="bands"?"corps":"rankings");
      return window.boaView(app,m[1],+m[2],st);
    }],
    // "#/" is the current season; "#/?y=1994" is that season's board
    [/^#?\/?(?:\?(.*))?$/, (m, st) => viewRankings(m[1], st)],
    [/^#\/wgi(?:\?(.*))?$/, (m, st) => viewWgi(m[1], st)],
    [/^#\/wgi\/events(?:\?(.*))?$/, (m, st) => viewWgiEvents(m[1], st)],
    [/^#\/wgi\/units(?:\?(.*))?$/, (m, st) => viewWgiUnits(m[1], st)],
    [/^#\/wgi\/unit\/([^?]+)(?:\?(.*))?$/, (m, st) => viewWgiUnit(decodeURIComponent(m[1]), m[2], st)],
    [/^#\/wgi\/stats(?:\?(.*))?$/, (m, st) => viewWgiStats(m[1], st)],
    [/^#\/wgi\/captions(?:\?(.*))?$/, (m, st) => viewWgiCaptions(m[1], st)],
    [/^#\/wgi\/breakdown(?:\?(.*))?$/, (m, st) => viewWgiBreakdown(m[1], st)],
    [/^#\/wgi\/judges(?:\?(.*))?$/, (m, st) => viewWgiJudges(m[1], st)],
    [/^#\/compare(?:\?(.*))?$/, (m, st) => viewCorpsHub(m[1], st)],
    [/^#\/corps\?(.*)$/, m => { location.replace(`#/compare?${m[1]}`); }],
    [/^#\/corps$/, (m, st) => viewCorpsPage(null, st)],
    [/^#\/corps\/([a-z0-9-]+)$/, (m, st) => viewCorpsPage(m[1], st)],
    [/^#\/events(?:\?(.*))?$/, (m, st) => viewEvents(m[1], st)],
    [/^#\/(?:history|uniforms|honors)\b/, ()=>location.replace("#/")],
    [/^#\/news$/, viewNews],
    [/^#\/predictions$/, viewPredictions],
    [/^#\/(?:seasons|champions)$/, viewSeasons],
    // Both Data entry points open the first tab.
    [/^#\/(?:stats|data)$/, () => { location.replace("#/champions"); }],
    [/^#\/season\/(\d{4})$/, m => { location.replace(`#/events?y=${m[1]}`); }],
    [/^#\/event\/(\d{4})\/(\d+)(?:\?(.*))?$/, (m, st) => viewEvent(m[1], m[2], st, m[3])],
    [/^#\/captions(?:\?(.*))?$/, (m, st) => viewCaptions(m[1], st)],
    [/^#\/judges(?:\?(.*))?$/, (m, st) => viewJudges(m[1], st)],
    [/^#\/breakdown(?:\?(.*))?$/, (m, st) => viewBreakdown(m[1], st)],
    [/^#\/breakdown(?:\?(.*))?$/, (m, st) => viewBreakdown(m[1], st)],
    [/^#\/records$/, viewRecords],
    [/^#\/settings$/, viewSettings],
    [/^#\/go(?:\?(.*))?$/, m => viewGo(m[1])],
    [/^#\/ask$/, viewAsk],
    [/^#\/about$/, viewAbout],
    [/^#\/suggestions$/, () => location.replace("#/about")],
    [/^#\/database$/, viewDatabase],
    // legacy routes from earlier versions
    [/^#\/(today|rankings)$/, (m, st) => viewRankings("", st)],
    [/^#\/season\/dci\/(\d{4})$/, m => { location.replace(`#/events?y=${m[1]}`); }],
  ];

  let firstBuildPending = false;
  let navGen = 0; // bumped per navigation; stale async view work bails out
  /* ===== per-tab memory =====
     Each top-level tab remembers where you last were (an open event, a
     corps, a stats sub-page with its filters-in-URL) and takes you back
     there. Tapping the tab you're already on returns to its front page. */
  const NAV_DEFAULT = { rankings: "#/", events: "#/events", corps: "#/corps", data: "#/captions" };
  function sectionOf(hash) {
    if (/^#\/(events|event\/|season\/|predictions|news)/.test(hash)) return "events";
    if (/^#\/corps/.test(hash)) return "corps";
    if (/^#\/(stats|data|compare|captions|champions|seasons|records|database)/.test(hash)) return "data";
    if (/^#?\/?(\?.*)?$/.test(hash)) return "rankings";   // incl. "#/?y=1994"
    return null; // utility pages carry no tab memory
  }
  function rememberSpot() {
    const hash = location.hash || "#/";
    const sec = sectionOf(hash);
    if (sec) { try { sessionStorage.setItem("cad-last-" + sec, hash); } catch (e) {} }
    const fab = document.getElementById("askFab");
    if (fab) fab.hidden = /^#\/ask$/.test(hash); // hide the shortcut on its own page
    document.querySelectorAll("#nav a").forEach(a => {
      const r = a.dataset.route;
      if (!(r in NAV_DEFAULT)) return;
      a.setAttribute("href", r === sec ? NAV_DEFAULT[r]
        : (sessionStorage.getItem("cad-last-" + r) || NAV_DEFAULT[r]));
    });
  }
  // views fine-tune their URL with replaceState (filters, picked corps…) —
  // capture those spots too
  const _replaceState = history.replaceState.bind(history);
  history.replaceState = (s, t, url) => { _replaceState(s, t, url); rememberSpot(); };

  // Only the cells visible in the operator's screenshot. No archive export.
  // Keep the reported ranks (including gaps) even when filtering corps.
  function finalsExcerpt(host, results, selected, tab) {
    const judges=["C. Costanza","T. Wemhoff","D. Davis","M. McGahey"];
    const cells=[
      ["Bluecoats",[9.9,9.9,19.8,10,10,20,10,10,20,10,9.9,19.9,39.85,10,9.9,19.9],[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]],
      ["Blue Devils",[9.6,9.7,19.3,9.7,9.9,19.6,9.7,9.7,19.4,9.8,9.7,19.5,38.9,9.9,9.7,19.6],[3,3,3,3,2,2,3,3,3,3,3,3,3,2,3,3]],
      ["Carolina Crown",[9.7,9.8,19.5,9.8,9.7,19.5,9.8,9.9,19.7,9.85,9.75,19.6,39.15,9.8,9.85,19.65],[2,2,2,2,3,3,2,2,2,2,2,2,2,3,2,2]],
      ["Boston Crusaders",[9.35,9.6,18.95,9.4,9.6,19,9.4,9.6,19,9.7,9.65,19.35,38.15,9.7,9.6,19.3],[6,4,5,6,4,5,7,4,5,4,4,4,4,4,4,4]],
      ["Santa Clara Vanguard",[9.55,9.45,19,9.6,9.5,19.1,9.5,9.3,18.8,9.6,9.6,19.2,38.05,9.5,9.3,18.8],[4,5,4,4,5,4,5,6,6,5,5,5,5,5,7,6]],
      ["Blue Stars",[9.5,9.3,18.8,9.5,9.2,18.7,9.6,9.5,19.1,9.5,9.5,19,37.8,9.4,9.5,18.9],[5,7,6,5,7,6,4,5,4,6,6,6,6,6,5,5]],
      ["Phantom Regiment",[9.1,9.4,18.5,9.1,9.3,18.4,9.45,9.15,18.6,9.35,9.4,18.75,37.125,9.2,9.4,18.6],[8,6,8,8,6,7,6,8,7,8,7,7,7,8,6,7]],
      ["The Cavaliers",[9.3,9.25,18.55,9.2,9.1,18.3,9.3,9.2,18.5,9.25,9.2,18.45,36.9,9.3,9,18.3],[7,8,7,7,8,8,8,7,8,9,9,9,8,7,9,8]]
    ];
    const groups=[{n:"General Effect",subs:judges.map((j,i)=>({n:"General Effect "+(i<2?1:2),j,cols:["Rep","Perf"]}))},
      {n:"Visual",subs:[{n:"Visual Proficiency",j:"M. Tarr",cols:["Cont","Achv"]}]}];
    const rows=cells.map(([name,v,r])=>{
      const overall=results.find(x=>x.corps===name);
      return [name,[...v,null,null,null,overall?.score],[...r,null,null,null,overall?.place]];
    });
    const visible=selected?rows.filter(r=>r[0]===selected):rows;
    if(!visible.length)return false;
    host.innerHTML='<details class="excerptWinners"><summary class="capcta">'+CAP_CTA_INNER+'</summary><p>Bluecoats · General Effect 39.850 · Visual Proficiency 19.90</p></details><div class="excerptTable"></div>';
    const mount=host.lastElementChild;
    if(tab==="breakdown"){
      mount.innerHTML='<div class="tscroll"><table class="t"><thead><tr><th>Corps</th><th>General Effect</th><th>Visual Proficiency</th><th>Overall</th></tr></thead><tbody>'+visible.map(([name,v])=>`<tr><td>${esc(name)}</td><td>${score3(v[12])}</td><td>${v[15].toFixed(2)}</td><td>${score3(v[19])}</td></tr>`).join("")+'</tbody></table></div>';
    }else renderRecapSheet(mount,{groups,rows},{hideWins:true,pick:new Set(visible.map(r=>r[0]))});
    return true;
  }

  // The guest directory reads only the public schedule, never a private report.
  async function recapDirectory(host) {
    const wgi = location.hash.startsWith("#/wgi/");
    const prefix = wgi ? "wgi/" : "";
    const q = new URLSearchParams(location.hash.split("?")[1]);
    const division = wgi ? (q.get("d") || "Color Guard") : null;
    const tab = location.hash.split("?")[0].split("/").pop();
    const nav = wgi ? wgiCapNav(prefix+tab,division) : dataSubNav(tab);
    const title = {captions:wgi?"Sheets":"Caption Scores",breakdown:"Breakdown",judges:"Judges"}[tab];
    const noun = wgi ? "Unit" : "Corps";
    const meta = await data(prefix+"meta.json");
    if (!host.isConnected) return;
    const years = meta.seasons.filter(s=>s.events && (!division || s.divisions?.includes(division)))
      .map(s=>s.year).filter(y=>Number.isInteger(y) && (wgi || y>=2013)).sort((a,b)=>b-a);
    host.classList.add("guestScores");
    host.innerHTML = nav+`<div class="guestHeading"><h1 class="page">${wgi?"WGI "+esc(division)+" ":""}${title}</h1>
      <select class="ctrl" aria-label="Recap season">${years.map(y=>'<option>'+y+'</option>').join("")}</select></div>
      ${!window.CadConfig?.SIGN_IN?"":host.parentElement.querySelector(".guestAccount")?`<button type="button" id="openReports" aria-controls="signin">Open ${tab==="captions"?"judge-by-judge scores":tab==="judges"?"judge profiles":"caption breakdown"} <span aria-hidden="true">→</span></button>`:'<p role="status">In-app reports unavailable for this session. Official recaps are linked below.</p>'}
      <div class="card"><h2>${tab==="captions"?"Show Recap":tab==="judges"?"Judges":"Breakdown"} <span class="sub excerptNote">Finals excerpt · 8 corps · gold marks first place</span></h2>
      <div class="recapPick">
        <select aria-label="Show" hidden></select><select aria-label="Class" hidden></select>
        <input type="search" placeholder="Search" aria-label="Find a show or ensemble">
        <select aria-label="${noun}" hidden></select>
      </div><div class="finalsExcerpt"></div><div class="guestList publicRecaps" aria-live="polite"></div></div>`;
    const [year,show,cls,performer]=host.querySelectorAll("select"), search=host.querySelector("input"),list=host.querySelector(".guestList");
    if(!window.CadConfig?.SIGN_IN){
      year.after(cls);
      host.querySelector(".guestHeading").before(host.querySelector("h1"));
      host.querySelector(".guestHeading").classList.add("sheetFilters");
    }
    const openReports=host.querySelector("#openReports");
    if(openReports)openReports.onclick=()=>host.parentElement.querySelector(".guestAccount").click();
    let initialShow=q.get("e"),initialClass=q.get("c"),chosen=q.get("performer")||"";
    search.value=q.get("find")||"";
    const requested = +(q.get("y")||q.get("year"));
    if(years.includes(requested))year.value=requested;
    let shows=[],matches=[];
    function sheet(){
      const selected=matches[show.selectedIndex];if(!selected)return;
      const {event,link,groups}=selected, group=groups.find(g=>g.class===cls.value);
      const rows=(group?.results||[]).filter(r=>Number.isFinite(r.score)).sort((a,b)=>b.score-a.score);
      const source=link.hostname==="recaps.competitionsuite.com"?"CompetitionSuite":link.hostname.endsWith("wgi.org")?"WGI":"DCI";
      const options=rows.map(r=>r.corps);
      performer.replaceChildren(new Option(wgi?"All units":"All corps",""),...options.map(n=>new Option(n)));
      performer.value=options.includes(chosen)?chosen:"";
      performer.hidden=tab==="judges"||!options.length;
      const state=new URLSearchParams({y:year.value,e:show.value});
      if(division)state.set("d",division);
      if(group?.class)state.set("c",group.class);
      if(performer.value)state.set("performer",performer.value);
      // Email reloads this URL, and OAuth records it before leaving Cadence.
      // Retain the actual selection, never the free-form search text.
      history.replaceState(null,"","#/"+prefix+tab+"?"+state);
      if(search.value)state.set("find",search.value);
      for(const a of host.querySelectorAll(".subtabs a"))a.hash=a.hash.split("?")[0]+"?"+state;
      list.innerHTML=`<h3>${esc(event.name)}</h3><small>${esc([event.date_display||event.date,event.location,group?.class].filter(Boolean).join(" · "))}</small>
       <a class="recapSource" target="_blank" rel="noopener noreferrer" href="${esc(link.href)}">${tab==="judges"?"Open judge sheet":"View caption sheet"} · ${source} <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 15 15 5M5 5h10v10" fill="none" stroke="currentColor" stroke-width="2"/></svg></a>`;
      const excerpt=host.querySelector(".finalsExcerpt");
      excerpt.replaceChildren();
      const featured=!wgi && event.date==="2026-08-08" && event.name==="DCI World Championship Finals" &&
        group?.class==="World Class" && finalsExcerpt(excerpt,rows,performer.value,tab);
      host.classList.toggle("hasExcerpt",!!featured);
      if(featured){
        list.querySelector("h3").remove();
        list.querySelector("small").remove();
        list.querySelector("a").firstChild.textContent="Full recap · DCI ";
        if(tab!=="judges")return;
      }
      if(tab==="judges"){
        const related=matches.filter(s=>s!==selected&&s.groups.some(g=>g.class===group?.class));
        if(related.length)list.innerHTML+='<h3>More sheets in this class</h3>'+related.map(s=>
          `<a href="${esc(s.link.href)}" target="_blank" rel="noopener noreferrer">${esc(s.event.name)} ↗<small>${esc(s.event.date_display||s.event.date)}</small></a>`).join("");
        return;
      }
      const breakdown=tab==="breakdown";
      const visible=rows.filter(r=>!performer.value||performer.value===r.corps);
      if(!visible.length)return;
      const previous=new Map();
      if(breakdown){
        for(const s of shows){
          if(!s.event.date||s.event.date>=event.date)continue;
          for(const g of s.groups)if(g.class===group?.class)for(const r of g.results||[]){
            if(Number.isFinite(r.score)&&!previous.has(r.corps))previous.set(r.corps,{score:r.score,date:s.event.date});
          }
        }
      }
      list.innerHTML+=`<table class="t"><thead><tr><th>#</th><th>${noun}</th><th class="num">Overall</th><th class="num">${breakdown?"Change":"Back"}</th></tr></thead>
       <tbody>${visible.map(r=>{
         const prev=previous.get(r.corps);
         const delta=prev?Math.round((r.score-prev.score)*1000)/1000:null;
         const change=prev?(delta>0?"+":"")+score3(delta):"—";
         const back=r.score===rows[0].score?"—":score3(rows[0].score-r.score);
         return `<tr><td>${esc(String(r.place??"–"))}</td><td>${!wgi&&corpsHasLogo(r.corps)?corpsLogo(r.corps,24):""}${esc(r.corps)}${prev?"<small>vs "+esc(fmtDate(prev.date))+" · "+score3(prev.score)+"</small>":""}</td>
         <td class="num score">${score3(r.score)}</td><td class="num">${breakdown?change:back}</td></tr>`;
       }).join("")}</tbody></table>${breakdown?"<small>Compared with the previous available recap date in this class.</small>":""}`;
    }
    performer.onchange=()=>{chosen=performer.value;sheet();};
    function selectShow(){
      const groups=matches[show.selectedIndex]?.groups||[];
      const term=search.value.trim().toLowerCase();
      const found=term && groups.find(g=>g.results?.some(r=>r.corps.toLowerCase().includes(term)));
      const current=groups.find(g=>g.class===cls.value);
      cls.value=(found || current || groups[0])?.class || "";
      sheet();
    }
    show.onchange=selectShow;
    cls.onchange=()=>{
      // Keep a shared event when possible. Otherwise jump to the newest
      // recap for this class, even if an earlier search excluded it.
      const hasClass=s=>s?.groups.some(g=>g.class===cls.value);
      chosen="";
      if(!hasClass(matches[show.selectedIndex])){
        const target=matches.find(hasClass)||shows.find(hasClass);
        if(!target)return;
        if(!matches.includes(target))search.value="";
        initialShow=target.event.date+"|"+target.event.name;
        initialClass=cls.value;
        draw();
      }else sheet();
    };
    function draw(){
      const term=search.value.trim().toLowerCase();
      matches=shows.filter(s=>s.key.includes(term));
      show.replaceChildren(...matches.map(({event})=>new Option((event.date?fmtDate(event.date)+" · ":"")+event.name,event.date+"|"+event.name)));
      const requestedIndex=initialShow?[...show.options].findIndex(o=>o.value===initialShow):-1;
      const classIndex=initialClass?matches.findIndex(s=>s.groups.some(g=>g.class===initialClass)):-1;
      if(requestedIndex>=0)show.selectedIndex=requestedIndex;
      else if(classIndex>=0)show.selectedIndex=classIndex;
      initialShow=null;
      performer.hidden=true;
      show.hidden=!matches.length;
      if(!matches.length){host.classList.remove("hasExcerpt");host.querySelector(".finalsExcerpt").replaceChildren();list.textContent=term?"No matching recaps.":"No published recap links for this season.";return;}
      if(initialClass && matches[show.selectedIndex].groups.some(g=>g.class===initialClass)){
        cls.value=initialClass;
        sheet();
      }else selectShow();
      initialClass=null;
    }
    async function load(){
      const y=year.value;
      host.classList.remove("hasExcerpt");host.querySelector(".finalsExcerpt").replaceChildren();
      shows=[];matches=[];show.hidden=cls.hidden=performer.hidden=true;list.textContent="Finding recaps…";search.disabled=true;
      if(!y){draw();return;}
      try{
        const events=await data(prefix+"seasons/"+y+".json");
        if(!host.isConnected||year.value!==y)return;
        for(const event of [...events].reverse()){
          let link;
          try{link=new URL(event.recap_url);}catch{continue;}
          if(!["https://www.dci.org","https://dci.org","https://recaps.competitionsuite.com","https://www.wgi.org"].includes(link.origin))continue;
          const groups=(event.classes||[]).filter(g=>!division||g.division===division);
          if(!groups.length)continue;
          const names=groups.flatMap(g=>(g.results||[]).map(r=>r.corps));
          shows.push({event,link,groups,key:[event.name,event.location,...names].join(" ").toLowerCase()});
        }
        shows.sort((a,b)=>(b.event.date||"").localeCompare(a.event.date||""));
        const classes=[...new Set(shows.flatMap(s=>s.groups.map(g=>g.class)))].filter(Boolean);
        cls.replaceChildren(...(wgi?wgiClassSort(classes):sortClasses(classes)).map(c=>new Option(c)));
        cls.hidden=!classes.length;
        search.disabled=false;draw();
      }catch{if(year.value===y)list.textContent="Couldn’t load this season. Try another year or reload.";}
    }
    year.onchange=()=>{
      initialClass=cls.value;
      chosen=search.value="";
      load();
    };
    search.oninput=draw;
    await load();
  }
  async function route() {
    const gen = ++navGen;
    const stale = () => gen !== navGen;
    const hashv = location.hash || "#/";
    showMemberData=false;
    document.getElementById("statsBtn").hidden=true;
    rememberSpot();
    window.scrollTo({top:0,left:0,behavior:"instant"});
    if (/^#\/(?:wgi\/)?(?:captions|judges|breakdown)(?:\?|$)/.test(hashv)) {
      setNav("captions");
      app.innerHTML = '<div class="loading">Opening reports…</div>';
      const access = await window.CadPlus.read("access").catch(()=>null);
      if (stale()) return;
      showMemberData=access?.active===true && access.member===true;
      if (!access?.active) {
        if(!window.CadConfig?.SIGN_IN){
          app.innerHTML='<section class="guestPreview publicSheets"></section>';
          const host=app.firstElementChild;
          await recapDirectory(host).catch(()=>{host.textContent="Recaps unavailable. Please reload.";});
          return;
        }
        if (!sessionStorage.getItem("cad-session")) {
          await window.communityView(app);
          if(stale())return;
          const host=app.querySelector(".guestPreview");
          if(host)await recapDirectory(host).catch(()=>{host.textContent="Recaps unavailable. Please reload.";});
          return;
        }
        if(!window.CadConfig?.COMMERCIAL){
          app.innerHTML='<section class="card guestPreview plusGate"></section>';
          await recapDirectory(app.firstElementChild).catch(()=>{if(!stale())app.textContent="Recaps unavailable. Please reload.";});
          return;
        }
        app.innerHTML = window.CadPlus.card(); return;
      }
    }
    for (const [re, fn] of routes) {
      const m = hashv.match(re);
      if (m) {
        try { await fn(m, stale); } catch (e) {
          if (stale()) return; // a view we already left failed — ignore
          console.error(e);
          app.innerHTML = firstBuildPending
            ? `<div class="card" style="text-align:center;padding:48px 20px">
                 <div style="line-height:0;color:var(--muted);margin-bottom:12px" aria-hidden="true"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 10v4M9.5 7v10M14.5 9.5v5M19 5v14"/></svg></div>
                 <h2 style="margin:0 0 8px">First Data Build in Progress</h2>
                 <p style="color:var(--text-secondary);max-width:52ch;margin:0 auto">Scores are being pulled from DCI.org right now. This page fills in automatically when it finishes.</p>
               </div>`
            : `<div class="card"><div class="empty">Couldn't load this view (${CCViz.esc(e.message)}). Data may be mid-update — try again in a minute.</div></div>`;
        }
        return;
      }
    }
    app.innerHTML = "<div class='empty'>Page not found.</div>";
  }
  // info bubbles: hover (mouse) or tap (touch) any [data-tip] element
  (() => {
    const tip = document.getElementById("tooltip");
    let cur = null;
    function show(el) {
      cur = el;
      tip.innerHTML = el.dataset.tip;
      tip.hidden = false;
      const r = el.getBoundingClientRect();
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = r.left + r.width / 2 - tw / 2 + scrollX;
      x = Math.max(8, Math.min(x, scrollX + innerWidth - tw - 8));
      let y = r.top + scrollY - th - 10;
      if (y < scrollY + 4) y = r.bottom + scrollY + 10;
      tip.style.left = x + "px";
      tip.style.top = y + "px";
    }
    const hide = () => { if (cur) { tip.hidden = true; cur = null; } };
    document.addEventListener("pointerover", e => {
      if (e.pointerType !== "mouse") return;
      const el = e.target.closest("[data-tip]");
      if (el) show(el);
      else if (cur) hide();
    });
    document.addEventListener("click", e => {
      const el = e.target.closest("[data-tip]");
      if (el && e.target.closest("a")) return;      // links still navigate
      if (el) { (cur === el && !tip.hidden) ? hide() : show(el); }
      else hide();
    });
    addEventListener("scroll", hide, { passive: true });
  })();

  // Public snapshots arrive independently of web push.
  // the top-bar stamp reads as "how fresh", not a raw timestamp — it
  // re-renders every half minute and rolls forward whenever data applies
  let indexCheck;
  function paintUpdated(metaStamp) {
    const el = document.getElementById("updated");
    if (!el) return;
    if (metaStamp) el.dataset.stamp = metaStamp;
    const s = el.dataset.stamp;
    if (!s) return;
    const t = Date.parse(s.replace(" UTC", "Z").replace(" ", "T"));
    if (isNaN(t)) { el.textContent = "Updated " + s; return; }
    const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
    const ago = mins < 1 ? "<1 min ago"
      : mins < 180 ? `${mins} min ago`
      : mins < 36 * 60 ? `${Math.round(mins / 60)} h ago`
      : `${Math.round(mins / 1440)} d ago`;
    // A successful mirror check is separate from a published score update.
    const checked=Date.parse(indexCheck?.checked);
    const age=Date.now()-checked;
    const matched=indexCheck?.snapshot===s && checked>=t && age>=0 && currentMode().id==="dci";
    const details=document.getElementById("scoreFreshness");
    if(details){
      const recent=matched && age<300000;
      details.querySelector("summary").textContent=recent
        ? "Index checked "+(age<60000?"just now":Math.floor(age/60000)+" min ago")
        : "Score snapshot · "+ago;
      details.querySelector("span").textContent="Score snapshot: "+new Date(t).toLocaleString()+". "+
        (matched?"DCI index checked at drum-corps.net: "+new Date(checked).toLocaleString()+".":"No matching index check available.");
    }
    if(matched && age<300000){
      el.textContent="Index checked "+(age<60000?"just now":Math.floor(age/60000)+" min ago");
      el.title="DCI results index at drum-corps.net checked "+new Date(checked).toLocaleString()+". Score data updated "+s+".";
      el.classList.toggle("stale",mins>120);
      return;
    }
    // Scheduled runs can be delayed. Always show the actual snapshot age.
    const stale = mins > 120;
    el.classList.toggle("stale", stale);
    el.textContent = `Updated ${ago}`;
    el.title = stale
      ? `Score snapshot from ${s}. Newer results may be missing.`
      : `Data from ${s} — latest published snapshot`;
  }
  setInterval(() => paintUpdated(), 30 * 1000);

  (() => {
    if (window.CadConfig?.PREVIEW) return;
    // On show days we read scores from raw.githubusercontent.com, which reflects
    // a new-scores commit the moment the pipeline pushes it — GitHub purges
    // raw's CDN cache on every push, and it sends `access-control-allow-origin:
    // *` so the browser can fetch it directly. That's ~1–2 minutes ahead of the
    // GitHub Pages CDN (which has to finish a build+deploy), so the scoreboard
    // updates as fast as the source itself has the scores. Off-season / on
    // failure it falls back to the normal Pages data.
    const RAW = "https://raw.githubusercontent.com/LukeBesel/DCI-Tracker/main/docs/data/";
    let stamp = null;
    let toast = null;
    let showActive = false, busy = false, pending = null, banner;
    const onBoard = () => currentMode().id==="dci" &&
      (/^#?\/?$/.test(location.hash) || (location.hash.startsWith("#/?") && !!document.getElementById("scoreFreshness")));
    // Signature of the actual scores we last saw. The build timestamp bumps on
    // every rebuild (re-scrapes, unrelated data commits), so it can't tell "new
    // scores" from "just refreshed". This does: it's the set of every corps'
    // latest score/date/event across all classes — the same fields the relay
    // uses to decide a show is genuinely new.
    let scoresSig = null;
    function signatureOf(rk) {
      if (!rk || !rk.standings) return "";
      const parts = [];
      for (const cls of Object.keys(rk.standings).sort()) {
        const rows = (rk.standings[cls].rows || []).slice()
          .sort((a, b) => (a.corps < b.corps ? -1 : a.corps > b.corps ? 1 : 0));
        for (const r of rows) parts.push(cls + "|" + r.corps + "|" + r.score + "|" + r.date + "|" + r.event);
      }
      return parts.join(";");
    }
    // seed the rankings cache so the scoreboard paints the fresh scores the
    // instant we swap, even before Pages has them
    const seedRankings = rk => { if (rk && rk.standings) cache.set("rankings.json", Promise.resolve(rk)); };
    function flashNote(html) {
      const flash = document.createElement("div");
      flash.id = "liveToast";
      flash.style.pointerEvents = "none";
      flash.innerHTML = html;
      document.body.appendChild(flash);
      setTimeout(() => flash.remove(), 2500);
    }
    // new scores while the user is mid-read: offer a tap instead of yanking
    function offer(newStamp, seed) {
      if (toast) toast.remove();
      pending = newStamp;
      toast = document.createElement("button");
      toast.id = "liveToast";
      toast.innerHTML = "🥁 New scores just landed — <b>tap to refresh</b>";
      toast.onclick = () => {
        cache.clear();
        seedRankings(seed);
        toast.remove();
        toast = null;
        pending = null;
        stamp = newStamp;
        paintUpdated(newStamp);
        route();
      };
      document.body.appendChild(toast);
    }
    // new scores and it's safe to swap right now (on focus): repaint + announce
    function applyNow(newStamp, seed) {
      cache.clear();
      seedRankings(seed);
      stamp = newStamp;
      paintUpdated(newStamp);
      if (toast) { toast.remove(); toast = null; pending = null; }
      route();
      flashNote("✓ <b>Scores updated</b>");
    }
    // the data rebuilt but no scores actually changed: keep everything fresh and
    // give the little "refreshed" nod — WITHOUT claiming new scores or yanking
    // the page with a re-render.
    function refreshedQuietly(newStamp, seed) {
      cache.clear();
      seedRankings(seed);
      stamp = newStamp;
      paintUpdated(newStamp);
      flashNote("✓ <b>Refreshed</b>");
    }
    // freshest stamp available right now: raw on show days (with Pages
    // fallback), Pages otherwise. `?t=` busts any browser/proxy cache.
    async function freshMeta() {
      if (showActive || onBoard()) {
        try {
          const r = await fetch(RAW + "meta.json?t=" + Math.floor(Date.now()/(showActive?5000:30000)), { cache: "no-store",signal:AbortSignal.timeout(4000) });
          if (r.ok) { const m = await r.json(); if (m && m.updated) return { updated: m.updated, raw: true }; }
        } catch (e) { /* raw hiccup — fall through to Pages */ }
      }
      const m=await CadPublic("data/meta.json",async()=>{const r=await fetch("data/meta.json?t="+Date.now(),{cache:"no-cache"});return r.ok?r.json():null;});
      return m && m.updated ? { updated: m.updated, raw: false } : null;
    }
    let nextIndexRead=0;
    async function readIndexTime(){
      if(!onBoard()||Date.now()<nextIndexRead)return;
      nextIndexRead=Date.now()+30000;
      try{
        const res=await fetch("https://raw.githubusercontent.com/LukeBesel/DCI-Tracker/refs/heads/score-checks/index.json?t="+Math.floor(Date.now()/30000),
         {credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(4000)});
        if(!res.ok)return;
        const record=await res.json();
        // Different CDN edges can return older copies on successive checks.
        const time=Date.parse(record.checked);
        if(typeof record.checked==="string" && typeof record.snapshot==="string" &&
           time<=Date.now() && (!indexCheck || time>Date.parse(indexCheck.checked))){
          indexCheck=record;paintUpdated();
        }
      }catch{/* Keep the actual snapshot age when the check is unavailable. */}
    }
    async function check(auto) {
      if (document.hidden || busy || !navigator.onLine) return "Check unavailable. Try again shortly.";
      busy=true;
      readIndexTime();
      try {
        const m = await freshMeta();
        if (!m) return "Couldn’t check for updates.";
        if (!stamp) stamp = (await data("meta.json")).updated;
        if (m.updated < stamp) return "The source is behind. Keeping newer scores.";
        if (m.updated === stamp || (!auto && pending && m.updated <= pending)) return "No newer snapshot found.";

        // the build stamp moved — pull the fresh scores (raw on show days so the
        // board can lead the Pages deploy) and check whether the SCORES actually
        // changed. A rebuild on its own (re-scrape, unrelated commit) isn't news.
        let seed = null;
        if (m.raw) { try { seed = await (await fetch(RAW + "rankings.json?t=" + m.updated, { cache: "no-store",signal:AbortSignal.timeout(4000) })).json(); } catch (e) {} }
        if (!seed) { try { seed = await CadPublic("data/rankings.json",async()=> (await fetch("data/rankings.json?t="+Date.now(),{cache:"no-cache"})).json()); } catch (e) {} }
        const newSig = signatureOf(seed);
        // Metadata can arrive before its matching scores. Never advance the
        // displayed age on a failed read or a fallback to older rankings.
        if (!newSig || !seed.generated || seed.generated <= stamp) return "New scores aren’t available yet.";
        const nextStamp = seed.generated;
        if (pending && nextStamp < pending) return;
        if (toast || (scoresSig != null && newSig !== scoresSig)) {
          const atTop=onBoard() && scrollY<10 && !document.querySelector("dialog[open],input:focus,select:focus,textarea:focus");
          if (atTop || (auto && onBoard())) applyNow(nextStamp, seed);
          else offer(nextStamp, seed);
        } else {
          refreshedQuietly(nextStamp, seed);
        }
        scoresSig = newSig;
        return "Snapshot refreshed.";
      } catch (e) { return "Couldn’t check for updates."; }
      finally { busy=false; }
    }
    app.addEventListener("click",async e=>{
      if(e.target.id!=="checkScores" || !onBoard())return;
      const button=e.target, status=button.closest("details").querySelector("small");
      button.disabled=true;
      status.textContent="Checking published scores…";
      if(!navigator.onLine)status.textContent="Offline. Showing saved scores.";
      else {
        nextIndexRead=0;
        const message=await check(true);
        status.textContent=message||"Check again shortly.";
      }
      button.disabled=false;
    });
    // Watch today's shows and late results from the previous evening.
    async function refreshShowFlag() {
      try {
        const up = await data("upcoming.json");
        const day = ms => new Date(ms).toISOString().slice(0, 10);
        const now = Date.now();
        const days = new Set([day(now), day(now - 864e5)]);
        showActive = (up || []).some(e => days.has(e.date));
      } catch (e) { /* keep prior flag */ }
    }
    // baseline the score signature from the first data we load, so the first
    // genuine change afterward reads as "new scores" (not a plain refresh)
    data("rankings.json").then(rk => { if (scoresSig == null) scoresSig = signatureOf(rk); }).catch(() => {});
    // One small, shared metadata URL per five-second window on the visible
    // DCI board. Only request rankings when the publication stamp advances.
    let poll;
    function schedule(){
      clearTimeout(poll);
      if(document.hidden || !navigator.onLine)return;
      poll=setTimeout(()=>{check(false);schedule();},showActive&&onBoard()?5000:onBoard()||showActive?30000:60000);
    }
    // A slow schedule request must not hold up the first score check.
    check(false);schedule();
    refreshShowFlag().then(()=>{if(showActive)schedule();});
    setInterval(()=>{if(!document.hidden && navigator.onLine)refreshShowFlag();},15*60*1000);
    function resume(){schedule();check(true);}
    document.addEventListener("visibilitychange",resume);
    addEventListener("online",resume);
    addEventListener("offline",schedule);
    addEventListener("hashchange",schedule);
    navigator.serviceWorker?.addEventListener("message",({data:alert})=>{
      if(document.hidden || alert?.type!=="score-alert" || typeof alert.body!=="string")return;
      // Show what the relay delivered immediately, without inventing results
      // or updating the official snapshot timestamp.
      if(!document.getElementById("updated").hidden){
        banner?.remove();
        const note=document.createElement("div");
        banner=note;
        note.id="scoreAlert";
        note.setAttribute("role","status");
        note.textContent=[alert.title,alert.body].filter(Boolean).join(" · ");
        document.body.appendChild(note);
        setTimeout(()=>note.remove(),8000);
      }
      check(false);
    });
  })();

  window.CadRedraw = route; // theme toggle re-renders the current view
  addEventListener("hashchange", route);
  // The wordmark now opens the circuit menu rather than going home, so the
  // old "logo tap = clean slate" reset moves onto the DCI item — which is
  // what going home means now. Preferences (theme, favorites) are kept.
  wireModeMenu();
  const modeMenuEl = document.getElementById("modeMenu");
  if (modeMenuEl) modeMenuEl.addEventListener("click", e => {
    const item = e.target.closest(".modeitem");
    if (!item || item.dataset.mode !== "dci") return;
    ["dt-class", "dt-corpsclass"].forEach(k => localStorage.removeItem(k));
    ["cmp-corps", "cmp-years", "cad-shows-f",
      "cad-last-rankings", "cad-last-events", "cad-last-corps", "cad-last-data"]
      .forEach(k => sessionStorage.removeItem(k));
    if ((location.hash || "#/") === "#/") route(); // already home: force a fresh render
  });

  Promise.all([data("meta.json"),CadAuth.resume()]).then(([m]) => {
    paintUpdated(document.getElementById("updated").dataset.stamp || m.updated);
    route();
    // first-run onboarding waits for the first view to paint, never blocks it
    if (!window.CadConfig?.PREVIEW) setTimeout(() => CadOnboard.maybeShow(), 800);
  }).catch(() => {
    firstBuildPending = true;
    document.getElementById("updated").textContent = "awaiting first data build";
    route();
  });
})();
