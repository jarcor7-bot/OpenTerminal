/* Collections, item detail, "Next trip & starred" and the offline map. */
(function () {
  "use strict";
  var LVF = window.LVF, store = LVF.store, ui = LVF.ui, esc = ui.esc;
  LVF.views = LVF.views || {};
  LVF.shared = LVF.shared || { act: {}, input: {}, change: {} };

  function col(id) { return store.data.collections.filter(function (c) { return c.id === id; })[0]; }
  function colOf(item) { return col(item._col); }
  function sourceName(id) {
    var s = (store.data.sources || []).filter(function (x) { return x.id === id; })[0];
    return s ? s.name : "";
  }
  function isUnlisted(it) { return (it.tags || []).indexOf("Unlisted") >= 0; }
  function line(parts) { return parts.filter(function (x) { return x != null && x !== ""; }).join(" · "); }

  /* ---------------- Shared item row + detail ---------------- */
  function itemRow(it, opts) {
    var c = colOf(it), done = store.isDone(it.id), star = store.isStar(it.id);
    var art = c && c.thumb === "card" ? '<div class="thumb">' + ui.cardArt(it, c) + "</div>" :
      '<div class="badge-ico" aria-hidden="true">' + esc((c && c.icon) || "•") + "</div>";
    var sub1 = line([it.set, it.area]);
    var sub2 = line([it.detail, it.place]) || (it.near ? "📍 " + it.near : "");
    var extra = opts && opts.showCol && c ? '<div class="item-sub dim small">' + esc(c.name) + "</div>" : "";
    return '<div class="item' + (done ? " done" : "") + '" data-act="openItem" data-id="' + esc(it.id) + '">' +
      '<input type="checkbox" class="check" data-act="toggleDone" data-id="' + esc(it.id) + '"' + (done ? " checked" : "") + ' aria-label="Mark ' + esc(it.name) + ' done">' +
      art +
      '<div class="item-body"><div class="item-title">' + esc(it.name) + (store.photos.list(it.id).length ? ' <span class="shot-badge" title="Has your screenshots">📷 ' + store.photos.list(it.id).length + "</span>" : "") + "</div>" +
      (sub1 ? '<div class="item-sub">' + esc(sub1) + "</div>" : "") +
      (sub2 ? '<div class="item-sub">' + esc(sub2) + "</div>" : "") + extra +
      ((it.tags || []).length ? '<div class="row" style="gap:6px;margin-top:6px">' + it.tags.map(function (t) { return '<span class="pill' + (t === "Missable" ? " warm" : "") + '">' + esc(t) + "</span>"; }).join("") + "</div>" : "") +
      (store.prog().notes[it.id] ? '<div class="note">✎ ' + esc(store.prog().notes[it.id].slice(0, 90)) + "</div>" : "") +
      "</div>" +
      '<button class="star' + (star ? " on" : "") + '" data-act="toggleStar" data-id="' + esc(it.id) + '" aria-label="' + (star ? "Unstar" : "Star") + " " + esc(it.name) + '">' + (star ? "★" : "☆") + "</button>" +
      "</div>";
  }

  function openItem(id) {
    var it = store.data.itemIndex[id];
    if (!it) return;
    var c = colOf(it), done = store.isDone(id), star = store.isStar(id);
    var img = ui.safeImg(it.image);
    var rows = [["Collection", c && c.name], [c && c.setLabel ? c.setLabel : "Set", it.set], ["Area", it.area], ["Where", it.near], ["Place", it.place],
      ["Detail", it.detail], ["Colour", it.color || it.colour], [store.data.meta.chapterLabel || "Chapter", it.chapter],
      ["Source", sourceName(it.src || (c && c.sources && c.sources.length === 1 ? c.sources[0] : ""))]]
      .filter(function (r) { return r[1] != null && r[1] !== ""; });
    var html = '<div class="row" style="gap:14px;align-items:flex-start">' +
      (c && c.thumb === "card" ? '<div class="thumb" style="width:110px">' + ui.cardArt(it, c) + "</div>" : "") +
      '<div style="flex:1;min-width:0"><div class="eyebrow">' + esc(c ? c.name : "") + "</div><h2>" + esc(it.name) + "</h2>" +
      '<div class="row" style="margin-top:8px">' + (done ? '<span class="pill ok">Done</span>' : '<span class="pill">To do</span>') +
      (star ? ' <span class="pill warm">Starred</span>' : "") + "</div></div></div>" +
      (img ? '<img src="' + esc(img) + '" alt="" style="width:100%;border-radius:10px;margin-top:14px">' : "") +
      '<dl class="kv">' + rows.map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>" +
      (it.notes ? '<div class="card" style="margin-bottom:12px"><div class="label" style="margin-top:0">Guide notes</div>' + esc(it.notes) + "</div>" : "") +
      (it.tags && it.tags.length ? '<div class="row" style="margin-bottom:12px">' + it.tags.map(function (t) { return '<span class="pill">' + esc(t) + "</span>"; }).join("") + "</div>" : "") +
      '<label class="field"><span class="label">My notes</span><textarea class="input" data-in="itemNote" data-id="' + esc(id) + '" placeholder="Anything worth remembering: route, timing, what you needed">' + esc(store.prog().notes[id] || "") + "</textarea></label>" +
      ui.photoStrip(id, "Add a screenshot of where you found it, or what you needed. It stays on this device.") +
      '<div class="row" style="margin-top:14px">' +
      '<button class="btn ' + (done ? "" : "primary") + '" data-act="sheetDone" data-id="' + esc(id) + '">' + (done ? "Mark not done" : "Mark done") + "</button>" +
      '<button class="btn" data-act="sheetStar" data-id="' + esc(id) + '">' + (star ? "★ Unstar" : "☆ Star for next trip") + "</button>" +
      (it.x != null && it.y != null ? '<button class="btn" data-act="go" data-to="map/' + encodeURIComponent(id) + '">Show on map</button>' : "") +
      "</div>";
    ui.openSheet(html, function () { ui.refreshResults(); });
  }

  LVF.shared.act.openItem = function (el) { openItem(el.getAttribute("data-id")); };
  LVF.shared.act.toggleDone = function (el, ev) {
    ev.stopPropagation();
    var id = el.getAttribute("data-id");
    store.setDone(id, el.checked);
    ui.refreshResults();
  };
  LVF.shared.act.toggleStar = function (el, ev) {
    ev.stopPropagation();
    var id = el.getAttribute("data-id");
    store.setStar(id, !store.isStar(id));
    ui.refreshResults();
  };
  LVF.shared.act.sheetDone = function (el) { var id = el.getAttribute("data-id"); store.setDone(id, !store.isDone(id)); openItem(id); };
  LVF.shared.act.sheetStar = function (el) { var id = el.getAttribute("data-id"); store.setStar(id, !store.isStar(id)); openItem(id); };
  LVF.shared.input.itemNote = function (el) {
    var id = el.getAttribute("data-id"), v = el.value;
    store.setNote("notes", id, v);
  };
  LVF.shared.itemRow = itemRow;
  LVF.shared.openItem = openItem;

  function emptyPack(c) {
    return '<div class="empty"><h3>No ' + esc(c ? c.name.toLowerCase() : "entries") + " loaded yet</h3>" +
      "<p>Collectible lists come from a data pack: one JSON file that you import once and keep on this device. Progress, stars and notes work as soon as it is loaded.</p>" +
      '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-act="importPack">Import data pack</button>' +
      '<a class="btn" href="#/guide">How to get one</a></div></div>';
  }
  LVF.shared.emptyPack = emptyPack;

  /* ---------------- Collection view ---------------- */
  var colUI = {};
  function cs(id) {
    if (!colUI[id]) colUI[id] = { q: "", set: "", status: "all", sort: "guide", page: 1, all: false };
    return colUI[id];
  }
  function matches(it, st, p, chapter, words) {
    if (!st.all && it.chapter && it.chapter > chapter) return false;
    if (st.set && it.set !== st.set) return false;
    if (st.status === "todo" && p.done[it.id]) return false;
    if (st.status === "done" && !p.done[it.id]) return false;
    if (st.status === "star" && !p.star[it.id]) return false;
    if (st.status === "notes" && !p.notes[it.id]) return false;
    if (st.status === "located" && isUnlisted(it)) return false;
    if (st.status === "unlisted" && !isUnlisted(it)) return false;
    if (st.status === "missable" && (it.tags || []).indexOf("Missable") < 0) return false;
    if (words.length) {
      var hay = [it.name, it.set, it.area, it.near, it.place, it.detail, it.notes, it.color, it.colour, (it.tags || []).join(" "), p.notes[it.id]].join(" ").toLowerCase();
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false;
    }
    return true;
  }
  function sortItems(arr, sort, p) {
    var by = {
      guide: function (a, b) { return a._order - b._order; },
      name: function (a, b) { return String(a.name).localeCompare(String(b.name)); },
      area: function (a, b) { return String(a.area || "~").localeCompare(String(b.area || "~")) || a._order - b._order; },
      recent: function (a, b) { return (p.done[b.id] || 0) - (p.done[a.id] || 0) || a._order - b._order; },
      todo: function (a, b) { return (p.done[a.id] ? 1 : 0) - (p.done[b.id] ? 1 : 0) || a._order - b._order; }
    };
    return arr.slice().sort(by[sort] || by.guide);
  }
  function filtered(c, st) {
    var p = store.prog(), chapter = store.profile().chapter;
    var words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var list = c.items.filter(function (it) { return matches(it, st, p, chapter, words); });
    var hidden = st.all ? 0 : c.items.filter(function (it) { return it.chapter && it.chapter > chapter; }).length;
    return { list: sortItems(list, st.sort, p), hidden: hidden };
  }

  LVF.views.col = {
    nav: "collections",
    head: function (params) {
      var c = col(params[0]) || store.data.collections[0];
      return { eyebrow: c.eyebrow || "Your collection", title: c.name, sub: c.blurb };
    },
    render: function (params) {
      var c = col(params[0]) || store.data.collections[0];
      var st = cs(c.id);
      if (params[1] && c.items.some(function (it) { return it.set === params[1]; })) { st.set = params[1]; st.q = ""; } // col/<id>/<set> opens one set
      var others = store.data.collections.map(function (o) {
        return '<button class="chip' + (o.id === c.id ? " on" : "") + '" data-act="go" data-to="col/' + esc(o.id) + '">' + esc(o.name) + " " + store.colStats(o).done + "/" + o.items.length + "</button>";
      }).join("");
      if (!c.items.length) return '<div class="chips" style="margin-bottom:18px">' + others + "</div>" + emptyPack(c);
      var sets = [];
      c.items.forEach(function (it) { if (it.set && sets.indexOf(it.set) < 0) sets.push(it.set); });
      var hasChapters = c.items.some(function (it) { return it.chapter; });
      return '<div class="chips" style="margin-bottom:12px">' + others + "</div>" +
        '<input class="input" type="search" data-in="colSearch" data-col="' + esc(c.id) + '" value="' + esc(st.q) + '" placeholder="⌕  Search a name, colour, place or note" aria-label="Search">' +
        '<div class="row" style="margin-top:10px">' +
        '<button class="btn" data-act="guideNotes" data-col="' + esc(c.id) + '" style="flex:none">Guide notes</button>' +
        (sets.length > 1 ? '<button class="btn" data-act="setProgress" data-col="' + esc(c.id) + '" style="flex:none">' + esc(c.setLabel || "Set") + "s</button>" : "") + "</div>" +
        '<div class="grid2">' +
        (sets.length ? '<label class="field"><span class="label">' + esc(c.setLabel ? c.setLabel : "Collection") + '</span><select class="input" data-in="colSet" data-col="' + esc(c.id) + '"><option value="">All ' + esc((c.setLabel || "collection").toLowerCase()) + "s</option>" +
          sets.map(function (s) { return '<option' + (s === st.set ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select></label>" : "") +
        '<label class="field"><span class="label">Status</span><select class="input" data-in="colStatus" data-col="' + esc(c.id) + '">' +
        [["all", "All entries"], ["todo", "Still to find"], ["done", "Done"], ["star", "Starred"], ["notes", "With my notes"], ["located", "With a location"], ["unlisted", "Unlisted slots"], ["missable", "Missable"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === st.status ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></label>" +
        '<label class="field"' + (sets.length ? ' style="grid-column:1/-1"' : "") + '><span class="label">Sort</span><select class="input" data-in="colSort" data-col="' + esc(c.id) + '">' +
        [["guide", "Guide order"], ["name", "Name A–Z"], ["area", "Area"], ["todo", "To do first"], ["recent", "Recently done"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === st.sort ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></label></div>" +
        '<div id="results" data-col="' + esc(c.id) + '">' + this.results(params) + "</div>" +
        (hasChapters ? "" : "");
    },
    results: function (params) {
      var c = col(params[0]) || store.data.collections[0];
      var st = cs(c.id), r = filtered(c, st), p = store.prog();
      var size = Number(store.state.settings.pageSize) || 35;
      var pages = Math.max(1, Math.ceil(r.list.length / size));
      if (st.page > pages) st.page = pages;
      var doneCount = r.list.filter(function (it) { return p.done[it.id]; }).length;
      var hasChapters = c.items.some(function (it) { return it.chapter; });
      var slice = r.list.slice((st.page - 1) * size, st.page * size);
      return '<div class="list-head"><span>' + ui.n(r.list.length) + " matches • " + ui.n(doneCount) + " done" +
        (r.hidden ? ' <span class="small">· ' + r.hidden + " later-chapter entries hidden</span>" : "") + "</span>" +
        (hasChapters ? '<label class="inline-check"><input type="checkbox" class="check sm" data-in="colAll" data-col="' + esc(c.id) + '"' + (st.all ? " checked" : "") + "> Search all chapters</label>" : "") + "</div>" +
        (slice.length ? '<div class="items">' + slice.map(function (it) { return itemRow(it); }).join("") + "</div>" :
          '<div class="empty">Nothing matches. Try clearing the search or the status filter.</div>') +
        (pages > 1 ? '<div class="pager"><button class="btn" data-act="colPage" data-d="-1" data-col="' + esc(c.id) + '"' + (st.page <= 1 ? " disabled" : "") + ">← Previous</button>" +
          "<span>" + st.page + " / " + pages + "</span>" +
          '<button class="btn" data-act="colPage" data-d="1" data-col="' + esc(c.id) + '"' + (st.page >= pages ? " disabled" : "") + ">Next →</button></div>" : "");
    },
    act: {
      colPage: function (el) {
        var st = cs(el.getAttribute("data-col"));
        st.page += Number(el.getAttribute("data-d"));
        ui.refreshResults();
        document.getElementById("results").scrollIntoView({ block: "start" });
      },
      setProgress: function (el) {
        var c = col(el.getAttribute("data-col")), p = store.prog(), sets = {}, order = [];
        c.items.forEach(function (it) {
          var k = it.set || "Other";
          if (!sets[k]) { sets[k] = { n: 0, d: 0 }; order.push(k); }
          sets[k].n++; if (p.done[it.id]) sets[k].d++;
        });
        var complete = order.filter(function (k) { return sets[k].d === sets[k].n; }).length;
        ui.openSheet('<div class="eyebrow">' + esc(c.name) + "</div><h2>" + esc(c.setLabel || "Set") + ' progress</h2><p class="muted">' + complete + " of " + order.length + " complete</p>" +
          '<div class="stack">' + order.map(function (k) {
            var x = sets[k];
            return '<div data-act="pickSet" data-col="' + esc(c.id) + '" data-set="' + esc(k) + '" style="cursor:pointer"><div class="row spread"><strong>' + esc(k) + "</strong><span" + (x.d === x.n ? ' class="pill ok"' : ' class="muted"') + ">" + x.d + " / " + x.n + '</span></div><div class="bar"><i style="width:' + ui.pct(x.d, x.n) + '%"></i></div></div>';
          }).join("") + '</div><p class="note">Tap a ' + esc((c.setLabel || "set").toLowerCase()) + " to show only its entries.</p>");
      },
      pickSet: function (el) {
        var st = cs(el.getAttribute("data-col"));
        st.set = el.getAttribute("data-set"); st.page = 1;
        ui.closeSheet(); ui.render({ keepScroll: true });
      },
      guideNotes: function (el) {
        var c = col(el.getAttribute("data-col"));
        ui.openSheet('<div class="eyebrow">Guide notes</div><h2>' + esc(c.name) + '</h2><p style="white-space:pre-wrap">' + esc(c.guideNotes || "No guide notes for this collection.") + "</p>" +
          ((c.sources || []).length ? '<p class="note">Sources: ' + esc(c.sources.map(sourceName).filter(Boolean).join("; ")) + "</p>" : "") +
          (store.packInfo ? '<p class="note">Data pack: ' + esc(store.packInfo.name) + "</p>" : ""));
      }
    },
    input: {
      colSearch: function (el) { var st = cs(el.getAttribute("data-col")); st.q = el.value; st.page = 1; ui.refreshResults(); },
      colSet: function (el) { var st = cs(el.getAttribute("data-col")); st.set = el.value; st.page = 1; ui.refreshResults(); },
      colStatus: function (el) { var st = cs(el.getAttribute("data-col")); st.status = el.value; st.page = 1; ui.refreshResults(); },
      colSort: function (el) { var st = cs(el.getAttribute("data-col")); st.sort = el.value; st.page = 1; ui.refreshResults(); },
      colAll: function (el) { var st = cs(el.getAttribute("data-col")); st.all = el.checked; st.page = 1; ui.refreshResults(); }
    }
  };

  /* ---------------- Next trip & starred ---------------- */
  LVF.views.starred = {
    head: function () { return { title: "Next trip & starred", sub: "Everything you starred, grouped by area so you can sweep one region at a time." }; },
    render: function () { return '<div id="results">' + this.results() + "</div>"; },
    results: function () {
      var p = store.prog(), idx = store.data.itemIndex;
      var items = Object.keys(p.star).map(function (id) { return idx[id]; }).filter(Boolean);
      var orphan = Object.keys(p.star).length - items.length;
      if (!items.length) {
        return '<div class="empty"><h3>Nothing starred yet</h3><p>Tap ☆ on any target in a collection to add it to your next trip.</p>' +
          '<a class="btn" href="#/col/cards">Browse collections</a></div>' +
          (orphan ? '<p class="note">' + orphan + " starred entries belong to a data pack that is not loaded.</p>" : "");
      }
      var todo = items.filter(function (it) { return !p.done[it.id]; });
      var groups = {};
      items.forEach(function (it) { var k = it.area || "Unknown area"; (groups[k] = groups[k] || []).push(it); });
      var keys = Object.keys(groups).sort(function (a, b) {
        var ta = groups[a].filter(function (it) { return !p.done[it.id]; }).length, tb = groups[b].filter(function (it) { return !p.done[it.id]; }).length;
        return tb - ta || a.localeCompare(b);
      });
      return '<div class="row spread" style="margin-bottom:8px"><span class="muted">' + todo.length + " to do · " + (items.length - todo.length) + " done</span>" +
        '<div class="row"><button class="btn small" data-act="starToPlanner">Add to session planner</button>' +
        '<button class="btn small ghost" data-act="clearDoneStars">Unstar done</button></div></div>' +
        keys.map(function (k) {
          return '<div class="section-title">' + esc(k) + " · " + groups[k].length + '</div><div class="items">' +
            groups[k].sort(function (a, b) { return (p.done[a.id] ? 1 : 0) - (p.done[b.id] ? 1 : 0); }).map(function (it) { return itemRow(it, { showCol: true }); }).join("") + "</div>";
        }).join("") +
        (orphan ? '<p class="note">' + orphan + " starred entries belong to a data pack that is not loaded.</p>" : "");
    },
    act: {
      clearDoneStars: function () {
        var p = store.prog(); var c = 0;
        Object.keys(p.star).forEach(function (id) { if (p.done[id]) { delete p.star[id]; c++; } });
        store.save(); ui.toast(c + " unstarred"); ui.refreshResults();
      },
      starToPlanner: function () {
        var added = LVF.shared.addStarredToPlanner();
        ui.toast(added ? added + " added to the planner" : "Already in the planner");
      }
    }
  };

  /* ---------------- Offline map ---------------- */
  var mapUI = { filter: "all", hideDone: false, addMode: false, view: null };
  function pinItems() {
    var p = store.prog(), ch = store.profile().chapter, out = [];
    store.data.collections.forEach(function (c) {
      if (mapUI.filter !== "all" && mapUI.filter !== "star" && mapUI.filter !== c.id) return;
      if (mapUI.filter === "all" && c.group === "reference") return; // the atlas has its own filter
      c.items.forEach(function (it) {
        if (it.x == null || it.y == null || isNaN(it.x) || isNaN(it.y)) return;
        if (it.chapter && it.chapter > ch) return;
        if (mapUI.filter === "star" && !p.star[it.id]) return;
        if (mapUI.hideDone && p.done[it.id]) return;
        out.push(it);
      });
    });
    return out;
  }
  /* The built-in outline of Leonida: every place on the community map drawn as a faint dot,
     with region names on top. It needs no picture, so it works offline everywhere. */
  var baseMapCache = null;
  function baseMapSvg() {
    if (baseMapCache) return baseMapCache;
    var m = store.data.map, d = "";
    store.data.collections.forEach(function (c) {
      if (c.group !== "reference") return;
      c.items.forEach(function (it) { if (it.x != null) d += "M" + it.x + " " + it.y + "h0"; });
    });
    // Names are HTML, not SVG text, so they keep their size while the map zooms (like the pins).
    // The first few are Leonida's main regions; the rest appear as you zoom in.
    var labels = ((m && m.labels) || []).map(function (l, i) {
      if (l.level !== 0 && l.level !== 1) return "";
      var cls = i < 6 ? "main" : l.level === 0 ? "big" : "small";
      return '<span class="map-label ' + cls + '" style="left:' + l.x + "%;top:" + l.y + '%"><b>' + esc(l.name) + "</b></span>";
    }).join("");
    baseMapCache = '<svg class="base-map" viewBox="0 0 100 100" aria-hidden="true"><path d="' + d + '"/></svg>' + labels;
    return baseMapCache;
  }

  function pinsHtml(focusId) {
    var p = store.prog(), html = "";
    if (mapUI.filter !== "mine") {
      var list = pinItems(), small = list.length > 120;
      var f = focusId && store.data.itemIndex[focusId];
      if (f && f.x != null && list.indexOf(f) < 0) list.push(f); // the entry you came to see is always shown
      list.forEach(function (it) {
        var cls = (p.done[it.id] ? " done" : p.star[it.id] ? " star" : "") + (small && it.id !== focusId ? " dot" : "");
        html += '<button class="pin' + cls + (it.id === focusId ? " focus" : "") + '" style="left:' + it.x + "%;top:" + it.y + '%" data-act="openItem" data-id="' + esc(it.id) + '" title="' + esc(it.name) + '"><i></i></button>';
      });
    }
    p.pins.forEach(function (pin) {
      html += '<button class="pin user" style="left:' + pin.x + "%;top:" + pin.y + '%" data-act="openPin" data-id="' + esc(pin.id) + '" title="' + esc(pin.label) + '"><i></i></button>';
    });
    return html;
  }

  function setupPanZoom(wrap, layer, focus) {
    var v = { s: 1, x: 0, y: 0 };
    var pointers = {}, start = null, moved = false, pinch = null;
    function apply() {
      layer.style.transform = "translate(" + v.x + "px," + v.y + "px) scale(" + v.s + ")";
      layer.style.setProperty("--inv", String(1 / v.s));
      wrap.classList.toggle("zoomed", v.s >= (v.fit || 1) * 1.8); // more place names as you zoom in
      wrap.classList.toggle("zoomed2", v.s >= (v.fit || 1) * 4);
    }
    function fit() {
      var w = wrap.clientWidth;
      layer.style.width = w + "px";
      var img = layer.querySelector("img");
      var ratio = img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1;
      layer.style.height = w * ratio + "px";
      v.s = Math.min(1, wrap.clientHeight / (w * ratio)) || 1;
      v.fit = v.s;
      v.x = (w - w * v.s) / 2; v.y = (wrap.clientHeight - w * ratio * v.s) / 2;
      apply();
    }
    function zoomAt(f, cx, cy) {
      var ns = Math.max(0.3, Math.min(12, v.s * f));
      v.x = cx - (cx - v.x) * (ns / v.s); v.y = cy - (cy - v.y) * (ns / v.s); v.s = ns; apply();
    }
    function center(x, y, s) {
      v.s = s; v.x = wrap.clientWidth / 2 - (x / 100) * layer.offsetWidth * s; v.y = wrap.clientHeight / 2 - (y / 100) * layer.offsetHeight * s; apply();
    }
    function local(e) { var r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    wrap.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".pin") || e.target.closest(".map-tools")) return;
      wrap.setPointerCapture(e.pointerId);
      pointers[e.pointerId] = local(e);
      var ids = Object.keys(pointers);
      if (ids.length === 1) { start = { p: local(e), x: v.x, y: v.y }; moved = false; wrap.classList.add("dragging"); }
      if (ids.length === 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: v.s }; moved = true;
      }
    });
    wrap.addEventListener("pointermove", function (e) {
      if (!pointers[e.pointerId]) return;
      pointers[e.pointerId] = local(e);
      var ids = Object.keys(pointers);
      if (ids.length === 2 && pinch) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt((pinch.s * d / pinch.d) / v.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (start) {
        var p = local(e), dx = p.x - start.p.x, dy = p.y - start.p.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
        v.x = start.x + dx; v.y = start.y + dy; apply();
      }
    });
    function end(e) {
      if (!pointers[e.pointerId]) return;
      var p = local(e);
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) pinch = null;
      if (!Object.keys(pointers).length) {
        wrap.classList.remove("dragging");
        if (start && !moved && mapUI.addMode) {
          var x = ((p.x - v.x) / v.s) / layer.offsetWidth * 100, y = ((p.y - v.y) / v.s) / layer.offsetHeight * 100;
          if (x >= 0 && x <= 100 && y >= 0 && y <= 100) addPin(x, y);
        }
        start = null;
      }
    }
    wrap.addEventListener("pointerup", end);
    wrap.addEventListener("pointercancel", end);
    wrap.addEventListener("wheel", function (e) { e.preventDefault(); var p = local(e); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y); }, { passive: false });
    mapUI.zoom = function (f) { zoomAt(f, wrap.clientWidth / 2, wrap.clientHeight / 2); };
    mapUI.fit = fit;
    fit();
    if (focus) { center(focus.x, focus.y, Math.max(2, v.s * 3)); wrap.scrollIntoView({ block: "center" }); }
  }
  function addPin(x, y) {
    ui.ask("Name this pin", "").then(function (label) {
      if (label === null) return;
      store.prog().pins.push({ id: store.uid("pin"), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, label: label.trim() || "My pin" });
      store.save();
      var el = document.getElementById("pins");
      if (el) el.innerHTML = pinsHtml();
      ui.toast("Pin added");
    });
  }

  LVF.views.map = {
    head: function () { return { title: "Offline map", sub: "Where things are in Leonida, with your own pins. Works offline." }; },
    render: function () {
      var cols = store.data.collections;
      var positioned = 0, total = 0;
      cols.forEach(function (c) { c.items.forEach(function (it) { total++; if (it.x != null && it.y != null) positioned++; }); });
      return '<div class="grid2">' +
        '<label class="field"><span class="label">Show</span><select class="input" data-in="mapFilter">' +
        [["all", "All collectibles with a position"], ["star", "Starred only"], ["mine", "My pins only"]].concat(cols.filter(function (c) {
          return c.items.some(function (it) { return it.x != null; });
        }).map(function (c) { return [c.id, c.name]; })).map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (o[0] === mapUI.filter ? " selected" : "") + ">" + esc(o[1]) + "</option>";
        }).join("") + "</select></label>" +
        '<div class="field"><span class="label">Options</span><label class="inline-check" style="padding:12px 0"><input type="checkbox" class="check sm" data-in="mapHideDone"' + (mapUI.hideDone ? " checked" : "") + "> Hide done</label></div></div>" +
        '<div class="map-wrap" id="mapWrap" style="margin-top:12px">' +
        '<div class="map-tools"><button class="btn" data-act="mapZoom" data-f="1.4" aria-label="Zoom in">+</button><button class="btn" data-act="mapZoom" data-f="0.7" aria-label="Zoom out">−</button><button class="btn" data-act="mapFit" aria-label="Fit map">⤢</button></div>' +
        '<div class="map-layer" id="mapLayer"><div class="map-fallback" id="mapImg"></div><div id="pins" style="position:absolute;inset:0">' + "</div></div></div>" +
        '<div class="legend"><span><i style="background:var(--pink)"></i>To do</span><span><i style="background:var(--gold)"></i>Starred</span><span><i style="background:var(--ok)"></i>Done</span><span><i style="background:var(--lav)"></i>My pins</span></div>' +
        '<div class="row" style="margin-top:14px"><button class="btn' + (mapUI.addMode ? " primary" : "") + '" data-act="mapAddMode">' + (mapUI.addMode ? "Tap the map to drop a pin… (tap to stop)" : "＋ Add my own pin") + "</button>" +
        '<button class="btn" data-act="mapLoad">Load map image</button><button class="btn ghost" data-act="mapClear">Remove image</button></div>' +
        '<p class="note">' + positioned.toLocaleString() + " of " + total.toLocaleString() + " entries have a map position, from the community GTA VI Landmarks map. " +
        "The outline is drawn from those places, so it isn't the game's map: use it with the \"near…\" directions on each entry. " +
        "A map picture you load yourself only lines up if it covers exactly the same area.</p>";
    },
    refresh: function () { var pins = document.getElementById("pins"); if (pins) pins.innerHTML = pinsHtml(); },
    after: function (root, params) {
      var focusId = params[0] ? params[0] : null;
      var focus = focusId && store.data.itemIndex[focusId];
      var layer = root.querySelector("#mapLayer"), wrap = root.querySelector("#mapWrap");
      root.querySelector("#pins").innerHTML = pinsHtml(focusId);
      store.kv.get("mapImage").then(function (src) {
        if (src) {
          var img = new Image();
          img.alt = "Map";
          img.onload = function () {
            var holder = layer.querySelector("#mapImg");
            if (!holder) return;
            holder.replaceWith(img);
            img.id = "mapImg";
            img.style.width = "100%"; img.style.height = "100%";
            setupPanZoom(wrap, layer, focus);
          };
          img.onerror = function () { setupPanZoom(wrap, layer, focus); };
          img.src = src;
        } else {
          var holder = layer.querySelector("#mapImg");
          holder.style.width = "100%"; holder.style.height = "100%";
          holder.className = "map-fallback built-in";
          holder.innerHTML = baseMapSvg();
          setupPanZoom(wrap, layer, focus);
        }
      });
    },
    act: {
      mapZoom: function (el) { if (mapUI.zoom) mapUI.zoom(Number(el.getAttribute("data-f"))); },
      mapFit: function () { if (mapUI.fit) mapUI.fit(); },
      mapAddMode: function () { mapUI.addMode = !mapUI.addMode; ui.render({ keepScroll: true }); },
      mapLoad: function () {
        ui.pickFile("image/*", true).then(function (r) {
          return store.kv.set("mapImage", r.result).then(function () { ui.toast("Map image saved on this device"); ui.render({ keepScroll: true }); });
        }).catch(function (e) { if (e && e.message !== "No file chosen") ui.toast("Could not load image: " + e.message); });
      },
      mapClear: function () {
        if (!window.confirm("Remove the map image from this device? Your pins are kept.")) return;
        store.kv.del("mapImage").then(function () { ui.render({ keepScroll: true }); });
      },
      openPin: function (el) {
        var id = el.getAttribute("data-id");
        var pin = store.prog().pins.filter(function (x) { return x.id === id; })[0];
        if (!pin) return;
        ui.openSheet('<div class="eyebrow">My pin</div><h2>' + esc(pin.label) + "</h2>" +
          '<label class="field"><span class="label">Name</span><input class="input" data-in="pinLabel" data-id="' + esc(id) + '" value="' + esc(pin.label) + '"></label>' +
          '<label class="field"><span class="label">Notes</span><textarea class="input" data-in="pinNote" data-id="' + esc(id) + '">' + esc(pin.note || "") + "</textarea></label>" +
          '<p class="note">Position ' + pin.x + ", " + pin.y + '</p><button class="btn danger" data-act="pinDelete" data-id="' + esc(id) + '">Delete pin</button>',
          function () { var pins = document.getElementById("pins"); if (pins) pins.innerHTML = pinsHtml(); });
      },
      pinDelete: function (el) {
        var id = el.getAttribute("data-id"), p = store.prog();
        p.pins = p.pins.filter(function (x) { return x.id !== id; }); store.forget(id);
        store.save(); ui.closeSheet();
      }
    },
    input: {
      mapFilter: function (el) { mapUI.filter = el.value; document.getElementById("pins").innerHTML = pinsHtml(); },
      mapHideDone: function (el) { mapUI.hideDone = el.checked; document.getElementById("pins").innerHTML = pinsHtml(); },
      pinLabel: function (el) { var pin = store.prog().pins.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0]; if (pin) { pin.label = el.value; store.save(); } },
      pinNote: function (el) { var pin = store.prog().pins.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0]; if (pin) { pin.note = el.value; store.save(); } }
    }
  };
})();
