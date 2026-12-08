/* Leonida Vice Files: app shell, router and shared UI helpers. */
(function () {
  "use strict";
  var LVF = window.LVF;
  var store = LVF.store;

  /* ---------------- Helpers ---------------- */
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(s) { return s == null ? "" : String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function hash(str) { var h = 0; str = String(str); for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return Math.abs(h); }
  function fmtTime(ts) { return ts ? new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }) : ""; }
  function fmtDate(ts) { return ts ? new Date(ts).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" }) : ""; }
  function n(x) { return Number(x || 0).toLocaleString(); }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
  function safeImg(src) {
    if (!src || typeof src !== "string") return "";
    if (/^data:image\//i.test(src)) return src;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(src) && src.indexOf("//") !== 0) return src; // relative path shipped beside the app
    return "";
  }

  var toastTimer;
  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("sticky");
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }

  function download(filename, obj) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  /* Hand a JSON file to the system share sheet (AirDrop, Files, Messages, mail…) where the
     browser can share files; otherwise download it. Resolves "shared", "downloaded" or "cancelled". */
  function shareFile(filename, obj, title) {
    var text = JSON.stringify(obj, null, 2);
    var file = null;
    try { file = new File([text], filename, { type: "application/json" }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: title || filename }).then(function () { return "shared"; }, function (e) {
        if (e && e.name === "AbortError") return "cancelled";
        download(filename, obj); return "downloaded";
      });
    }
    download(filename, obj);
    return Promise.resolve("downloaded");
  }

  function pickFile(accept, asDataUrl) {
    return new Promise(function (resolve, reject) {
      var input = document.createElement("input");
      input.type = "file";
      input.accept = accept || "";
      input.onchange = function () {
        var f = input.files && input.files[0];
        if (!f) { reject(new Error("No file chosen")); return; }
        var r = new FileReader();
        r.onload = function () { resolve({ file: f, result: r.result }); };
        r.onerror = function () { reject(r.error); };
        if (asDataUrl) r.readAsDataURL(f); else r.readAsText(f);
      };
      input.click();
    });
  }

  /* Generated card art (no copyrighted imagery). */
  function cardArt(item, col) {
    var setNum = String((String(item.set || "").match(/\d+/) || ["01"])[0]).padStart(2, "0");
    var label = (col && col.setLabel ? col.setLabel : "Card").toUpperCase() + " / " + setNum;
    var hue = item.hue != null ? item.hue : hash(item.name) % 360;
    var name = String(item.name).replace(/\s*\(.*?\)\s*/g, "").toUpperCase();
    if (name.length > 20) name = name.slice(0, 19) + "…";
    var colour = String(item.color || item.colour || "").toUpperCase();
    var initials = String(item.name).split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
    return '<svg viewBox="0 0 120 160" role="img" aria-label="' + esc(item.name) + ' card art">' +
      '<rect x="3" y="5" width="114" height="152" rx="4" fill="#0e0818" opacity=".6"/>' +
      '<rect x="1" y="1" width="114" height="152" rx="4" fill="#24163a" stroke="#f3e2ee" stroke-width="2"/>' +
      '<g stroke="hsl(' + hue + ',40%,35%)" stroke-width=".6" opacity=".6"><path d="M1 40h114M1 70h114M1 100h114M30 1v152M60 1v152M90 1v152"/></g>' +
      '<rect x="7" y="8" width="102" height="16" fill="#ffe7d8"/>' +
      '<text x="11" y="19.5" font-size="7" font-weight="800" fill="#2a1726" font-family="sans-serif">' + esc(label) + '</text>' +
      '<circle cx="58" cy="72" r="26" fill="hsl(' + hue + ',45%,62%)" opacity=".55"/>' +
      '<circle cx="58" cy="72" r="19" fill="none" stroke="#f6ecf6" stroke-width="2.5"/>' +
      '<text x="58" y="79" text-anchor="middle" font-size="18" font-weight="900" fill="#f6ecf6" font-family="sans-serif">' + esc(initials) + '</text>' +
      '<text x="9" y="130" font-size="6.5" font-weight="800" fill="#f6ecf6" font-family="sans-serif">' + esc(name) + '</text>' +
      '<text x="9" y="146" font-size="5" font-weight="700" fill="#cdbbd9" font-family="sans-serif">' + esc((colour ? colour + " · " : "") + "GUIDE ART") + '</text>' +
      "</svg>";
  }
  function portrait(ch) {
    var h = ch.hue != null ? ch.hue : hash(ch.name) % 360;
    var initials = ch.name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").replace(/[^A-Za-z]/g, "").toUpperCase();
    var gid = "pg" + hash(ch.id);
    return '<svg viewBox="0 0 120 150" role="img" aria-label="' + esc(ch.name) + '">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(' + h + ',55%,55%)"/><stop offset="1" stop-color="hsl(' + ((h + 40) % 360) + ',45%,18%)"/></linearGradient></defs>' +
      '<rect width="120" height="150" fill="url(#' + gid + ')"/>' +
      '<circle cx="88" cy="40" r="22" fill="#ffd9b8" opacity=".35"/>' +
      '<path d="M8 150c2-40 6-60 10-75h3c-3 15-6 35-7 75z" fill="#140a22" opacity=".7"/>' +
      '<path d="M19 76c-14-4-26 2-32 10 10-5 20-6 30-4-10 3-18 9-22 18 9-8 17-12 25-12M19 76c14-6 28-3 36 4-12-3-22-3-30 1 12 0 22 5 27 12-10-5-18-7-27-6" fill="#140a22" opacity=".7"/>' +
      '<ellipse cx="66" cy="150" rx="40" ry="30" fill="#140a22" opacity=".8"/>' +
      '<circle cx="66" cy="96" r="22" fill="#140a22" opacity=".8"/>' +
      '<text x="66" y="104" text-anchor="middle" font-size="22" font-weight="900" fill="#ffe3d3" font-family="sans-serif">' + esc(initials) + '</text>' +
      "</svg>";
  }

  /* ---------------- Sheet (detail drawer) ---------------- */
  var sheetOnClose = null;
  function openSheet(html, onClose) {
    var sheet = document.getElementById("sheet");
    sheet.innerHTML = '<button class="btn small ghost close-x" data-act="closeSheet" aria-label="Close">✕</button>' + html;
    sheet.classList.add("open");
    sheet.setAttribute("aria-hidden", "false");
    document.getElementById("sheetBackdrop").classList.add("open");
    sheetOnClose = onClose || null;
    sheet.scrollTop = 0;
  }
  function closeSheet() {
    var sheet = document.getElementById("sheet");
    if (!sheet.classList.contains("open")) return;
    sheet.classList.remove("open");
    sheet.setAttribute("aria-hidden", "true");
    document.getElementById("sheetBackdrop").classList.remove("open");
    var fn = sheetOnClose; sheetOnClose = null;
    if (fn) fn();
  }

  /* ---------------- Drawer ---------------- */
  function navCounts() {
    var d = store.data, p = store.prog();
    var counts = {};
    d.collections.forEach(function (c) { var s = store.colStats(c); counts["col/" + c.id] = n(s.done) + " / " + n(s.total); });
    var rows = store.dashRows();
    if (rows.length) counts.home = rows.filter(function (r) { return r.max > 0 && r.value >= r.max; }).length + " / " + rows.length;
    counts.starred = String(Object.keys(p.star).length);
    var total = 0; d.campaigns.forEach(function (c) { total += (c.challenges || []).length; });
    counts.challenges = String(total);
    counts.bios = d.characters.length + " dossiers";
    counts.map = "Offline";
    counts.guide = p.toolkit ? "Saved" : "";
    var pr = d.profiles.length + p.profiles.length; if (pr) counts.profiles = String(pr);
    if (p.garage.length) counts.garage = String(p.garage.length);
    if (p.journal.length) counts.journal = String(p.journal.length);
    return counts;
  }
  function renderDrawer() {
    var d = store.data, c = navCounts(), cur = currentRoute().key;
    function link(key, label) {
      return '<a href="#/' + key + '" class="' + (cur === key ? "on" : "") + '"><span>' + esc(label) + "</span>" + (c[key] ? "<small>" + esc(c[key]) + "</small>" : "") + "</a>";
    }
    var html = link("garage", "My garage") + link("profile", "Profile & device save") +
      "<h4>Your playthrough</h4>" + link("home", "Completion dashboard") +
      d.collections.filter(function (col) { return col.group === "playthrough"; }).map(function (col) { return link("col/" + col.id, col.name); }).join("") +
      link("starred", "Next trip & starred") +
      link("planner", "Session planner") + link("challenges", "Custom challenges") + link("journal", "Playthrough journal") +
      "<h4>Collections</h4>" + d.collections.filter(function (col) { return !col.group; }).map(function (col) { return link("col/" + col.id, col.name); }).join("") +
      "<h4>Reference</h4>" + d.collections.filter(function (col) { return col.group === "reference"; }).map(function (col) { return link("col/" + col.id, col.name); }).join("") +
      link("bios", "Character bios") + link("profiles", "Criminal profiles") + link("map", "Offline map") +
      link("guide", "Guide & toolkit") + link("devices", LVF.pwa && LVF.pwa.standalone() ? "Sync devices" : "Install & sync") + link("settings", "Display & backups");
    document.getElementById("nav").innerHTML = html;
    renderSaveStatus();
  }
  function openDrawer() { document.getElementById("drawer").classList.add("open"); document.getElementById("drawerBackdrop").classList.add("open"); }
  function closeDrawer() { document.getElementById("drawer").classList.remove("open"); document.getElementById("drawerBackdrop").classList.remove("open"); }

  function renderSaveStatus() {
    var s = store.state;
    var txt = store.lastError ? "Not saved: device storage is full or blocked" :
      s.savedAt ? "Saved on this device · " + fmtTime(s.savedAt) : "Saved on this device";
    var el = document.getElementById("saveStatus");
    if (el) el.innerHTML = esc(txt);
    var pb = document.getElementById("profileBtn");
    if (pb) pb.textContent = store.profile().name;
    var foot = document.getElementById("footStatus");
    if (foot) foot.textContent = s.savedAt ? "Last saved " + fmtDate(s.savedAt) + ", " + fmtTime(s.savedAt) : "Nothing saved yet";
  }

  /* ---------------- Router ---------------- */
  function currentRoute() {
    var h = (location.hash || "#/home").replace(/^#\/?/, "");
    var parts = h.split("/").map(decodeURIComponent);
    var name = parts[0] || "home";
    if (!LVF.views[name]) name = "home";
    var key = name === "col" ? "col/" + (parts[1] || "cards") : name;
    return { name: name, params: parts.slice(1), key: key };
  }
  var lastKey = null;
  function render(opts) {
    var r = currentRoute();
    var view = LVF.views[r.name];
    var head = view.head(r.params);
    document.getElementById("eyebrow").textContent = head.eyebrow || "Leonida / Offline reference";
    document.getElementById("title").textContent = head.title;
    document.getElementById("subtitle").textContent = head.sub || "";
    document.title = head.title + " · Leonida Vice Files";
    var root = document.getElementById("view");
    root.innerHTML = view.render(r.params);
    if (view.after) view.after(root, r.params);
    document.querySelectorAll(".bottomnav [data-nav]").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-nav") === (view.nav || r.name));
    });
    renderDrawer();
    if (r.key !== lastKey && !(opts && opts.keepScroll)) window.scrollTo(0, 0);
    lastKey = r.key;
  }
  function refreshResults() {
    var r = currentRoute(), view = LVF.views[r.name];
    if (view.refresh) { view.refresh(r.params); renderDrawer(); return; }
    var el = document.getElementById("results");
    if (el && view.results) { el.innerHTML = view.results(r.params); if (view.afterResults) view.afterResults(el, r.params); }
    else render({ keepScroll: true });
    renderDrawer();
  }
  function go(path) { if (location.hash === "#/" + path) render(); else location.hash = "#/" + path; }

  /* ---------------- Events ---------------- */
  var globalActs = {
    menu: openDrawer,
    closeDrawer: closeDrawer,
    closeSheet: closeSheet,
    saveNow: function (el) { store.save(true); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); toast("Saved on this device"); },
    exportBackup: function () {
      var stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      download("leonida-vice-files-backup-" + stamp + ".json", store.exportBackup());
      toast("Backup downloaded");
    },
    go: function (el) { closeSheet(); go(el.getAttribute("data-to")); }
  };
  function findHandler(kind, name) {
    var view = LVF.views[currentRoute().name];
    var tbl = view && view[kind];
    if (tbl && tbl[name]) return tbl[name];
    var shared = LVF.shared && LVF.shared[kind];
    if (shared && shared[name]) return shared[name];
    if (kind === "act") return globalActs[name];
    return null;
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest("a[href^='#/']");
    if (a && a.closest("#drawer")) closeDrawer();
    var el = ev.target.closest("[data-act]");
    if (!el) return;
    var fn = findHandler("act", el.getAttribute("data-act"));
    if (fn) { if (el.tagName !== "INPUT") ev.preventDefault(); fn(el, ev); }
  });
  function onInput(ev) {
    var el = ev.target.closest("[data-in]");
    if (!el) return;
    var fn = findHandler("input", el.getAttribute("data-in"));
    if (fn) fn(el, ev);
  }
  document.addEventListener("input", onInput);
  document.addEventListener("change", function (ev) {
    var ch = ev.target.closest("[data-change]");
    if (!ch) return;
    var fn = findHandler("change", ch.getAttribute("data-change"));
    if (fn) fn(ch, ev);
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { closeSheet(); closeDrawer(); }
  });
  window.addEventListener("hashchange", function () { closeSheet(); render(); });

  function applySettings() {
    var s = store.state.settings, root = document.documentElement;
    root.setAttribute("data-text", s.text);
    root.setAttribute("data-motion", s.motion === "reduce" ? "reduce" : "full");
    root.setAttribute("data-compact", s.compact);
  }

  LVF.views = LVF.views || {};
  LVF.ui = {
    esc: esc, hash: hash, fmtTime: fmtTime, fmtDate: fmtDate, n: n, pct: pct, safeImg: safeImg,
    toast: toast, notify: notify, download: download, shareFile: shareFile, pickFile: pickFile, cardArt: cardArt, portrait: portrait,
    openSheet: openSheet, closeSheet: closeSheet, render: render, refreshResults: refreshResults,
    renderDrawer: renderDrawer, go: go, currentRoute: currentRoute, applySettings: applySettings
  };

  store.onSave(renderSaveStatus);

  function boot() {
    applySettings();
    store.loadData().then(function () {
      render();
      document.getElementById("boot").remove();
    }).catch(function (e) {
      console.error(e);
      document.getElementById("boot").textContent = "Could not start: " + e.message;
    });
    pwa.start();
  }

  /* ---------------- Installable app (PWA) ----------------
     Chrome and Edge (Windows, Mac, Android) fire beforeinstallprompt: we keep it for the
     Install button. Safari on iPhone/iPad (Share > Add to Home Screen) and on Mac
     (File > Add to Dock) have no prompt, so the Install & sync screen shows those steps. */
  var pwa = {
    prompt: null,
    hosted: /^https?:$/.test(location.protocol),
    standalone: function () {
      return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
    },
    platform: function () {
      var ua = navigator.userAgent, touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
      if (/iPhone|iPod/.test(ua)) return "iphone";
      if (/iPad/.test(ua) || touchMac) return "ipad";
      if (/Android/.test(ua)) return "android";
      var safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
      if (/Mac/.test(ua)) return safari ? "mac-safari" : /Firefox/.test(ua) ? "mac-firefox" : "mac-chromium";
      if (/Windows/.test(ua)) return /Firefox/.test(ua) ? "win-firefox" : "win-chromium";
      return "other";
    },
    install: function () {
      if (!pwa.prompt) return Promise.resolve(false);
      var p = pwa.prompt; pwa.prompt = null;
      p.prompt();
      return p.userChoice.then(function (c) { return c && c.outcome === "accepted"; });
    },
    keepData: function () {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    },
    start: function () {
      window.addEventListener("beforeinstallprompt", function (e) {
        e.preventDefault(); pwa.prompt = e;
        if (currentRoute().name === "devices") render({ keepScroll: true });
      });
      window.addEventListener("appinstalled", function () {
        pwa.prompt = null; pwa.keepData();
        toast("Installed. Open Vice Files from your apps.");
        if (currentRoute().name === "devices") render({ keepScroll: true });
      });
      // An installed app gets the strongest storage promise the browser offers.
      if (pwa.standalone()) pwa.keepData();
      if (!("serviceWorker" in navigator) || !pwa.hosted) return;
      var hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
        // Check for a new version whenever the app comes back to the foreground.
        document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") reg.update().catch(function () {}); });
      }).catch(function (e) { console.warn("Service worker not registered", e); });
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!hadController) { hadController = true; return; } // first install, nothing to refresh
        notify("A new version of Vice Files is ready.", "Reload", function () { location.reload(); });
      });
    }
  };
  LVF.pwa = pwa;

  /* A toast that stays until tapped, with one action. */
  function notify(msg, label, fn) {
    var el = document.getElementById("toast");
    clearTimeout(toastTimer);
    el.innerHTML = "";
    el.appendChild(document.createTextNode(msg + " "));
    var b = document.createElement("button");
    b.className = "toast-btn"; b.type = "button"; b.textContent = label;
    b.addEventListener("click", function () { el.classList.remove("show", "sticky"); fn(); });
    el.appendChild(b);
    el.classList.add("show", "sticky");
  }
  LVF.boot = boot; // called from index.html once every view script has loaded
})();
