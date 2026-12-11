/* Home dashboard, session planner, custom challenges, journal, garage and playthrough profiles. */
(function () {
  "use strict";
  var LVF = window.LVF, store = LVF.store, ui = LVF.ui, esc = ui.esc;
  LVF.views = LVF.views || {};
  LVF.shared = LVF.shared || { act: {}, input: {}, change: {} };

  /* ---------------- Small form helper for sheets ---------------- */
  function formHtml(fields, values) {
    values = values || {};
    return fields.map(function (f) {
      var v = values[f.key] != null ? values[f.key] : (f.def != null ? f.def : "");
      var attrs = ' data-field="' + f.key + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : "");
      var control;
      if (f.type === "textarea") control = '<textarea class="input"' + attrs + ">" + esc(v) + "</textarea>";
      else if (f.type === "select") control = '<select class="input"' + attrs + ">" + f.options.map(function (o) {
        var val = Array.isArray(o) ? o[0] : o, lab = Array.isArray(o) ? o[1] : o;
        return '<option value="' + esc(val) + '"' + (String(val) === String(v) ? " selected" : "") + ">" + esc(lab) + "</option>";
      }).join("") + "</select>";
      else if (f.type === "checkbox") return '<label class="inline-check" style="margin-top:14px"><input type="checkbox" class="check sm"' + attrs + (v ? " checked" : "") + "> " + esc(f.label) + "</label>";
      else control = '<input class="input" type="' + (f.type || "text") + '"' + attrs + ' value="' + esc(v) + '">';
      return '<label class="field"' + (f.wide ? "" : "") + '><span class="label">' + esc(f.label) + "</span>" + control + "</label>";
    }).join("");
  }
  function readForm(root) {
    var out = {};
    root.querySelectorAll("[data-field]").forEach(function (el) {
      var k = el.getAttribute("data-field");
      out[k] = el.type === "checkbox" ? el.checked : el.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value;
    });
    return out;
  }
  function chapterOptions() {
    var nCh = Number(store.data.meta.chapters) || 8, label = store.data.meta.chapterLabel || "Chapter", out = [];
    for (var i = 1; i <= nCh; i++) out.push([i, label + " " + i]);
    out.push([nCh + 1, "Story complete"]);
    return out;
  }
  LVF.shared.formHtml = formHtml;
  LVF.shared.readForm = readForm;
  LVF.shared.chapterOptions = chapterOptions;

  /* ---------------- Home / completion dashboard ---------------- */
  LVF.views.home = {
    head: function () { return { title: "Completion dashboard", sub: "Enter the values from your in-game Progress menu." }; },
    render: function () {
      var d = store.data, p = store.prog();
      var tiles = d.collections.map(function (c) {
        var s = store.colStats(c);
        return '<a class="card tile" href="#/col/' + esc(c.id) + '"><div class="row spread"><div class="big">' + ui.n(s.done) + " / " + ui.n(s.total) + '</div><span aria-hidden="true">' + esc(c.icon || "") + "</span></div>" +
          '<div class="name">' + esc(c.name) + '</div><div class="bar"><i style="width:' + ui.pct(s.done, s.total) + '%"></i></div></a>';
      }).join("");
      var chTotal = 0, chDone = 0;
      d.campaigns.forEach(function (cp) { (cp.challenges || []).forEach(function (ch) { chTotal++; if (p.challenges[ch.id] && p.challenges[ch.id].done) chDone++; }); });
      tiles += '<a class="card tile" href="#/challenges"><div class="row spread"><div class="big">' + chDone + " / " + chTotal + '</div><span aria-hidden="true">◇</span></div><div class="name">Custom challenges</div><div class="bar"><i style="width:' + ui.pct(chDone, chTotal) + '%"></i></div></a>';
      tiles += '<a class="card tile" href="#/starred"><div class="row spread"><div class="big">' + Object.keys(p.star).length + '</div><span aria-hidden="true">★</span></div><div class="name">Starred for next trip</div></a>';

      var rows = store.dashRows();
      var rowsDone = rows.filter(function (r) { return r.max > 0 && r.value >= r.max; }).length;
      var avg = rows.length ? Math.round(rows.reduce(function (a, r) { return a + Math.min(100, ui.pct(r.value, r.max)); }, 0) / rows.length) : 0;

      var recent = Object.keys(p.done).map(function (id) { return { id: id, t: p.done[id], it: d.itemIndex[id] }; })
        .filter(function (x) { return x.it; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 5);

var lead = ui.artList("home")[0];
      return '<section class="hero' + (lead ? " has-art" : "") + '">' +
        (lead ? '<button class="hero-art-wrap" data-act="viewArt" data-key="home" data-i="0" aria-label="View Jason and Lucia pictures">' + ui.artImg(lead, { cls: "hero-art", eager: true, sizes: "(min-width: 1100px) 900px, 100vw" }) + "</button>" : "") +
        '<div class="hero-text"><div class="eyebrow">The Goodtime State</div>' +
        "<h2>Your Leonida. Every last detail.</h2><p>Missions, cards, flamingos, stunts and every scan between them.</p></div></section>" +
        '<div class="row" style="margin-top:18px"><a class="btn primary" href="#/planner">Plan tonight\'s session</a><a class="btn" href="#/bios">People &amp; places</a><a class="btn" href="#/gallery">Gallery</a></div>' +
        '<div class="section-title">100% completion checklist</div>' +
        '<div class="card"><div class="row spread"><div><div class="big" style="font-family:var(--display);font-size:2rem;color:var(--cream)">' + avg + '%</div><div class="muted small">' + rowsDone + " of " + rows.length + " requirements met</div></div>" +
        '<button class="btn" data-act="dashAdd">＋ Add a row</button></div>' +
        '<div class="stack" style="margin-top:14px">' + rows.map(function (r) {
          var val = r.auto ? '<strong style="min-width:84px;text-align:right">' + ui.n(r.value) + "</strong>" :
            '<input class="input" type="number" min="0" inputmode="numeric" style="width:84px;padding:8px" data-in="dashVal" data-id="' + esc(r.id) + '" data-builtin="' + (r.builtIn ? 1 : 0) + '" value="' + esc(r.value) + '" aria-label="' + esc(r.name) + ' value">';
          var max = r.builtIn ? '<strong style="min-width:48px">' + ui.n(r.max) + "</strong>" :
            '<input class="input" type="number" min="0" inputmode="numeric" style="width:84px;padding:8px" data-in="dashMax" data-id="' + esc(r.id) + '" value="' + esc(r.max) + '" aria-label="' + esc(r.name) + ' total">';
          var met = r.max > 0 && r.value >= r.max;
          return '<div><div class="row" style="flex-wrap:nowrap"><span style="flex:1;font-weight:700">' + esc(r.name) + (met ? ' <span class="pill ok">Done</span>' : "") +
            (r.auto ? '<div class="muted small" style="font-weight:400">Counted from your ticks</div>' : (r.builtIn ? '<div class="muted small" style="font-weight:400">Enter from the in-game Progress menu</div>' : "")) + "</span>" +
            val + '<span class="muted">/</span>' + max +
            (r.builtIn ? "" : '<button class="btn small ghost" data-act="dashDel" data-id="' + esc(r.id) + '" aria-label="Remove ' + esc(r.name) + '">✕</button>') + "</div>" +
            '<div class="bar"><i data-bar="' + esc(r.id) + '" style="width:' + Math.min(100, ui.pct(r.value, r.max)) + '%"></i></div></div>';
        }).join("") + "</div>" +
        '<p class="note" style="margin-bottom:0">Targets follow the in-game Progress → Stats → 100% Completion list as reported by players. Add a row for anything else your checklist shows.</p></div>' +
        '<div class="section-title">Collections</div><div class="tiles" style="margin-top:0">' + tiles + "</div>" +
        (recent.length ? '<div class="section-title">Recently ticked</div><div class="items">' + recent.map(function (x) { return LVF.shared.itemRow(x.it, { showCol: true }); }).join("") + "</div>" : "");
    },
    act: {
      dashAdd: function () {
        ui.openSheet('<div class="eyebrow">Progress menu</div><h2>Add a category</h2><div id="f">' +
          formHtml([{ key: "name", label: "Category name", ph: "e.g. Side missions" }, { key: "value", label: "Done so far", type: "number", def: 0 }, { key: "max", label: "Total", type: "number", def: 10 }]) +
          '</div><div class="row" style="margin-top:16px"><button class="btn primary" data-act="dashSave">Add</button></div>');
      },
      dashSave: function () {
        var v = readForm(document.getElementById("f"));
        if (!String(v.name).trim()) { ui.toast("Give it a name"); return; }
        store.prog().dashboard.push({ id: store.uid("d"), name: v.name.trim(), value: Number(v.value) || 0, max: Number(v.max) || 0 });
        store.save(); ui.closeSheet(); ui.render({ keepScroll: true });
      },
      dashDel: function (el) {
        var p = store.prog();
        p.dashboard = p.dashboard.filter(function (r) { return r.id !== el.getAttribute("data-id"); }); store.forget(el.getAttribute("data-id"));
        store.save(); ui.render({ keepScroll: true });
      }
    },
    input: {
      dashVal: function (el) { dashSet(el, "value"); },
      dashMax: function (el) { dashSet(el, "max"); }
    }
  };
  function dashSet(el, k) {
    var id = el.getAttribute("data-id"), v = Math.max(0, Number(el.value) || 0);
    if (el.getAttribute("data-builtin") === "1") {
      store.prog().dashVals[id] = v; store.save();
      var row = store.dashRows().filter(function (x) { return x.id === id; })[0];
      var b = document.querySelector('[data-bar="' + id + '"]');
      if (row && b) b.style.width = Math.min(100, ui.pct(row.value, row.max)) + "%";
      ui.renderDrawer();
      return;
    }
    var r = store.prog().dashboard.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    r[k] = v;
    store.save();
    var bar = document.querySelector('[data-bar="' + r.id + '"]');
    if (bar) bar.style.width = Math.min(100, ui.pct(r.value, r.max)) + "%";
    ui.renderDrawer();
  }

  /* ---------------- Session planner ---------------- */
  function planner() { return store.prog().planner; }
  LVF.shared.addStarredToPlanner = function () {
    var pl = planner(), p = store.prog(), added = 0;
    Object.keys(p.star).forEach(function (id) {
      var it = store.data.itemIndex[id];
      if (!it || p.done[id]) return;
      if (pl.items.some(function (x) { return x.ref === id; })) return;
      pl.items.push({ id: store.uid("pl"), kind: "item", ref: id, label: it.name, minutes: 5, done: false });
      added++;
    });
    store.save();
    return added;
  };
  function addChallengeToPlanner(chId) {
    var ch = store.data.challengeIndex[chId], pl = planner();
    if (!ch) return false;
    if (pl.items.some(function (x) { return x.ref === chId; })) return false;
    pl.items.push({ id: store.uid("pl"), kind: "challenge", ref: chId, label: ch.title, minutes: ch.minutes || 20, done: false });
    store.save();
    return true;
  }
  /* ---------------- All collections ---------------- */
  var HUB = [
    ["Story", function (c) { return c.group === "playthrough"; }],
    ["Activities", function (c) { return !c.group && ["robberies", "weapons", "stunts", "activities", "challenges"].indexOf(c.id) >= 0; }],
    ["Collectibles", function (c) { return !c.group && ["robberies", "weapons", "stunts", "activities", "challenges"].indexOf(c.id) < 0; }],
    ["Reference", function (c) { return c.group === "reference"; }]
  ];
  LVF.views.collections = {
    head: function () { return { title: "All collections", sub: "Everything you can tick off, grouped." }; },
    nav: "collections",
    render: function () {
      var cols = store.data.collections;
      return HUB.map(function (g) {
        var list = cols.filter(g[1]);
        if (!list.length) return "";
        return '<div class="section-title">' + esc(g[0]) + '</div><div class="hub">' + list.map(function (c) {
          var st = store.colStats(c), full = st.total && st.done >= st.total;
          return '<a class="hub-tile' + (full ? " full" : "") + '" href="#/col/' + esc(c.id) + '"><span class="hub-ico" aria-hidden="true">' + esc(c.icon || "•") + "</span>" +
            '<span class="hub-body"><span class="hub-name">' + esc(c.name) + '</span><span class="hub-count">' + ui.n(st.done) + " / " + ui.n(st.total) + "</span>" +
            '<span class="bar"><i style="width:' + ui.pct(st.done, st.total) + '%"></i></span></span></a>';
        }).join("") + "</div>";
      }).join("");
    }
  };

  LVF.views.planner = {
    head: function () { return { title: "Session planner", sub: "Turn starred targets and challenges into a plan for tonight." }; },
    render: function () {
      var pl = planner();
      var challengeOpts = [];
      store.data.campaigns.forEach(function (cp) {
        (cp.challenges || []).forEach(function (ch) {
          var rec = store.prog().challenges[ch.id];
          if (rec && rec.done) return;
          challengeOpts.push('<option value="' + esc(ch.id) + '">' + esc(cp.name + " · " + ch.title) + "</option>");
        });
      });
      return '<div class="grid2"><label class="field"><span class="label">Session name</span><input class="input" data-in="plTitle" value="' + esc(pl.title) + '" placeholder="Tonight\'s session"></label>' +
        '<label class="field"><span class="label">Time budget (minutes)</span><input class="input" type="number" min="0" inputmode="numeric" data-in="plBudget" value="' + esc(pl.budget) + '"></label></div>' +
        '<div id="results">' + this.results() + "</div>" +
        '<div class="section-title">Add to the plan</div>' +
        '<div class="card stack">' +
        '<div class="row"><button class="btn" data-act="plStarred">＋ All unfinished starred targets</button></div>' +
        (challengeOpts.length ? '<div class="row" style="flex-wrap:nowrap"><select class="input" id="plChallenge">' + challengeOpts.join("") + '</select><button class="btn" data-act="plAddChallenge" style="flex:none">Add</button></div>' : "") +
        '<div class="row" style="flex-wrap:nowrap"><input class="input" id="plFree" placeholder="Anything else: a mission, a drive, a photo"><input class="input" id="plFreeMin" type="number" min="0" value="15" style="width:84px" aria-label="Minutes"><button class="btn" data-act="plAddFree" style="flex:none">Add</button></div>' +
        "</div>";
    },
    results: function () {
      var pl = planner();
      var total = pl.items.reduce(function (a, x) { return a + (Number(x.minutes) || 0); }, 0);
      var left = pl.items.filter(function (x) { return !x.done; }).reduce(function (a, x) { return a + (Number(x.minutes) || 0); }, 0);
      var over = pl.budget && total > pl.budget;
      return '<div class="card" style="margin-top:16px"><div class="row spread"><strong>' + total + " min planned" + (pl.budget ? " of " + pl.budget : "") + "</strong>" +
        '<span class="' + (over ? "pill warm" : "pill") + '">' + (over ? "Over budget by " + (total - pl.budget) + " min" : left + " min left to play") + "</span></div>" +
        '<div class="bar"><i style="width:' + Math.min(100, ui.pct(total, pl.budget || total || 1)) + "%" + (over ? ";background:var(--danger)" : "") + '"></i></div></div>' +
        (pl.items.length ? '<div class="items" style="margin-top:12px">' + pl.items.map(function (x) {
          var link = x.kind === "item" ? ' data-act="openItem" data-id="' + esc(x.ref) + '"' : x.kind === "challenge" ? ' data-act="go" data-to="challenges"' : "";
          var tag = x.kind === "item" ? "Target" : x.kind === "challenge" ? "Challenge" : "Task";
          return '<div class="item' + (x.done ? " done" : "") + '" style="cursor:default;align-items:center">' +
            '<input type="checkbox" class="check" data-act="plToggle" data-id="' + esc(x.id) + '"' + (x.done ? " checked" : "") + ' aria-label="Done">' +
            '<div class="item-body"><div class="item-title"' + link + (link ? ' style="cursor:pointer"' : "") + ">" + esc(x.label) + '</div><div class="item-sub dim small">' + tag + "</div></div>" +
            '<input class="input" type="number" min="0" style="width:72px;padding:6px" data-in="plMin" data-id="' + esc(x.id) + '" value="' + esc(x.minutes) + '" aria-label="Minutes">' +
            '<button class="btn small ghost" data-act="plRemove" data-id="' + esc(x.id) + '" aria-label="Remove">✕</button></div>';
        }).join("") + "</div>" +
          '<div class="row" style="margin-top:14px"><button class="btn primary" data-act="plLog">Log session to journal</button><button class="btn" data-act="plClearDone">Clear completed</button><button class="btn ghost danger" data-act="plClear">Clear plan</button></div>' :
          '<div class="empty" style="margin-top:12px">Your plan is empty. Add starred targets, a challenge or a free task below.</div>');
    },
    act: {
      plStarred: function () { var a = LVF.shared.addStarredToPlanner(); ui.toast(a ? a + " targets added" : "No unfinished starred targets to add"); ui.refreshResults(); },
      plAddChallenge: function () { var v = document.getElementById("plChallenge").value; ui.toast(addChallengeToPlanner(v) ? "Challenge added" : "Already planned"); ui.refreshResults(); },
      plAddFree: function () {
        var t = document.getElementById("plFree"), m = document.getElementById("plFreeMin");
        if (!t.value.trim()) { t.focus(); return; }
        planner().items.push({ id: store.uid("pl"), kind: "free", label: t.value.trim(), minutes: Number(m.value) || 0, done: false });
        t.value = ""; store.save(); ui.refreshResults();
      },
      plToggle: function (el) {
        var x = planner().items.filter(function (i) { return i.id === el.getAttribute("data-id"); })[0];
        if (!x) return;
        x.done = el.checked;
        if (x.kind === "item" && x.done) store.setDone(x.ref, true);
        store.save(); ui.refreshResults();
      },
      plRemove: function (el) { var pl = planner(); pl.items = pl.items.filter(function (i) { return i.id !== el.getAttribute("data-id"); }); store.save(); ui.refreshResults(); },
      plClearDone: function () { var pl = planner(); pl.items = pl.items.filter(function (i) { return !i.done; }); store.save(); ui.refreshResults(); },
      plClear: function () { if (!window.confirm("Clear the whole plan?")) return; planner().items = []; store.save(); ui.refreshResults(); },
      plLog: function () {
        var pl = planner(), done = pl.items.filter(function (i) { return i.done; }), open = pl.items.filter(function (i) { return !i.done; });
        var text = (done.length ? "Done:\n" + done.map(function (i) { return "• " + i.label; }).join("\n") : "Nothing ticked off.") +
          (open.length ? "\n\nStill to do:\n" + open.map(function (i) { return "• " + i.label; }).join("\n") : "");
        store.prog().journal.unshift({ id: store.uid("j"), date: store.today(), chapter: store.profile().chapter, title: pl.title || "Session log", text: text, created: Date.now() });
        store.save(); ui.toast("Logged to your journal");
      }
    },
    input: {
      plTitle: function (el) { planner().title = el.value; store.save(); },
      plBudget: function (el) { planner().budget = Math.max(0, Number(el.value) || 0); store.save(); ui.refreshResults(); },
      plMin: function (el) {
        var x = planner().items.filter(function (i) { return i.id === el.getAttribute("data-id"); })[0];
        if (x) { x.minutes = Math.max(0, Number(el.value) || 0); store.save(); }
      }
    }
  };

  /* ---------------- Custom challenges ---------------- */
  var chUI = { section: "story", campaign: "all", show: "all", q: "" };
  var SECTIONS = [["story", "Roleplay"], ["life", "🌴 Leonida life"], ["screen", "🎬 Screen heists"]];
  function secOf(cp) { return cp.section === "screen" || cp.section === "life" ? cp.section : "story"; }
  function sectionCampaigns() { return store.data.campaigns.filter(function (cp) { return secOf(cp) === chUI.section; }); }
  function rec(id) { return store.prog().challenges[id]; }
  function ensureRec(id) { var p = store.prog(); if (!p.challenges[id]) p.challenges[id] = { steps: [], debrief: "", status: "new" }; return p.challenges[id]; }
  function status(ch) {
    var r = rec(ch.id);
    if (!r) return "new";
    if (r.done) return "done";
    if (r.status === "active" || (r.steps || []).some(Boolean) || r.debrief) return "active";
    return "new";
  }
  /* "Show on map" for a place named in a challenge: the first entry with that exact name and a position. */
  var placeIds = null;
  function placeRoute(name) {
    if (!placeIds) {
      placeIds = {};
      store.data.collections.forEach(function (c) {
        c.items.forEach(function (it) { if (it.x != null && !placeIds[it.name]) placeIds[it.name] = it.id; });
      });
    }
    return placeIds[name] ? "map/" + encodeURIComponent(placeIds[name]) : "";
  }
  function challengeCard(ch, cp) {
    var r = rec(ch.id) || { steps: [], debrief: "" }, st = status(ch);
    var dots = ""; for (var i = 1; i <= 3; i++) dots += i <= (ch.difficulty || 1) ? "●" : "○";
    var pill = st === "done" ? '<span class="pill ok">Completed</span>' : st === "active" ? '<span class="pill warm">In progress</span>' : '<span class="pill">Not started</span>';
    return '<div class="card ch-card ' + st + '">' +
      '<div class="row spread"><div><div class="eyebrow" style="color:var(--pink)">' + esc(cp.name) + "</div><h3>" + esc(ch.title) + "</h3></div>" + pill + "</div>" +
      '<div class="meta">~' + (ch.minutes || 20) + " min · difficulty " + dots + "</div>" +
      (ch.screen ? '<div class="screen-ref"><div><span class="screen-kind">' + (ch.screen.kind === "TV" ? "📺 TV" : "🎬 Film") + "</span> <b>" + esc(ch.screen.title) + "</b>" +
        (ch.screen.year ? ' <span class="muted">(' + esc(ch.screen.year) + ")</span>" : "") + '</div><div class="screen-scene-ref">' + esc(ch.screen.ref) + "</div>" +
        (ch.screen.scene ? '<details><summary>The scene <span class="muted small">(may spoil the ' + (ch.screen.kind === "TV" ? "episode" : "film") + ")</span></summary><p>" + esc(ch.screen.scene) + "</p></details>" : "") + "</div>" : "") +
      '<p style="margin:10px 0 0">' + esc(ch.brief) + "</p>" +
      (ch.where ? '<div class="ch-where">📍 ' + esc(ch.where) + "</div>" : "") +
      '<ul class="steps">' + (ch.steps || []).map(function (s, i) {
        var on = !!(r.steps || [])[i];
        return '<li class="' + (on ? "ticked" : "") + '"><input type="checkbox" class="check sm" data-act="chStep" data-id="' + esc(ch.id) + '" data-i="' + i + '"' + (on ? " checked" : "") + ' aria-label="Step ' + (i + 1) + '"><span>' + esc(s) + "</span></li>";
      }).join("") + "</ul>" +
      '<label class="field"><span class="label plain">Debrief</span><textarea class="input" style="min-height:70px" data-in="chDebrief" data-id="' + esc(ch.id) + '" placeholder="How did it go? What happened?">' + esc(r.debrief || "") + "</textarea></label>" +
      '<div class="row" style="margin-top:12px">' +
      (st === "done" ? '<button class="btn" data-act="chReopen" data-id="' + esc(ch.id) + '">Reopen</button>' :
        (st === "new" ? '<button class="btn" data-act="chStart" data-id="' + esc(ch.id) + '">Start</button>' : "") +
        '<button class="btn primary" data-act="chDone" data-id="' + esc(ch.id) + '">Mark complete</button>') +
      '<button class="btn ghost" data-act="chPlan" data-id="' + esc(ch.id) + '">＋ Planner</button>' +
      (ch.links || []).map(function (l) {
        var to = l.place ? placeRoute(l.place) : l.to + (l.set ? "/" + encodeURIComponent(l.set) : "");
        return to ? '<button class="btn ghost" data-act="go" data-to="' + esc(to) + '">' + (l.place ? "📍 " : "") + esc(l.label) + "</button>" : "";
      }).join("") +
      (st !== "new" ? '<button class="btn ghost danger" data-act="chReset" data-id="' + esc(ch.id) + '">Reset</button>' : "") +
      "</div></div>";
  }
  LVF.views.challenges = {
    head: function () { return { title: "Custom challenges", sub: "Optional stories and self-directed objectives." }; },
    render: function (params) {
      chUI.section = params && (params[0] === "screen" || params[0] === "life") ? params[0] : "story";
      var all = store.data.campaigns, cps = sectionCampaigns(), total = 0;
      cps.forEach(function (cp) { total += (cp.challenges || []).length; });
      var tabs = SECTIONS.filter(function (t) { return t[0] === "story" || all.some(function (cp) { return secOf(cp) === t[0]; }); });
      if (chUI.campaign !== "all" && !cps.some(function (cp) { return cp.id === chUI.campaign; })) chUI.campaign = "all";
      var chips = '<button class="chip' + (chUI.campaign === "all" ? " on" : "") + '" data-act="chCampaign" data-id="all">All</button>' +
        cps.map(function (cp) {
          var d = (cp.challenges || []).filter(function (ch) { return status(ch) === "done"; }).length;
          return '<button class="chip' + (chUI.campaign === cp.id ? " on" : "") + '" data-act="chCampaign" data-id="' + esc(cp.id) + '">' + esc(cp.name) + " " + d + "/" + (cp.challenges || []).length + "</button>";
        }).join("");
      var intro = chUI.section === "life" ?
        "<p>Optional: live in Leonida, not just pass through it. Hunt with Bret, dive the reefs, take days off with Jason and Lucia, keep a routine. Many name a real place from the map or the collections: tap the links to see it. " + total + " challenges in " + cps.length + " campaigns.</p>" :
        chUI.section === "screen" ?
        "<p>Optional: replay famous heists and robberies from films and TV in Leonida. Each one names the film or episode and the scene it comes from; open <b>The scene</b> for a short, spoiler-light summary. " + total + " challenges in " + cps.length + " campaigns.</p>" :
        "<p>" + total + " optional challenges across " + cps.length + " campaigns. Follow the brief, tick the steps and keep a debrief. No in-game rewards, just your own Leonida stories.</p>";
      return (tabs.length > 1 ? '<div class="seg" role="tablist">' + tabs.map(function (t) {
          return '<button role="tab" aria-selected="' + (chUI.section === t[0]) + '" class="' + (chUI.section === t[0] ? "on" : "") + '" data-act="chSection" data-id="' + t[0] + '">' + t[1] + "</button>";
        }).join("") + "</div>" : "") +
        '<div class="intro" style="margin-top:14px">' + intro + "</div>" +
        '<div class="chips" id="chChips">' + chips + "</div>" +
        '<div class="row filters"><input class="input" type="search" data-in="chSearch" value="' + esc(chUI.q) + '" placeholder="' + (chUI.section === "screen" ? "Search films &amp; shows" : "Search") + '" aria-label="Search challenges" style="flex:2;min-width:160px">' +
        '<select class="input" data-in="chShow" aria-label="Show" style="flex:1;min-width:140px">' +
        [["all", "All challenges"], ["new", "Not started"], ["active", "In progress"], ["done", "Completed"]].map(function (o) { return '<option value="' + o[0] + '"' + (chUI.show === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") +
        "</select></div>" +
        '<div id="results" style="margin-top:12px">' + this.results() + "</div>";
    },
    results: function () {
      var q = chUI.q.trim().toLowerCase(), out = [];
      sectionCampaigns().forEach(function (cp) {
        if (chUI.campaign !== "all" && chUI.campaign !== cp.id) return;
        (cp.challenges || []).forEach(function (ch) {
          if (chUI.show !== "all" && status(ch) !== chUI.show) return;
          var sc = (ch.screen ? [ch.screen.title, ch.screen.year, ch.screen.ref, ch.screen.scene].join(" ") : "") + " " + (ch.where || "");
          if (q && (ch.title + " " + ch.brief + " " + cp.name + " " + (ch.steps || []).join(" ") + " " + sc).toLowerCase().indexOf(q) < 0) return;
          out.push(challengeCard(ch, cp));
        });
      });
      var cp = store.data.campaigns.filter(function (c) { return c.id === chUI.campaign; })[0];
      return (cp && cp.blurb ? '<p class="muted">' + esc(cp.blurb) + "</p>" : "") +
        (out.length ? '<div class="stack">' + out.join("") + "</div>" : '<div class="empty">No challenges match.</div>');
    },
    act: {
      chCampaign: function (el) { chUI.campaign = el.getAttribute("data-id"); ui.render({ keepScroll: true }); },
      chSection: function (el) { var id = el.getAttribute("data-id"); chUI.campaign = "all"; chUI.q = ""; ui.go(id === "story" ? "challenges" : "challenges/" + id); },
      chStep: function (el) {
        var r = ensureRec(el.getAttribute("data-id")), i = Number(el.getAttribute("data-i"));
        r.steps[i] = el.checked; if (r.status === "new") r.status = "active";
        var ch = store.data.challengeIndex[el.getAttribute("data-id")];
        store.save();
        if (el.checked && ch && (ch.steps || []).every(function (s, k) { return r.steps[k]; }) && !r.done) ui.toast("All steps ticked. Mark it complete when you're happy.");
        el.closest("li").classList.toggle("ticked", el.checked);
      },
      chStart: function (el) { var r = ensureRec(el.getAttribute("data-id")); r.status = "active"; r.started = Date.now(); store.save(); ui.render({ keepScroll: true }); },
      chDone: function (el) { var r = ensureRec(el.getAttribute("data-id")); r.done = Date.now(); r.status = "done"; store.save(); ui.toast("Challenge complete"); ui.render({ keepScroll: true }); },
      chReopen: function (el) { var r = ensureRec(el.getAttribute("data-id")); delete r.done; r.status = "active"; store.save(); ui.render({ keepScroll: true }); },
      chReset: function (el) {
        if (!window.confirm("Reset this challenge's steps and debrief?")) return;
        delete store.prog().challenges[el.getAttribute("data-id")]; store.forget(el.getAttribute("data-id")); store.save(); ui.render({ keepScroll: true });
      },
      chPlan: function (el) { ui.toast(addChallengeToPlanner(el.getAttribute("data-id")) ? "Added to the session planner" : "Already in the planner"); }
    },
    input: {
      chShow: function (el) { chUI.show = el.value; ui.refreshResults(); },
      chSearch: function (el) { chUI.q = el.value; ui.refreshResults(); },
      chDebrief: function (el) { var r = ensureRec(el.getAttribute("data-id")); r.debrief = el.value; store.save(); }
    }
  };

  /* ---------------- Playthrough journal ---------------- */
  var jUI = { q: "" };
  function journalForm(entry) {
    entry = entry || { date: store.today(), chapter: store.profile().chapter, title: "", text: "" };
    ui.openSheet('<div class="eyebrow">Playthrough journal</div><h2>' + (entry.id ? "Edit entry" : "New entry") + '</h2><div id="f"><div class="grid2">' +
      formHtml([{ key: "date", label: "Date", type: "date" }, { key: "chapter", label: "Story reached", type: "select", options: chapterOptions() }], entry) + "</div>" +
      formHtml([{ key: "title", label: "Title", ph: "What happened?" }, { key: "text", label: "Entry", type: "textarea", ph: "Where you went, what you found, where you left off" }], entry) +
      '</div><div class="row" style="margin-top:16px"><button class="btn primary" data-act="jSave" data-id="' + esc(entry.id || "") + '">Save entry</button>' +
      (entry.id ? '<button class="btn danger ghost" data-act="jDelete" data-id="' + esc(entry.id) + '">Delete</button>' : "") + "</div>");
  }
  LVF.views.journal = {
    head: function () { return { title: "Playthrough journal", sub: "Debriefs, discoveries and where you left off." }; },
    render: function () {
      return '<div class="row" style="flex-wrap:nowrap"><input class="input" type="search" data-in="jSearch" value="' + esc(jUI.q) + '" placeholder="Search your journal"><button class="btn primary" data-act="jNew" style="flex:none">＋ New entry</button></div>' +
        '<div id="results" style="margin-top:16px">' + this.results() + "</div>";
    },
    results: function () {
      var q = jUI.q.trim().toLowerCase();
      var list = store.prog().journal.filter(function (e) { return !q || (e.title + " " + e.text).toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || b.created - a.created; });
      if (!list.length) return '<div class="empty"><h3>' + (q ? "No entries match" : "Your journal is empty") + "</h3><p>Write a quick debrief after each session, or log one straight from the Session planner.</p></div>";
      var label = store.data.meta.chapterLabel || "Chapter", nCh = Number(store.data.meta.chapters) || 8;
      return '<div class="stack">' + list.map(function (e) {
        return '<div class="card" data-act="jEdit" data-id="' + esc(e.id) + '" style="cursor:pointer"><div class="row spread"><span class="eyebrow">' + esc(e.date) + "</span>" +
          '<span class="pill">' + esc(Number(e.chapter) > nCh ? "Story complete" : label + " " + e.chapter) + "</span></div><h3 style=\"margin-top:6px\">" + esc(e.title || "Untitled") + '</h3><p style="white-space:pre-wrap;margin:0" class="muted">' + esc(e.text) + "</p></div>";
      }).join("") + "</div>";
    },
    act: {
      jNew: function () { journalForm(); },
      jEdit: function (el) { var e = store.prog().journal.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0]; if (e) journalForm(e); },
      jSave: function (el) {
        var v = readForm(document.getElementById("f")), id = el.getAttribute("data-id"), j = store.prog().journal;
        if (!String(v.title).trim() && !String(v.text).trim()) { ui.toast("Write something first"); return; }
        v.chapter = Number(v.chapter) || 1;
        if (id) { var e = j.filter(function (x) { return x.id === id; })[0]; if (e) Object.assign(e, v); }
        else j.unshift(Object.assign({ id: store.uid("j"), created: Date.now() }, v));
        store.save(); ui.closeSheet(); ui.refreshResults();
      },
      jDelete: function (el) {
        if (!window.confirm("Delete this journal entry?")) return;
        var p = store.prog(); p.journal = p.journal.filter(function (x) { return x.id !== el.getAttribute("data-id"); }); store.forget(el.getAttribute("data-id"));
        store.save(); ui.closeSheet(); ui.refreshResults();
      }
    },
    input: { jSearch: function (el) { jUI.q = el.value; ui.refreshResults(); } }
  };

  /* ---------------- My garage ---------------- */
  var gUI = { q: "" };
  var garageFields = [
    { key: "name", label: "Vehicle", ph: "Model or nickname" },
    { key: "cls", label: "Type", type: "select", options: ["Car", "Sports car", "Muscle", "SUV / truck", "Motorcycle", "Boat", "Aircraft", "Off-road", "Other"] },
    { key: "colour", label: "Colour", ph: "e.g. Sunset orange" },
    { key: "stored", label: "Where it's kept", ph: "Garage, marina, safehouse…" },
    { key: "mods", label: "Upgrades & mods", type: "textarea", ph: "Engine, paint, wheels…" },
    { key: "notes", label: "Notes", type: "textarea", ph: "Where you got it, what it's good for" },
    { key: "fav", label: "Favourite", type: "checkbox" }
  ];
  function garageForm(v) {
    ui.openSheet('<div class="eyebrow">My garage</div><h2>' + (v && v.id ? esc(v.name) : "Add a vehicle") + '</h2><div id="f">' + formHtml(garageFields, v) + "</div>" +
      '<div class="row" style="margin-top:16px"><button class="btn primary" data-act="gSave" data-id="' + esc((v && v.id) || "") + '">Save</button>' +
      (v && v.id ? '<button class="btn danger ghost" data-act="gDelete" data-id="' + esc(v.id) + '">Remove</button>' : "") + "</div>");
  }
  LVF.views.garage = {
    head: function () { return { eyebrow: "Your collection", title: "My garage", sub: "Every ride you've kept, where it lives and what you've done to it." }; },
    render: function () {
      return '<div class="row" style="flex-wrap:nowrap"><input class="input" type="search" data-in="gSearch" value="' + esc(gUI.q) + '" placeholder="Search vehicles"><button class="btn primary" data-act="gNew" style="flex:none">＋ Add vehicle</button></div>' +
        '<div id="results" style="margin-top:16px">' + this.results() + "</div>";
    },
    results: function () {
      var q = gUI.q.trim().toLowerCase();
      var list = store.prog().garage.filter(function (g) { return !q || [g.name, g.cls, g.colour, g.stored, g.mods, g.notes].join(" ").toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || String(a.name).localeCompare(String(b.name)); });
      if (!list.length) return '<div class="empty"><h3>' + (q ? "No vehicles match" : "Your garage is empty") + "</h3><p>Log the cars, bikes and boats you keep so you remember where you parked them.</p></div>";
      return '<div class="cards">' + list.map(function (g) {
        return '<div class="card" data-act="gEdit" data-id="' + esc(g.id) + '" style="cursor:pointer"><div class="row spread"><span class="eyebrow">' + esc(g.cls || "Vehicle") + "</span>" + (g.fav ? '<span style="color:var(--gold)">★</span>' : "") + "</div>" +
          "<h3>" + esc(g.name || "Unnamed") + '</h3><div class="meta">' + esc([g.colour, g.stored].filter(Boolean).join(" · ")) + "</div>" +
          (g.mods ? '<p class="small" style="margin:8px 0 0">' + esc(g.mods) + "</p>" : "") + "</div>";
      }).join("") + "</div>";
    },
    act: {
      gNew: function () { garageForm({ cls: "Car" }); },
      gEdit: function (el) { var g = store.prog().garage.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0]; if (g) garageForm(g); },
      gSave: function (el) {
        var v = readForm(document.getElementById("f")), id = el.getAttribute("data-id"), list = store.prog().garage;
        if (!String(v.name).trim()) { ui.toast("Give it a name"); return; }
        if (id) { var g = list.filter(function (x) { return x.id === id; })[0]; if (g) Object.assign(g, v); }
        else list.push(Object.assign({ id: store.uid("g"), added: Date.now() }, v));
        store.save(); ui.closeSheet(); ui.refreshResults();
      },
      gDelete: function (el) {
        if (!window.confirm("Remove this vehicle from your garage?")) return;
        var p = store.prog(); p.garage = p.garage.filter(function (x) { return x.id !== el.getAttribute("data-id"); }); store.forget(el.getAttribute("data-id"));
        store.save(); ui.closeSheet(); ui.refreshResults();
      }
    },
    input: { gSearch: function (el) { gUI.q = el.value; ui.refreshResults(); } }
  };

  /* ---------------- Profile & device save ---------------- */
  LVF.views.profile = {
    head: function () { return { title: "Profile & device save", sub: "Separate playthroughs, each with its own progress. Everything stays on this device." }; },
    render: function () {
      var s = store.state, cur = store.profile(), p = cur.progress;
      var others = Object.keys(s.profiles).map(function (id) { return s.profiles[id]; });
      return '<div class="card"><div class="eyebrow">Current playthrough</div><div id="f">' +
        formHtml([{ key: "name", label: "Playthrough name" }, { key: "platform", label: "Platform (optional)", ph: "Console, PC…" }], cur) +
        '<div class="grid2">' + formHtml([{ key: "started", label: "Started", type: "date" }, { key: "chapter", label: "Story reached", type: "select", options: chapterOptions() }], cur) + "</div></div>" +
        '<div class="row" style="margin-top:14px"><button class="btn primary" data-act="pfSave">Save details</button></div>' +
        '<p class="note" style="margin-bottom:0">' + Object.keys(p.done).length + " targets ticked · " + Object.keys(p.star).length + " starred · " + p.journal.length + " journal entries · " + p.garage.length + " vehicles</p></div>" +
        '<div class="section-title">All playthroughs on this device</div><div class="stack">' +
        others.map(function (pr) {
          var on = pr.id === s.active;
          return '<div class="card row spread"><div><strong>' + esc(pr.name) + "</strong>" + (on ? ' <span class="pill warm">Active</span>' : "") +
            '<div class="meta">' + Object.keys(pr.progress.done).length + " ticked · started " + esc(pr.started || "") + "</div></div>" +
            '<div class="row">' + (on ? "" : '<button class="btn small" data-act="pfSwitch" data-id="' + esc(pr.id) + '">Switch</button>') +
            (others.length > 1 ? '<button class="btn small ghost danger" data-act="pfDelete" data-id="' + esc(pr.id) + '">Delete</button>' : "") + "</div></div>";
        }).join("") + "</div>" +
        '<div class="row" style="margin-top:14px"><button class="btn" data-act="pfNew">＋ New playthrough</button><button class="btn" data-act="exportBackup">Export backup</button></div>' +
        '<div class="card" style="margin-top:22px"><h3>How saving works</h3><p class="muted" style="margin:0">There is no account and no server. Progress is written to this browser\'s storage on this device a moment after every change. To move it to another device, export a backup here and import it there from Display &amp; backups.</p></div>';
    },
    act: {
      pfSave: function () {
        var v = readForm(document.getElementById("f")), cur = store.profile();
        cur.name = String(v.name).trim() || "My playthrough"; cur.platform = v.platform; cur.started = v.started; cur.chapter = Number(v.chapter) || 1;
        store.save(true); ui.toast("Saved"); ui.render({ keepScroll: true });
      },
      pfSwitch: function (el) { store.state.active = el.getAttribute("data-id"); store.save(true); ui.toast("Switched to " + store.profile().name); ui.render({ keepScroll: true }); },
      pfNew: function () {
        ui.ask("Name for the new playthrough", "Playthrough " + (Object.keys(store.state.profiles).length + 1)).then(function (name) {
          if (name === null) return;
          store.addProfile(name.trim() || "New playthrough"); ui.toast("New playthrough started"); ui.render({ keepScroll: true });
        });
      },
      pfDelete: function (el) {
        var pr = store.state.profiles[el.getAttribute("data-id")];
        if (!pr || !window.confirm('Delete "' + pr.name + '" and all of its progress? Export a backup first if you might want it back.')) return;
        store.deleteProfile(pr.id); ui.render({ keepScroll: true });
      }
    }
  };
})();
