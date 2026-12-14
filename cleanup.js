/* v39: one-time cleanup of sale-import notes (Ian, 12/14/2026)
   Removes from sale lots, Lamb Roster lambs and Herd Roster / Breeding ewes:
     - "From <sale> (<date>), Lot N"           - "Catalog DOB ... changed by the import"
     - "Added from <sale>"                      - "Price: $0"
     - sale write-ups, "Special Terms ...", "Sale Contact ..." on lambs/lots that came from a sale
   Keeps "Dam: ..." lines and anything about the buyer or the price.
   Runs once, after the first sync, on the first phone that opens this version; a synced marker stops
   it everywhere else. A copy of the old records is kept on that phone (wcl:__backup:before-notes-cleanup). */
(function () {
  var FLAG = "sheepwrld:cleanup:salenotes-2026-12-14";
  var P = "wcl:";
  function done() { try { return localStorage.getItem(P + FLAG) === "true"; } catch (e) { return true; } }
  var DROP = [/^From .+, Lot\s*\S+\s*$/i, /^Catalog DOB .*changed by the import\.?$/i, /^Added from .+$/i, /^Price:\s*\$?0(\.0+)?$/i, /^Special Terms/i, /^Sale Contact/i];
  var KEEP = /^Dam\s*:|sold to|buyer|bought|purchas|\$\s*[1-9]/i;
  function isSaleNote(t) { return /(^|\n)From .+, Lot\s*\S+/i.test(t || ""); }
  function clean(text, fromSale) {
    if (!text || typeof text !== "string") return text;
    var lines = text.split("\n"), out = [];
    lines.forEach(function (ln) {
      var parts = ln.split(" · ").filter(function (p) {
        var t = p.trim(); if (!t) return false;
        if (DROP.some(function (re) { return re.test(t); })) return false;
        if (fromSale && !KEEP.test(t)) return false;
        return true;
      });
      if (parts.length) out.push(parts.join(" · "));
    });
    return out.join("\n");
  }
  function fixList(arr, field, saleTest) {
    var n = 0;
    (arr || []).forEach(function (r) {
      if (!r || typeof r[field] !== "string" || !r[field]) return;
      var nv = clean(r[field], saleTest(r));
      if (nv !== r[field]) { r[field] = nv; n++; }
    });
    return n;
  }
  function run() {
    if (done() || window.__wlNotesClean) return;
    try { if (localStorage.getItem(P + "sheepwrld:reset:2026-11-23a") !== "true") return; } catch (e) { return; }
    window.__wlNotesClean = 1;
    var keys = [], bk = {}, changed = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && /^wcl:sheepwrld:(herd|of:wallen)(@[\w-]+)?$/.test(k)) keys.push(k.slice(P.length));
    }
    keys.forEach(function (k) {
      var raw = localStorage.getItem(P + k), v; bk[k] = raw;
      try { v = JSON.parse(raw); } catch (e) { return; }
      if (!v || typeof v !== "object") return;
      var n = 0;
      if (/^sheepwrld:of:/.test(k)) {
        (v.sales || []).forEach(function (s) { n += fixList(s.lots, "comments", function () { return true; }); });
        n += fixList(v.roster, "notes", function (r) { return !!r.fromLot || isSaleNote(r.notes); });
        n += fixList(v.ewes, "notes", function () { return false; });
      } else {
        n += fixList(v.herdSheep, "notes", function () { return false; });
      }
      if (n) {
        var s = JSON.stringify(v);
        try { localStorage.setItem(P + k, s); } catch (e) {}
        try { window.__gscSyncPush && window.__gscSyncPush(k, s); } catch (e) {}
        changed += n;
      }
    });
    try { localStorage.setItem(P + "__backup:before-notes-cleanup", JSON.stringify({ created: new Date().toISOString(), data: bk })); } catch (e) {}
    try { localStorage.setItem(P + FLAG, "true"); } catch (e) {}
    try { window.__gscSyncPush && window.__gscSyncPush(FLAG, "true"); } catch (e) {}
    window.__wlNotesCleaned = changed;
    if (changed) setTimeout(function () { location.reload(); }, 1200);
  }
  if (done()) return;
  if (window.__gscSyncFirstDone) setTimeout(run, 500);
  else window.addEventListener("gsc-sync-first", function () { setTimeout(run, 500); });
})();
