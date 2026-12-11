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

  function filePicker(accept, multiple, done) {
    var input = document.createElement("input");
    input.type = "file"; input.accept = accept || ""; input.multiple = !!multiple;
    input.style.display = "none";
    document.body.appendChild(input);
    input.onchange = function () { var files = Array.prototype.slice.call(input.files || []); input.remove(); done(files); };
    input.click();
  }
  function pickFile(accept, asDataUrl) {
    return new Promise(function (resolve, reject) {
      filePicker(accept, false, function (files) {
        var f = files[0];
        if (!f) { reject(new Error("No file chosen")); return; }
        var r = new FileReader();
        r.onload = function () { resolve({ file: f, result: r.result }); };
        r.onerror = function () { reject(r.error); };
        if (asDataUrl) r.readAsDataURL(f); else r.readAsText(f);
      });
    });
  }
  /* Shrinks a picture to at most 1600px on its long side and re-encodes it as JPEG. */
  function compressImage(file, max) {
    max = max || 1600;
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b) resolve(b); else reject(new Error("Could not read that picture.")); }, "image/jpeg", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("That file isn't a picture this browser can open.")); };
      img.src = url;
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

  /* ---------------- Official art (rockstargames.com/VI) ----------------
     Small pictures (480x270) are saved for offline use when the app installs; large ones
     (1600x900) as they are viewed. The single-file copy loads them from the hosted app. */
  var ART_CREDIT = "Official screenshot · © Rockstar Games";
  function artBase() { return pwa.hosted || pwa.desktop ? "" : ((store.data && store.data.meta && store.data.meta.appUrl) || ""); }
  function artUrl(slug, size) { return artBase() + "art/" + slug + "-" + (size || "s") + ".webp"; }
  function artList(key) { return (window.LVF_ART && window.LVF_ART[key]) || []; }
  function artLabel(key) {
    if (key === "home") return "Jason & Lucia";
    var d = store.data;
    var ch = d.characters.filter(function (c) { return c.id === key; })[0];
    if (ch) return ch.name;
    var lo = d.lore.filter(function (e) { return e.id === key; })[0];
    return lo ? lo.name : key;
  }
  function artImg(slug, opts) {
    opts = opts || {};
    return '<img class="art' + (opts.cls ? " " + opts.cls : "") + '" src="' + esc(artUrl(slug, "s")) + '"' +
      (opts.thumb ? "" : ' srcset="' + esc(artUrl(slug, "s")) + " 480w, " + esc(artUrl(slug, "l")) + ' 1600w" sizes="' + (opts.sizes || "(min-width: 1100px) 760px, 100vw") + '"') +
      ' alt="' + esc(opts.alt || "") + '" loading="' + (opts.eager ? "eager" : "lazy") + '" decoding="async">';
  }
  function artBanner(key, label) {
    var list = artList(key);
    if (!list.length) return "";
    return '<button class="art-banner" data-act="viewArt" data-key="' + esc(key) + '" data-i="0" aria-label="View pictures of ' + esc(label || artLabel(key)) + '">' +
      artImg(list[0], { alt: label || artLabel(key) }) + (list.length > 1 ? '<span class="art-count">' + list.length + " pictures</span>" : "") + "</button>";
  }
  function artStrip(key, from) {
    var list = artList(key); from = from || 0;
    if (list.length <= from) return "";
    return '<div class="art-strip">' + list.slice(from).map(function (slug, i) {
      return '<button class="art-thumb" data-act="viewArt" data-key="' + esc(key) + '" data-i="' + (i + from) + '" aria-label="Picture ' + (i + from + 1) + " of " + esc(artLabel(key)) + '">' + artImg(slug, { thumb: true }) + "</button>";
    }).join("") + "</div>";
  }
  function openArt(key, i) {
    var label = artLabel(key);
    lightbox(artList(key).map(function (slug) { return { src: artUrl(slug, "l"), low: artUrl(slug, "s"), caption: label, credit: ART_CREDIT }; }), i);
  }
  // A picture that can't load (single-file copy with no connection) quietly leaves the layout.
  document.addEventListener("error", function (ev) {
    var t = ev.target;
    if (!t || t.tagName !== "IMG") return;
    if (t.classList.contains("lb-img") && t.getAttribute("data-low") && t.src.indexOf(t.getAttribute("data-low")) < 0) { t.src = t.getAttribute("data-low"); return; }
    if (t.classList.contains("art") || t.classList.contains("lb-img")) {
      var box = t.closest(".art-banner, .art-thumb, .hero-art-wrap, .lb-figure");
      (box || t).classList.add("art-off");
    }
  }, true);

  /* ---------------- My screenshots ---------------- */
  var photoUrls = {};
  function photoUrl(key) {
    if (photoUrls[key]) return Promise.resolve(photoUrls[key]);
    return store.photos.get(key).then(function (b) {
      if (!b) return "";
      photoUrls[key] = URL.createObjectURL(b);
      return photoUrls[key];
    });
  }
  function hydratePhotos(root) {
    (root || document).querySelectorAll("img[data-photo]").forEach(function (img) {
      if (img.getAttribute("src")) return;
      photoUrl(img.getAttribute("data-photo")).then(function (u) { if (u) img.src = u; });
    });
  }
  function subjectLabel(subject) {
    var it = store.data.itemIndex[subject];
    if (it) return it.name;
    if (subject.indexOf("char:") === 0 || subject.indexOf("lore:") === 0) return artLabel(subject.slice(5));
    return subject;
  }
  function photoStrip(subject, hint) {
    var keys = store.photos.list(subject);
    return '<div class="my-shots"><div class="row spread"><span class="label plain" style="margin:0">My screenshots' + (keys.length ? " · " + keys.length : "") + "</span>" +
      '<button class="btn small" data-act="photoAdd" data-subject="' + esc(subject) + '">＋ Add screenshot</button></div>' +
      (keys.length ? '<div class="art-strip">' + keys.map(function (k, i) {
        return '<button class="art-thumb" data-act="photoView" data-subject="' + esc(subject) + '" data-i="' + i + '" aria-label="Screenshot ' + (i + 1) + '"><img data-photo="' + esc(k) + '" alt=""></button>';
      }).join("") + "</div>" : '<p class="note" style="margin:6px 0 0">' + esc(hint || "Add your own in-game screenshots. They stay on this device.") + "</p>") + "</div>";
  }
  function afterPhotoChange(subject) {
    var sheet = document.getElementById("sheet");
    if (sheet.classList.contains("open") && store.data.itemIndex[subject] && LVF.shared.openItem) LVF.shared.openItem(subject);
    else render({ keepScroll: true });
  }
  function addPhotos(subject) {
    filePicker("image/*", true, function (files) {
      if (!files.length) return;
      var added = 0;
      files.reduce(function (p, f) {
        return p.then(function () { return compressImage(f); }).then(function (b) { return store.photos.add(subject, b); }).then(function () { added++; });
      }, Promise.resolve()).catch(function (e) {
        window.alert("Could not add that picture.\n\n" + (e && e.message ? e.message : e));
      }).then(function () {
        if (added) { toast(added === 1 ? "Screenshot saved on this device" : added + " screenshots saved on this device"); afterPhotoChange(subject); }
      });
    });
  }
  function openPhotos(subject, i) {
    var label = subjectLabel(subject);
    lightbox(store.photos.list(subject).map(function (k) { return { photo: k, caption: label, credit: "Your screenshot · saved on this device", del: k, subject: subject }; }), i);
  }

  /* ---------------- Lightbox (full-screen pictures) ---------------- */
  var lb = { list: [], i: 0, el: null, x0: null };
  function lightbox(list, i) {
    if (!list.length) return;
    if (!lb.el) {
      lb.el = document.createElement("div");
      lb.el.className = "lightbox"; lb.el.setAttribute("role", "dialog"); lb.el.setAttribute("aria-modal", "true"); lb.el.setAttribute("aria-label", "Picture viewer");
      document.body.appendChild(lb.el);
      lb.el.addEventListener("touchstart", function (e) { lb.x0 = e.touches[0].clientX; }, { passive: true });
      lb.el.addEventListener("touchend", function (e) {
        if (lb.x0 == null) return;
        var dx = e.changedTouches[0].clientX - lb.x0; lb.x0 = null;
        if (Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1);
      });
      lb.el.addEventListener("click", function (e) { if (e.target === lb.el || e.target.classList.contains("lb-stage")) closeLightbox(); });
    }
    lb.list = list; lb.i = Math.max(0, Math.min(list.length - 1, Number(i) || 0));
    drawLightbox();
    lb.el.classList.add("open");
    document.documentElement.classList.add("lb-on");
  }
  function drawLightbox() {
    var x = lb.list[lb.i], n = lb.list.length;
    lb.el.innerHTML = '<div class="lb-stage"><figure class="lb-figure">' +
      '<img class="lb-img" alt="' + esc(x.caption || "") + '"' + (x.src ? ' src="' + esc(x.src) + '" data-low="' + esc(x.low || "") + '"' : ' data-photo="' + esc(x.photo) + '"') + ">" +
      "</figure></div>" +
      '<div class="lb-bar"><div class="lb-cap"><b>' + esc(x.caption || "") + "</b><span>" + esc(x.credit || "") + (n > 1 ? " · " + (lb.i + 1) + " of " + n : "") + "</span></div>" +
      (x.del ? '<button class="btn small danger ghost" data-act="photoDel" data-key="' + esc(x.del) + '" data-subject="' + esc(x.subject) + '">Delete</button>' : "") +
      '<button class="btn small" data-act="lbClose" aria-label="Close">✕ Close</button></div>' +
      (n > 1 ? '<button class="lb-nav prev" data-act="lbPrev" aria-label="Previous picture">‹</button><button class="lb-nav next" data-act="lbNext" aria-label="Next picture">›</button>' : "");
    if (x.photo) hydratePhotos(lb.el);
  }
  function lbStep(d) { if (lb.list.length > 1) { lb.i = (lb.i + d + lb.list.length) % lb.list.length; drawLightbox(); } }
  function closeLightbox() {
    if (!lb.el || !lb.el.classList.contains("open")) return false;
    lb.el.classList.remove("open"); lb.el.innerHTML = "";
    document.documentElement.classList.remove("lb-on");
    return true;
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
    hydratePhotos(sheet);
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

  /* A small "type a name" dialog in the app's own sheet. Resolves the text, or null when
     cancelled. (window.prompt isn't available in the Windows app, so nothing uses it.) */
  var askDone = null;
  function ask(label, value) {
    return new Promise(function (resolve) {
      askDone = resolve;
      openSheet('<form class="ask" data-ask><h2 style="margin-top:0">' + esc(label) + '</h2>' +
        '<input class="input" name="ask" value="' + esc(value || "") + '" autocomplete="off">' +
        '<div class="row" style="margin-top:14px"><button class="btn primary" type="submit">OK</button>' +
        '<button class="btn ghost" type="button" data-act="closeSheet">Cancel</button></div></form>',
        function () { var f = askDone; askDone = null; if (f) f(null); });
      var input = document.querySelector("#sheet [name=ask]");
      if (input) { input.focus(); input.select(); }
    });
  }
  document.addEventListener("submit", function (ev) {
    if (!ev.target.matches("[data-ask]")) return;
    ev.preventDefault();
    var f = askDone, v = ev.target.querySelector("[name=ask]").value;
    askDone = null; closeSheet();
    if (f) f(v);
  });

  /* ---------------- Drawer ---------------- */
  function navCounts() {
    var d = store.data, p = store.prog();
    var counts = {};
    d.collections.forEach(function (c) { var s = store.colStats(c); counts["col/" + c.id] = n(s.done) + " / " + n(s.total); });
    var rows = store.dashRows();
    if (rows.length) counts.home = rows.filter(function (r) { return r.max > 0 && r.value >= r.max; }).length + " / " + rows.length;
    var stars = Object.keys(p.star).length; if (stars) counts.starred = String(stars);
    var total = 0, done = 0;
    d.campaigns.forEach(function (c) { (c.challenges || []).forEach(function (ch) { total++; if (p.challenges[ch.id] && p.challenges[ch.id].done) done++; }); });
    if (total) {
      var sec = {};
      d.campaigns.forEach(function (c) {
        if (!c.section) return;
        var s = sec[c.section] = sec[c.section] || { t: 0, d: 0 };
        (c.challenges || []).forEach(function (ch) { s.t++; if (p.challenges[ch.id] && p.challenges[ch.id].done) s.d++; });
      });
      var oT = 0, oD = 0;
      Object.keys(sec).forEach(function (k) { oT += sec[k].t; oD += sec[k].d; counts["challenges/" + k] = sec[k].d + " / " + sec[k].t; });
      counts.challenges = (done - oD) + " / " + (total - oT);
    }
    var pics = 0; Object.keys(window.LVF_ART || {}).forEach(function (k) { pics += window.LVF_ART[k].length; });
    if (pics) counts.gallery = String(pics + store.photos.count());
    var pr = d.profiles.length + p.profiles.length; if (pr) counts.profiles = String(pr);
    if (p.garage.length) counts.garage = String(p.garage.length);
    if (p.journal.length) counts.journal = String(p.journal.length);
    var plays = Object.keys(store.state.profiles).length; if (plays > 1) counts.profile = String(plays);
    return counts;
  }
  /* The menu: a few named groups that fold away. The group you're in opens by itself;
     any group you open stays open (remembered on this device). */
  var ACTIVITY_IDS = ["robberies", "weapons", "stunts", "activities", "challenges"];
  function navGroups() {
    var cols = store.data.collections;
    function colLinks(f) { return cols.filter(f).map(function (c) { return { key: "col/" + c.id, label: c.name, icon: c.icon || "•", col: c }; }); }
    var installed = LVF.pwa && LVF.pwa.standalone();
    return [
      { id: "story", label: "Story", icon: "🎬", links: colLinks(function (c) { return c.group === "playthrough"; }) },
      { id: "activities", label: "Activities", icon: "🏁", links: colLinks(function (c) { return !c.group && ACTIVITY_IDS.indexOf(c.id) >= 0; }) },
      { id: "collectibles", label: "Collectibles", icon: "🃏", links: colLinks(function (c) { return !c.group && ACTIVITY_IDS.indexOf(c.id) < 0; }) },
      { id: "plan", label: "Plan & track", icon: "📝", links: [
        { key: "starred", label: "Starred for next trip", icon: "★" }, { key: "planner", label: "Session planner", icon: "🗓️" },
        { key: "challenges", label: "Custom challenges", icon: "◇" }, { key: "challenges/life", label: "Leonida life", icon: "🌴" }, { key: "challenges/screen", label: "Screen heists", icon: "🎬" }, { key: "journal", label: "Journal", icon: "📓" }, { key: "garage", label: "My garage", icon: "🚘" }] },
      { id: "leonida", label: "Leonida", icon: "🌴", links: [
        { key: "bios", label: "People & places", icon: "👤" }, { key: "gallery", label: "Gallery", icon: "🖼️" }, { key: "profiles", label: "Criminal profiles", icon: "🗂️" }]
        .concat(colLinks(function (c) { return c.group === "reference"; }))
        .concat([{ key: "map", label: "Offline map", icon: "🧭" }, { key: "guide", label: "Guide & toolkit", icon: "📖" }]) },
      { id: "app", label: "App & data", icon: "⚙️", links: [
        { key: "profile", label: "Playthroughs", icon: "👥" }, { key: "devices", label: installed ? "Sync devices" : "Install & sync", icon: "📲" },
        { key: "settings", label: "Settings & backups", icon: "🛠️" }] }
    ];
  }
  function navOpenState() { try { return JSON.parse(localStorage.getItem("lvf.nav") || "{}") || {}; } catch (e) { return {}; } }
  function renderDrawer() {
    var c = navCounts(), cur = currentRoute().key, saved = navOpenState();
    function link(l) {
      var full = l.col && store.colStats(l.col).total && store.colStats(l.col).done >= store.colStats(l.col).total;
      return '<a href="#/' + l.key + '" class="' + (cur === l.key ? "on" : "") + (full ? " full" : "") + '"><i aria-hidden="true">' + esc(l.icon) + "</i><span>" + esc(l.label) + "</span>" +
        (c[l.key] ? "<small>" + esc(c[l.key]) + "</small>" : "") + "</a>";
    }
    var html = '<div class="nav-top">' + link({ key: "home", label: "Home", icon: "⌂" }) + link({ key: "collections", label: "All collections", icon: "▦" }) + "</div>";
    html += navGroups().map(function (g) {
      if (!g.links.length) return "";
      var here = g.links.some(function (l) { return l.key === cur; });
      var sum = "", dn = 0, tt = 0;
      g.links.forEach(function (l) { if (l.col) { var st = store.colStats(l.col); dn += st.done; tt += st.total; } });
      if (tt && g.id !== "leonida") sum = pct(dn, tt) + "%";
      return '<details class="nav-group" data-group="' + g.id + '"' + (here || saved[g.id] ? " open" : "") + ">" +
        '<summary><i aria-hidden="true">' + esc(g.icon) + "</i><span>" + esc(g.label) + "</span>" + (sum ? "<small>" + sum + "</small>" : "") + "</summary>" +
        '<div class="nav-links">' + g.links.map(link).join("") + "</div></details>";
    }).join("");
    document.getElementById("nav").innerHTML = html;
    renderSaveStatus();
  }
  document.addEventListener("toggle", function (ev) {
    var g = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-group");
    if (!g) return;
    var st = navOpenState(); st[g] = ev.target.open;
    try { localStorage.setItem("lvf.nav", JSON.stringify(st)); } catch (e) { /* private mode */ }
  }, true);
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
    var key = name === "col" ? "col/" + (parts[1] || "cards") : name === "challenges" && (parts[1] === "screen" || parts[1] === "life") ? "challenges/" + parts[1] : name;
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
    hydratePhotos(root);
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
    if (el && view.results) { el.innerHTML = view.results(r.params); if (view.afterResults) view.afterResults(el, r.params); hydratePhotos(el); }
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
    go: function (el) { closeSheet(); go(el.getAttribute("data-to")); },
    viewArt: function (el) { openArt(el.getAttribute("data-key"), el.getAttribute("data-i")); },
    photoAdd: function (el) { addPhotos(el.getAttribute("data-subject")); },
    photoView: function (el) { openPhotos(el.getAttribute("data-subject"), el.getAttribute("data-i")); },
    photoDel: function (el) {
      var key = el.getAttribute("data-key"), subject = el.getAttribute("data-subject");
      if (!window.confirm("Delete this screenshot from this device?")) return;
      store.photos.del(key).then(function () {
        if (photoUrls[key]) { URL.revokeObjectURL(photoUrls[key]); delete photoUrls[key]; }
        lb.list = lb.list.filter(function (x) { return x.del !== key; });
        if (lb.list.length) { lb.i = Math.min(lb.i, lb.list.length - 1); drawLightbox(); } else closeLightbox();
        toast("Screenshot deleted");
        afterPhotoChange(subject);
      });
    },
    lbClose: closeLightbox,
    lbPrev: function () { lbStep(-1); },
    lbNext: function () { lbStep(1); }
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
    if (lb.el && lb.el.classList.contains("open")) {
      if (ev.key === "Escape") closeLightbox(); else if (ev.key === "ArrowLeft") lbStep(-1); else if (ev.key === "ArrowRight") lbStep(1);
      return;
    }
    if (ev.key === "Escape") { closeSheet(); closeDrawer(); }
  });
  window.addEventListener("hashchange", function () { closeLightbox(); closeSheet(); closeDrawer(); render(); });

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
    openSheet: openSheet, closeSheet: closeSheet, ask: ask, render: render, refreshResults: refreshResults,
    artUrl: artUrl, artList: artList, artLabel: artLabel, artImg: artImg, artBanner: artBanner, artStrip: artStrip, openArt: openArt, ART_CREDIT: ART_CREDIT,
    photoStrip: photoStrip, hydratePhotos: hydratePhotos, subjectLabel: subjectLabel, openPhotos: openPhotos, lightbox: lightbox, compressImage: compressImage,
    renderDrawer: renderDrawer, go: go, currentRoute: currentRoute, applySettings: applySettings
  };

  store.onSave(renderSaveStatus);

  function boot() {
    applySettings();
    Promise.all([store.loadData(), store.photos.load().catch(function () {})]).then(function () {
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
    desktop: location.protocol === "app:", // the Windows program (see desktop/): every file is on this PC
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
    /* The installed version's id (the service worker cache name), or "" when not installed. */
    version: function () {
      var c = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!c || !window.MessageChannel) return Promise.resolve("");
      return new Promise(function (resolve) {
        var ch = new MessageChannel(), t = setTimeout(function () { resolve(""); }, 1500);
        ch.port1.onmessage = function (e) { clearTimeout(t); resolve(String(e.data || "").replace(/^lvf-/, "")); };
        c.postMessage("version", [ch.port2]);
      });
    },
    /* Asks the server for a newer version. Resolves "updating", "latest" or "offline". */
    checkUpdate: function () {
      if (!pwa.reg) return Promise.resolve("offline");
      return pwa.reg.update().then(function () {
        return pwa.reg.installing || pwa.reg.waiting ? "updating" : "latest";
      }, function () { return "offline"; });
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
      var hadController = !!navigator.serviceWorker.controller, updated = false;
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
        pwa.reg = reg;
        // Check for a new version whenever the app comes back to the foreground. If one was
        // installed while the app sat in the background, switch to it straight away.
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState !== "visible") return;
          if (updated) { location.reload(); return; }
          reg.update().catch(function () {});
        });
      }).catch(function (e) { console.warn("Service worker not registered", e); });
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!hadController) { hadController = true; return; } // first install, nothing to refresh
        updated = true;
        if (document.visibilityState !== "visible") return; // reloads when the app is next opened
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
