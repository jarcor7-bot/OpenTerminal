/*
 * Persistence for Leonida Vice Files.
 *  - Progress, notes, settings and playthrough profiles: localStorage (small, synchronous).
 *  - Imported data pack and the offline map image: IndexedDB (can be several MB).
 * Nothing here talks to the network.
 */
(function () {
  "use strict";
  var LS_KEY = "lvf.state.v1";
  var BACKUP_KIND = "leonida-vice-files-backup";

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function blankProgress() {
    return {
      done: {}, star: {}, notes: {},
      /* When something was un-ticked, un-starred, edited or deleted. Used to merge progress
         from another device so the newest change wins (see mergeBackup). */
      cleared: {}, unstarred: {}, noteAt: {}, removed: {},
      charNotes: {}, challenges: {},
      dashboard: [], dashVals: {}, garage: [], journal: [], profiles: [],
      planner: { title: "", budget: 120, items: [] },
      pins: [], toolkit: "", seen: {}
    };
  }
  function newProfile(name) {
    return { id: uid("p"), name: name || "My playthrough", platform: "", started: today(), chapter: 1, created: Date.now(), progress: blankProgress() };
  }
  function defaultState() {
    var p = newProfile("My playthrough");
    var s = { v: 1, active: p.id, profiles: {}, settings: { text: "m", motion: "full", compact: "0", pageSize: 35 }, savedAt: null };
    s.profiles[p.id] = p;
    return s;
  }
  function normalise(s) {
    var d = defaultState();
    if (!s || typeof s !== "object" || !s.profiles || !Object.keys(s.profiles).length) return d;
    s.settings = Object.assign(d.settings, s.settings || {});
    Object.keys(s.profiles).forEach(function (id) {
      var p = s.profiles[id];
      p.id = id;
      p.progress = Object.assign(blankProgress(), p.progress || {});
      if (!p.chapter) p.chapter = 1;
    });
    if (!s.profiles[s.active]) s.active = Object.keys(s.profiles)[0];
    return s;
  }
  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) return normalise(JSON.parse(raw));
    } catch (e) { console.warn("LVF: could not read saved state", e); }
    return defaultState();
  }

  var state = load();
  var timer = null;
  var listeners = [];
  var lastError = null;

  function write() {
    state.savedAt = Date.now();
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); lastError = null; }
    catch (e) { lastError = e; console.error("LVF: save failed", e); }
    listeners.forEach(function (fn) { fn(); });
  }
  function save(immediate) {
    clearTimeout(timer);
    if (immediate) write(); else timer = setTimeout(write, 250);
  }
  window.addEventListener("pagehide", function () { if (timer) { clearTimeout(timer); write(); } });

  /* ---------------- IndexedDB key/value ---------------- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("IndexedDB unavailable")); return; }
      var req = indexedDB.open("lvf", 1);
      req.onupgradeneeded = function () { req.result.createObjectStore("kv"); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbp;
  }
  function idb(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction("kv", mode);
        var req = fn(tx.objectStore("kv"));
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    });
  }
  var kv = {
    get: function (k) { return idb("readonly", function (s) { return s.get(k); }).catch(function () { return undefined; }); },
    set: function (k, v) { return idb("readwrite", function (s) { return s.put(v, k); }); },
    del: function (k) { return idb("readwrite", function (s) { return s.delete(k); }); },
    keys: function () { return idb("readonly", function (s) { return s.getAllKeys(); }).then(function (k) { return k || []; }).catch(function () { return []; }); }
  };

  /* ---------------- My screenshots ----------------
     Pictures the player attaches to an item, a character ("char:<id>") or a place ("lore:<id>").
     Stored on this device only, in IndexedDB as "photo:<subject>:<timestamp>" -> Blob. */
  var photoIndex = {};
  function photoSubject(key) { return key.slice(6, key.lastIndexOf(":")); }
  var photos = {
    load: function () {
      return kv.keys().then(function (keys) {
        photoIndex = {};
        keys.filter(function (k) { return typeof k === "string" && k.indexOf("photo:") === 0; }).sort().forEach(function (k) {
          var s = photoSubject(k); (photoIndex[s] = photoIndex[s] || []).push(k);
        });
      });
    },
    list: function (subject) { return (photoIndex[subject] || []).slice(); },
    all: function () {
      var out = [];
      Object.keys(photoIndex).forEach(function (s) { photoIndex[s].forEach(function (k) { out.push({ key: k, subject: s, at: Number(k.slice(k.lastIndexOf(":") + 1)) || 0 }); }); });
      return out.sort(function (a, b) { return b.at - a.at; });
    },
    count: function () { var n = 0; Object.keys(photoIndex).forEach(function (s) { n += photoIndex[s].length; }); return n; },
    get: function (key) { return kv.get(key); },
    add: function (subject, blob) {
      var key = "photo:" + subject + ":" + Date.now();
      return kv.set(key, blob).then(function () { (photoIndex[subject] = photoIndex[subject] || []).push(key); return key; });
    },
    del: function (key) {
      return kv.del(key).then(function () {
        var s = photoSubject(key);
        photoIndex[s] = (photoIndex[s] || []).filter(function (k) { return k !== key; });
        if (!photoIndex[s].length) delete photoIndex[s];
      });
    }
  };

  /* ---------------- Data (built-in + pack) ---------------- */
  var data = null;
  var packInfo = null;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function mergeById(baseArr, packArr, mergeFn) {
    if (!Array.isArray(packArr)) return baseArr;
    var index = {};
    baseArr.forEach(function (x, i) { index[x.id] = i; });
    packArr.forEach(function (x) {
      if (!x || x.id == null) return;
      x.id = String(x.id);
      if (index[x.id] != null) baseArr[index[x.id]] = mergeFn ? mergeFn(baseArr[index[x.id]], x) : Object.assign(baseArr[index[x.id]], x);
      else { index[x.id] = baseArr.length; baseArr.push(x); }
    });
    return baseArr;
  }
  function mergeData(base, pack) {
    var out = clone(base);
    out.sources = out.sources || [];
    if (!pack) return out;
    out.meta = Object.assign(out.meta, pack.meta || {});
    mergeById(out.collections, pack.collections, function (a, b) {
      var items = Array.isArray(b.items) ? b.items : a.items;
      var merged = Object.assign(a, b);
      merged.items = items;
      return merged;
    });
    mergeById(out.loreSections, pack.loreSections);
    mergeById(out.characters, pack.characters);
    mergeById(out.lore, pack.lore);
    mergeById(out.profiles, pack.profiles);
    mergeById(out.campaigns, pack.campaigns);
    mergeById(out.guide, pack.guide);
    mergeById(out.dashboard, pack.dashboard);
    return out;
  }
  function prepare(d) {
    d.collections.forEach(function (c) {
      c.items = (c.items || []).filter(Boolean).map(function (it, i) {
        it.id = String(it.id != null ? it.id : c.id + "-" + (i + 1));
        it._order = i;
        it._col = c.id;
        if (it.chapter != null) it.chapter = Number(it.chapter) || 1;
        if (it.x != null) it.x = Number(it.x);
        if (it.y != null) it.y = Number(it.y);
        return it;
      });
    });
    d.itemIndex = {};
    d.collections.forEach(function (c) { c.items.forEach(function (it) { d.itemIndex[it.id] = it; }); });
    d.challengeIndex = {};
    d.campaigns.forEach(function (cp) {
      (cp.challenges || []).forEach(function (ch) { ch._campaign = cp.id; d.challengeIndex[ch.id] = ch; });
    });
    return d;
  }
  function validatePack(p) {
    if (!p || typeof p !== "object" || Array.isArray(p)) throw new Error("This file is not a data pack (expected a JSON object).");
    var known = ["collections", "characters", "lore", "profiles", "campaigns", "guide", "dashboard", "loreSections"];
    if (!known.some(function (k) { return Array.isArray(p[k]); })) {
      throw new Error("No recognised sections. A data pack needs at least one of: " + known.join(", ") + ".");
    }
    var count = 0;
    (p.collections || []).forEach(function (c) {
      if (!c || !c.id) throw new Error("Every collection needs an id.");
      (c.items || []).forEach(function (it) {
        if (!it || !it.name) throw new Error("Collection '" + c.id + "' has an item without a name.");
        count++;
      });
    });
    return count;
  }

  function loadData() {
    return kv.get("pack").then(function (pack) {
      packInfo = pack ? { name: (pack.meta && pack.meta.name) || "Imported data pack", importedAt: pack._importedAt || null } : null;
      var base = window.LVF_DATA;
      if (window.LVF_GTA6) {
        base = Object.assign({}, base, {
          collections: window.LVF_GTA6.collections,
          dashboard: window.LVF_GTA6.dashboard,
          sources: window.LVF_GTA6.sources,
          map: window.LVF_GTA6.map
        });
      }
      data = prepare(mergeData(base, pack));
      return data;
    });
  }
  function importPack(obj) {
    var count = validatePack(obj);
    obj._importedAt = Date.now();
    return kv.set("pack", obj).then(loadData).then(function () { return count; });
  }
  function removePack() { return kv.del("pack").then(loadData); }

  /* ---------------- Accessors ---------------- */
  function profile() { return state.profiles[state.active]; }
  function prog() { return profile().progress; }

  function isDone(id) { return !!prog().done[id]; }
  function setDone(id, on) {
    var p = prog();
    if (on) { p.done[id] = Date.now(); delete p.cleared[id]; } else { delete p.done[id]; p.cleared[id] = Date.now(); }
    save();
  }
  function isStar(id) { return !!prog().star[id]; }
  function setStar(id, on) {
    var p = prog();
    if (on) { p.star[id] = Date.now(); delete p.unstarred[id]; } else { delete p.star[id]; p.unstarred[id] = Date.now(); }
    save();
  }
  /* Item notes ("notes") and bio/profile notes ("charNotes"), stamped so merges keep the newest. */
  function setNote(map, id, value) {
    var p = prog();
    if (value && value.trim()) p[map][id] = value; else delete p[map][id];
    p.noteAt[map + ":" + id] = Date.now();
    save();
  }
  /* Call when deleting a journal entry, garage car, pin, checklist row or challenge record. */
  function forget(id) { prog().removed[id] = Date.now(); }

  function colStats(c) {
    var p = prog(), done = 0;
    c.items.forEach(function (it) { if (p.done[it.id]) done++; });
    return { done: done, total: c.items.length };
  }

  /* ---------------- Completion dashboard ---------------- */
  function colById(id) { return data.collections.filter(function (c) { return c.id === id; })[0]; }
  function autoValue(row) {
    var a = row.auto, p = prog();
    if (!a) return null;
    if (a.completeSets) {
      var c = colById(a.completeSets); if (!c) return 0;
      var sets = {};
      c.items.forEach(function (it) { var k = it.set || ""; sets[k] = sets[k] || { n: 0, d: 0 }; sets[k].n++; if (p.done[it.id]) sets[k].d++; });
      return Object.keys(sets).filter(function (k) { return sets[k].n && sets[k].d === sets[k].n; }).length;
    }
    var col = colById(a.col); if (!col) return 0;
    var sets = a.sets || (a.set ? [a.set] : null);
    return col.items.filter(function (it) {
      return (!sets || sets.indexOf(it.set) >= 0) && (!a.tag || (it.tags || []).indexOf(a.tag) >= 0) && p.done[it.id];
    }).length;
  }
  /* Built-in checklist rows (from the data) followed by rows the player added. */
  function dashRows() {
    var p = prog();
    var builtIn = (data.dashboard || []).map(function (r) {
      var v = autoValue(r);
      return { id: r.id, name: r.name, max: r.max, auto: !!r.auto, builtIn: true,
        value: v != null ? v : Number(p.dashVals[r.id] || 0) };
    });
    return builtIn.concat(p.dashboard.map(function (r) { return Object.assign({ builtIn: false }, r); }));
  }

  /* ---------------- Backup ---------------- */
  function exportBackup() {
    state.lastExport = Date.now();
    save();
    return { kind: BACKUP_KIND, version: 1, exportedAt: new Date().toISOString(), device: deviceName(), state: state };
  }
  function deviceName() {
    var ua = navigator.userAgent;
    return /iPhone/.test(ua) ? "iPhone" : /iPad|Macintosh.*Mobile/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" :
      /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows PC" : "another device";
  }

  /* ---------------- Merge progress from another device ----------------
     Ticks and stars: whichever of "set" or "cleared" happened last wins.
     Notes: the newest edit wins. Lists (journal, garage, pins, checklist rows, custom
     profiles): joined by id, minus anything deleted on either device; this device's copy
     wins when both edited the same entry. Typed checklist values: the higher one. */
  function mergeStamped(onA, offA, onB, offB) {
    var on = {}, off = {};
    var keys = {};
    [onA, offA, onB, offB].forEach(function (m) { Object.keys(m || {}).forEach(function (k) { keys[k] = 1; }); });
    Object.keys(keys).forEach(function (k) {
      var set = Math.max(Number((onA || {})[k]) || 0, Number((onB || {})[k]) || 0);
      var clr = Math.max(Number((offA || {})[k]) || 0, Number((offB || {})[k]) || 0);
      if (set && set >= clr) on[k] = set; else if (clr) off[k] = clr;
    });
    return [on, off];
  }
  function mergeProgress(a, b) {
    var m = Object.assign(blankProgress(), a);
    var r = mergeStamped(a.done, a.cleared, b.done, b.cleared); m.done = r[0]; m.cleared = r[1];
    r = mergeStamped(a.star, a.unstarred, b.star, b.unstarred); m.star = r[0]; m.unstarred = r[1];
    ["notes", "charNotes"].forEach(function (map) {
      var out = {}, keys = Object.assign({}, b[map], a[map]);
      Object.keys(b.noteAt || {}).concat(Object.keys(a.noteAt || {})).forEach(function (k) { if (k.indexOf(map + ":") === 0) keys[k.slice(map.length + 1)] = 1; });
      Object.keys(keys).forEach(function (id) {
        var k = map + ":" + id, ta = Number((a.noteAt || {})[k]) || 0, tb = Number((b.noteAt || {})[k]) || 0;
        var v = tb > ta ? (b[map] || {})[id] : ((a[map] || {})[id] != null ? a[map][id] : (ta ? undefined : (b[map] || {})[id]));
        if (v) out[id] = v;
      });
      m[map] = out;
    });
    m.noteAt = Object.assign({}, b.noteAt, a.noteAt);
    Object.keys(b.noteAt || {}).forEach(function (k) { m.noteAt[k] = Math.max(Number(m.noteAt[k]) || 0, Number(b.noteAt[k]) || 0); });
    m.removed = Object.assign({}, b.removed, a.removed);
    ["journal", "garage", "pins", "dashboard", "profiles"].forEach(function (list) {
      var seen = {}, out = [];
      (a[list] || []).concat(b[list] || []).forEach(function (x) {
        if (!x || !x.id || seen[x.id] || m.removed[x.id]) return;
        seen[x.id] = 1; out.push(x);
      });
      m[list] = out;
    });
    m.journal.sort(function (x, y) { return (y.created || 0) - (x.created || 0); });
    m.challenges = Object.assign({}, b.challenges, a.challenges);
    Object.keys(m.challenges).forEach(function (id) { if (m.removed[id]) delete m.challenges[id]; });
    m.dashVals = Object.assign({}, b.dashVals);
    Object.keys(a.dashVals || {}).forEach(function (k) { m.dashVals[k] = Math.max(Number(a.dashVals[k]) || 0, Number(m.dashVals[k]) || 0); });
    m.seen = Object.assign({}, b.seen, a.seen);
    if (!m.toolkit) m.toolkit = b.toolkit || "";
    if (!(m.planner && m.planner.items && m.planner.items.length) && b.planner) m.planner = b.planner;
    return m;
  }
  /* Returns a summary: how many ticks arrived and which playthroughs were merged or added. */
  function mergeBackup(obj) {
    if (!obj || obj.kind !== BACKUP_KIND || !obj.state) throw new Error("This is not a Leonida Vice Files backup.");
    var inc = normalise(JSON.parse(JSON.stringify(obj.state)));
    var before = 0, after = 0, merged = [], added = [];
    Object.keys(state.profiles).forEach(function (id) { before += Object.keys(state.profiles[id].progress.done).length; });
    Object.keys(inc.profiles).forEach(function (id) {
      var p = inc.profiles[id];
      var local = state.profiles[id] || Object.keys(state.profiles).map(function (k) { return state.profiles[k]; })
        .filter(function (x) { return x.name.trim().toLowerCase() === p.name.trim().toLowerCase(); })[0];
      if (local) {
        local.progress = mergeProgress(local.progress, p.progress);
        local.chapter = Math.max(local.chapter || 1, p.chapter || 1);
        if (!local.platform && p.platform) local.platform = p.platform;
        merged.push(local.name);
      } else {
        state.profiles[id] = p; added.push(p.name);
      }
    });
    Object.keys(state.profiles).forEach(function (id) { after += Object.keys(state.profiles[id].progress.done).length; });
    state.lastMerge = { at: Date.now(), from: obj.device || "another device", exportedAt: obj.exportedAt };
    save(true);
    return { merged: merged, added: added, newTicks: Math.max(0, after - before), from: obj.device || "another device" };
  }
  function importBackup(obj) {
    if (!obj || obj.kind !== BACKUP_KIND || !obj.state) throw new Error("This is not a Leonida Vice Files backup.");
    state = normalise(obj.state);
    save(true);
  }
  function resetProfile() { profile().progress = blankProgress(); save(true); }
  function addProfile(name) {
    var p = newProfile(name);
    state.profiles[p.id] = p; state.active = p.id; save(true); return p;
  }
  function deleteProfile(id) {
    if (Object.keys(state.profiles).length < 2) return false;
    delete state.profiles[id];
    if (state.active === id) state.active = Object.keys(state.profiles)[0];
    save(true); return true;
  }

  window.LVF = window.LVF || {};
  window.LVF.store = {
    get state() { return state; },
    get data() { return data; },
    get packInfo() { return packInfo; },
    get lastError() { return lastError; },
    onSave: function (fn) { listeners.push(fn); },
    save: save, uid: uid, today: today, kv: kv,
    loadData: loadData, importPack: importPack, removePack: removePack, validatePack: validatePack,
    profile: profile, prog: prog, dashRows: dashRows,
    isDone: isDone, setDone: setDone, isStar: isStar, setStar: setStar, colStats: colStats,
    exportBackup: exportBackup, importBackup: importBackup, mergeBackup: mergeBackup, resetProfile: resetProfile,
    setNote: setNote, forget: forget, deviceName: deviceName, photos: photos,
    addProfile: addProfile, deleteProfile: deleteProfile,
    BACKUP_KIND: BACKUP_KIND
  };
})();
