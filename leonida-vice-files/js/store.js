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
    del: function (k) { return idb("readwrite", function (s) { return s.delete(k); }); }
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
          sources: window.LVF_GTA6.sources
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
  function setDone(id, on) { if (on) prog().done[id] = Date.now(); else delete prog().done[id]; save(); }
  function isStar(id) { return !!prog().star[id]; }
  function setStar(id, on) { if (on) prog().star[id] = Date.now(); else delete prog().star[id]; save(); }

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
    return { kind: BACKUP_KIND, version: 1, exportedAt: new Date().toISOString(), state: state };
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
    exportBackup: exportBackup, importBackup: importBackup, resetProfile: resetProfile,
    addProfile: addProfile, deleteProfile: deleteProfile,
    BACKUP_KIND: BACKUP_KIND
  };
})();
