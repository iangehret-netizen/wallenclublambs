// v90 (Dec 9, 2026) · v92 phone fixes
// Loaded after additions.js, before bundle.js. Readable on purpose.
//
//   1. Field layout: Settings → Tabs, Columns & Layout gets one card per tab. Each card holds
//      groups (e.g. Roster → Exhibitors, Sheep Roster). Turn fields on/off, drag to reorder,
//      rename, reset. Synced (sheepwrld:fieldlayout). The phone ⚙ on a table edits the same thing.
//   2. Tap a lamb / exhibitor / record → centered pop-up. The full edit form only opens on Edit.
//      ‹ › arrows walk to the previous / next record. Weights pop-up draws the lamb's line chart.
//   3. Reorder: drag (☰) or ↑ ↓ for showmen (exhibitors), Sheep Roster and Herd Roster ewes.
//   4. Feed amounts: amount + unit picker on every feed line (1 1/2 lb, 8 oz, 2 guns…),
//      ¼ ½ ¾ chips, products remember their last unit. Feeds tab: By Exhibitor / By Lamb.
//   5. Season done: once a lamb's last show of the season has results, weigh-in alerts stop.
(function () {
  "use strict";
  var LS = "wcl:";
  var GOLD = "#1C3F99", LINE = "#3E64C8", INK = "#1B1B1B", CREAM = "#F1EFEA", SOFT = "#6B6457";
  var FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif";

  // ------------------------------------------------------------------ small helpers
  function lsGet(k) { try { var v = localStorage.getItem(LS + k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function save(k, v) {
    var s = JSON.stringify(v);
    try { localStorage.setItem(LS + k, s); } catch (e) {}
    try { if (window.storage && window.storage.set) window.storage.set(k, s); } catch (e) {}
  }
  function fsn(p) { return p && window.gscFeedShort ? window.gscFeedShort(p) : p; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function parseD(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function fmt(s) { var d = parseD(s); return d ? (d.getMonth() + 1) + "/" + d.getDate() + "/" + String(d.getFullYear()).slice(2) : (s || ""); }
  function fmtShort(s) { var d = parseD(s); return d ? (d.getMonth() + 1) + "/" + d.getDate() : (s || ""); }
  function daysBetween(a, b) { var x = parseD(a), y = parseD(b); return x && y ? Math.round((y - x) / 864e5) : null; }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
  function norm(s) { return String(s == null ? "" : s).trim().toLowerCase(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function isSM() { return !!window.__gscShowman; }
  function curYear() { return window.__gscYear || String(new Date().getFullYear()); }
  function yearData(y) { return (isSM() ? lsGet("__smbase:" + (y || curYear())) : null) || lsGet("sheepwrld:showbarn:" + (y || curYear())) || {}; }
  function sortedW(list) { return (list || []).filter(function (w) { return w && w.date && num(w.weight) != null; }).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }); }
  function latest(list) { return (list || []).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || (b.ts || 0) - (a.ts || 0); })[0] || null; }

  // ==================================================================================
  // 4. Feed amounts
  // ==================================================================================
  var UNITS = ["lb", "oz", "cup", "cc", "gun", "handful", "flake", "Plenty"];
  var DEF_UNIT = { Feed: "lb", Supplement: "oz", Drench: "cc", Hay: "handful", Other: "oz" };
  var FRAC = [[1 / 8, "1/8"], [1 / 4, "1/4"], [1 / 3, "1/3"], [3 / 8, "3/8"], [1 / 2, "1/2"], [5 / 8, "5/8"], [2 / 3, "2/3"], [3 / 4, "3/4"], [7 / 8, "7/8"]];
  // "1 1/2", "3/4", "1.5", "1½" → number (null if it can't be read)
  function parseQty(s) {
    s = String(s == null ? "" : s).trim().replace(/¼/g, " 1/4").replace(/½/g, " 1/2").replace(/¾/g, " 3/4").replace(/\s+/g, " ").trim();
    if (!s) return null;
    var m;
    if ((m = /^(\d+) (\d+)\/(\d+)$/.exec(s))) return +m[1] + (+m[3] ? +m[2] / +m[3] : 0);
    if ((m = /^(\d+)\/(\d+)$/.exec(s))) return +m[2] ? +m[1] / +m[2] : null;
    if ((m = /^\d*\.?\d+$/.exec(s))) return parseFloat(s);
    return null;
  }
  // number → "1 1/2" (nearest 1/8, or a short decimal when nothing fits)
  function fracStr(n) {
    if (n == null || isNaN(n)) return "";
    var w = Math.floor(n + 1e-9), r = n - w;
    if (r < 0.02) return String(w);
    if (r > 0.98) return String(w + 1);
    for (var i = 0; i < FRAC.length; i++) if (Math.abs(r - FRAC[i][0]) < 0.02) return (w ? w + " " : "") + FRAC[i][1];
    return String(Math.round(n * 100) / 100);
  }
  function cleanQty(s) { var n = parseQty(s); return n == null ? String(s || "").trim() : fracStr(n); }
  function unitLabel(u, n) {
    if (!u) return "";
    if (u === "Plenty") return "";
    if (u === "lb") return "lb";
    if (u === "oz" || u === "cc") return u;
    return n != null && Math.abs(n - 1) < 1e-9 ? u : (u === "handful" ? "handfuls" : u + "s");
  }
  // One feed line's amount as text. New lines use qty + unit; old lines use lbs/oz/amt.
  function feedAmt(l) {
    if (!l) return "";
    if (l.unit === "Plenty") return "Plenty";
    if (l.qty != null && String(l.qty).trim() !== "") {
      var n = parseQty(l.qty), q = n == null ? String(l.qty).trim() : fracStr(n);
      return (q + " " + unitLabel(l.unit || DEF_UNIT[l.type] || "", n)).trim();
    }
    if (l.type === "Feed") {
      var lb = num(l.lbs) || 0, oz = num(l.oz) || 0;
      if (!lb && !oz) return "";
      var t = lb + oz / 16;
      if (Math.abs(oz % 2) < 1e-9 || t * 8 === Math.round(t * 8)) return fracStr(t) + " lb";
      return (lb ? lb + " lb " : "") + oz + " oz";
    }
    if (l.amt == null || String(l.amt).trim() === "") return "";
    var a = num(l.amt);
    if (l.type === "Supplement") return fracStr(a) + " oz";
    if (l.type === "Drench") return fracStr(a) + " cc";
    if (l.type === "Hay") return fracStr(a) + " " + (a === 1 ? "handful" : "handfuls");
    return String(l.amt);
  }
  // Pounds of feed on a line (for weekly totals). null when the unit isn't a weight.
  function feedLbs(l) {
    if (!l) return null;
    if (l.qty != null && String(l.qty).trim() !== "") {
      var n = parseQty(l.qty); if (n == null) return null;
      if (l.unit === "lb") return n;
      if (l.unit === "oz") return n / 16;
      return null;
    }
    if (l.type === "Feed") return (num(l.lbs) || 0) + (num(l.oz) || 0) / 16;
    return null;
  }
  window.gscFeedAmt = feedAmt;
  window.gscFeedLbs = feedLbs;
  window.gscParseQty = parseQty;
  window.gscFracStr = fracStr;
  function unitMemory() { return lsGet("sheepwrld:feedunits") || {}; }
  function rememberUnit(product, unit) {
    if (!product || !unit) return;
    var m = unitMemory(); if (m[product] === unit) return; m[product] = unit; save("sheepwrld:feedunits", m);
  }
  function customUnits() { return lsGet("sheepwrld:feedunitlist") || []; }

  // ==================================================================================
  // 5. Season done (weigh-in alerts stop after a lamb's last show)
  // ==================================================================================
  function eventsOf(year) {
    if (isSM()) return ((lsGet("__smbase:" + year) || {}).events) || [];
    return ((lsGet("sheepwrld:events") || {})[year]) || [];
  }
  // Every show a lamb is in this year: {id, date, eventId, last}
  function lambShows(d, events, sid) {
    var evGoing = {}; events.forEach(function (ev) { evGoing[ev.id] = ev; });
    return (d.shows || []).filter(function (s) {
      if ((s.attendees || []).indexOf(sid) >= 0) return true;
      var ev = s.eventId && evGoing[s.eventId];
      return !!(ev && (ev.going || []).indexOf(sid) >= 0 && !(s.attendees && s.attendees.length));
    });
  }
  function hasResult(d, sid, show) {
    return (d.showResults || []).some(function (r) {
      return r.sheepId === sid && (r.showId === show.id || (!r.showId && r.showName === show.name)) && String(r.placing || r.showedAs || "").trim();
    });
  }
  // The season's last show for a year: the event or show marked "Last show of season",
  // otherwise the latest date on that year's calendar. Returns {date, showIds:[...]}
  function seasonFinal(year, d) {
    d = d || yearData(year);
    var events = eventsOf(year), shows = d.shows || [];
    var marked = null;
    events.forEach(function (ev) {
      if (!ev.lastShow) return;
      var ids = shows.filter(function (s) { return s.eventId === ev.id; }).map(function (s) { return s.id; });
      var dt = shows.filter(function (s) { return s.eventId === ev.id && s.date; }).map(function (s) { return s.date; }).sort().pop() || ev.weighDate || "";
      if (!marked || dt > marked.date) marked = { date: dt, showIds: ids };
    });
    shows.forEach(function (s) { if (s.lastShow && !s.eventId && (!marked || (s.date || "") > marked.date)) marked = { date: s.date || "", showIds: [s.id] }; });
    if (marked) return marked;
    var dated = shows.filter(function (s) { return s.date; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    if (!dated.length) return null;
    var last = dated[dated.length - 1];
    if (last.eventId) return { date: last.date, showIds: shows.filter(function (s) { return s.eventId === last.eventId; }).map(function (s) { return s.id; }) };
    return { date: last.date, showIds: dated.filter(function (s) { return s.date === last.date; }).map(function (s) { return s.id; }) };
  }
  // true when weigh-in reminders should stop for this lamb
  function seasonDone(year, sid, d) {
    try {
      d = d || yearData(year);
      var fin = seasonFinal(year, d); if (!fin) return false;
      var mine = lambShows(d, eventsOf(year), sid).sort(function (a, b) { return (a.date || "").localeCompare(b.date || ""); });
      if (!mine.length) return false;
      var lastMine = mine[mine.length - 1];
      var inFinal = mine.some(function (s) { return fin.showIds.indexOf(s.id) >= 0; });
      if (inFinal) {
        // done once any final show has results and nothing later is still waiting
        var finDone = mine.some(function (s) { return fin.showIds.indexOf(s.id) >= 0 && hasResult(d, sid, s); });
        if (!finDone) return false;
        return !mine.some(function (s) { return fin.showIds.indexOf(s.id) < 0 && (s.date || "") > fin.date && !hasResult(d, sid, s); });
      }
      // not going to the final show: after its own last show's results, once the final date passes
      if (!fin.date || today() <= fin.date) return false;
      return hasResult(d, sid, lastMine);
    } catch (e) { return false; }
  }
  window.gscSeasonDone = seasonDone;
  window.gscSeasonFinal = seasonFinal;

  // ==================================================================================
  // 1. Field layout
  // ==================================================================================
  var FL_KEY = "sheepwrld:fieldlayout";
  // Each group: id, section (sl/hd/of), tab, label, kind (table|card), fields [[id,label,on by default]]
  var REG = [
    { id: "sl.roster.ex", sec: "sl", tab: "roster", tabLabel: "Roster", label: "Exhibitors", kind: "card", fields: [["name", "Name", 1, 1], ["age", "Age", 1], ["county", "County", 1], ["lambs", "Lambs they show", 1], ["target", "Target Show", 0], ["numSheep", "# of Sheep", 0], ["osf", "OSF", 0], ["goals", "Goals", 1]] },
    { id: "sl.roster.sheep", sec: "sl", tab: "roster", tabLabel: "Roster", label: "Sheep Roster", kind: "table", colvis: "sheepwrld:colvis:roster", fields: [["name", "Name", 1, 1], ["sex", "Sex", 0], ["lEar", "L Ear", 0], ["rEar", "R Ear", 0], ["birthdate", "Birthdate", 0], ["breed", "Breed", 0], ["sire", "Sire", 0], ["dam", "Dam", 0], ["breeder", "Breeder", 0], ["price", "Price", 0], ["showman", "Showman", 1], ["county", "County", 0], ["notes", "Additional Notes", 0], ["days", "Days to Show", 1, 0, "DAYS TO SHOW"], ["inbarn", "In Barn", 1, 0, "IN BARN"]] },
    { id: "sl.weights", sec: "sl", tab: "weights", tabLabel: "Weights", label: "Lamb list", kind: "card", fields: [["name", "Name", 1, 1], ["showman", "Showman", 0], ["last", "Last weight", 1], ["adg", "ADG", 0], ["target", "Lbs to target", 0]] },
    { id: "sl.feeds", sec: "sl", tab: "feeds", tabLabel: "Feeds", label: "Lamb cards", kind: "card", fields: [["name", "Name", 1, 1], ["products", "Feed lines", 1], ["started", "Started date", 0], ["showman", "Showman", 0]] },
    { id: "sl.exercise", sec: "sl", tab: "exercise", tabLabel: "Exercise", label: "Lamb list", kind: "card", fields: [["name", "Name", 1, 1], ["program", "Program", 1], ["started", "Started date", 0], ["showman", "Showman", 0]] },
    { id: "sl.health", sec: "sl", tab: "health", tabLabel: "Health Records", label: "Lamb list", kind: "card", fields: [["name", "Name", 1, 1], ["lastTx", "Last treatment", 0], ["withdraw", "Withdrawal warning", 1], ["showman", "Showman", 0]] },
    { id: "sl.calendar", sec: "sl", tab: "calendar", tabLabel: "Show Calendar", label: "Show cards", kind: "card", fields: [["name", "Show name", 1, 1], ["date", "Date", 1], ["place", "City / State", 0], ["judge", "Judge", 1], ["going", "Sheep going", 1]] },
    { id: "sl.results", sec: "sl", tab: "results", tabLabel: "Show Results", label: "Result rows", kind: "card", fields: [["show", "Show", 1, 1], ["lamb", "Lamb", 1], ["showedAs", "Showed As", 1], ["placing", "Placing", 1], ["exhibitor", "Exhibitor", 0]] },
    { id: "sl.weekly", sec: "sl", tab: "weekly", tabLabel: "Weekly Report", label: "Sections", kind: "card", fields: [["totals", "Weights (group totals)", 1], ["attention", "Needs Attention", 1], ["feed", "Feed table", 1], ["exercise", "Exercise table", 1]] },
    { id: "hd.lambroster", sec: "hd", tab: "lambroster", tabLabel: "Lamb Roster", label: "Lamb rows", kind: "card", fields: [["tag", "Tag / Name", 1, 1], ["sex", "Sex", 1], ["breed", "Breed", 1], ["sire", "Sire", 1], ["dam", "Dam", 1], ["dob", "DOB", 0], ["scrapieTag", "Scrapie", 0], ["winnings", "Winnings", 0], ["soldTo", "Sold To", 0]] },
  ];
  var SEC_TABS = {
    sl: [["roster", "Roster"], ["weights", "Weights"], ["feeds", "Feeds"], ["exercise", "Exercise"], ["health", "Health Records"], ["calendar", "Show Calendar"], ["results", "Show Results"], ["weekly", "Weekly Report"]],
    hd: [["roster", "Roster"], ["bucks", "Bucks"], ["lambroster", "Lamb Roster"], ["sales", "Sales"], ["breeding", "Breeding Records"], ["lambing", "Lambing Records"], ["results", "Results"], ["hhealth", "Health"], ["soldewes", "Sold / Removed"], ["refsires", "Ref. Sires"]],
    of: [["roster", "Roster"], ["sales", "Sales"], ["ewes", "Ewes"], ["bucks", "Bucks"], ["results", "Results"]]
  };
  function flAll() { return lsGet(FL_KEY) || { g: {}, seen: {} }; }
  function flSave(v) { save(FL_KEY, v); flBump(); }
  var flSubs = [];
  function flBump() { flSubs.slice().forEach(function (f) { try { f(); } catch (e) {} }); scheduleTables(); }
  function regFor(id) { for (var i = 0; i < REG.length; i++) if (REG[i].id === id) return REG[i]; return null; }
  // fields of a group: static registry, or columns seen on a table in that tab
  function groupFields(g) {
    if (g.fields) return g.fields;
    var s = (flAll().seen || {})[g.id];
    return (s && s.cols || []).map(function (c) { return [c, titleCase(c), 1]; });
  }
  function titleCase(s) { s = String(s || ""); if (/^[A-Z0-9 .\/()&-]+$/.test(s) && s.length > 3) return s.charAt(0) + s.slice(1).toLowerCase().replace(/\b(sire|dam|lamb|ewe|tag|dob|ctt)\b/g, function (w) { return w === "dob" || w === "ctt" ? w.toUpperCase() : w; }); return s; }
  // Old colvis cards → starting point for the three herd/roster tables
  function colvisOld(g) { if (!g.colvis) return null; return lsGet(g.colvis); }
  // Resolved layout of a group: [{id,label,on,locked}] in display order
  function layout(gid) {
    var g = regFor(gid) || { id: gid, fields: null };
    var fields = groupFields(g), cfg = (flAll().g || {})[gid] || {}, cv = colvisOld(g);
    var byId = {}; fields.forEach(function (f) { byId[f[0]] = f; });
    var order = (cfg.order || []).filter(function (id) { return byId[id]; });
    fields.forEach(function (f) { if (order.indexOf(f[0]) < 0) order.push(f[0]); });
    var hide = cfg.hide, names = cfg.names || {}, ph = cfg.hide ? null : (regFor(gid) ? phoneSeed(g) : genericSeed(fields));
    // fixed columns (Days to Show, In Barn, Active) always sit at the end in their own place
    order = order.filter(function (id) { return !byId[id][4]; }).concat(order.filter(function (id) { return byId[id][4]; }));
    return order.map(function (id) {
      var f = byId[id], on;
      if (f[3]) on = true;
      else if (hide) on = hide.indexOf(id) < 0;
      else if (ph) on = ph.indexOf((f[4] || f[1]).toUpperCase()) >= 0 || ph.indexOf(String(f[1]).toUpperCase()) >= 0;
      else if (cv && Object.keys(cv).some(function (k) { return cv[k] === false; }) && cv[id] !== undefined) on = id === "ownedWith" ? cv[id] === true : cv[id] !== false;
      else on = !!f[2];
      return { id: id, label: names[id] || f[1], orig: f[1], on: on, locked: !!f[3], fixed: !!f[4] };
    });
  }
  // the phone ⚙ choices people already made become the starting point (one shared choice now)
  function phoneSeed(g) {
    if (!g || !g.fields) return null;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k.indexOf("wcl:phonecols:") !== 0) continue;
        var hs = k.slice(14).split("|"), first = hs[0];
        var mine = g.fields.map(function (f) { return (f[4] || f[1]).toUpperCase(); });
        if (mine.indexOf(first) !== 0 && !(g.id === "hd.lambing" && first === "TAG") && !(g.id === "hd.breeding" && first === "EWE")) continue;
        if (g.id === "sl.roster.sheep" || g.id === "hd.roster") continue; // those first columns are arrows, not data
        var v = JSON.parse(localStorage.getItem(k) || "null");
        if (v && v.length) return v.map(function (x) { return String(x).toUpperCase(); });
      }
    } catch (e) {}
    return null;
  }
  function genericSeed(fields) {
    try { var v = JSON.parse(localStorage.getItem("wcl:phonecols:" + fields.map(function (f) { return f[0]; }).join("|")) || "null"); return v && v.length ? v.map(function (x) { return String(x).toUpperCase(); }) : null; } catch (e) { return null; }
  }
  // column arrays the bundle draws its tables from → in layout order, renamed, only the ones turned on
  window.gscFLcols = function (gid, arr) {
    try {
      var lay = layout(gid), m = {};
      arr.forEach(function (c) { m[c[0]] = c; });
      var out = [];
      lay.forEach(function (f) { var c = m[f.id]; if (!c || !f.on) return; var cc = c.slice(); cc[1] = f.label; out.push(cc); });
      return out;
    } catch (e) { return arr; }
  };
  // fixed (non-array) columns: hidden or shown by header text
  window.gscFLfixed = function (gid, fid) { return isOn(gid, fid); };
  function shown(gid) { return layout(gid).filter(function (f) { return f.on; }); }
  function isOn(gid, fid) { var l = layout(gid); for (var i = 0; i < l.length; i++) if (l[i].id === fid) return l[i].on; return false; }
  function nameOf(gid, fid) { var l = layout(gid); for (var i = 0; i < l.length; i++) if (l[i].id === fid) return l[i].label; return fid; }
  function setGroup(gid, list) {
    var all = flAll(); all.g = all.g || {};
    var names = {}; list.forEach(function (f) { if (f.label && f.label !== f.orig) names[f.id] = f.label; });
    all.g[gid] = { order: list.map(function (f) { return f.id; }), hide: list.filter(function (f) { return !f.on; }).map(function (f) { return f.id; }), names: names };
    flSave(all);
    // keep the old column switches in step so the table draws the same columns
    var g = regFor(gid);
    if (g && g.colvis) {
      var cv = lsGet(g.colvis) || {}, ch = false;
      g.fields.forEach(function (f) { if (f[4] || f[3]) return; var on = list.filter(function (x) { return x.id === f[0]; })[0]; on = on ? on.on : true; if ((cv[f[0]] !== false) !== on) { cv[f[0]] = on; ch = true; } });
      if (ch) { save(g.colvis, cv); try { window.dispatchEvent(new CustomEvent("gx-colvis", { detail: g.colvis })); } catch (e) {} }
    }
  }
  function resetGroup(gid) {
    var all = flAll(); if (all.g) delete all.g[gid]; flSave(all);
    var g = regFor(gid);
    if (g && g.colvis) {
      var cv = {}; g.fields.forEach(function (f) { if (!f[4] && !f[3]) cv[f[0]] = !!f[2]; });
      save(g.colvis, cv); try { window.dispatchEvent(new CustomEvent("gx-colvis", { detail: g.colvis })); } catch (e) {}
    }
  }
  window.gscFL = { layout: layout, shown: shown, isOn: isOn, nameOf: nameOf };

  // ---- tables: hide / reorder / rename cells right in the page (works on every table) ----
  function curSec() { var t = window.__gscTab || ""; return t.split(":")[0]; }
  function curTab() { var t = window.__gscTab || ""; return t.split(":")[1] || ""; }
  function tableGroupId(table) {
    var hs = heads(table).filter(Boolean);
    if (!hs.length) return null;
    var sec = curSec(), tab = curTab();
    var map = { "sl:roster": "sl.roster.sheep", "hd:roster": "hd.roster", "hd:breeding": "hd.breeding", "hd:lambing": "hd.lambing" };
    var gid = map[sec + ":" + tab];
    if (gid && regFor(gid)) {
      // make sure it's that table (first column matches)
      var first = regFor(gid).fields.filter(function (f) { return true; });
      var labels = first.map(function (f) { return (f[4] || f[1]).toUpperCase(); });
      if (hs.some(function (h) { return labels.indexOf(h) >= 0; })) return gid;
    }
    if (!sec || !tab || tab === "years" || tab === "settings") return null;
    return sec + "." + tab + ".t." + hs[0].toLowerCase().replace(/[^a-z0-9]+/g, "");
  }
  function heads(t) { return [].map.call(t.querySelectorAll("thead th"), function (h) { return (h.getAttribute("data-h") || h.getAttribute("data-v90h") || (h.innerText || "").trim()).toUpperCase(); }); }
  function fieldIdFor(gid, head) {
    var g = regFor(gid);
    if (!g) return head;
    for (var i = 0; i < g.fields.length; i++) { var f = g.fields[i]; if ((f[4] || f[1]).toUpperCase() === head) return f[0]; }
    return null;
  }
  function applyTable(t) {
    if (t.closest("#gsc-v90-pop, [data-gsc-noview], .gx-v90-noapply")) return;
    var ths = [].slice.call(t.querySelectorAll("thead th"));
    if (!ths.length) return;
    ths.forEach(function (h) { if (!h.hasAttribute("data-v90h")) h.setAttribute("data-v90h", (h.innerText || "").trim().toUpperCase()); });
    var gid = tableGroupId(t); if (!gid) return;
    t.setAttribute("data-v90g", gid);
    var g = regFor(gid), lay = layout(gid), on = {}, lab = {}, pos = {};
    lay.forEach(function (f, i) { on[f.id] = f.on; lab[f.id] = f.label; pos[f.id] = i; });
    var rows = [].slice.call(t.querySelectorAll("tbody tr"));
    if (g) {
      // the app draws these columns itself in your order; only the fixed ones are switched here
      var hs = ths.map(function (h) { return (h.getAttribute("data-v90h") || "").toUpperCase(); });
      var fixed = hs.map(function (h) { var f = g.fields.filter(function (x) { return x[4] && x[4] === h; })[0]; return f ? f[0] : null; });
      ths.forEach(function (h, i) { var id = fixed[i]; h.classList.toggle("gx-v90-off", !!(id && on[id] === false)); if (id && lab[id] && lab[id] !== regLabel(g, id)) { h.setAttribute("data-v90rn", lab[id]); h.classList.add("gx-v90-rn"); } else if (id) { h.classList.remove("gx-v90-rn"); } });
      rows.forEach(function (tr) { var cells = tr.children; if (cells.length !== ths.length) return; for (var i = 0; i < cells.length; i++) { var id = fixed[i]; if (id) cells[i].classList.toggle("gx-v90-off", on[id] === false); } });
      return;
    }
    // any other table: remember its columns (so Settings can list them), then hide / rename / reorder
    var orig = t.__v90orig;
    var cur = ths.map(function (h) { return (h.getAttribute("data-v90h") || "").toUpperCase(); });
    if (!orig || orig.slice().sort().join("|") !== cur.slice().sort().join("|")) {
      orig = t.__v90orig = cur;
      ths.forEach(function (h, i) { h.__v90c = cur[i]; });
      rows.forEach(function (tr) { tr.__v90done = false; });
      var all = flAll(); all.seen = all.seen || {};
      var cols = cur.filter(Boolean), prev = all.seen[gid];
      if (!prev || prev.cols.join("|") !== cols.join("|")) { all.seen[gid] = { cols: cols, sec: curSec(), tab: curTab() }; try { localStorage.setItem(LS + FL_KEY, JSON.stringify(all)); } catch (e) {} }
      lay = layout(gid); on = {}; lab = {}; pos = {}; lay.forEach(function (f, i) { on[f.id] = f.on; lab[f.id] = f.label; pos[f.id] = i; });
    }
    ths.forEach(function (h) { if (h.__v90c == null) h.__v90c = (h.getAttribute("data-v90h") || "").toUpperCase(); });
    // cells of a row that hasn't been seen yet are still in the app's own (original) order
    rows.forEach(function (tr) {
      if (tr.__v90done) return;
      var cells = [].slice.call(tr.children);
      if (cells.length !== orig.length || cells.some(function (c) { return (c.colSpan || 1) > 1; })) return;
      cells.forEach(function (c, i) { c.__v90c = orig[i]; }); tr.__v90done = true;
    });
    function arrange(parent, cells) {
      // data columns sorted by your order; blank-header columns (buttons, arrows) keep their slots
      var slots = cells.map(function (c) { return c.__v90c && pos[c.__v90c] != null; });
      var data = cells.filter(function (c, i) { return slots[i]; }).sort(function (a, b) { return pos[a.__v90c] - pos[b.__v90c]; });
      var k = 0, want = cells.map(function (c, i) { return slots[i] ? data[k++] : c; });
      var now = [].slice.call(parent.children);
      if (!want.every(function (c, i) { return now[i] === c; })) want.forEach(function (c) { parent.appendChild(c); });
      want.forEach(function (c, i) { var id = c.__v90c; c.classList.toggle("gx-v90-off", !!(id && on[id] === false && i > 0)); });
    }
    var hrow = ths[0].parentNode;
    arrange(hrow, [].slice.call(hrow.children));
    ths.forEach(function (h) { var id = h.__v90c, nl = id && lab[id]; if (nl && nl.toUpperCase() !== id) { h.setAttribute("data-v90rn", nl); h.classList.add("gx-v90-rn"); } else { h.classList.remove("gx-v90-rn"); h.removeAttribute("data-v90rn"); } });
    rows.forEach(function (tr) { if (tr.__v90done) arrange(tr, [].slice.call(tr.children)); });
  }
  function regLabel(g, id) { var f = g.fields.filter(function (x) { return x[0] === id; })[0]; return f ? f[1] : id; }
  var tq = 0;
  function scheduleTables() { if (tq) return; tq = 1; requestAnimationFrame(function () { tq = 0; try { document.querySelectorAll(".gx-body table").forEach(applyTable); } catch (e) { console.error("[GSC v90] tables", e); } }); }
  function startTables() {
    if (!document.body) { document.addEventListener("DOMContentLoaded", startTables); return; }
    var st = document.createElement("style");
    st.textContent = ".gx-body table .gx-v90-off{display:none!important}" +
      ".gx-body table th.gx-v90-rn{font-size:0!important}.gx-body table th.gx-v90-rn>*{display:none!important}" +
      ".gx-body table th.gx-v90-rn::before{content:attr(data-v90rn);font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:#9A9384;font-weight:600}" +
      "html.gx-fit .gx-body table th.gx-v90-rn::before{font-size:calc(var(--gxfs,14px) * .72)}" +
      ".gx-v90-lambcards{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}" +
      ".gx-v90-lambcards>*{flex:0 0 calc((100% - 16px)/3);max-width:calc((100% - 16px)/3);min-width:0;box-sizing:border-box}" +
      ".gx-v90-dragging{opacity:.55}" +
      ".gx-v90-two{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;align-items:flex-start}" +
      ".gx-v90-two>*{flex:0 0 calc((100% - 8px)/2);max-width:calc((100% - 8px)/2);min-width:0;box-sizing:border-box}" +
      "@media (min-width:700px){.gx-v90-two>*{flex-basis:calc((100% - 16px)/3);max-width:calc((100% - 16px)/3)}}";
    document.head.appendChild(st);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.type === "childList") { scheduleTables(); return; } }
    }).observe(document.body, { childList: true, subtree: true });
    scheduleTables();
  }
  startTables();
  // the phone ⚙ on a table opens the same field editor as Settings
  document.addEventListener("click", function (e) {
    var th = e.target.closest && e.target.closest(".gx-body table thead th.gx-colbtn");
    if (!th) return;
    var t = th.closest("table"), gid = t && t.getAttribute("data-v90g");
    if (!gid) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openFieldSheet(gid);
  }, true);

  // ==================================================================================
  // 2. Pop-ups
  // ==================================================================================
  function fib(el) { if (!el) return null; for (var k in el) if (k.indexOf("__reactFiber") === 0) return el[k]; return null; }
  function rprops(el) { if (!el) return null; for (var k in el) if (k.indexOf("__reactProps") === 0) return el[k]; return null; }
  // every record the current screen can show, by id
  function buildIndex() {
    var idx = {}, y = curYear(), d = yearData(y), sec = curSec(), tab = curTab();
    function add(list, type, extra) { (list || []).forEach(function (r) { if (r && r.id != null && !idx[r.id]) idx[r.id] = Object.assign({ type: type, rec: r }, extra || {}); }); }
    if (sec === "sl") {
      var st = { roster: "sheep", weights: "weights", feeds: "feeds", exercise: "exercise", health: "health", weekly: "sheep", calendar: "sheep", results: "sheep" }[tab] || "sheep";
      add(d.exhibitors, "exhibitor");
      add(d.sheep, st);
      add(d.shows, "show");
      add(eventsOf(y), "event");
      add(d.showResults, "result");
      Object.keys(d.records || {}).forEach(function (sid) { add(d.records[sid], "treatment", { sid: sid }); });
    } else if (sec === "hd") {
      var H = lsGet("sheepwrld:herd") || {};
      add(H.herdSheep, "herd", { coll: "Herd Roster" });
      add(H.soldEwes, "herd", { coll: "Sold / Removed" });
      add(H.breeding, "herd", { coll: "Breeding Record" });
      add(H.lambing, "herd", { coll: "Lambing Record" });
      add(H.herdShowResults, "herd", { coll: "Result" });
      add(lsGet("sheepwrld:bucks"), "herd", { coll: "Buck" });
      var G = lsGet("sheepwrld:of:gehret") || {};
      add(G.roster, "herd", { coll: "Lamb Roster" });
      add(G.sales, "herd", { coll: "Sale" });
      (G.sales || []).forEach(function (s) { add(s.lots, "herd", { coll: "Sale Lot" }); });
      var HH = lsGet("sheepwrld:herdhealth") || {};
      Object.keys(HH).forEach(function (k) { if (Array.isArray(HH[k])) add(HH[k], "herd", { coll: "Health" }); });
    } else if (sec === "of") {
      var O = lsGet("sheepwrld:of:" + (window.__gscOfId || "")) || {};
      add(O.roster, "herd", { coll: "Roster" });
      add(O.ewes, "herd", { coll: "Ewe" });
      add(O.bucks, "herd", { coll: "Buck" });
      add(O.sales, "herd", { coll: "Sale" });
      (O.sales || []).forEach(function (s) { add(s.lots, "herd", { coll: "Sale Lot" }); });
      add(O.results, "herd", { coll: "Result" });
      add(O.notes, "herd", { coll: "Note" });
    }
    return idx;
  }
  // the record a tap landed on: {key, el} or null
  function hitRecord(target, idx) {
    var ctrl = target.closest("button, a, input, select, textarea, label, [role=menuitem], summary");
    if (ctrl) {
      if (ctrl.tagName !== "BUTTON") return null;
      var cf = fib(ctrl), k0 = cf && cf.key;
      // only the big lamb-picker buttons (full-width list buttons) open a pop-up
      if (k0 != null && idx[k0] && /\bw-full\b/.test(ctrl.className || "") && /\btext-left\b/.test(ctrl.className || "")) return { key: k0, el: ctrl };
      return null;
    }
    var el = target;
    while (el && el.nodeType === 1 && !el.classList.contains("gx-body")) {
      var f = fib(el);
      // walk from this DOM node's fiber up to the next DOM node, looking for a record key
      var g = f, steps = 0;
      while (g && steps < 6) {
        if (g.key != null && idx[g.key]) {
          if (el.querySelector("input, select, textarea")) return null; // row is open for editing
          return { key: g.key, el: el };
        }
        g = g.return; steps++;
        if (g && typeof g.type === "string") break;
      }
      el = el.parentElement;
    }
    return null;
  }
  // records of the same kind on screen, in screen order (for ‹ ›)
  function siblings(hit, idx) {
    var type = idx[hit.key].type, coll = idx[hit.key].coll, out = [], seen = {};
    var body = hit.el.closest(".gx-body") || document;
    [].forEach.call(body.querySelectorAll("tr, div, button"), function (el) {
      if (!el.offsetParent) return;
      var f = fib(el), g = f, steps = 0, k = null;
      while (g && steps < 3) { if (g.key != null && idx[g.key]) { k = g.key; break; } g = g.return; steps++; if (g && typeof g.type === "string") break; }
      if (k == null || seen[k]) return;
      var it = idx[k]; if (it.type !== type || it.coll !== coll) return;
      if (el.tagName === "BUTTON" && !(/\bw-full\b/.test(el.className || ""))) return;
      seen[k] = 1; out.push({ key: k, el: el });
    });
    return out;
  }
  function findEdit(el) {
    if (!el) return null;
    var btns = [].slice.call(el.querySelectorAll("button")).filter(function (b) {
      if (b.__gscViewBtn) return false;
      if (b.querySelector("svg.lucide-pencil")) return true;
      return /^\s*edit\s*$/i.test(b.textContent || "");
    });
    if (btns[0]) return function () {
      // on phones the row buttons sit behind the Options pill; step past it for this one click
      var td = btns[0].closest("td[data-opts]"), had = td && td.hasAttribute("data-opts");
      if (had) td.removeAttribute("data-opts");
      try { btns[0].click(); } finally { if (had) td.setAttribute("data-opts", ""); }
    };
    // menu components (More ▾) keep their items in React props
    var stack = [fib(el)], n = 0;
    while (stack.length && n < 400) {
      var f = stack.pop(); n++;
      if (!f) continue;
      var p = f.memoizedProps;
      if (p && Array.isArray(p.items)) { var it = p.items.filter(function (x) { return x && /^edit$/i.test(x.label || ""); })[0]; if (it && it.onClick) return it.onClick; }
      if (f.child) stack.push(f.child);
      if (f.sibling && n > 1) stack.push(f.sibling);
    }
    return null;
  }
  var PASS = false;
  function passClick(el) { PASS = true; try { el.click(); } finally { PASS = false; } }
  function doEdit(hit, idx) {
    var it = idx && idx[hit.key], tab = curTab();
    if (it && ["weights", "feeds", "health", "exercise"].indexOf(it.type) >= 0) { UI.inline[tab] = hit.key; }
    if (it && it.type === "treatment") { UI.inline.health = it.sid; }
    if (isSM()) { passClick(hit.el); uiBump(); return; }
    var e = findEdit(hit.el);
    if (e && hit.el.tagName !== "BUTTON") { e(); uiBump(); return; }
    passClick(hit.el);
    uiBump();
    // bring the opened panel into view
    setTimeout(function () { var p = document.querySelector("[data-v90-inline]"); if (p) try { p.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} }, 120);
  }

  // ---- pop-up shell ----
  function closePop() { var p = document.getElementById("gsc-v90-pop"); if (p) p.remove(); }
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }
  var BTN_GOLD = "background:linear-gradient(180deg,#3E64C8,#1C3F99);color:#1B1B1B;border:none;border-radius:999px;padding:8px 18px;font-weight:700;font-size:14px;";
  var BTN_LINE = "background:#fff;color:#22356B;border:1px solid #3E64C8;border-radius:999px;padding:8px 18px;font-weight:600;font-size:14px;";
  var LBL = "font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#1C3F99;font-weight:700;";
  function showPop(state) {
    closePop();
    var wrap = el("div", "position:fixed;inset:0;z-index:99996;background:rgba(0,0,0,.45);display:flex;align-items:flex-start;justify-content:center;padding:7vh 12px 12px;overflow:auto;");
    wrap.id = "gsc-v90-pop"; wrap.setAttribute("data-gsc-noview", "1");
    var box = el("div", "background:#fff;border:1px solid " + LINE + ";border-radius:16px;max-width:520px;width:100%;padding:16px 16px 14px;font:14px " + FONT + ";color:" + INK + ";box-shadow:0 12px 34px rgba(0,0,0,.35);box-sizing:border-box;");
    // header: ‹ title › ✕
    var hd = el("div", "display:flex;align-items:center;gap:8px;margin-bottom:4px;");
    function arrow(txt, dir) {
      var b = el("button", "border:1px solid " + LINE + ";background:#fff;color:#22356B;border-radius:999px;width:30px;height:30px;font-size:18px;line-height:1;flex:0 0 auto;", esc(txt));
      b.type = "button";
      var i = state.list ? state.pos + dir : -1;
      if (!state.list || i < 0 || i >= state.list.length) { b.disabled = true; b.style.opacity = ".3"; }
      else b.onclick = function () { open(state.list[i], state.idx, state.list); };
      return b;
    }
    var title = el("div", "flex:1;min-width:0;font-weight:700;font-size:17px;color:" + INK + ";overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", esc(state.title));
    var x = el("button", "border:none;background:none;font-size:20px;color:#8C8577;padding:0 4px;", "✕"); x.type = "button"; x.onclick = closePop;
    if (state.list && state.list.length > 1) hd.appendChild(arrow("‹", -1));
    hd.appendChild(title);
    if (state.list && state.list.length > 1) hd.appendChild(arrow("›", 1));
    hd.appendChild(x);
    box.appendChild(hd);
    if (state.sub) box.appendChild(el("div", "font-size:13px;color:" + SOFT + ";margin-bottom:8px;", esc(state.sub)));
    box.appendChild(el("div", "height:1px;background:#E4E8EF;margin:6px 0 10px;"));
    state.body.forEach(function (b) { box.appendChild(b); });
    var bar = el("div", "display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap;");
    (state.buttons || []).forEach(function (b) { var e = el("button", b.gold ? BTN_GOLD : BTN_LINE, esc(b.label)); e.type = "button"; e.onclick = b.fn; bar.appendChild(e); });
    var c = el("button", BTN_GOLD, "Close"); c.type = "button"; c.onclick = closePop; bar.appendChild(c);
    box.appendChild(bar);
    wrap.appendChild(box);
    wrap.addEventListener("click", function (e) { if (e.target === wrap) closePop(); });
    document.body.appendChild(wrap);
  }
  function facts(pairs) {
    var g = el("div", "display:grid;grid-template-columns:minmax(84px,34%) 1fr;gap:6px 12px;");
    pairs.forEach(function (p) {
      if (p[1] == null || String(p[1]).trim() === "") return;
      g.appendChild(el("div", LBL + "padding-top:2px;", esc(p[0])));
      g.appendChild(el("div", "white-space:pre-wrap;word-break:break-word;", esc(p[1])));
    });
    return g;
  }
  function section(label) { return el("div", LBL + "margin:14px 0 6px;", esc(label)); }
  function foldRow(label, summary, buildBody) {
    var w = el("div", "border-top:1px solid #E4E8EF;");
    var h = el("button", "display:flex;width:100%;align-items:center;gap:8px;background:none;border:none;padding:9px 2px;text-align:left;font:14px " + FONT + ";color:" + INK + ";");
    h.type = "button";
    h.innerHTML = '<span style="color:#1C3F99;width:12px;display:inline-block">▸</span><span style="' + LBL + 'min-width:62px">' + esc(label) + '</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:' + SOFT + '">' + esc(summary) + "</span>";
    var b = el("div", "display:none;padding:0 2px 10px 22px;");
    var built = false;
    h.onclick = function () { var on = b.style.display === "none"; if (on && !built) { buildBody(b); built = true; } b.style.display = on ? "block" : "none"; h.firstChild.textContent = on ? "▾" : "▸"; };
    w.appendChild(h); w.appendChild(b);
    return w;
  }
  function listRows(rows) {
    var w = el("div", "");
    rows.forEach(function (r) {
      var line = el("div", "display:flex;gap:10px;padding:5px 0;border-bottom:1px solid #E4E8EF;font-size:13px;");
      if (r[0]) line.appendChild(el("div", "flex:0 0 auto;min-width:52px;color:" + SOFT + ";", esc(r[0])));
      line.appendChild(el("div", "flex:1;min-width:0;", esc(r[1])));
      if (r[2] != null) line.appendChild(el("div", "flex:0 0 auto;font-weight:600;", esc(r[2])));
      w.appendChild(line);
    });
    return w;
  }

  // ---- what a lamb has most recently ----
  function lambLatest(d, s) {
    var w = sortedW((d.weights || {})[s.id]), lw = w[w.length - 1];
    var fl = latest((d.feedLog || {})[s.id]);
    var res = (d.showResults || []).filter(function (r) { return r.sheepId === s.id; });
    var shows = {}; (d.shows || []).forEach(function (x) { shows[x.id] = x; });
    res.sort(function (a, b) { var da = (shows[a.showId] || {}).date || "", db = (shows[b.showId] || {}).date || ""; return da.localeCompare(db); });
    return { w: w, lw: lw, fl: fl, res: res, lr: res[res.length - 1], shows: shows };
  }
  function adgOf(w) {
    if (w.length < 2) return null;
    var rec = w.slice(-3), a = rec[0], b = rec[rec.length - 1], dd = daysBetween(a.date, b.date);
    return dd ? (num(b.weight) - num(a.weight)) / dd : null;
  }
  function feedLinesText(u) { return (u && u.lines || []).map(function (l) { return (fsn(l.product) || l.type) + (feedAmt(l) ? " " + feedAmt(l) : ""); }).join(" · "); }
  function showName(r, shows) { var s = shows[r.showId]; return r.showName || (s && s.name) || "Show"; }

  function recentFolds(d, s) {
    var L = lambLatest(d, s), out = [];
    out.push(foldRow("Weight", L.lw ? L.lw.weight + " lb · " + fmt(L.lw.date) : "None yet", function (b) {
      if (!L.lw) { b.textContent = "No weigh-ins yet."; return; }
      var a = adgOf(L.w);
      b.appendChild(facts([["Last", L.lw.weight + " lb on " + fmt(L.lw.date)], ["ADG", a == null ? "" : a.toFixed(2) + " lb/day"], ["Target", s.targetWeight ? s.targetWeight + " lb" + (s.targetDate ? " by " + fmt(s.targetDate) : "") : ""]]));
    }));
    out.push(foldRow("Feed", L.fl ? feedLinesText(L.fl) : "Not set", function (b) {
      if (!L.fl) { b.textContent = "No feed program yet."; return; }
      b.appendChild(el("div", "font-size:12px;color:" + SOFT + ";margin-bottom:4px;", "Since " + esc(fmt(L.fl.date))));
      b.appendChild(listRows((L.fl.lines || []).map(function (l) { return [l.type || "", fsn(l.product) || "", feedAmt(l)]; })));
    }));
    out.push(foldRow("Result", L.lr ? showName(L.lr, L.shows) + " — " + (L.lr.placing || "?") : "None yet", function (b) {
      if (!L.lr) { b.textContent = "No show results yet."; return; }
      var sh = L.shows[L.lr.showId] || {};
      b.appendChild(facts([["Show", showName(L.lr, L.shows)], ["Date", fmt(sh.date)], ["Placing", L.lr.placing], ["Showed As", L.lr.showedAs], ["Judge", sh.judge]]));
    }));
    return out;
  }

  // ---- pop-up bodies ----
  var SHEEP_F = [["Showman", "showman"], ["Breed", "breed"], ["Sex", "sex"], ["Ear tags", function (s) { return [s.lEar && "L " + s.lEar, s.rEar && "R " + s.rEar].filter(Boolean).join(" / "); }], ["Birthdate", function (s) { return fmt(s.birthdate); }], ["Sire", "sire"], ["Dam", "dam"], ["Breeder", "breeder"], ["Price", "price"], ["County", "county"], ["Shows as", "showsAs"], ["Target", function (s) { return s.targetWeight ? s.targetWeight + " lb" + (s.targetDate ? " by " + fmt(s.targetDate) : "") : ""; }], ["In barn", function (s) { return s.inBarn ? "Yes" : ""; }], ["Notes", "notes"]];
  function sheepFacts(s) { return facts(SHEEP_F.map(function (f) { return [f[0], typeof f[1] === "function" ? f[1](s) : s[f[1]]]; })); }

  function popSheep(s, d) {
    return { title: s.name || "Unnamed", sub: [s.breed, s.sex].filter(Boolean).join(" · "), body: [sheepFacts(s), section("Most recent")].concat(recentFolds(d, s)) };
  }
  function lambCards(list, d, onTap) {
    var w = el("div", ""); w.className = "gx-v90-lambcards";
    list.forEach(function (s) {
      var L = lambLatest(d, s);
      var c = el("button", "background:" + CREAM + ";border:1px solid " + LINE + ";border-radius:12px;padding:8px 6px;text-align:center;font:13px " + FONT + ";color:" + INK + ";overflow:hidden;");
      c.type = "button";
      c.innerHTML = '<div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(s.name || "Unnamed") + '</div><div style="font-size:12px;color:' + SOFT + '">' + (L.lw ? esc(L.lw.weight) + " lb" : "—") + '</div><div style="font-size:11px;color:' + SOFT + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(s.breed || "") + "</div>";
      if (onTap) c.onclick = function () { onTap(s); };
      w.appendChild(c);
    });
    return w;
  }
  function popExhibitor(e, d) {
    var lambs = (d.sheep || []).filter(function (s) { return norm(s.showman) === norm(e.name); });
    var body = [];
    body.push(section("Lambs (" + lambs.length + ")"));
    body.push(lambs.length ? lambCards(lambs, d, function (s) { showPop(Object.assign(popSheep(s, d), { buttons: [] })); }) : el("div", "color:" + SOFT + ";font-size:13px;", "No lambs list this exhibitor as Showman yet."));
    var goals = (e.goals || []).filter(function (g) { return g && String(g.text || "").trim(); });
    if (goals.length) { body.push(section("Goals")); goals.forEach(function (g) { body.push(el("div", "font-size:13px;padding:2px 0;", (g.done ? "☑ " : "☐ ") + esc(g.text) + (g.show ? ' <span style="color:' + SOFT + '">· ' + esc(g.show) + "</span>" : ""))); }); }
    body.push(section("Details"));
    body.push(facts([["Target show", e.targetShow ? e.targetShow + (e.targetShowDate ? " · " + fmt(e.targetShowDate) : "") : ""], ["# of sheep", e.numSheep], ["OSF", e.osf ? "Yes" : ""], ["Showman code", isSM() ? "" : e.code]]));
    return { title: e.name || "Exhibitor", sub: [e.age && "Age " + e.age, e.county && e.county + " County"].filter(Boolean).join(" · "), body: body };
  }
  function chartSvg(w, s) {
    var W = 460, H = 190, L = 40, R = 10, T = 12, B = 26;
    if (!w.length) return el("div", "color:" + SOFT + ";font-size:13px;padding:20px 0;text-align:center;", "No weigh-ins yet.");
    var tw = num(s.targetWeight), td = s.targetDate;
    var xs = w.map(function (p) { return parseD(p.date).getTime(); });
    var ys = w.map(function (p) { return num(p.weight); });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    if (td && parseD(td)) maxX = Math.max(maxX, parseD(td).getTime());
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    if (tw != null) { minY = Math.min(minY, tw); maxY = Math.max(maxY, tw); }
    var pad = Math.max(3, (maxY - minY) * 0.12); minY = Math.floor((minY - pad) / 5) * 5; maxY = Math.ceil((maxY + pad) / 5) * 5;
    if (maxX === minX) { minX -= 864e5 * 3; maxX += 864e5 * 3; }
    function X(t) { return L + (t - minX) / (maxX - minX) * (W - L - R); }
    function Y(v) { return T + (1 - (v - minY) / (maxY - minY)) * (H - T - B); }
    var g = '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="display:block;background:' + CREAM + ';border-radius:12px;border:1px solid #E4E8EF">';
    for (var i = 0; i <= 4; i++) { var v = minY + (maxY - minY) * i / 4, yy = Y(v); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="#E4E8EF" stroke-width="1"/><text x="' + (L - 6) + '" y="' + (yy + 4) + '" font-size="11" text-anchor="end" fill="#9A9384">' + Math.round(v) + "</text>"; }
    if (tw != null) { var ty = Y(tw); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ty + '" y2="' + ty + '" stroke="#1C3F99" stroke-width="1.5" stroke-dasharray="6 5"/><text x="' + (W - R - 2) + '" y="' + (ty - 5) + '" font-size="11" text-anchor="end" fill="#22356B">target ' + tw + "</text>"; }
    if (td && parseD(td) && tw != null) { var tx = X(parseD(td).getTime()); g += '<circle cx="' + tx + '" cy="' + Y(tw) + '" r="4" fill="#fff" stroke="#1C3F99" stroke-width="2"/>'; }
    var pts = w.map(function (p, i) { return X(xs[i]).toFixed(1) + "," + Y(ys[i]).toFixed(1); });
    g += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="#1B1B1B" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    w.forEach(function (p, i) { g += '<circle cx="' + X(xs[i]).toFixed(1) + '" cy="' + Y(ys[i]).toFixed(1) + '" r="3.2" fill="#1C3F99"/>'; });
    g += '<text x="' + L + '" y="' + (H - 7) + '" font-size="11" fill="#9A9384">' + esc(fmtShort(w[0].date)) + '</text><text x="' + (W - R) + '" y="' + (H - 7) + '" font-size="11" text-anchor="end" fill="#9A9384">' + esc(fmtShort(td && tw != null && parseD(td).getTime() >= maxX ? td : w[w.length - 1].date)) + "</text>";
    g += "</svg>";
    return el("div", "", g);
  }
  function popWeights(s, d) {
    var w = sortedW((d.weights || {})[s.id]), lw = w[w.length - 1], a = adgOf(w);
    var body = [chartSvg(w, s)];
    body.push(el("div", "margin:10px 0 4px;font-size:14px;", lw ? "<b>Last " + esc(lw.weight) + " lb</b> · " + esc(fmt(lw.date)) + (a != null ? " · ADG " + a.toFixed(2) : "") + (s.targetWeight && lw ? " · " + (num(s.targetWeight) - num(lw.weight) > 0 ? (num(s.targetWeight) - num(lw.weight)).toFixed(1) + " lb to target" : "at/over target") : "") : "No weigh-ins yet."));
    var rows = w.slice().reverse().map(function (p, i, arr) { var prev = arr[i + 1]; var ch = prev ? num(p.weight) - num(prev.weight) : null; return [fmt(p.date), ch == null ? "" : (ch >= 0 ? "+" : "") + ch.toFixed(1) + " lb", p.weight + " lb"]; });
    if (rows.length) body.push(listRows(rows));
    return { title: s.name || "Unnamed", sub: "Weights" + (s.showman ? " · " + s.showman : ""), body: body, addLabel: "+ Weight" };
  }
  function programTable(u, fmtLine) {
    var t = el("div", "");
    (u.lines || []).forEach(function (l) {
      var r = el("div", "display:flex;gap:10px;align-items:flex-end;padding:6px 0;border-bottom:1px solid #E4E8EF;");
      var p = fmtLine(l);
      r.appendChild(el("div", "flex:1;min-width:0;", (l.type ? '<div style="' + LBL + 'margin-bottom:1px">' + esc(l.type) + "</div>" : "") + '<div style="overflow-wrap:anywhere">' + esc(p[0]) + "</div>"));
      r.appendChild(el("div", "flex:0 0 auto;font-weight:700;", esc(p[1])));
      t.appendChild(r);
    });
    if (u.notes) t.appendChild(el("div", "font-size:13px;margin-top:6px;white-space:pre-wrap;", '<span style="color:#1C3F99;font-weight:600">Notes: </span>' + esc(u.notes)));
    return t;
  }
  function programPop(s, list, kind, fmtLine) {
    var sorted = (list || []).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || (b.ts || 0) - (a.ts || 0); });
    var cur = sorted[0], body = [];
    if (!cur) body.push(el("div", "color:" + SOFT + ";", "No " + kind.toLowerCase() + " program set yet."));
    else {
      body.push(el("div", "font-size:13px;color:" + SOFT + ";margin-bottom:4px;", "Started " + esc(fmt(cur.date))));
      body.push(programTable(cur, fmtLine));
      sorted.slice(1, 6).forEach(function (u) { body.push(foldRow("Previous", fmt(u.date), function (b) { b.appendChild(programTable(u, fmtLine)); })); });
    }
    return { title: (s.name || "Unnamed") + " — " + kind + " Program", sub: s.showman || "", body: body };
  }
  function exAmt(l) {
    var a = [];
    if (num(l.minutes) != null) a.push(l.minutes + " min");
    if (num(l.reps) != null) a.push(l.reps + " reps");
    if (num(l.speed) != null) a.push(l.speed + " mph");
    if (num(l.incline) != null) a.push(l.incline + "%");
    var f = [];
    if (num(l.perDay) != null) f.push(l.perDay + "x/day");
    if (num(l.perWeek) != null) f.push(l.perWeek + " d/wk");
    if (l.ampm) f.push(l.ampm === "Both" ? "AM & PM" : l.ampm);
    return [[l.name || "", f.join(" · ")].filter(Boolean).join(" — "), a.join(" · ")];
  }
  function popFeeds(s, d) { return programPop(s, (d.feedLog || {})[s.id], "Feed", function (l) { return [fsn(l.product) || "", feedAmt(l)]; }); }
  function popExercise(s) {
    var all = lsGet("sheepwrld:exercise") || {}, list = ((all[curYear()] || {})[s.id]) || [];
    return programPop(s, list, "Exercise", exAmt);
  }
  function txLine(r) { return [r.product || r.type || "Treatment", [r.dose && r.dose + (r.unit ? " " + r.unit : ""), r.type && r.product ? r.type : ""].filter(Boolean).join(" · ")]; }
  function withdrawText(r) { if (!r.withdrawalDays || !r.date) return ""; var dd = parseD(r.date); dd.setDate(dd.getDate() + (+r.withdrawalDays || 0)); var t = iso(dd); return (t >= today() ? "⚠ Withdrawal till " : "Withdrawal cleared ") + fmt(t); }
  function popTreatment(r, s, d) {
    var all = ((d.records || {})[s.id] || []).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
    var body = [facts([["Date", fmt(r.date)], ["Type", r.type], ["Product", r.product], ["Dose", r.dose ? r.dose + (r.unit ? " " + r.unit : "") : ""], ["Withdrawal", withdrawText(r)], ["Notes", r.notes]])];
    var earlier = all.filter(function (x) { return x.id !== r.id; });
    if (earlier.length) { body.push(section("Earlier for " + (s.name || "this lamb"))); body.push(listRows(earlier.slice(0, 12).map(function (x) { return [fmtShort(x.date), txLine(x).join(" · "), null]; }))); }
    return { title: (s.name || "Unnamed") + " — " + (r.product || r.type || "Treatment"), sub: [fmt(r.date), r.dose && r.dose + (r.unit ? " " + r.unit : "")].filter(Boolean).join(" · "), body: body };
  }
  function popHealthLamb(s, d) {
    var all = ((d.records || {})[s.id] || []).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
    if (!all.length) return { title: (s.name || "Unnamed") + " — Health", sub: s.showman || "", body: [el("div", "color:" + SOFT + ";", "No health records yet.")] };
    return popTreatment(all[0], s, d);
  }
  function sheepNames(ids, d) { var m = {}; (d.sheep || []).forEach(function (s) { m[s.id] = s.name || "Unnamed"; }); return (ids || []).map(function (i) { return m[i]; }).filter(Boolean); }
  function showCard(sh, d) {
    var c = el("div", "background:" + CREAM + ";border:1px solid " + LINE + ";border-radius:12px;padding:8px 10px;font-size:13px;min-width:0;");
    var t = [sh.showType || sh.name || "Show", sh.ring ? "Ring " + sh.ring : ""].filter(Boolean).join(" · ");
    c.innerHTML = '<div style="font-weight:700">' + esc(t) + "</div>" +
      '<div style="color:' + SOFT + '">' + esc([fmtShort(sh.date), sh.time].filter(Boolean).join(" ")) + "</div>" +
      (sh.judge ? "<div>Judge " + esc(sh.judge) + "</div>" : "") +
      '<div style="color:' + SOFT + '">' + esc(sheepNames(sh.attendees, d).join(", ") || "No sheep picked") + "</div>";
    return c;
  }
  function popShow(sh, d) {
    var res = (d.showResults || []).filter(function (r) { return r.showId === sh.id || (!r.showId && r.showName === sh.name); });
    var body = [facts([["Date", fmt(sh.date) + (sh.time ? " " + sh.time : "")], ["Where", [sh.city, sh.state].filter(Boolean).join(", ") || sh.location], ["Judge", sh.judge], ["Sheep going", sheepNames(sh.attendees, d).join(", ")], ["Last show", sh.lastShow ? "Yes — last show of the season" : ""], ["Notes", sh.notes]])];
    if (res.length) { body.push(section("Results")); body.push(listRows(res.map(function (r) { return [sheepNames([r.sheepId], d)[0] || "", r.showedAs || "", r.placing || ""]; }))); }
    return { title: sh.name || "Show", sub: fmt(sh.date), body: body };
  }
  function popEvent(ev, d) {
    var shows = (d.shows || []).filter(function (s) { return s.eventId === ev.id; }).sort(function (a, b) { return ((a.date || "9") + (a.time || "")).localeCompare((b.date || "9") + (b.time || "")); });
    var body = [];
    body.push(el("div", "font-size:13px;margin-bottom:8px;", [ev.weighDate ? "<b>Weigh-in</b> " + esc(fmt(ev.weighDate)) + (ev.weighTime ? " " + esc(ev.weighTime) : "") : "", ev.lastShow ? '<span style="color:#22356B;font-weight:700">· Last show of season</span>' : ""].filter(Boolean).join(" ")));
    var grid = el("div", "display:grid;grid-template-columns:1fr 1fr;gap:8px;");
    shows.forEach(function (sh) { grid.appendChild(showCard(sh, d)); });
    body.push(shows.length ? grid : el("div", "color:" + SOFT + ";", "No shows added to this event yet."));
    var going = sheepNames(ev.going, d);
    if (going.length) { body.push(section("Sheep going")); body.push(el("div", "font-size:13px;", esc(going.join(", ")))); }
    if (ev.notes) { body.push(section("Notes")); body.push(el("div", "font-size:13px;white-space:pre-wrap;", esc(ev.notes))); }
    return { title: ev.name || "Event", sub: [ev.city, ev.state].filter(Boolean).join(", "), body: body };
  }
  function popResult(r, d) {
    var shows = {}; (d.shows || []).forEach(function (x) { shows[x.id] = x; });
    var sh = shows[r.showId] || {}, s = (d.sheep || []).filter(function (x) { return x.id === r.sheepId; })[0] || {};
    var w = sortedW((d.weights || {})[s.id]).filter(function (p) { return !sh.date || p.date <= sh.date; }), lw = w[w.length - 1];
    var body = [el("div", "font-size:15px;margin-bottom:4px;", "<b>" + esc(r.placing || "—") + "</b>" + (r.showedAs ? " · " + esc(r.showedAs) : ""))];
    body.push(facts([["Show", showName(r, shows)], ["Date", fmt(sh.date)], ["Judge", sh.judge], ["Weight", lw ? lw.weight + " lb (" + fmtShort(lw.date) + ")" : ""], ["Exhibitor", r.exhibitor || s.showman], ["Notes", r.notes]]));
    var season = (d.showResults || []).filter(function (x) { return x.sheepId === r.sheepId; }).sort(function (a, b) { return ((shows[a.showId] || {}).date || "").localeCompare((shows[b.showId] || {}).date || ""); });
    if (season.length > 1) { body.push(section((s.name || "This lamb") + " this season")); body.push(listRows(season.map(function (x) { return [fmtShort((shows[x.showId] || {}).date), showName(x, shows), x.placing || ""]; }))); }
    return { title: (s.name || "Lamb") + " — " + showName(r, shows), sub: [sh.judge && "Judge " + sh.judge].filter(Boolean).join(""), body: body };
  }
  var LABELS = { name: "Name", tag: "Tag", farmTag: "Farm tag", nickname: "Nickname", sex: "Sex", breed: "Breed", sire: "Sire", dam: "Dam", damTag: "Dam tag", dob: "DOB", birthdate: "Birthdate", breeder: "Breeder", ownedWith: "Owned with", soldTo: "Sold to", price: "Price", finalPrice: "Final price", myPrice: "My price", showedBy: "Showed by", lineage: "Lineage", notes: "Notes", ewe: "Ewe", eweTag: "Tag", breedingDate: "Bred", via: "Via", buck: "Buck", buckLineage: "Sire lineage", ultrasound: "Ultrasound", actualLambing: "Actual lambing", bornAlive: "Born alive", males: "Males", females: "Females", lEar: "L ear", rEar: "R ear", date: "Date", year: "Year", lot: "Lot", placing: "Placing", show: "Show", winnings: "Winnings", product: "Product", dose: "Dose", born: "Born", reared: "Reared", status: "Status", owner: "Owner", text: "Note" };
  var SKIP = /^(id|_.*|ts|breedingId|sheepId|showId|eventId|lots|photo|logo|img|image|rows|years|pinned)$/;
  function popHerd(it) {
    var r = it.rec, pairs = [];
    Object.keys(LABELS).forEach(function (k) { var v = r[k]; if (v == null || v === "" || typeof v === "object") return; if (/date|dob|birthdate/i.test(k)) v = fmt(v); pairs.push([LABELS[k], v]); });
    Object.keys(r).forEach(function (k) { if (LABELS[k] || SKIP.test(k)) return; var v = r[k]; if (v == null || v === "" || typeof v === "object" || typeof v === "boolean") return; pairs.push([k.replace(/([A-Z])/g, " $1").replace(/^./, function (c) { return c.toUpperCase(); }), v]); });
    var nm = r.name || r.ewe || r.tag || r.farmTag || r.lot || "Record";
    var body = [facts(pairs)];
    // most recent linked records, by name/tag
    var H = lsGet("sheepwrld:herd") || {}, key = norm(r.name || r.tag || r.farmTag);
    if (key && curSec() === "hd") {
      var lam = (H.lambing || []).filter(function (x) { return norm(x.dam) === key; }).sort(function (a, b) { return (b.dob || "").localeCompare(a.dob || ""); })[0];
      var br = (H.breeding || []).filter(function (x) { return norm(x.ewe) === key || norm(x.eweTag) === key; }).sort(function (a, b) { return (b.breedingDate || "").localeCompare(a.breedingDate || ""); })[0];
      var res = (H.herdShowResults || []).filter(function (x) { return norm(x.name || x.tag) === key; }).slice(-1)[0];
      if (lam || br || res) body.push(section("Most recent"));
      if (br) body.push(foldRow("Bred", fmt(br.breedingDate) + (br.buck ? " to " + br.buck : ""), function (b) { b.appendChild(facts([["Bred", fmt(br.breedingDate)], ["Via", br.via], ["Buck", br.buck], ["Exp. lambing", fmt(br.expLambing)]])); }));
      if (lam) body.push(foldRow("Lamb", (lam.tag || "") + " · " + fmt(lam.dob), function (b) { b.appendChild(facts([["Tag", lam.tag], ["Sex", lam.sex], ["Sire", lam.sire], ["DOB", fmt(lam.dob)], ["Sold to", lam.soldTo], ["Price", lam.price]])); }));
      if (res) body.push(foldRow("Result", (res.show || "") + " — " + (res.placing || "?"), function (b) { b.appendChild(facts([["Show", res.show], ["Placing", res.placing]])); }));
    }
    return { title: nm, sub: [it.coll, r.breed, r.sex].filter(Boolean).join(" · "), body: body };
  }
  function buildPop(hit, idx) {
    var it = idx[hit.key], d = yearData(curYear()), r = it.rec;
    switch (it.type) {
      case "exhibitor": return popExhibitor(r, d);
      case "sheep": return popSheep(r, d);
      case "weights": return popWeights(r, d);
      case "feeds": return popFeeds(r, d);
      case "exercise": return popExercise(r, d);
      case "health": return popHealthLamb(r, d);
      case "treatment": return popTreatment(r, (d.sheep || []).filter(function (s) { return s.id === it.sid; })[0] || {}, d);
      case "show": return popShow(r, d);
      case "event": return popEvent(r, d);
      case "result": return popResult(r, d);
      default: return popHerd(it);
    }
  }
  function open(hit, idx, list) {
    idx = idx || buildIndex();
    list = list || siblings(hit, idx);
    var pos = -1; for (var i = 0; i < list.length; i++) if (list[i].key === hit.key) pos = i;
    if (pos < 0) { list = [hit]; pos = 0; }
    var st;
    try { st = buildPop(hit, idx); } catch (e) { console.error("[GSC v90] pop-up", e); return false; }
    st.list = list; st.pos = pos; st.idx = idx; idx = st.idx;
    var canEdit = !isSM() || ["weights", "feeds", "health"].indexOf(idx[hit.key].type) >= 0;
    st.buttons = canEdit ? [{ label: st.addLabel ? "Edit / " + st.addLabel : "Edit", fn: function () { closePop(); doEdit(hit, idx); } }] : [];
    showPop(st);
    return true;
  }
  window.gscV90Open = open;
  window.gscV90Subs = flSubs;
  // open a pop-up for a record the caller already has (events use this)
  window.gscV90OpenRec = function (type, rec, onEdit) {
    try {
      var d = yearData(curYear());
      var st = type === "event" ? popEvent(rec, d) : type === "show" ? popShow(rec, d) : popHerd({ rec: rec, coll: "" });
      st.buttons = isSM() ? [] : [{ label: "Edit", fn: function () { closePop(); onEdit && onEdit(); } }];
      showPop(st);
    } catch (e) { console.error("[GSC v90]", e); onEdit && onEdit(); }
  };
  document.addEventListener("click", function (ev) {
    if (PASS || ev.defaultPrevented) return;
    var t = ev.target; if (!t || !t.closest) return;
    if (!t.closest(".gx-body") || t.closest("#gsc-v90-pop, #gsc-view-pop, [data-gsc-noview], .gx-opts-menu, .gx-v90-reorder")) return;
    var tab = curTab(); if (!tab || /^(years|settings|hsettings|notebook|audit|activity|lookup)$/.test(tab)) return;
    var idx = buildIndex(), hit = hitRecord(t, idx);
    if (!hit) return;
    ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    open(hit, idx);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePop(); });

  // ---- screen state shared with the bundle ----
  var UI = { reorder: {}, inline: {} };
  function uiBump() { flBump(); }
  window.gscV90UI = UI;
  function feedView() { try { return localStorage.getItem("wcl:v90-feedview") || "ex"; } catch (e) { return "ex"; } }
  function setFeedView(v) { try { localStorage.setItem("wcl:v90-feedview", v); } catch (e) {} uiBump(); }
  // Weights / Feeds / Health / Exercise: a lamb's full panel only opens after Edit
  function inlineOpen(tab, id) { return UI.inline[tab] === id; }
  function setInline(tab, id) { UI.inline[tab] = id; uiBump(); }

  // ==================================================================================
  // React parts (built once the bundle hands over React + its building blocks)
  // ==================================================================================
  window.gscV90 = function (K) {
    var ge = K.ge, h = K.h, useState = ge.useState, useEffect = ge.useEffect, useRef = ge.useRef;
    var Gn = K.Gn, mn = K.mn, tt = K.tt;
    function useFL() { var s = useState(0); useEffect(function () { var f = function () { s[1](function (n) { return n + 1; }); }; flSubs.push(f); var t = setInterval(function () { var v = localStorage.getItem(LS + FL_KEY); if (v !== f.last) { f.last = v; f(); } }, 1500); return function () { flSubs.splice(flSubs.indexOf(f), 1); clearInterval(t); }; }, []); return s[0]; }
    function pill(label, on, onClick, extra) { return h("button", Object.assign({ type: "button", onClick: onClick, style: { border: "1px solid " + (on ? GOLD : "#CDD3DD"), background: on ? "#E4E8EF" : "#fff", color: INK, borderRadius: 999, padding: "4px 12px", fontSize: 13, fontWeight: 600 } }, extra || {}), label); }

    // ---- drag list (☰ handle + ↑ ↓) ---------------------------------------------
    // items: [{id, render}] ; onMove(newIds)
    function DragList(p) {
      var ref = useRef(null), dragS = useState(null), drag = dragS[0], setDrag = dragS[1];
      var ids = p.items.map(function (x) { return x.id; });
      function move(from, to) { if (to < 0 || to >= ids.length || from === to) return; var a = ids.slice(); var x = a.splice(from, 1)[0]; a.splice(to, 0, x); p.onMove(a); }
      function start(e, i) {
        e.preventDefault();
        var rows = [].slice.call(ref.current.children);
        var rects = rows.map(function (r) { return r.getBoundingClientRect(); });
        var st = { from: i, to: i, y0: e.clientY, rects: rects, h: rects[i].height + 6 };
        setDrag(st);
        function mv(ev) {
          var y = ev.clientY, to = st.from;
          for (var k = 0; k < rects.length; k++) { var mid = rects[k].top + rects[k].height / 2; if (k < st.from && y < mid) { to = k; break; } if (k > st.from && y > mid) to = k; }
          st = Object.assign({}, st, { dy: y - st.y0, to: to }); setDrag(st);
          var sc = ev.clientY < 60 ? -8 : ev.clientY > innerHeight - 60 ? 8 : 0; if (sc) scrollBy(0, sc);
        }
        function up() { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up); setDrag(null); if (st.to !== st.from) move(st.from, st.to); }
        document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
      }
      return h("div", { ref: ref, className: "gx-v90-reorder", "data-gsc-noview": "1" }, p.items.map(function (it, i) {
        var off = 0;
        if (drag) { if (i === drag.from) off = drag.dy || 0; else if (drag.from < drag.to && i > drag.from && i <= drag.to) off = -drag.h; else if (drag.from > drag.to && i < drag.from && i >= drag.to) off = drag.h; }
        return h("div", { key: it.id, className: drag && i === drag.from ? "gx-v90-dragging" : "", style: { display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", marginBottom: 6, background: CREAM, border: "1px solid " + (drag && i === drag.from ? GOLD : "#E4E8EF"), borderRadius: 10, transform: off ? "translateY(" + off + "px)" : "none", transition: drag && i === drag.from ? "none" : "transform .15s", position: "relative", zIndex: drag && i === drag.from ? 2 : 1, touchAction: "pan-y" } },
          h("span", { onPointerDown: function (e) { start(e, i); }, title: "Hold and drag", style: { cursor: "grab", touchAction: "none", fontSize: 20, color: "#22356B", padding: "0 6px", userSelect: "none" } }, "☰"),
          h("div", { style: { flex: 1, minWidth: 0 } }, it.render()),
          h("button", { type: "button", disabled: i === 0, onClick: function () { move(i, i - 1); }, style: { border: "1px solid #3E64C8", background: "#fff", borderRadius: 999, width: 32, height: 30, opacity: i === 0 ? .35 : 1, color: "#22356B" } }, "↑"),
          h("button", { type: "button", disabled: i === ids.length - 1, onClick: function () { move(i, i + 1); }, style: { border: "1px solid #3E64C8", background: "#fff", borderRadius: 999, width: 32, height: 30, opacity: i === ids.length - 1 ? .35 : 1, color: "#22356B" } }, "↓"));
      }));
    }
    function writeYear(fn) {
      var y = curYear(), d = lsGet("sheepwrld:showbarn:" + y) || {};
      fn(d); save("sheepwrld:showbarn:" + y, d);
      try { window.dispatchEvent(new Event("gsc-reload-season")); } catch (e) {}
    }
    function reorderBy(list, ids) { var m = {}; list.forEach(function (x) { m[x.id] = x; }); var out = ids.map(function (i) { return m[i]; }).filter(Boolean); list.forEach(function (x) { if (ids.indexOf(x.id) < 0) out.push(x); }); return out; }
    // Reorder button + list (used on Exhibitors, Sheep Roster, Herd Roster)
    function ReorderBtn(p) { return h(tt, { variant: "outline", onClick: p.onClick }, p.on ? "Done" : "Reorder"); }
    function ReorderExhibitors(p) {
      var list = p.exhibitors || [];
      return h("div", null, h("div", { style: { fontSize: 12, color: SOFT, marginBottom: 8 } }, "Hold ☰ and drag, or use ↑ ↓. Tap Done when finished."),
        h(DragList, { items: list.map(function (e) { return { id: e.id, render: function () { return h("div", { style: { fontWeight: 600, color: INK } }, e.name || "Unnamed", h("span", { style: { fontWeight: 400, color: SOFT, fontSize: 12, marginLeft: 6 } }, [e.age && "Age " + e.age, e.county].filter(Boolean).join(" · "))); } }; }), onMove: function (ids) { writeYear(function (d) { d.exhibitors = reorderBy(d.exhibitors || [], ids); }); } }));
    }
    function ReorderSheep(p) {
      var list = p.sheep || [];
      return h("div", null, h("div", { style: { fontSize: 12, color: SOFT, marginBottom: 8 } }, "Hold ☰ and drag, or use ↑ ↓. Tap Done when finished."),
        h(DragList, { items: list.map(function (s) { return { id: s.id, render: function () { return h("div", { style: { fontWeight: 600, color: INK } }, s.name || "Unnamed", h("span", { style: { fontWeight: 400, color: SOFT, fontSize: 12, marginLeft: 6 } }, s.showman || "")); } }; }), onMove: function (ids) { writeYear(function (d) { d.sheep = reorderBy(d.sheep || [], ids); }); } }));
    }
    function ReorderHerd(p) {
      var list = p.herd || [];
      return h("div", null, h("div", { style: { fontSize: 12, color: SOFT, marginBottom: 8 } }, "Hold ☰ and drag, or use ↑ ↓. Tap Done when finished."),
        h(DragList, { items: list.map(function (s) { return { id: s.id, render: function () { return h("div", { style: { fontWeight: 600, color: INK } }, s.name || s.tag || "Unnamed", h("span", { style: { fontWeight: 400, color: SOFT, fontSize: 12, marginLeft: 6 } }, s.breed || "")); } }; }),
          onMove: function (ids) {
            var H = lsGet("sheepwrld:herd") || {}, full = H.herdSheep || [];
            // only the animals on screen move; everyone else keeps their spot
            var slots = []; full.forEach(function (x, i) { if (ids.indexOf(x.id) >= 0) slots.push(i); });
            var m = {}; full.forEach(function (x) { m[x.id] = x; });
            var out = full.slice(); slots.forEach(function (pos, k) { out[pos] = m[ids[k]]; });
            H.herdSheep = out; save("sheepwrld:herd", H);
            try { window.dispatchEvent(new Event("gsc-reload-herd")); } catch (e) {}
          } }));
    }

    // ---- exhibitor card body (follows the Exhibitors field layout) ----
    function ExCardBody(p) {
      useFL();
      var b = p.ex, sheep = p.sheep || [], lay = shown("sl.roster.ex"), lines = [];
      var lambs = sheep.filter(function (s) { return norm(s.showman) === norm(b.name); });
      lay.forEach(function (f) {
        if (f.id === "name") return;
        if (f.id === "age" && b.age) lines.push((f.label === "Age" ? "Age " : f.label + " ") + b.age);
        if (f.id === "county" && b.county) lines.push(b.county + (f.label === "County" ? " County" : ""));
        if (f.id === "target" && b.targetShow) lines.push((f.label === "Target Show" ? "Target: " : f.label + ": ") + b.targetShow);
        if (f.id === "numSheep" && b.numSheep) lines.push(b.numSheep + " " + (f.label === "# of Sheep" ? "sheep" : f.label));
        if (f.id === "osf" && b.osf) lines.push(f.label);
        if (f.id === "lambs") lines.push(lambs.length + " lamb" + (lambs.length === 1 ? "" : "s") + (lambs.length ? ": " + lambs.map(function (s) { return s.name || "Unnamed"; }).join(", ") : ""));
      });
      return h("div", { style: { minWidth: 0 } },
        h("span", { className: "text-sm", style: { color: INK, fontWeight: 600 } }, b.name),
        lines.length ? h("div", { className: "text-xs text-neutral-500 mt-0.5" }, lines.join(" · ")) : null,
        isOn("sl.roster.ex", "goals") && p.goals ? p.goals : null);
    }

    // ---- lamb list subline (Weights / Feeds / Exercise / Health pickers) ----
    function LambSub(p) {
      useFL();
      var s = p.sheep, d = yearData(curYear()), gid = "sl." + p.tab, parts = [];
      if (!regFor(gid)) return null;
      shown(gid).forEach(function (f) {
        if (f.id === "name") return;
        if (f.id === "showman" && s.showman) parts.push(s.showman);
        if (p.tab === "weights") {
          var w = sortedW((d.weights || {})[s.id]), lw = w[w.length - 1];
          if (f.id === "last") parts.push(lw ? lw.weight + " lb" : "no weigh-ins");
          if (f.id === "adg") { var a = adgOf(w); if (a != null) parts.push("ADG " + a.toFixed(2)); }
          if (f.id === "target" && lw && num(s.targetWeight) != null) { var t = num(s.targetWeight) - num(lw.weight); parts.push(t > 0 ? t.toFixed(0) + " lb to go" : "at target"); }
        }
        if (p.tab === "feeds") {
          var u = latest((d.feedLog || {})[s.id]);
          if (f.id === "products") parts.push(u ? feedLinesText(u) : "Not set");
          if (f.id === "started" && u) parts.push("since " + fmtShort(u.date));
        }
        if (p.tab === "exercise") {
          var ex = latest(((lsGet("sheepwrld:exercise") || {})[curYear()] || {})[s.id]);
          if (f.id === "program") parts.push(ex && ex.lines && ex.lines.length ? ex.lines.map(function (l) { return l.type; }).join(", ") : "Not set");
          if (f.id === "started" && ex) parts.push("since " + fmtShort(ex.date));
        }
        if (p.tab === "health") {
          var rs = ((d.records || {})[s.id] || []).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
          if (f.id === "lastTx" && rs[0]) parts.push((rs[0].product || rs[0].type) + " " + fmtShort(rs[0].date));
        }
      });
      if (!parts.length) return null;
      return h("div", { className: "text-[11px] text-neutral-500 truncate", style: { fontWeight: 400 } }, parts.join(" · "));
    }
    function hideWithdraw() { return !isOn("sl.health", "withdraw"); }

    // ---- result row / show line text (follow the field layout) ----
    function resultParts(r, sheep) {
      var s = (sheep || []).filter(function (x) { return x.id === r.sheepId; })[0] || {};
      var out = [];
      shown("sl.results").forEach(function (f) {
        if (f.id === "show" && r.showName) out.push(r.showName);
        if (f.id === "lamb" && s.name) out.push(s.name);
        if (f.id === "showedAs" && r.showedAs) out.push(r.showedAs);
        if (f.id === "exhibitor" && (r.exhibitor || s.showman)) out.push(r.exhibitor || s.showman);
      });
      return { text: out.join(" · "), placing: isOn("sl.results", "placing") };
    }
    function ResultText(p) { useFL(); return h("span", null, resultParts(p.r, p.sheep).text); }
    function ShowLine(p) {
      useFL();
      var s = p.show, parts = [];
      shown("sl.calendar").forEach(function (f) {
        if (f.id === "name") parts.push(s.name || "Show");
        if (f.id === "date" && s.date) parts.push(fmt(s.date));
        if (f.id === "place" && (s.city || s.state)) parts.push([s.city, s.state].filter(Boolean).join(", "));
        if (f.id === "judge" && s.judge) parts.push(nameOf("sl.calendar", "judge") === "Judge" ? "Judge: " + s.judge : nameOf("sl.calendar", "judge") + ": " + s.judge);
      });
      return h("span", null, parts.join(" · "), s.lastShow ? h("span", { style: { marginLeft: 6, fontSize: 11, color: "#22356B", fontWeight: 700 } }, "· Last show") : null);
    }
    function showGoingOn() { return isOn("sl.calendar", "going"); }

    // ---- feed amount input (amount + unit + ¼ ½ ¾) ----
    function AmountInput(p) {
      var l = p.line, set = p.onUpdate;
      var unit = l.unit || (l.qty != null ? "" : "") || "";
      // first time a line is edited: carry the old lbs/oz/amt into qty + unit
      var qty = l.qty;
      if (qty == null) {
        if (l.type === "Feed" && (l.lbs || l.oz)) { qty = fracStr((num(l.lbs) || 0) + (num(l.oz) || 0) / 16); unit = "lb"; }
        else if (l.amt) { qty = fracStr(num(l.amt)); unit = DEF_UNIT[l.type] || "oz"; }
        else qty = "";
      }
      if (!unit) unit = unitMemory()[l.product] || DEF_UNIT[l.type] || "lb";
      var units = UNITS.concat(customUnits().filter(function (u) { return UNITS.indexOf(u) < 0; }));
      if (units.indexOf(unit) < 0) units.push(unit);
      var addS = useState(false);
      function upd(patch) {
        var q = patch.qty !== undefined ? patch.qty : qty, u = patch.unit !== undefined ? patch.unit : unit;
        var o = { qty: q, unit: u };
        // keep the old fields filled too, so older app copies still read something sensible
        var n = parseQty(q);
        if (l.type === "Feed") { if (u === "lb" && n != null) { o.lbs = String(Math.floor(n)); o.oz = String(Math.round((n - Math.floor(n)) * 16)); } else if (u === "oz" && n != null) { o.lbs = "0"; o.oz = String(n); } else { o.lbs = ""; o.oz = ""; } }
        else o.amt = n != null ? String(n) : "";
        if (patch.unit !== undefined) rememberUnit(l.product, u);
        set(o);
      }
      function chip(fr) {
        return h("button", { type: "button", key: fr, onClick: function () { var n = parseQty(qty); var w = n == null ? 0 : Math.floor(n + 1e-9); upd({ qty: (w ? w + " " : "") + fr }); }, style: { border: "1px solid #3E64C8", background: "#fff", borderRadius: 999, padding: "2px 9px", fontSize: 13, color: "#22356B", fontWeight: 700 } }, fr === "1/4" ? "¼" : fr === "1/2" ? "½" : "¾");
      }
      var plenty = unit === "Plenty";
      return h("div", { style: { display: "flex", flexDirection: "column", gap: 6 } },
        h("div", { style: { display: "flex", gap: 6 } },
          plenty ? null : h("input", { value: qty, inputMode: "text", placeholder: "e.g. 1 1/2", onChange: function (e) { upd({ qty: e.target.value }); }, onBlur: function () { var c = cleanQty(qty); if (c !== qty) upd({ qty: c }); }, className: "w-full px-2.5 py-1.5 text-sm outline-none bg-white", style: { border: "1px solid #CDD3DD", borderRadius: 10, minWidth: 0, flex: "1 1 90px" } }),
          h("select", { value: unit, onChange: function (e) { if (e.target.value === "__add") { addS[1](true); return; } upd({ unit: e.target.value }); }, className: "px-2 py-1.5 text-sm outline-none bg-white", style: { border: "1px solid #CDD3DD", borderRadius: 10, flex: plenty ? "1 1 auto" : "0 0 104px" } },
            units.map(function (u) { return h("option", { key: u, value: u }, u === "gun" ? "gun(s)" : u); }), h("option", { value: "__add" }, "+ Add unit…"))),
        plenty ? null : h("div", { style: { display: "flex", gap: 6 } }, ["1/4", "1/2", "3/4"].map(chip), h("span", { style: { fontSize: 11, color: SOFT, alignSelf: "center" } }, "tap to add")),
        addS[0] ? h("div", { style: { display: "flex", gap: 6 } }, h("input", { autoFocus: true, placeholder: "New unit (e.g. scoop)", id: "gx-v90-newunit", className: "px-2.5 py-1.5 text-sm", style: { border: "1px solid #CDD3DD", borderRadius: 10, flex: 1 } }),
          h("button", { type: "button", onClick: function () { var v = (document.getElementById("gx-v90-newunit") || {}).value; v = String(v || "").trim(); if (v) { var cu = customUnits(); if (cu.indexOf(v) < 0) { cu.push(v); save("sheepwrld:feedunitlist", cu); } upd({ unit: v }); } addS[1](false); }, style: { border: "1px solid " + GOLD, background: "#E4E8EF", borderRadius: 999, padding: "4px 12px", fontWeight: 700 } }, "Add")) : null);
    }

    // ---- Feeds: By Exhibitor view ----
    function FeedsByExhibitor(p) {
      useFL();
      var exs = p.exhibitors || [], sheep = p.sheep || [], d = { feedLog: p.feedLog || {}, weights: {} };
      var groups = exs.map(function (e) { return { e: e, lambs: sheep.filter(function (s) { return norm(s.showman) === norm(e.name); }) }; });
      var loose = sheep.filter(function (s) { return !exs.some(function (e) { return norm(e.name) === norm(s.showman); }); });
      if (loose.length) groups.push({ e: { id: "_none", name: "No showman" }, lambs: loose });
      function mini(s) {
        var u = latest(d.feedLog[s.id]);
        return h("button", { key: s.id, type: "button", className: "w-full text-left", onClick: function () { p.onPick && p.onPick(s.id); }, style: { background: CREAM, border: "1px solid " + LINE, borderRadius: 12, padding: "8px 8px", fontSize: 12, color: INK, overflow: "hidden" } },
          h("div", { style: { fontWeight: 700, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, s.name || "Unnamed"),
          !u ? h("div", { style: { color: SOFT } }, "Not set") : null,
          u && isOn("sl.feeds", "products") ? (u.lines || []).map(function (l, i) { return h("div", { key: i, style: { display: "flex", gap: 6, alignItems: "baseline", lineHeight: 1.35 } }, h("span", { style: { color: "#22356B", fontWeight: 700, flex: "1 1 auto", minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, abbr(l.product || l.type)), h("span", { style: { flex: "0 0 auto", whiteSpace: "nowrap" } }, feedAmt(l))); }) : null,
          u && isOn("sl.feeds", "started") ? h("div", { style: { color: SOFT, marginTop: 2 } }, "since " + fmtShort(u.date)) : null);
      }
      return h("div", { className: "space-y-3" }, groups.filter(function (g) { return g.lambs.length; }).map(function (g) {
        return h("div", { key: g.e.id, style: { background: "#fff", border: "1px solid #E4E8EF", borderRadius: 12, padding: 10 } },
          h("div", { style: { fontWeight: 700, color: INK, marginBottom: 8 } }, g.e.name, h("span", { style: { fontWeight: 400, fontSize: 12, color: SOFT, marginLeft: 6 } }, g.lambs.length + " lamb" + (g.lambs.length === 1 ? "" : "s"))),
          h("div", { className: "gx-v90-two" }, g.lambs.map(mini)));
      }));
    }
    // short product name for the small cards ("Formula Of Champions – X-Factor Show Lamb Feed" → "X-Factor")
    function abbr(p) {
      if (p && window.gscFeedShort) return window.gscFeedShort(p);
      p = String(p || "");
      var parts = p.split(/\s+[–-]\s+/); if (parts.length > 1) p = parts[parts.length - 1];
      return p.replace(/\s*Show Lamb Feed$/i, "").trim();
    }
    function FeedsViewToggle() {
      useFL();
      var v = feedView();
      return h("div", { style: { display: "flex", gap: 6, marginBottom: 10 } }, pill("By Exhibitor", v === "ex", function () { setFeedView("ex"); }), pill("By Lamb", v === "lamb", function () { setFeedView("lamb"); }));
    }

    // ---- Settings: one card per tab --------------------------------------------
    function FieldEditor(p) {
      useFL();
      var gid = p.gid, lay = layout(gid), edS = useState(null), ed = edS[0];
      function put(list) { setGroup(gid, list); }
      return h("div", { "data-gsc-noview": "1" },
        h(DragList, { items: lay.map(function (f, i) { return { id: f.id, render: function () {
          return h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
            h("input", { type: "checkbox", checked: f.on, disabled: f.locked, onChange: function () { var a = lay.slice(); a[i] = Object.assign({}, f, { on: !f.on }); put(a); }, style: { width: 18, height: 18, accentColor: GOLD } }),
            ed === f.id ? h("input", { autoFocus: true, defaultValue: f.label, onBlur: function (e) { var a = lay.slice(); a[i] = Object.assign({}, f, { label: String(e.target.value || "").trim() || f.orig }); put(a); edS[1](null); }, onKeyDown: function (e) { if (e.key === "Enter") e.target.blur(); }, style: { flex: 1, minWidth: 0, border: "1px solid #CDD3DD", borderRadius: 8, padding: "3px 6px", fontSize: 14 } })
              : h("span", { style: { flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: f.on ? INK : "#9A9384" } }, f.label, f.label !== f.orig ? h("span", { style: { fontWeight: 400, fontSize: 11, color: SOFT, marginLeft: 6 } }, "(" + f.orig + ")") : null),
            ed === f.id ? null : h("button", { type: "button", onClick: function () { edS[1](f.id); }, style: { border: "none", background: "none", color: "#22356B", fontSize: 12, fontWeight: 700 } }, "Rename"));
        } }; }), onMove: function (ids) { var m = {}; lay.forEach(function (f) { m[f.id] = f; }); put(ids.map(function (id) { return m[id]; })); } }),
        h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 } },
          h("span", { style: { fontSize: 11, color: SOFT } }, "Checked fields show on the list before you tap. Everything stays saved and searchable."),
          h("button", { type: "button", onClick: function () { if (confirm("Reset " + (regFor(gid) ? regFor(gid).label : "this group") + " to the default fields?")) resetGroup(gid); }, style: { border: "1px solid #3E64C8", background: "#fff", borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 700, color: "#22356B", whiteSpace: "nowrap", marginLeft: 8 } }, "Reset to default")));
    }
    var OPEN = { tab: null, grp: null };
    function groupsFor(sec, tab) {
      var gs = REG.filter(function (g) { return g.sec === sec && g.tab === tab; });
      var seen = flAll().seen || {};
      Object.keys(seen).forEach(function (gid) { var s = seen[gid]; if (s.sec === sec && s.tab === tab && !regFor(gid) && !gs.some(function (g) { return g.id === gid; })) gs.push({ id: gid, label: titleCase(s.cols[0] || "Table") + " table", kind: "table" }); });
      return gs;
    }
    function FieldLayoutCards(p) {
      useFL();
      var sec = p.sec, s = useState(0), rr = function () { s[1](s[0] + 1); };
      var tabs = SEC_TABS[sec] || [];
      var tn = function (id, label) { try { return K.gxTabName ? K.gxTabName(sec === "sl" ? "show" : sec === "hd" ? "herd" : "of", id, label) : label; } catch (e) { return label; } };
      return h(Gn, { className: "mt-4" }, h(mn, null, "Fields on Each Tab"),
        h("div", { className: "text-[11px] text-neutral-400 mb-3" }, "Open a tab to choose what shows on its list or cards before you tap. Drag ☰ to change the order, tap Rename to change a label."),
        tabs.filter(function (t) { return groupsFor(sec, t[0]).length > 0; }).map(function (t) {
          var open = OPEN.tab === sec + ":" + t[0], gs = groupsFor(sec, t[0]);
          return h("div", { key: t[0], style: { borderTop: "1px solid #E4E8EF" } },
            h("button", { type: "button", onClick: function () { OPEN.tab = open ? null : sec + ":" + t[0]; OPEN.grp = null; rr(); }, style: { display: "flex", width: "100%", alignItems: "center", gap: 8, background: "none", border: "none", padding: "11px 2px", fontSize: 15, fontWeight: 700, color: INK, textAlign: "left" } },
              h("span", { style: { color: GOLD, width: 14 } }, open ? "▾" : "▸"), tn(t[0], t[1]), h("span", { style: { fontWeight: 400, fontSize: 12, color: SOFT, marginLeft: "auto" } }, gs.length ? gs.map(function (g) { return g.label; }).join(", ") : "")),
            open ? h("div", { style: { padding: "0 0 10px 18px" } },
              gs.length ? gs.map(function (g) {
                var go = OPEN.grp === g.id || gs.length === 1;
                return h("div", { key: g.id, style: { marginBottom: 6 } },
                  gs.length > 1 ? h("button", { type: "button", onClick: function () { OPEN.grp = go ? null : g.id; rr(); }, style: { display: "flex", width: "100%", alignItems: "center", gap: 8, background: "none", border: "none", padding: "8px 2px", fontSize: 14, fontWeight: 700, color: "#22356B", textAlign: "left" } }, h("span", { style: { width: 12 } }, go ? "▾" : "▸"), g.label) : null,
                  go ? h(FieldEditor, { gid: g.id }) : null);
              }) : h("div", { style: { fontSize: 12, color: SOFT, padding: "4px 0" } }, "Open the " + t[1] + " tab once and its columns will show up here.")) : null);
        }));
    }
    // a hosted copy of FieldEditor for the phone ⚙ sheet
    window.__gscV90FieldEditor = FieldEditor;

    // ---- Weekly Report sections switch ----
    function weeklyOn(id) { return isOn("sl.weekly", id); }

    function GxNull() { return null; }
    function isReorder(k) { return !!UI.reorder[k]; }
    function toggleReorder(k) { UI.reorder[k] = !UI.reorder[k]; uiBump(); }
    function ReorderToggle(p) { useFL(); return h(tt, { variant: "outline", onClick: function () { toggleReorder(p.k); } }, UI.reorder[p.k] ? "Done" : "Reorder"); }
    // panel header: Done closes the full panel again
    function InlineBar(p) {
      useFL();
      return h("div", { "data-v90-inline": "1", style: { display: "flex", justifyContent: "flex-end", marginBottom: 6 } },
        h(tt, { variant: "outline", onClick: function () { setInline(p.tab, null); } }, "Done"));
    }
    function inlineGate(tab, id) { return inlineOpen(tab, id); }
    function ShowCardText(p) {
      useFL();
      var s = p.show, lay = shown("sl.calendar"), parts = [], title = null;
      lay.forEach(function (f) {
        var v = "";
        if (f.id === "name") v = s.name || "Show";
        if (f.id === "date" && s.date) v = fmt(s.date);
        if (f.id === "place" && (s.city || s.state)) v = [s.city, s.state].filter(Boolean).join(", ");
        if (f.id === "judge" && s.judge) v = (f.label === "Judge" ? "Judge: " : f.label + ": ") + s.judge;
        if (!v || f.id === "going") return;
        if (title == null) title = v; else parts.push(v);
      });
      return h("div", null,
        h("span", { className: "text-sm", style: { color: INK, fontWeight: 600 } }, title || s.name || "Show"),
        s.lastShow ? h("span", { style: { marginLeft: 6, fontSize: 10, color: "#22356B", fontWeight: 700, border: "1px solid #3E64C8", borderRadius: 999, padding: "1px 7px" } }, "Last show") : null,
        parts.length ? h("div", { className: "text-xs text-neutral-500 mt-0.5" }, parts.join(" · ")) : null);
    }
    function ResultCardText(p) {
      useFL();
      var r = p.r, s = (p.sheep || []).filter(function (x) { return x.id === r.sheepId; })[0] || {}, parts = [], title = null;
      shown("sl.results").forEach(function (f) {
        var v = "";
        if (f.id === "show") v = r.showName || "";
        if (f.id === "lamb") v = s.name || "";
        if (f.id === "showedAs") v = r.showedAs || "";
        if (f.id === "exhibitor") v = r.exhibitor || s.showman || "";
        if (!v || f.id === "placing") return;
        if (title == null) title = v; else parts.push(v);
      });
      return h("div", null,
        h("span", { className: "text-sm", style: { color: INK, fontWeight: 600 } }, title || r.showName || "Result"),
        parts.length ? h("div", { className: "text-xs text-neutral-500 mt-0.5" }, parts.join(" · ")) : null,
        r.placing && isOn("sl.results", "placing") ? h("div", { className: "text-xs mt-1", style: { color: GOLD, fontWeight: 600 } }, r.placing) : null);
    }
    function LastShowBox(p) {
      var d = p.draft || {};
      return h("label", { style: { display: "flex", alignItems: "center", gap: 8, margin: "4px 0 12px", fontSize: 14, fontWeight: 600, color: INK } },
        h("input", { type: "checkbox", checked: !!d.lastShow, onChange: function () { p.setDraft(Object.assign({}, d, { lastShow: !d.lastShow })); }, style: { width: 18, height: 18, accentColor: GOLD } }),
        "Last show of the season", h("span", { style: { fontWeight: 400, fontSize: 12, color: SOFT } }, "(weigh-in reminders stop once each lamb's results are in)"));
    }
    return { GxNull: GxNull, isReorder: isReorder, toggleReorder: toggleReorder, ReorderToggle: ReorderToggle, InlineBar: InlineBar, inlineOpen: inlineGate, ShowCardText: ShowCardText, ResultCardText: ResultCardText, LastShowBox: LastShowBox, feedView: feedView, setFeedView: setFeedView, DragList: DragList, ReorderBtn: ReorderBtn, ReorderExhibitors: ReorderExhibitors, ReorderSheep: ReorderSheep, ReorderHerd: ReorderHerd, ExCardBody: ExCardBody, LambSub: LambSub, hideWithdraw: hideWithdraw, ResultText: ResultText, resultParts: resultParts, ShowLine: ShowLine, showGoingOn: showGoingOn, AmountInput: AmountInput, FeedsByExhibitor: FeedsByExhibitor, FeedsViewToggle: FeedsViewToggle, FieldLayoutCards: FieldLayoutCards, FieldEditor: FieldEditor, weeklyOn: weeklyOn, useFL: useFL };
  };

  // ---- the phone ⚙ sheet: the same field list as Settings (turn on/off, ↑ ↓ to move) ----
  function openFieldSheet(gid) {
    var bd = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99990;");
    var s = el("div", "position:fixed;left:0;right:0;bottom:0;z-index:99991;background:#fff;border-radius:20px 20px 0 0;padding:10px 14px calc(14px + env(safe-area-inset-bottom));max-height:82vh;overflow:auto;box-shadow:0 -8px 30px rgba(0,0,0,.3);font-family:" + FONT + ";");
    var g = regFor(gid);
    function close() { bd.remove(); s.remove(); }
    function draw() {
      var lay = layout(gid);
      s.innerHTML = '<div style="width:40px;height:5px;border-radius:3px;background:#ddd;margin:2px auto 8px"></div><div style="' + LBL + 'font-size:13px;padding:2px 4px 8px;border-bottom:1px solid #eee;margin-bottom:6px">Fields — ' + esc(g ? g.label : "this table") + '</div><div style="font-size:12px;color:' + SOFT + ';margin-bottom:6px">Same as Settings → Tabs, Columns &amp; Layout. Changes show on every device.</div>';
      lay.forEach(function (f, i) {
        var r = el("div", "display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid #E4E8EF;");
        var cb = el("input", "width:20px;height:20px;accent-color:#1C3F99;"); cb.type = "checkbox"; cb.checked = f.on; cb.disabled = f.locked;
        cb.onchange = function () { var a = layout(gid); a[i] = Object.assign({}, a[i], { on: cb.checked }); setGroup(gid, a); draw(); };
        r.appendChild(cb);
        r.appendChild(el("div", "flex:1;font-size:15px;font-weight:600;color:" + (f.on ? INK : "#9A9384") + ";", esc(f.label)));
        [["↑", -1], ["↓", 1]].forEach(function (x) {
          var b = el("button", "border:1px solid #3E64C8;background:#fff;border-radius:999px;width:34px;height:30px;color:#22356B;", x[0]); b.type = "button";
          var j = i + x[1];
          if (f.fixed || j < 0 || j >= lay.length || lay[j].fixed) { b.disabled = true; b.style.opacity = ".3"; }
          else b.onclick = function () { var a = layout(gid); var t = a[i]; a[i] = a[j]; a[j] = t; setGroup(gid, a); draw(); };
          r.appendChild(b);
        });
        s.appendChild(r);
      });
      var done = el("button", BTN_GOLD + "width:100%;margin-top:12px;", "Done"); done.type = "button"; done.onclick = close; s.appendChild(done);
    }
    bd.onclick = close;
    draw();
    document.body.appendChild(bd); document.body.appendChild(s);
  }
})();
