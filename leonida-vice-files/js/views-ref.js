/* Characters & lore, criminal profiles, guide & toolkit, display & backups. */
(function () {
  "use strict";
  var LVF = window.LVF, store = LVF.store, ui = LVF.ui, esc = ui.esc;
  LVF.views = LVF.views || {};
  LVF.shared = LVF.shared || { act: {}, input: {}, change: {} };
  var formHtml = LVF.shared.formHtml, readForm = LVF.shared.readForm, chapterOptions = LVF.shared.chapterOptions;

  /* ---------------- Data pack import (used from several screens) ---------------- */
  LVF.shared.act.importPack = function () {
    ui.pickFile(".json,application/json").then(function (r) {
      var obj;
      try { obj = JSON.parse(r.result); } catch (e) { throw new Error("That file is not valid JSON."); }
      if (obj && obj.kind === store.BACKUP_KIND) throw new Error("That is a progress backup. Use 'Bring in progress' under Install & sync, or 'Restore backup'.");
      return store.importPack(obj);
    }).then(function (count) {
      ui.toast("Data pack loaded: " + ui.n(count) + " entries");
      ui.render({ keepScroll: true });
    }).catch(function (e) { if (e && e.message !== "No file chosen") window.alert("Could not import the data pack.\n\n" + e.message); });
  };

  /* ---------------- Characters & lore ---------------- */
  var bUI = { section: "characters", q: "" };
  function chapterName(nr) {
    var nCh = Number(store.data.meta.chapters) || 8;
    return nr > nCh ? "Story complete" : (store.data.meta.chapterLabel || "Chapter") + " " + nr;
  }
  function dossier(ch) {
    var chapter = store.profile().chapter;
    var contacts = ch.contacts || [];
    var open = contacts.filter(function (c) { return (Number(c.chapter) || 1) <= chapter; });
    var locked = contacts.length - open.length;
    var names = {};
    store.data.characters.forEach(function (c) { names[c.id] = c.name; });
    var img = ui.safeImg(ch.image), art = ui.artList(ch.id).length;
    var pic = art ? ui.artBanner(ch.id, ch.name) + ui.artStrip(ch.id, 1) :
      '<div class="portrait">' + (img ? '<img src="' + esc(img) + '" alt="" style="width:100%;display:block">' : ui.portrait(ch)) + "</div>";
    return '<div class="card dossier' + (art ? " has-art" : "") + '" id="dossier-' + esc(ch.id) + '">' + (art ? '<div class="dossier-art">' + pic + "</div>" : pic) +
      "<div><h3>" + esc(ch.name) + '</h3><div class="role">' + esc(ch.role || "") + "</div>" +
      (ch.region ? '<span class="pill lav">' + esc(ch.region) + "</span>" : "") +
      '<p style="margin:10px 0 0">' + esc(ch.bio || "") + "</p>" +
      (ch.facts && ch.facts.length ? "<ul>" + ch.facts.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>" : "") +
      ((ch.connections || []).length ? '<div class="small muted">Connections</div>' + ch.connections.map(function (id) {
        return names[id] ? '<button class="chip conn" data-act="bioJump" data-id="' + esc(id) + '">' + esc(names[id]) + "</button>" : "";
      }).join("") : "") +
      (open.length ? '<div class="small muted" style="margin-top:12px">Contact notes up to ' + esc(chapterName(chapter)) + "</div><ul>" + open.map(function (c) { return "<li><strong>" + esc(chapterName(Number(c.chapter) || 1)) + ":</strong> " + esc(c.text) + "</li>"; }).join("") + "</ul>" : "") +
      (locked ? '<p class="locked small">' + locked + " more contact note" + (locked > 1 ? "s unlock" : " unlocks") + " in later chapters.</p>" : "") +
      '<label class="field"><span class="label plain">My observations</span><textarea class="input" style="min-height:64px" data-in="bioNote" data-id="' + esc(ch.id) + '" placeholder="What you have learned about them">' + esc(store.prog().charNotes[ch.id] || "") + "</textarea></label>" +
      ui.photoStrip("char:" + ch.id, "Add your own screenshots of " + ch.name + ". They stay on this device.") +
      "</div></div>";
  }
  function loreCard(e) {
    var key = "lore:" + e.id;
    var img = ui.safeImg(e.image), art = ui.artList(e.id).length;
    return '<div class="card lore' + (art ? " has-art" : "") + '">' + (art ? '<div class="lore-art">' + ui.artBanner(e.id, e.name) + ui.artStrip(e.id, 1) + "</div>" : "") +
      '<div class="eyebrow">' + esc(e.tag || "") + '</div><h3 class="lore-name">' + esc(e.name) + "</h3>" +
      (img && !art ? '<img src="' + esc(img) + '" alt="" style="width:100%;border-radius:8px;margin:8px 0">' : "") +
      '<p style="margin:6px 0 0">' + esc(e.text || "") + "</p>" +
      '<label class="field"><span class="label plain">My notes</span><textarea class="input" style="min-height:56px" data-in="bioNote" data-id="' + esc(key) + '">' + esc(store.prog().charNotes[key] || "") + "</textarea></label>" +
      (e.section === "places" ? ui.photoStrip(key, "Add your own screenshots of " + e.name + ". They stay on this device.") : "") + "</div>";
  }
  LVF.views.bios = {
    head: function () { return { title: "People & places", sub: "Who's who in Leonida, where they operate, and your own notes." }; },
    nav: "bios",
    render: function () {
      var secs = store.data.loreSections;
      if (!secs.some(function (s) { return s.id === bUI.section; })) bUI.section = secs[0].id;
      return '<div class="seg" role="tablist">' + secs.map(function (s) {
          return '<button role="tab" aria-selected="' + (s.id === bUI.section) + '" class="' + (s.id === bUI.section ? "on" : "") + '" data-act="bioTab" data-id="' + esc(s.id) + '">' + esc(s.name.replace("Character dossiers", "People").replace("Regions & places", "Places").replace("Businesses & crews", "Businesses")) + "</button>";
        }).join("") + "</div>" +
        '<div class="row filters"><input class="input" type="search" data-in="bioSearch" value="' + esc(bUI.q) + '" placeholder="Search" aria-label="Search this section" style="flex:2;min-width:160px">' +
        '<select class="input" data-in="bioChapter" aria-label="Story reached" style="flex:1;min-width:150px">' +
        chapterOptions().map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === store.profile().chapter ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></div>" +
        '<div id="results">' + this.results() + "</div>";
    },
    results: function () {
      var q = bUI.q.trim().toLowerCase();
      var sec = store.data.loreSections.filter(function (s) { return s.id === bUI.section; })[0];
      function hit(parts) { return !q || parts.join(" ").toLowerCase().indexOf(q) >= 0; }
      if (sec && sec.kind === "characters") {
        var chars = store.data.characters.filter(function (c) { return hit([c.name, c.role, c.bio, c.region, (c.facts || []).join(" ")]); });
        var anyContacts = store.data.characters.some(function (c) { return (c.contacts || []).length; });
        return '<p class="muted small" style="margin:14px 0">' + chars.length + " character dossiers · " + (anyContacts ? "contact notes follow your chapter" : "setup and background only") + "</p>" +
          (chars.length ? '<div class="stack">' + chars.map(dossier).join("") + "</div>" : '<div class="empty">No characters match.</div>');
      }
      var entries = store.data.lore.filter(function (e) { return e.section === bUI.section && hit([e.name, e.tag, e.text]); });
      return '<p class="muted small" style="margin:14px 0">' + entries.length + " entries</p>" +
        (entries.length ? '<div class="cards">' + entries.map(loreCard).join("") + "</div>" : '<div class="empty">Nothing here yet.</div>');
    },
    act: {
      bioTab: function (el) { bUI.section = el.getAttribute("data-id"); bUI.q = ""; ui.render({ keepScroll: true }); },
      bioJump: function (el) {
        var t = document.getElementById("dossier-" + el.getAttribute("data-id"));
        if (t) { t.scrollIntoView({ behavior: "smooth", block: "start" }); t.style.borderColor = "var(--peach)"; setTimeout(function () { t.style.borderColor = ""; }, 1500); }
      }
    },
    input: {
      bioSection: function (el) { bUI.section = el.value; bUI.q = ""; ui.render({ keepScroll: true }); },
      bioSearch: function (el) { bUI.q = el.value; ui.refreshResults(); },
      bioChapter: function (el) { store.profile().chapter = Number(el.value) || 1; store.save(); ui.refreshResults(); },
      bioNote: function (el) {
        var id = el.getAttribute("data-id");
        store.setNote("charNotes", id, el.value);
      }
    }
  };

  /* ---------------- Gallery ---------------- */
  var gUI = { saving: false, done: 0, total: 0 };
  function gallerySection(title, keys) {
    keys = keys.filter(function (k) { return ui.artList(k).length; });
    if (!keys.length) return "";
    return '<div class="section-title">' + esc(title) + "</div>" + keys.map(function (k) {
      var list = ui.artList(k);
      return '<div class="gal-row"><div class="gal-head"><b>' + esc(ui.artLabel(k)) + '</b><span class="muted small">' + list.length + " pictures</span></div>" +
        '<div class="gal-grid">' + list.map(function (slug, i) {
          return '<button class="art-thumb" data-act="viewArt" data-key="' + esc(k) + '" data-i="' + i + '" aria-label="' + esc(ui.artLabel(k)) + ", picture " + (i + 1) + '">' + ui.artImg(slug, { thumb: true }) + "</button>";
        }).join("") + "</div></div>";
    }).join("");
  }
  LVF.views.gallery = {
    head: function () { return { title: "Gallery", sub: "Official GTA VI screenshots, and the ones you've taken." }; },
    nav: "gallery",
    render: function () {
      var d = store.data, mine = store.photos.all();
      var offline = "";
      if (LVF.pwa.hosted && "caches" in window) {
        offline = gUI.saving ? '<p class="note">Saving pictures… ' + gUI.done + " of " + gUI.total + "</p>" :
          '<button class="btn small" data-act="galSave">Save all pictures for offline (about 6 MB)</button>';
      }
      return '<div class="row spread gal-top"><p class="muted small" style="margin:0">Tap a picture to see it full screen. ' + esc(ui.ART_CREDIT) + ", from rockstargames.com/VI.</p>" + offline + "</div>" +
        gallerySection("The leads", ["home"]) +
        gallerySection("People", d.characters.map(function (c) { return c.id; })) +
        gallerySection("Places", d.lore.filter(function (e) { return e.section === "places"; }).map(function (e) { return e.id; })) +
        '<div class="section-title">Your screenshots</div>' +
        (mine.length ? '<div class="gal-grid">' + mine.map(function (x) {
          var i = store.photos.list(x.subject).indexOf(x.key);
          return '<button class="art-thumb" data-act="photoView" data-subject="' + esc(x.subject) + '" data-i="' + i + '" aria-label="' + esc(ui.subjectLabel(x.subject)) + '"><img data-photo="' + esc(x.key) + '" alt=""><span class="cap">' + esc(ui.subjectLabel(x.subject)) + "</span></button>";
        }).join("") + "</div>" :
          '<div class="empty">None yet. Open any collectible, person or place and tap <b>Add screenshot</b> to keep your own pictures of where you found things. They stay on this device.</div>');
    },
    act: {
      galSave: function () {
        var urls = [];
        Object.keys(window.LVF_ART || {}).forEach(function (k) { window.LVF_ART[k].forEach(function (slug) { urls.push(ui.artUrl(slug, "l"), ui.artUrl(slug, "s")); }); });
        gUI.saving = true; gUI.done = 0; gUI.total = urls.length; ui.render({ keepScroll: true });
        var failed = 0, next = 0;
        function worker() {
          if (next >= urls.length) return Promise.resolve();
          var u = urls[next++];
          return fetch(u).then(function (r) { if (!r.ok) failed++; }, function () { failed++; }).then(function () {
            gUI.done++;
            var note = document.querySelector(".gal-top .note");
            if (note) note.textContent = "Saving pictures… " + gUI.done + " of " + gUI.total;
            return worker();
          });
        }
        Promise.all([worker(), worker(), worker(), worker()]).then(function () {
          gUI.saving = false; ui.render({ keepScroll: true });
          ui.toast(failed ? failed + " pictures could not be saved. Try again when you're online." : "All pictures saved for offline use");
        });
      }
    }
  };

  /* ---------------- Criminal profiles ---------------- */
  var cpUI = { q: "" };
  var profileFields = [
    { key: "name", label: "Name", ph: "Who are they?" },
    { key: "alias", label: "Alias / crew", ph: "Street name, gang, outfit" },
    { key: "turf", label: "Turf", ph: "Where they operate" },
    { key: "threat", label: "Threat level", type: "select", options: [["1", "1 · Nuisance"], ["2", "2 · Small time"], ["3", "3 · Dangerous"], ["4", "4 · Serious"], ["5", "5 · Avoid"]] },
    { key: "known", label: "Known for", type: "textarea", ph: "What they do, who they work with" },
    { key: "notes", label: "My notes", type: "textarea" }
  ];
  function allProfiles() {
    var mine = store.prog().profiles.map(function (x) { return Object.assign({ mine: true }, x); });
    return store.data.profiles.concat(mine);
  }
  function profileForm(v) {
    ui.openSheet('<div class="eyebrow">Criminal profiles</div><h2>' + (v && v.id ? esc(v.name) : "New profile") + '</h2><div id="f">' + formHtml(profileFields, v) + "</div>" +
      '<div class="row" style="margin-top:16px"><button class="btn primary" data-act="cpSave" data-id="' + esc((v && v.id) || "") + '">Save</button>' +
      (v && v.id ? '<button class="btn danger ghost" data-act="cpDelete" data-id="' + esc(v.id) + '">Delete</button>' : "") + "</div>");
  }
  LVF.views.profiles = {
    head: function () { return { title: "Criminal profiles", sub: "Rap sheets for the people you run into, from your data pack and your own notes." }; },
    render: function () {
      return '<div class="row" style="flex-wrap:nowrap"><input class="input" type="search" data-in="cpSearch" value="' + esc(cpUI.q) + '" placeholder="Search names, crews, turf"><button class="btn primary" data-act="cpNew" style="flex:none">＋ New profile</button></div>' +
        '<div id="results" style="margin-top:16px">' + this.results() + "</div>";
    },
    results: function () {
      var q = cpUI.q.trim().toLowerCase();
      var list = allProfiles().filter(function (x) { return !q || [x.name, x.alias, x.turf, x.known, x.notes].join(" ").toLowerCase().indexOf(q) >= 0; });
      if (!list.length) return '<div class="empty"><h3>' + (q ? "No profiles match" : "No profiles yet") + "</h3><p>Start a file on anyone worth remembering: rivals, fixers, marks. Profiles from a data pack also appear here.</p></div>";
      return '<div class="cards">' + list.map(function (x) {
        var t = Number(x.threat) || 0, bars = "";
        for (var i = 1; i <= 5; i++) bars += '<span style="color:' + (i <= t ? "var(--pink)" : "var(--line)") + '">■</span>';
        var note = x.mine ? "" : store.prog().charNotes["prof:" + x.id];
        return '<div class="card"' + (x.mine ? ' data-act="cpEdit" data-id="' + esc(x.id) + '" style="cursor:pointer"' : "") + '><div class="row spread"><span class="eyebrow">' + esc(x.alias || (x.mine ? "My file" : "Profile")) + "</span>" + (t ? "<span>" + bars + "</span>" : "") + "</div>" +
          '<h3 style="font-family:var(--display);font-weight:400;font-size:1.5rem;text-transform:uppercase;color:var(--cream)">' + esc(x.name) + "</h3>" +
          (x.turf ? '<div class="meta">Turf: ' + esc(x.turf) + "</div>" : "") +
          (x.known ? '<p style="margin:8px 0 0">' + esc(x.known) + "</p>" : "") +
          (x.mine ? (x.notes ? '<p class="note">' + esc(x.notes) + "</p>" : "") :
            '<label class="field"><span class="label plain">My notes</span><textarea class="input" style="min-height:56px" data-in="cpNote" data-id="' + esc(x.id) + '">' + esc(note || "") + "</textarea></label>") +
          "</div>";
      }).join("") + "</div>";
    },
    act: {
      cpNew: function () { profileForm({ threat: "2" }); },
      cpEdit: function (el) { var x = store.prog().profiles.filter(function (p) { return p.id === el.getAttribute("data-id"); })[0]; if (x) profileForm(x); },
      cpSave: function (el) {
        var v = readForm(document.getElementById("f")), id = el.getAttribute("data-id"), list = store.prog().profiles;
        if (!String(v.name).trim()) { ui.toast("Give them a name"); return; }
        if (id) { var x = list.filter(function (p) { return p.id === id; })[0]; if (x) Object.assign(x, v); }
        else list.push(Object.assign({ id: store.uid("cp") }, v));
        store.save(); ui.closeSheet(); ui.refreshResults();
      },
      cpDelete: function (el) {
        if (!window.confirm("Delete this profile?")) return;
        var p = store.prog(); p.profiles = p.profiles.filter(function (x) { return x.id !== el.getAttribute("data-id"); }); store.forget(el.getAttribute("data-id"));
        store.save(); ui.closeSheet(); ui.refreshResults();
      }
    },
    input: {
      cpSearch: function (el) { cpUI.q = el.value; ui.refreshResults(); },
      cpNote: function (el) {
        var k = "prof:" + el.getAttribute("data-id");
        store.setNote("charNotes", k, el.value);
      }
    }
  };

  /* ---------------- Guide & toolkit ---------------- */
  var tUI = { col: "all", starredOnly: false, pick: null };
  function randomTarget() {
    var p = store.prog(), ch = store.profile().chapter, pool = [];
    store.data.collections.forEach(function (c) {
      if (tUI.col !== "all" && tUI.col !== c.id) return;
      c.items.forEach(function (it) {
        if (p.done[it.id]) return;
        if (it.chapter && it.chapter > ch) return;
        if (tUI.starredOnly && !p.star[it.id]) return;
        pool.push(it);
      });
    });
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }
  LVF.views.guide = {
    head: function () { return { title: "Guide & toolkit", sub: "How the app works, collector's habits and a few handy tools." }; },
    render: function () {
      var d = store.data;
      return '<div class="section-title" style="margin-top:0">Random target</div>' +
        '<div class="card"><p class="muted" style="margin-top:0">Can\'t decide? Pick an unfinished target at random.</p><div class="grid2">' +
        '<label class="field"><span class="label">From</span><select class="input" data-in="tCol"><option value="all">All collections</option>' +
        d.collections.map(function (c) { return '<option value="' + esc(c.id) + '"' + (tUI.col === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select></label>" +
        '<div class="field"><span class="label">Options</span><label class="inline-check" style="padding:12px 0"><input type="checkbox" class="check sm" data-in="tStar"' + (tUI.starredOnly ? " checked" : "") + "> Starred only</label></div></div>" +
        '<div class="row" style="margin-top:12px"><button class="btn primary" data-act="tRoll">🎲 Pick one</button></div>' +
        '<div id="results" style="margin-top:12px">' + this.results() + "</div></div>" +
        '<div class="section-title">Scratchpad</div>' +
        '<label class="field"><span class="sr-only">Scratchpad</span><textarea class="input" style="min-height:140px" data-in="tPad" placeholder="Codes, combos, routes, shopping lists. Saved automatically.">' + esc(store.prog().toolkit || "") + "</textarea></label>" +
        '<p class="note">Saved on this device with the current playthrough.</p>' +
        '<div class="section-title">Sources &amp; credits</div><div class="card"><p class="muted" style="margin-top:0">The built-in GTA 6 data was compiled from these public guides. Locations are community-reported. Look the originals up for photos and full walkthroughs.</p><ul style="margin:0;padding-left:20px">' +
        (d.sources || []).map(function (s) { return '<li style="margin:6px 0">' + esc(s.name) + '<br><span class="small muted" style="word-break:break-all">' + esc(s.url) + "</span>" + (s.note ? '<br><span class="small muted">' + esc(s.note) + "</span>" : "") + "</li>"; }).join("") +
        '</ul><p class="note">Official screenshots in People &amp; places and the Gallery are &copy; Rockstar Games, from rockstargames.com/VI, shown here in a free, non-commercial fan app. Character and place dossiers are written from Rockstar\'s public pre-release material. Unofficial fan companion, not affiliated with Rockstar Games or Take-Two Interactive.</p></div>' +
        d.guide.map(function (g) {
          return '<div class="section-title">' + esc(g.title) + '</div><div class="card"><ul style="margin:0;padding-left:20px">' +
            (Array.isArray(g.body) ? g.body : [g.body]).map(function (b) { return '<li style="margin:6px 0">' + esc(b) + "</li>"; }).join("") + "</ul></div>";
        }).join("");
    },
    results: function () {
      if (tUI.pick === null) return "";
      if (!tUI.pick) return '<div class="empty">Nothing left to pick. ' + (store.data.collections.some(function (c) { return c.items.length; }) ? "Everything here is done!" : "Import a data pack first.") + "</div>";
      var it = store.data.itemIndex[tUI.pick.id];
      return it ? '<div class="items">' + LVF.shared.itemRow(it, { showCol: true }) + "</div>" : "";
    },
    act: { tRoll: function () { tUI.pick = randomTarget() || false; ui.refreshResults(); } },
    input: {
      tCol: function (el) { tUI.col = el.value; },
      tStar: function (el) { tUI.starredOnly = el.checked; },
      tPad: function (el) { store.prog().toolkit = el.value; store.save(); }
    }
  };

  /* ---------------- Install & sync ---------------- */
  var INSTALL_STEPS = {
    iphone: ["Open this page in <b>Safari</b>.", "Tap <b>Share</b> (the square with an arrow) in the toolbar.", "Scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>."],
    ipad: ["Open this page in <b>Safari</b>.", "Tap <b>Share</b> (the square with an arrow) at the top right.", "Tap <b>Add to Home Screen</b>, then <b>Add</b>."],
    "mac-safari": ["In Safari's menu bar choose <b>File &rsaquo; Add to Dock</b> (macOS Sonoma or later).", "Click <b>Add</b>. Vice Files opens in its own window from the Dock or Launchpad."],
    "mac-chromium": ["Click the <b>install icon</b> at the right end of the address bar,", "or open the browser menu: Chrome <b>&#8942; &rsaquo; Cast, save and share &rsaquo; Install page as app</b>; Edge <b>&middot;&middot;&middot; &rsaquo; Apps &rsaquo; Install this site as an app</b>."],
    "win-chromium": ["Click the <b>install icon</b> at the right end of the address bar,", "or open the browser menu: Edge <b>&middot;&middot;&middot; &rsaquo; Apps &rsaquo; Install this site as an app</b>; Chrome <b>&#8942; &rsaquo; Cast, save and share &rsaquo; Install page as app</b>.", "It then appears in the Start menu and can be pinned to the taskbar."],
    "mac-firefox": ["Firefox can't install web apps. Open this page in <b>Safari</b> (File &rsaquo; Add to Dock), <b>Chrome</b> or <b>Edge</b> instead."],
    "win-firefox": ["Firefox can't install web apps. Open this page in <b>Edge</b> or <b>Chrome</b> instead."],
    android: ["Open the browser menu (&#8942;) and tap <b>Install app</b> or <b>Add to Home screen</b>."],
    other: ["Use your browser's <b>Install</b> or <b>Add to Home Screen</b> option."]
  };
  function backupName() {
    return "vice-files-progress-" + store.deviceName().replace(/\s+/g, "-").toLowerCase() + "-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".json";
  }
  LVF.views.devices = {
    head: function () { return { title: "Install & sync", sub: "Put Vice Files on your iPhone and computer, and carry your progress between them." }; },
    render: function () {
      var pwa = LVF.pwa, st = store.state, plat = pwa.platform(), url = (store.data.meta || {}).appUrl, win = (store.data.meta || {}).windowsUrl;
      var install;
      if (pwa.desktop) {
        install = '<p style="margin-top:0"><span class="ok-badge">&#10003; Windows app</span></p>' +
          '<p class="muted">Everything is on this PC, pictures included, so it never needs a connection. Your progress is saved in this app, separate from any browser.</p>' +
          (win ? '<p class="note">New versions: download the latest from <a href="' + esc(win) + '" target="_blank" rel="noopener">Vice Files for Windows</a> and run it. Your progress stays.</p>' : "");
      } else if (pwa.standalone()) {
        install = '<p style="margin-top:0"><span class="ok-badge">&#10003; Installed on this device</span></p>' +
          '<p class="muted">It opens from your home screen, Dock or Start menu, works with no connection, and picks up new versions by itself when you\'re online.</p>';
      } else if (!pwa.hosted) {
        install = '<p class="muted" style="margin-top:0">You\'re using the <b>single-file copy</b>. It works offline, but browsers only install apps opened from a web address.</p>' +
          (url ? '<p>Open the installable version on each device:<br><a href="' + esc(url) + '" target="_blank" rel="noopener" style="word-break:break-all">' + esc(url) + "</a></p>" :
            '<p class="muted">Host the app folder (see the README), then open that address on each device.</p>') +
          '<p class="note">Your progress here stays in this file\'s storage. Use <b>Send progress</b> below, then <b>Bring in progress</b> in the installed app.</p>';
      } else if (pwa.prompt) {
        install = '<p class="muted" style="margin-top:0">Install it like a normal app: its own window and icon, and it works with no connection.</p>' +
          '<div class="row"><button class="btn primary" data-act="installApp">Install Vice Files</button></div>';
      } else {
        install = '<p class="muted" style="margin-top:0">Install it like a normal app: its own icon and window, and it works with no connection.</p>' +
          '<ol class="install-steps">' + (INSTALL_STEPS[plat] || INSTALL_STEPS.other).map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol>";
      }
      if (win && !pwa.desktop && /^win/.test(plat)) {
        install += '<p class="note" style="margin-bottom:0">Prefer a normal Windows program? <a href="' + esc(win) + '" target="_blank" rel="noopener">Download Vice Files for Windows</a>: an installer, or a portable .exe that runs from a USB stick. Everything is built in, pictures too.</p>';
      }
      var last = [];
      if (st.lastExport) last.push("Last sent from this device: " + ui.fmtDate(st.lastExport) + ", " + ui.fmtTime(st.lastExport));
      if (st.lastMerge) last.push("Last brought in from " + esc(st.lastMerge.from) + ": " + ui.fmtDate(st.lastMerge.at) + ", " + ui.fmtTime(st.lastMerge.at));
      var ver = pwa.hosted && "serviceWorker" in navigator ? '<div class="row spread ver-row"><span class="note" style="margin:0">App version: <b id="appVersion">checking…</b></span>' +
        '<button class="btn small" data-act="checkUpdate">Check for updates</button></div>' : "";
      return '<div class="section-title" style="margin-top:0">Install on this device</div><div class="card">' + install + ver + "</div>" +

        '<div class="section-title">Move progress between devices</div><div class="card">' +
        '<p class="muted" style="margin-top:0">Each device keeps its own progress. To carry it across:</p>' +
        '<ol class="install-steps"><li>On the device you just played on, tap <b>Send progress</b>.</li>' +
        "<li>Get the file to the other device: AirDrop to a Mac, or save it to iCloud Drive, OneDrive or Google Drive, or email it to yourself.</li>" +
        "<li>On the other device, tap <b>Bring in progress</b> and pick the file.</li></ol>" +
        '<p class="note">Bringing in <b>merges</b>: ticks, stars and notes from both devices are kept, and if you un-ticked or deleted something, the newest change wins. Playthroughs with the same name are combined. Nothing is lost by syncing both ways.</p>' +
        '<div class="row"><button class="btn primary" data-act="sendProgress">Send progress</button>' +
        '<button class="btn" data-act="mergeProgress">Bring in progress</button></div>' +
        (last.length ? '<p class="note">' + last.join("<br>") + "</p>" : "") + "</div>" +

        '<div class="section-title">Keep it safe</div><div class="card">' +
        '<p class="note" id="storageInfo" style="margin-top:0">Checking storage…</p>' +
        '<div class="row"><button class="btn small" data-act="persist">Ask the browser to keep this data</button>' +
        '<button class="btn small ghost" data-act="go" data-to="settings">Full backups &amp; restore</button></div></div>';
    },
    after: function (root) {
      LVF.views.settings.after(root);
      var v = root.querySelector("#appVersion");
      if (v) LVF.pwa.version().then(function (x) { v.textContent = x || "not installed yet"; });
    },
    act: {
      checkUpdate: function (el) {
        el.disabled = true; el.textContent = "Checking…";
        LVF.pwa.checkUpdate().then(function (r) {
          el.disabled = false; el.textContent = "Check for updates";
          ui.toast(r === "updating" ? "Downloading the new version…" : r === "latest" ? "You have the latest version" : "Can't reach the server. Try again when you're online.");
        });
      },
      installApp: function () {
        LVF.pwa.install().then(function (ok) { if (!ok) ui.toast("Not installed. You can install it any time from here."); ui.render({ keepScroll: true }); });
      },
      sendProgress: function () {
        ui.shareFile(backupName(), store.exportBackup(), "Vice Files progress").then(function (how) {
          if (how === "downloaded") ui.toast("Progress file saved to Downloads");
          else if (how === "shared") ui.toast("Progress sent");
          ui.render({ keepScroll: true });
        });
      },
      mergeProgress: function () {
        ui.pickFile(".json,application/json,text/plain").then(function (r) {
          var obj;
          try { obj = JSON.parse(r.result); } catch (e) { throw new Error("That file is not valid JSON."); }
          if (!obj || obj.kind !== store.BACKUP_KIND) throw new Error("That is not a Vice Files progress file." + (obj && obj.collections ? " It looks like a data pack: import it under Display & backups." : ""));
          var res = store.mergeBackup(obj);
          ui.render({ keepScroll: true });
          ui.toast("Merged from " + res.from + ": " + ui.n(res.newTicks) + " new tick" + (res.newTicks === 1 ? "" : "s") + (res.added.length ? ", " + res.added.length + " playthrough added" : ""));
        }).catch(function (e) { if (e && e.message !== "No file chosen") window.alert("Could not bring in that file.\n\n" + e.message); });
      },
      persist: function (el) { LVF.views.settings.act.persist(el); }
    }
  };

  /* ---------------- Display & backups ---------------- */
  function templatePack() {
    return {
      meta: { name: "My Leonida corrections" },
      collections: [
        { id: "styles", items: [
          { id: "style-watch-u30", name: "Luxury watch · Example Area", set: "Luxury Watches", area: "Example Area", detail: "Replace an Unlisted slot by reusing its id, so ticks already on it carry over.", x: 42.5, y: 61.2 }
        ] },
        { id: "underwater", items: [
          { id: "doubloon-u1", name: "Gold Doubloon · Example Area", set: "Gold Doubloons", area: "Example Area", detail: "Where it is" }
        ] }
      ],
      profiles: [
        { id: "profile-example-1", name: "Example Name", alias: "Example Crew", turf: "Example Area", threat: "3", known: "What they are known for." }
      ]
    };
  }
  LVF.views.settings = {
    head: function () { return { title: "Display & backups", sub: "Text size, motion, your data pack and backups." }; },
    render: function () {
      var s = store.state.settings, d = store.data, pi = store.packInfo;
      var count = 0; d.collections.forEach(function (c) { count += c.items.length; });
      function sel(key, opts) {
        return '<select class="input" data-in="setting" data-key="' + key + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(s[key]) === String(o[0]) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>";
      }
      return '<div class="section-title" style="margin-top:0">Display</div><div class="card"><div class="grid2">' +
        '<label class="field"><span class="label">Text size</span>' + sel("text", [["s", "Small"], ["m", "Medium"], ["l", "Large"], ["xl", "Extra large"]]) + "</label>" +
        '<label class="field"><span class="label">Motion</span>' + sel("motion", [["full", "Animations on"], ["reduce", "Reduce motion"]]) + "</label>" +
        '<label class="field"><span class="label">List density</span>' + sel("compact", [["0", "Comfortable"], ["1", "Compact"]]) + "</label>" +
        '<label class="field"><span class="label">Entries per page</span>' + sel("pageSize", [[20, "20"], [35, "35"], [50, "50"], [100, "100"]]) + "</label></div></div>" +

        '<div class="section-title">Data pack</div><div class="card">' +
        (pi ? "<h3>" + esc(pi.name) + '</h3><p class="muted" style="margin:0 0 6px">Imported ' + esc(ui.fmtDate(pi.importedAt)) + " · " + ui.n(count) + " collectible entries</p>" :
          '<h3>Built-in GTA 6 data</h3><p class="muted" style="margin:0 0 6px">Missions, cards and every 100% category are built in. Import a data pack only to add or correct entries.</p>') +
        '<ul class="small muted" style="padding-left:18px">' + d.collections.map(function (c) { return "<li>" + esc(c.name) + ": " + ui.n(c.items.length) + "</li>"; }).join("") + "</ul>" +
        '<div class="row"><button class="btn primary" data-act="importPack">' + (pi ? "Replace data pack" : "Import a data pack") + "</button>" +
        '<button class="btn" data-act="packTemplate">Download pack template</button>' +
        (pi ? '<button class="btn ghost danger" data-act="packRemove">Remove pack</button>' : "") + "</div>" +
        '<p class="note">Progress is stored by entry id, so replacing a pack with an updated version keeps your ticks, stars and notes.</p></div>' +

        '<div class="section-title">Backups</div><div class="card">' +
        '<p class="muted" style="margin-top:0">A backup holds every playthrough: ticks, stars, notes, challenges, journal, garage, pins and settings. It does not include the data pack or map image. To use Vice Files on more than one device, use <a href="#/devices">Install &amp; sync</a>, which merges instead of replacing.</p>' +
        '<div class="row"><button class="btn primary" data-act="exportBackup">Export backup</button><button class="btn" data-act="backupImport">Restore backup (replaces everything)</button></div>' +
        '<p class="note" id="storageInfo">Checking storage…</p>' +
        '<div class="row"><button class="btn small" data-act="persist">Ask the browser to keep this data</button></div></div>' +

        '<div class="section-title">Danger zone</div><div class="card"><div class="row">' +
        '<button class="btn danger" data-act="resetProfile">Reset "' + esc(store.profile().name) + '" progress</button></div>' +
        '<p class="note">Only affects the current playthrough. Export a backup first.</p></div>' +
        '<p class="note" style="margin-top:22px">Leonida Vice Files is an unofficial fan companion. It is not affiliated with or endorsed by Rockstar Games or Take-Two Interactive. Display font: Anton (SIL Open Font License).</p>';
    },
    after: function (root) {
      var el = root.querySelector("#storageInfo");
      if (navigator.storage && navigator.storage.estimate) {
        Promise.all([navigator.storage.estimate(), navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false)]).then(function (r) {
          el.textContent = "Using about " + (r[0].usage / 1048576).toFixed(1) + " MB of this device's storage. " +
            (r[1] ? "The browser has agreed to keep it." : "The browser may clear it if the device runs very low on space, so keep a backup.");
        }).catch(function () { el.textContent = ""; });
      } else el.textContent = "";
    },
    act: {
      packTemplate: function () { ui.download("leonida-data-pack-template.json", templatePack()); },
      packRemove: function () {
        if (!window.confirm("Remove the imported data pack from this device? Your progress is kept and comes back when you import it again.")) return;
        store.removePack().then(function () { ui.toast("Data pack removed"); ui.render({ keepScroll: true }); });
      },
      backupImport: function () {
        ui.pickFile(".json,application/json").then(function (r) {
          var obj;
          try { obj = JSON.parse(r.result); } catch (e) { throw new Error("That file is not valid JSON."); }
          if (!obj || obj.kind !== store.BACKUP_KIND) throw new Error("That is not a Leonida Vice Files backup." + (obj && obj.collections ? " It looks like a data pack: use 'Import data pack'." : ""));
          if (!window.confirm("Replace everything on this device with the backup from " + (obj.exportedAt || "an unknown date") + "?")) return;
          store.importBackup(obj); ui.applySettings(); ui.toast("Backup restored"); ui.render();
        }).catch(function (e) { if (e && e.message !== "No file chosen") window.alert("Could not import the backup.\n\n" + e.message); });
      },
      persist: function () {
        if (!(navigator.storage && navigator.storage.persist)) { ui.toast("This browser can't promise that"); return; }
        navigator.storage.persist().then(function (ok) { ui.toast(ok ? "The browser will keep your data" : "The browser declined. Keep backups."); ui.render({ keepScroll: true }); });
      },
      resetProfile: function () {
        if (!window.confirm('Erase all progress for "' + store.profile().name + '"? This cannot be undone.')) return;
        store.resetProfile(); ui.toast("Progress reset"); ui.render();
      }
    },
    input: {
      setting: function (el) {
        var k = el.getAttribute("data-key"), v = el.value;
        store.state.settings[k] = k === "pageSize" ? Number(v) : v;
        store.save(); ui.applySettings();
      }
    }
  };
})();
