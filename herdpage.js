// herdpage.js — Wallen: tap an animal on Herd rosters → its page (ported from Gehret expage.js v130): tap an exhibitor (or its View) → exhibitor page; tap a sheep row → lamb page.
// Spec: claude/cards-walkthrough-spec.md. List views stay the same; Edit / PDF / Copy / Delete / full profile use the app's own buttons.
// Showmen (code login) keep today's views. To turn off, remove the <script src="./expage.js"> line.
(function () {
  "use strict";
  if (window.__gscExPage) return; window.__gscExPage = true;
  var INK = "#0F1115", GOLD = "#3E64C8", GOLD2 = "#C3C9D3", GOLDD = "#1C3F99", CREAM = "#F3F5F9", LINE = "#C3C9D3", SOFT = "#5B6270";
  var SHEEP = "M544,20 L538,15 L526,11 L462,9 L456,11 L441,26 L438,26 L416,15 L408,16 L402,19 L401,26 L404,35 L414,45 L420,48 L437,51 L442,56 L443,60 L440,99 L435,131 L430,142 L420,150 L338,162 L157,180 L143,185 L133,199 L112,238 L101,263 L99,276 L100,317 L97,325 L86,338 L51,362 L38,376 L31,403 L18,474 L18,483 L21,489 L42,505 L63,517 L88,517 L103,515 L111,510 L115,492 L122,419 L127,396 L133,384 L184,324 L194,315 L202,316 L241,337 L254,340 L264,340 L269,344 L273,344 L408,300 L417,299 L420,302 L422,309 L422,461 L427,474 L434,480 L441,483 L462,486 L471,493 L482,497 L498,497 L509,494 L511,490 L494,299 L495,276 L499,267 L507,257 L510,235 L510,204 L502,150 L499,85 L503,77 L546,38 L547,26Z";
  var LAMB = '<svg viewBox="-20 -20 616 572" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="' + SHEEP + '"/></svg>';
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : null; }
  function dnum(s) {
    if (!s) return null; s = String(s).trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
    m = /^(\d{4})-(\d{1,2})$/.exec(s); if (m) return new Date(+m[1], +m[2] - 1, 1, 12).getTime(); // month and year only
    m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/.exec(s); if (m) { var y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[1] - 1, +m[2], 12).getTime(); }
    var t = Date.parse(s); return isFinite(t) ? t : null;
  }
  var DAY = 864e5;
  function today0() { var d = new Date(); d.setHours(12, 0, 0, 0); return d.getTime(); }
  function iso(t) { var d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fmtD(s) { var mo = /^(\d{4})-(\d{1,2})$/.exec(String(s || "")); if (mo) return (+mo[2]) + "/" + mo[1]; var t = dnum(s); if (t == null) return s || ""; var d = new Date(t); return (d.getMonth() + 1) + "/" + d.getDate() + "/" + String(d.getFullYear()).slice(2); }
  function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function isSM() { return !!window.__gscShowman; }
  function SB() { return window.gscSB || null; }
  function sheepName(s) { return s.name || s.nickname || s.lEar || s.rEar || s.tag || "Lamb"; }
  function tagOf(s) { return s.lEar || s.rEar || s.tag || s.scrapie || ""; }
  function fl(gid) { try { return window.gscFL.shown(gid); } catch (e) { return null; } }
  function fiberKey(el) {
    for (var k in el) if (k.indexOf("__reactFiber") === 0) { var f = el[k], n = 0; while (f && n < 3) { if (f.key != null) return f.key; f = f.return; n++; } }
    return null;
  }

  // ---------- data helpers ----------
  function wts(id) {
    var w = (SB() && SB().i) || {};
    return (w[id] || []).map(function (x) { return { t: dnum(x.date), w: num(x.weight), date: x.date }; })
      .filter(function (x) { return x.t != null && x.w != null; }).sort(function (a, b) { return a.t - b.t; });
  }
  function adg(l) { if (l.length < 2) return null; var a = l[0], b = l[l.length - 1], dd = (b.t - a.t) / DAY; return dd > 0 ? (b.w - a.w) / dd : null; }
  function placeRank(p) {
    p = String(p || "").toLowerCase();
    if (/reserve\s+(grand|supreme)/.test(p)) return 0.2; if (/(grand|supreme)/.test(p)) return 0.1;
    if (/reserve/.test(p)) return 0.4; if (/champion/.test(p)) return 0.3;
    var m = /(\d+)/.exec(p); return m ? +m[1] : 99;
  }
  function results(id) { return ((SB() && SB().h) || []).filter(function (r) { return r && r.sheepId === id; }); }
  function showOf(r) { return ((SB() && SB().u) || []).filter(function (x) { return x.id === r.showId || (r.showName && x.name === r.showName); })[0] || null; }
  function best(ids) {
    var b = null;
    ids.forEach(function (id) { results(id).forEach(function (r) { if (!r.placing && !r.showedAs) return; if (!b || placeRank(r.placing) < placeRank(b.r.placing)) b = { r: r, id: id }; }); });
    return b;
  }
  function lastFeed(ids) {
    var b = null, fd = (SB() && SB().d) || {};
    ids.forEach(function (id) { (fd[id] || []).forEach(function (f) { var t = dnum(f.date); if (t != null && (!b || t > b.t)) b = { t: t, id: id }; }); });
    return b;
  }
  function sheepById(id) { return (((SB() && SB().a) || []).filter(function (s) { return s && s.id === id; })[0]) || null; }
  function exById(id) { return (((SB() && SB().t) || []).filter(function (e) { return e && e.id === id; })[0]) || null; }
  function lambsOf(ex) { return ((SB() && SB().a) || []).filter(function (s) { return s && norm(s.showman) === norm(ex.name); }); }
  function nextShowFor(ids) {
    var t0 = today0();
    return ((SB() && SB().u) || []).filter(function (s) {
      var t = dnum(s.date); if (t == null || t < t0) return false;
      var going = (s.attendees || []).concat(s.sheepIds || []); return ids.some(function (id) { return going.indexOf(id) >= 0; });
    }).sort(function (a, b) { return dnum(a.date) - dnum(b.date); })[0] || null;
  }
  function targetDateOf(s, ex) { return s.targetDate || s.targetShowDate || (ex && ex.targetShowDate) || ""; }
  function save(patch) {
    var b = SB(); if (!b) return;
    var t = patch.t || b.t, i = patch.i || b.i;
    if (patch.t) b.r(t); if (patch.i) b.o(i);
    b.g(t, b.a, i, b.s, b.u, b.d, b.p, b.h);
  }
  function addWeights(list) {
    var b = SB(); if (!b || !list.length) return;
    var w = Object.assign({}, b.i);
    list.forEach(function (x) { w[x.id] = (w[x.id] || []).concat([{ id: rid(), date: x.date, weight: x.weight }]).sort(function (a, c) { return new Date(a.date) - new Date(c.date); }); });
    save({ i: w });
  }

  // ---------- CSS ----------
  var css = [
    "html.gsc-xp .gx-body{display:none!important}",
    "html:not(.gsc-xp) #gsc-xp{display:none!important}",
    "#gsc-xp{max-width:46rem;margin:0 auto;padding:6px 14px 24px;box-sizing:border-box;color:" + INK + ";font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;overflow-x:hidden}",
    "#gsc-xp .xp-top{display:flex;align-items:center;gap:10px;margin:4px 0 8px;min-width:0}",
    "#gsc-xp .xp-bk{width:38px;height:38px;flex-shrink:0;border-radius:50%;border:1px solid " + GOLD + ";background:none;color:" + GOLD2 + ";font-size:24px;line-height:1;padding:0 0 3px;cursor:pointer}",
    "#gsc-xp .xp-crumb{color:" + GOLD + ";font-size:12px;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#gsc-xp .xp-ttl{color:" + CREAM + ";font:700 24px/1.15 Georgia,'Times New Roman',serif;overflow-wrap:anywhere}",
    "#gsc-xp .xp-sub{color:" + GOLD2 + ";font-size:13px;line-height:1.5;margin:0 4px 12px;overflow-wrap:anywhere}",
    "#gsc-xp .xp-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:6px}",
    "#gsc-xp .xp-tile{background:#fff;border:1px solid " + LINE + ";border-radius:16px;padding:11px 12px;min-width:0}",
    "#gsc-xp .xp-k{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:" + GOLDD + ";font-weight:700}",
    "#gsc-xp .xp-v{font-size:22px;font-weight:800;line-height:1.2;margin-top:3px;overflow-wrap:anywhere}",
    "#gsc-xp .xp-s{font-size:12px;color:" + SOFT + ";margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#gsc-xp .xp-h{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:" + GOLD + ";font-weight:700;margin:16px 4px 8px}",
    "#gsc-xp .xp-card{background:#fff;border:1px solid " + LINE + ";border-radius:16px;padding:6px 14px;margin-bottom:6px;min-width:0}",
    "#gsc-xp .xp-goal{display:flex;gap:10px;align-items:center;padding:8px 0;font-size:14.5px;border-top:1px solid #F1EBDD;cursor:pointer}",
    "#gsc-xp .xp-goal:first-child{border-top:0}",
    "#gsc-xp .xp-goal input{width:20px;height:20px;accent-color:" + GOLD + ";flex-shrink:0}",
    "#gsc-xp .xp-goal span{min-width:0;overflow-wrap:anywhere}",
    "#gsc-xp .xp-goal small{color:" + GOLDD + ";font-size:12px}",
    "#gsc-xp .xp-date{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #F1EBDD}",
    "#gsc-xp .xp-date span{font-size:12.5px;color:" + SOFT + ";font-weight:600}",
    "#gsc-xp input.xp-in{border:1px solid #DDD8CC;border-radius:10px;padding:7px 10px;font-size:16px;background:#fff;color:" + INK + ";box-sizing:border-box;min-width:0}",
    "#gsc-xp .xp-lm{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #F1EBDD;min-width:0}",
    "#gsc-xp .xp-lm:first-of-type{border-top:0}",
    "#gsc-xp .xp-ico{width:40px;height:40px;border-radius:12px;background:" + INK + ";color:" + GOLD2 + ";display:flex;align-items:center;justify-content:center;flex-shrink:0}",
    "#gsc-xp .xp-lt{flex:1;min-width:0;cursor:pointer}",
    "#gsc-xp .xp-lt b{display:block;font-size:15.5px}",
    "#gsc-xp .xp-lt small{display:block;color:" + SOFT + ";font-size:12.5px;line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#gsc-xp .xp-lm input.xp-in{width:74px;flex-shrink:0;text-align:center}",
    "#gsc-xp .xp-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid #F1EBDD;font-size:14.5px;min-width:0}",
    "#gsc-xp .xp-row:first-child{border-top:0}",
    "#gsc-xp .xp-row span{color:" + SOFT + ";flex-shrink:0}",
    "#gsc-xp .xp-row b{font-weight:600;text-align:right;min-width:0;overflow-wrap:anywhere}",
    "#gsc-xp .xp-kid b{text-align:left;font-weight:700;color:" + INK + "}",
    "#gsc-xp .xp-yr{display:flex;align-items:center;gap:10px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:" + GOLD + ";font-weight:700;padding:12px 0 4px}",
    "#gsc-xp .xp-yr:first-child{padding-top:6px}#gsc-xp .xp-yr::after{content:'';flex:1;height:1px;background:" + GOLD + ";opacity:.45}",
    "#gsc-xp .xp-yr + .xp-row{border-top:0}",
    "#gsc-xp .xp-kid span{flex-shrink:1;text-align:right;font-weight:400;color:" + SOFT + ";min-width:0;overflow-wrap:anywhere}",
    "#gsc-xp .xp-note{font-size:14.5px;padding:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}",
    "#gsc-xp .xp-empty{font-size:13px;color:" + SOFT + ";padding:8px 0}",
    "#gsc-xp .xp-gp{background:linear-gradient(180deg,#3E64C8,#1C3F99);color:#fff;border:0;border-radius:999px;padding:9px 18px;font-weight:700;font-size:14px;cursor:pointer}",
    "#gsc-xp .xp-op{background:#fff;color:" + GOLDD + ";border:1px solid #D9C089;border-radius:999px;padding:8px 16px;font-weight:700;font-size:14px;cursor:pointer}",
    "#gsc-xp .xp-op.del{color:#8C4A4A;border-color:#E0B9B9}",
    "#gsc-xp .xp-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:12px 0 4px}",
    "#gsc-xp .xp-saverow{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0 10px}",
    "#gsc-xp .xp-msg{font-size:12.5px;color:#3B6D11;min-width:0}"
  ].join("\n");
  var st = document.createElement("style"); st.id = "gsc-xp-css"; st.textContent = css; document.head.appendChild(st);

  // ---------- page shell ----------
  var cur = null; // {kind:'ex'|'lamb', id, from}
  var bypass = false;
  function box() {
    var body = document.querySelector(".gx-body"); if (!body) return null;
    var b = document.getElementById("gsc-xp");
    if (!b) { b = document.createElement("div"); b.id = "gsc-xp"; b.setAttribute("data-gsc-noview", ""); b.addEventListener("click", onClick); b.addEventListener("change", onChange); }
    if (b.parentNode !== body.parentNode || b.nextSibling !== body) body.parentNode.insertBefore(b, body);
    return b;
  }
  function open(kind, id, from) {
    if (isSM()) return false;
    if (kind === "rec") { if (!id || !id.rec) return false; }
    else if (kind === "ex" ? !exById(id) : !sheepById(id)) return false;
    cur = { kind: kind, id: id, from: from || null }; lastMsg = "";
    document.documentElement.classList.remove("gsc-today");
    document.documentElement.classList.add("gsc-xp");
    render(); try { window.scrollTo(0, 0); } catch (e) {}
    return true;
  }
  function close() {
    if (cur && cur.from) { var f = cur.from; cur = null; open(f.kind, f.id); return; }
    cur = null; document.documentElement.classList.remove("gsc-xp");
  }
  function closeAll() { cur = null; document.documentElement.classList.remove("gsc-xp"); }
  function top(crumb, title, sub) {
    return '<div class="xp-top"><button type="button" class="xp-bk" data-a="back" aria-label="Back">‹</button><div style="min-width:0"><div class="xp-crumb">' + esc(crumb) + '</div><div class="xp-ttl">' + esc(title) + "</div></div></div>" + (sub ? '<div class="xp-sub">' + sub + "</div>" : "");
  }
  function tile(k, v, s, ewe, sire) {
    if (sire) return '<div class="xp-tile wl-damtile" role="button" tabindex="0" data-sire="' + esc(sire) + '"><div class="xp-k">' + esc(k) + '</div><div class="xp-v">' + esc(v) + '</div><div class="xp-s">Tap for pedigree tree ›</div></div>';
    var link = ewe && eweFor(ewe);
    return '<div class="xp-tile' + (link ? ' wl-damtile" role="button" tabindex="0" data-ewe="' + esc(ewe) : "") + '"><div class="xp-k">' + esc(k) + '</div><div class="xp-v">' + esc(v) + '</div><div class="xp-s">' + esc(link ? "Tap to open her card ›" : (s || "")) + "</div></div>";
  }
  function weighBox(lambs, ex) {
    var h = '<div class="xp-card"><div class="xp-date"><span>Weigh date</span><input type="date" class="xp-in" data-f="wdate" value="' + iso(today0()) + '"></div>';
    if (!lambs.length) h += '<div class="xp-empty">No lambs list this exhibitor as Showman yet.</div>';
    lambs.forEach(function (s) { h += lambLine(s, ex, true); });
    if (lambs.length) h += '<div class="xp-saverow"><span class="xp-msg" data-f="msg">' + esc(lastMsg) + '</span><button type="button" class="xp-gp" data-a="saveW">Save weights</button></div>';
    return h + "</div>";
  }
  function lambLine(s, ex, withInput) {
    var lay = fl("sl.roster.exlamb") || [], lines = [], l = wts(s.id), lw = l[l.length - 1], a = adg(l), td = dnum(targetDateOf(s, ex)), t0 = today0();
    var val = {
      breed: s.breed || "", sex: s.sex || "", tag: tagOf(s) ? "Tag " + tagOf(s) : "",
      weight: lw ? lw.w + " lb" : "No weights yet", adg: a != null ? "ADG " + a.toFixed(2) : "",
      days: td != null && td >= t0 ? Math.round((td - t0) / DAY) + " days to show" : "",
      pace: "", best: ""
    };
    var tw = num(s.targetWeight);
    if (lw && a != null && td != null && td >= t0) val.pace = "on pace " + Math.round(lw.w + a * (td - lw.t) / DAY) + (tw != null ? " / " + tw : "");
    var b = best([s.id]); val.best = b ? b.r.placing || b.r.showedAs || "" : "none yet";
    var PAIR = { breed: "sex", weight: "adg" };
    var labelled = { tag: 1, best: 1 };
    for (var i = 0; i < lay.length; i++) {
      var f = lay[i], v = val[f.id]; if (v === undefined) continue;
      if (f.id === "tag" && v && f.label !== "Tag") v = f.label + " " + tagOf(s);
      if (f.id === "best") v = f.label.replace(/ placing$/i, "") + ": " + v;
      var nx = lay[i + 1], line = v;
      if (PAIR[f.id] && nx && nx.id === PAIR[f.id]) { var v2 = val[nx.id]; line = [v, v2].filter(Boolean).join(" · "); i++; }
      if (line) lines.push(line);
    }
    return '<div class="xp-lm"><div class="xp-ico">' + LAMB + '</div><div class="xp-lt" data-a="lamb" data-id="' + esc(s.id) + '"><b>' + esc(sheepName(s)) + "</b>" + lines.map(function (x) { return "<small>" + esc(x) + "</small>"; }).join("") + "</div>" +
      (withInput ? '<input type="number" inputmode="decimal" step="0.1" class="xp-in" data-w="' + esc(s.id) + '" placeholder="lb" aria-label="Weight for ' + esc(sheepName(s)) + '">' : "") + "</div>";
  }

  // ---------- exhibitor page ----------
  function renderEx(b, ex) {
    var lambs = lambsOf(ex), ids = lambs.map(function (s) { return s.id; }), t0 = today0();
    var sub1 = [ex.age ? "Age " + ex.age : "", ex.county ? ex.county + " County" : "", ex.numSheep ? ex.numSheep + " sheep" : "", ex.osf ? "OSF ✓" : ""].filter(Boolean).join(" · ");
    var sub2 = [ex.targetShow ? "Target: " + ex.targetShow : "", ex.targetShowDate ? fmtD(ex.targetShowDate) : "", ex.code ? "Code " + ex.code : ""].filter(Boolean).join(" · ");
    var h = top("Show Lambs › Roster › Exhibitors", ex.name || "Exhibitor", [esc(sub1), esc(sub2)].filter(Boolean).join("<br>"));
    // tiles
    var ns, nsSub, td = dnum(ex.targetShowDate);
    if (td != null && td >= t0) { var dd = Math.round((td - t0) / DAY); ns = dd === 0 ? "Today" : dd + (dd === 1 ? " day" : " days"); nsSub = (ex.targetShow || "Target show") + " · target"; }
    else { var nx = nextShowFor(ids); if (nx) { var d2 = Math.round((dnum(nx.date) - t0) / DAY); ns = d2 === 0 ? "Today" : d2 + (d2 === 1 ? " day" : " days"); nsSub = nx.name || "Show"; } else { ns = "—"; nsSub = "No show set"; } }
    var g = []; ids.forEach(function (id) { var a = adg(wts(id)); if (a != null) g.push(a); });
    var ga = g.length ? (g.reduce(function (x, y) { return x + y; }, 0) / g.length).toFixed(2) : "—";
    var bp = best(ids), lf = lastFeed(ids);
    h += '<div class="xp-tiles">' + tile("Next show", ns, nsSub) + tile("Avg ADG", ga, g.length ? lambs.length + (lambs.length === 1 ? " lamb" : " lambs") + " · lb/day" : "Needs 2 weigh-ins") +
      tile("Best placing", bp ? (bp.r.placing || bp.r.showedAs) : "—", bp ? sheepName(sheepById(bp.id) || {}) + " · " + (bp.r.showName || (showOf(bp.r) || {}).name || "") : "No results this year") +
      tile("Last feed change", lf ? Math.round((t0 - lf.t) / DAY) + " days" : "—", lf ? sheepName(sheepById(lf.id) || {}) + " · " + fmtD(iso(lf.t)) : "No feed logged") + "</div>";
    var goals = (ex.goals || []).filter(function (x) { return x && String(x.text || "").trim(); });
    if (goals.length) {
      h += '<div class="xp-h">Goals</div><div class="xp-card">';
      goals.forEach(function (x) { h += '<label class="xp-goal"><input type="checkbox" data-goal="' + esc(x.id) + '"' + (x.done ? " checked" : "") + '><span style="' + (x.done ? "text-decoration:line-through;color:" + SOFT : "") + '">' + esc(x.text) + (x.show ? ' <small>· ' + esc(x.show) + "</small>" : "") + "</span></label>"; });
      h += "</div>";
    }
    h += '<div class="xp-h">Lambs · tap to open · log a weight</div>' + weighBox(lambs, ex);
    if (String(ex.notes || "").trim()) h += '<div class="xp-h">Notes · private</div><div class="xp-card"><div class="xp-note">' + esc(ex.notes) + "</div></div>";
    h += '<div class="xp-acts"><button type="button" class="xp-op" data-a="more" data-m="Edit">Edit</button><button type="button" class="xp-op" data-a="more" data-m="PDF">PDF</button><button type="button" class="xp-op" data-a="more" data-m="Copy to another year">Copy to year</button><button type="button" class="xp-op del" data-a="more" data-m="Delete">Delete</button></div>';
    b.innerHTML = h;
  }

  // ---------- lamb page (Sheep Roster) ----------
  function renderLamb(b, s) {
    var ex = ((SB() && SB().t) || []).filter(function (e) { return norm(e.name) === norm(s.showman); })[0] || null;
    var l = wts(s.id), lw = l[l.length - 1], a = adg(l), t0 = today0(), td = dnum(targetDateOf(s, ex)), tw = num(s.targetWeight);
    var sub1 = [s.breed, s.sex, tagOf(s) ? "Tag " + tagOf(s) : ""].filter(Boolean).join(" · ");
    var sub2 = [s.showman ? "Showman: " + s.showman : "", td != null ? "Target " + fmtD(iso(td)) + (tw != null ? " · " + tw + " lb" : "") : ""].filter(Boolean).join(" · ");
    var h = top(cur.from ? "Show Lambs › Roster › " + ((exById(cur.from.id) || {}).name || "Exhibitor") : "Show Lambs › Roster › Sheep Roster", sheepName(s), [esc(sub1), esc(sub2)].filter(Boolean).join("<br>"));
    var dts = td != null && td >= t0 ? Math.round((td - t0) / DAY) : null;
    var pace = lw && a != null && td != null && td >= t0 ? Math.round(lw.w + a * (td - lw.t) / DAY) : null;
    var bp = best([s.id]);
    h += '<div class="xp-tiles">' + tile("Latest weight", lw ? lw.w + " lb" : "—", lw ? fmtD(lw.date) : "No weights yet") + tile("ADG", a != null ? a.toFixed(2) : "—", a != null ? "lb/day · " + l.length + " weigh-ins" : "Needs 2 weigh-ins") +
      tile("Days to show", dts != null ? dts + (dts === 1 ? " day" : " days") : "—", pace != null ? "On pace " + pace + (tw != null ? " / " + tw + " lb" : " lb") : "No target date") +
      tile("Best placing", bp ? (bp.r.placing || bp.r.showedAs) : "—", bp ? (bp.r.showName || (showOf(bp.r) || {}).name || "") : "No results yet") + "</div>";
    h += '<div class="xp-h">Log a weight</div><div class="xp-card"><div class="xp-date"><span>Weigh date</span><input type="date" class="xp-in" data-f="wdate" value="' + iso(today0()) + '"></div>' +
      '<div class="xp-lm"><div class="xp-ico">' + LAMB + '</div><div class="xp-lt"><b>' + esc(sheepName(s)) + "</b><small>" + (lw ? "Last " + lw.w + " lb · " + fmtD(lw.date) : "No weights yet") + '</small></div><input type="number" inputmode="decimal" step="0.1" class="xp-in" data-w="' + esc(s.id) + '" placeholder="lb" aria-label="Weight"></div>' +
      '<div class="xp-saverow"><span class="xp-msg" data-f="msg">' + esc(lastMsg) + '</span><button type="button" class="xp-gp" data-a="saveW">Save weight</button></div></div>';
    var rows = [["Sire", s.sire], ["Dam", s.dam], ["Breeder", s.breeder], ["Birthdate", s.birthdate ? fmtD(s.birthdate) : ""], ["L Ear", s.lEar], ["R Ear", s.rEar], ["County", s.county], ["Price", s.price ? "$" + String(s.price).replace(/^\$/, "") : ""]].filter(function (r) { return r[1]; });
    if (rows.length) { h += '<div class="xp-h">Details</div><div class="xp-card">'; rows.forEach(function (r) { h += '<div class="xp-row"><span>' + esc(r[0]) + "</span><b>" + esc(r[1]) + "</b></div>"; }); h += "</div>"; }
    var rs = results(s.id);
    h += '<div class="xp-h">Show results</div><div class="xp-card">';
    if (!rs.length) h += '<div class="xp-empty">No results yet this year.</div>';
    rs.forEach(function (r) { var sh = showOf(r); h += '<div class="xp-row"><span>' + esc(r.showName || (sh && sh.name) || "Show") + (sh && sh.date ? " · " + fmtD(sh.date) : "") + "</span><b>" + esc([r.placing, r.showedAs].filter(Boolean).join(" · ") || "—") + "</b></div>"; });
    h += "</div>";
    if (String(s.notes || "").trim()) h += '<div class="xp-h">Notes</div><div class="xp-card"><div class="xp-note">' + esc(s.notes) + "</div></div>";
    h += '<div class="xp-acts"><button type="button" class="xp-op" data-a="full">Full profile</button><button type="button" class="xp-op" data-a="sedit">Edit</button></div>';
    b.innerHTML = h;
  }
  function render() {
    if (!cur) return;
    var b = box(); if (!b) return;
    if (cur.kind === "rec") { renderRec(b, cur.id); return; }
    if (cur.kind === "ex") { var ex = exById(cur.id); if (!ex) return closeAll(); renderEx(b, ex); }
    else { var s = sheepById(cur.id); if (!s) return closeAll(); renderLamb(b, s); }
  }

  // ---------- page actions ----------
  var lastMsg = "";
  function msg(t) { lastMsg = t; var m = document.querySelector('#gsc-xp [data-f="msg"]'); if (m) m.textContent = t; }
  function onChange(e) {
    var t = e.target, gid = t.getAttribute && t.getAttribute("data-goal");
    if (gid && cur && cur.kind === "ex") {
      var b = SB(); if (!b) return;
      var all = b.t.map(function (x) { return x.id !== cur.id ? x : Object.assign({}, x, { goals: (x.goals || []).map(function (g) { return g.id === gid ? Object.assign({}, g, { done: t.checked }) : g; }) }); });
      save({ t: all }); setTimeout(render, 60);
    }
  }
  function onClick(e) {
    var a = e.target.closest("[data-a]"); if (!a) return;
    var k = a.getAttribute("data-a");
    if (k === "back") return close();
    if (k === "lamb") { open("lamb", a.getAttribute("data-id"), { kind: "ex", id: cur.id }); return; }
    if (k === "saveW") {
      var bx = document.getElementById("gsc-xp"), date = (bx.querySelector('[data-f="wdate"]') || {}).value || iso(today0()), list = [];
      [].forEach.call(bx.querySelectorAll("input[data-w]"), function (i) { var v = parseFloat(i.value); if (isFinite(v) && v > 0) list.push({ id: i.getAttribute("data-w"), date: date, weight: v }); });
      if (!list.length) { msg("Type a weight first."); return; }
      addWeights(list); setTimeout(function () { render(); msg("Saved " + list.length + (list.length === 1 ? " weight" : " weights") + " for " + fmtD(date)); }, 80);
      return;
    }
    if (k === "more") return runMore(cur.id, a.getAttribute("data-m"));
    if (k === "rfull") return recAction(cur.id, null);
    if (k === "redit") return recAction(cur.id, "Edit");
    if (k === "full") return sheepAction(cur.id, null);
    if (k === "sedit") return sheepAction(cur.id, "Edit");
  }
  // run an item from the exhibitor's own More ▾ menu (same as tapping it on the list)
  function runMore(exId, label) {
    closeAll();
    setTimeout(function () {
      var row = exRows().filter(function (r) { return r.id === exId; })[0]; if (!row) return;
      var more = [].filter.call(row.el.querySelectorAll("button"), function (b) { return /^more/i.test(b.textContent.trim()); })[0];
      if (!more) return; more.click();
      setTimeout(function () {
        var it = [].filter.call(document.querySelectorAll("button,[role=menuitem]"), function (b) { return b.textContent.trim() === label && b.offsetParent !== null; })[0];
        if (it) it.click();
        try { row.el.scrollIntoView({ block: "center" }); } catch (err) {}
      }, 80);
    }, 60);
  }
  // full profile = the app's own row tap; Edit = the row's own Edit button
  function sheepAction(id, btnLabel) {
    var s = sheepById(id); closeAll();
    setTimeout(function () {
      var row = sheepRows().filter(function (r) { return r.id === id; })[0]; if (!row) return;
      bypass = true;
      try {
        if (btnLabel) { var bt = [].filter.call(row.el.querySelectorAll("button"), function (b) { return b.textContent.trim() === btnLabel; })[0]; if (bt) bt.click(); }
        else { var cell = [].filter.call(row.el.querySelectorAll("td"), function (td) { return norm(td.textContent) === norm(sheepName(s)); })[0] || row.el; cell.click(); }
      } finally { bypass = false; }
    }, 60);
  }


  // ================= Herd + Other Farms roster pages (v130) =================
  function lsKey(k) { try { return window.gscLS ? window.gscLS(k) : "gsc:" + k; } catch (e) { return "gsc:" + k; } }
  function lsGet(k) { try { var v = localStorage.getItem(lsKey(k)); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function lsSet(k, v) { var s2 = JSON.stringify(v); try { if (window.storage && window.storage.set) window.storage.set(k, s2); else localStorage.setItem("gsc:" + k, s2); } catch (e) { try { localStorage.setItem("gsc:" + k, s2); } catch (e2) {} } }
  function herd() { return lsGet("sheepwrld:herd") || {}; }
  function farmData(id) { try { var d = window.gscOfData && window.gscOfData(id); if (d) return d; } catch (e) {} return lsGet("sheepwrld:of:" + id) || {}; }
  function farmName(id) { var l = lsGet("sheepwrld:otherfarms") || []; var f = l.filter(function (x) { return x && x.id === id; })[0]; return (f && f.name) || "Farm"; }
  // tab → where its records live and what kind they are
  function collFor(tab) {
    var H = herd(), of = window.__gscOfId;
    switch (tab) {
      case "hd:roster": return { list: H.herdSheep || [], kind: "auto", where: "Herd › Roster" };
      case "hd:soldewes": return { list: H.soldEwes || [], kind: "auto", where: "Herd › Sold / Removed" };
      case "hd:bucks": return { list: lsGet("sheepwrld:bucks") || H.bucks || [], kind: "buck", where: "Herd › Bucks" };
      case "hd:lambroster": return { list: (farmData("wallen").roster) || [], kind: "lamb", where: "Herd › Lamb Roster" };
      case "of:roster": return of ? { list: farmData(of).roster || [], kind: "lamb", where: farmName(of) + " › Roster", farm: of } : null;
      case "of:ewes": return of ? { list: farmData(of).ewes || [], kind: "ewe", where: farmName(of) + " › Ewes", farm: of } : null;
      case "of:bucks": return of ? { list: farmData(of).bucks || [], kind: "buck", where: farmName(of) + " › Bucks", farm: of } : null;
    }
    return null;
  }
  function recName(r) { return r.name || r.nickname || r.farmTag || r.tag || r.scrapieTag || r.rEar || r.lEar || "Record"; }
  function recKind(c, r) { if (c.kind !== "auto") return c.kind; return /ram|buck|wether|male/i.test(r.sex || "") && !/female/i.test(r.sex || "") ? "buck" : "ewe"; }
  function ageOf(dob) { var t = dnum(dob); if (t == null) return null; var dd = Math.floor((today0() - t) / DAY); if (dd >= 0 && dd < 61) return dd < 7 ? dd + (dd === 1 ? " day" : " days") : Math.floor(dd / 7) + " wk"; var m = Math.floor((today0() - t) / (DAY * 30.44)); return m < 24 ? m + " mo" : Math.floor(m / 12) + " yr"; }
  function same(a, b) { return a && b && norm(a) === norm(b); }
  function ids(r) { return [r.name, r.nickname, r.tag, r.farmTag, r.scrapieTag, r.rEar, r.lEar].filter(Boolean); }
  function matches(val, r) { return ids(r).some(function (x) { return same(x, val); }); }
  function offspring(r, farm) {
    var out = [];
    var add = function (l, src) { (l || []).forEach(function (x) { if (matches(x.dam, r) || matches(x.sire, r) || matches(x.damTag, r)) out.push({ x: x, src: src }); }); };
    if (farm) add(farmData(farm).roster, "Roster"); else { add(herd().lambing, "Lambing"); add((farmData("wallen").roster), "Lamb Roster"); }
    var seen = {}; return out.filter(function (o) { var k = norm(o.x.farmTag || o.x.tag || o.x.scrapieTag || o.x.nickname || o.x.name) || o.x.id; if (seen[k]) return false; seen[k] = 1; return true; });
  }
  // v50: what happened to a lamb: its sale price, "Kept" or "Sold"
  function soldNote(x) {
    var tag = norm(x.farmTag || x.tag || ""), H = herd(), F = farmData("wallen") || {}, P = function (v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? "$" + Math.round(n).toLocaleString() : ""; };
    var cands = [x].concat(tag ? (H.lambing || []).concat(F.roster || []).filter(function (y) { return norm(y.farmTag || y.tag || "") === tag; }) : []);
    for (var i = 0; i < cands.length; i++) { var pr = P(cands[i].price || cands[i].finalPrice); if (pr) return pr; }
    if (tag) { var lot = null; (F.sales || []).forEach(function (sa) { (sa.lots || []).forEach(function (l) { if (norm(l.tag || "") === tag && P(l.finalPrice)) lot = l; }); }); if (lot) return P(lot.finalPrice); }
    var st = cands.map(function (y) { return String(y.soldTo || ""); }).filter(Boolean)[0] || "";
    if (/kept|keep|retain/i.test(st)) return "Kept";
    if (tag && (H.herdSheep || []).some(function (e) { return norm(e.farmTag || e.name || "") === tag; })) return "Kept";
    return st ? "Sold" : "";
  }
  window.wlOpenRosterLamb = function (tag) { var n = norm(tag), L = (farmData("wallen") || {}).roster || [], r = L.filter(function (x) { return norm(x.farmTag || x.tag || "") === n; })[0]; if (!r) return false; return open("rec", { rec: r, k: "lamb", where: "Herd › Lamb Roster", tab: "hd:lambroster", hasEdit: false }); };
  function bredRecs(r) { return (herd().breeding || []).filter(function (b) { return matches(b.ewe, r) || matches(b.eweTag, r) || matches(b.buck, r); }); }
  var SKIP = /^(id|year|photo|photos|logo|color|ts|order|_.*|history|weights|feeds|results|children|lambs|kids|images?|fromLambing|fromLot|lsync|breedingId|damNoLink)$/i;
  function pretty(k) { return ({ lEar: "L Ear", rEar: "R Ear", dob: "DOB", farmTag: "Farm Tag", scrapieTag: "Scrapie", soldTo: "Sold To", myNotes: "My Notes", ownedWith: "Owned With", damTag: "Dam Tag" })[k] || k.replace(/([A-Z])/g, " $1").replace(/^./, function (c) { return c.toUpperCase(); }); }
  function renderRec(b, c) {
    var r = c.rec, k = c.k, t0 = today0(), h = "", sub1 = [r.breed, r.sex].filter(Boolean).join(" · "), tg = [r.farmTag || r.tag, r.scrapieTag ? "Scrapie " + r.scrapieTag : "", r.rEar ? "R " + r.rEar : "", r.lEar ? "L " + r.lEar : ""].filter(Boolean).join(" · ");
    h += top(c.where, recName(r), [esc(sub1), esc(tg)].filter(Boolean).join("<br>"));
    var dob = r.dob || r.birthdate, kids = offspring(r, c.farm), tiles = [];
    if (k === "lamb") {
      tiles.push(["Age", ageOf(dob) || "—", dob ? "Born " + fmtD(dob) : "No DOB"]);
      tiles.push(["Sire", r.sire || "—", "", "", String(r.sire || "").replace(/\s*\(.*\)\s*$/, "").trim()]); tiles.push(["Dam", r.dam || r.damTag || "—", "", String(r.dam || r.damTag || "").replace(/\s*\(.*\)\s*$/, "").trim()]);
      tiles.push(r.soldTo || r.price ? ["Sold", r.price ? (String(r.price).charAt(0) === "$" ? r.price : "$" + r.price) : "Yes", r.soldTo || ""] : ["Winnings", r.winnings ? "Yes" : "—", r.winnings || "None recorded"]);
    } else {
      var br = bredRecs(r).sort(function (a2, b2) { return (dnum(b2.breedingDate) || 0) - (dnum(a2.breedingDate) || 0); });
      var lastKid = kids.slice().sort(function (a2, b2) { return (dnum(b2.x.dob) || 0) - (dnum(a2.x.dob) || 0); })[0];
      tiles.push(["Age", ageOf(dob) || "—", dob ? "Born " + fmtD(dob) : "No DOB"]);
      tiles.push([k === "buck" ? "Lambs sired" : "Lambs", String(kids.length), kids.length ? "on record" : "None yet"]);
      tiles.push([k === "buck" ? "Ewes bred" : "Last bred", k === "buck" ? String(br.length) : (br[0] ? fmtD(br[0].breedingDate) : "—"), k === "buck" ? "breeding records" : (br[0] && br[0].buck ? "to " + br[0].buck : "No record")]);
      tiles.push(["Last lamb", lastKid ? fmtD(lastKid.x.dob) || "—" : "—", lastKid ? recName(lastKid.x) : "None yet"]);
    }
    h += '<div class="xp-tiles">' + tiles.map(function (x) { return tile(x[0], x[1], x[2], x[3], x[4]); }).join("") + "</div>";
    if (k !== "lamb" && kids.length) {
      h += '<div class="xp-h">Lambs</div><div class="xp-card">';
      var lastYr = null; // a thin labeled line between birth years
      kids.slice().sort(function (a2, b2) { return String(b2.x.dob || "").localeCompare(String(a2.x.dob || "")); }).slice(0, 30).forEach(function (o) {
        var yt = dnum(o.x.dob), yr = yt == null ? "" : String(new Date(yt).getFullYear());
        if (yr !== lastYr) { h += '<div class="xp-yr">' + (yr ? "Born " + yr : "No birth date") + "</div>"; lastYr = yr; }
        var x = o.x, sireOnly = String(x.sire || "").replace(/\s*\(.*\)\s*$/, "").trim();
        var money = soldNote(x);
        h += '<div class="xp-row xp-kid"><b>' + esc(recName(x)) + (x.sex ? " · " + esc(x.sex) : "") + "</b><span>" + esc([x.dob ? fmtD(x.dob) : "", k === "buck" ? (x.dam ? "out of " + x.dam : "") : (sireOnly ? "by " + sireOnly : "")].filter(Boolean).join(" · ") || "—") + (money ? ' · <b class="wl-money">' + esc(money) + "</b>" : "") + "</span></div>";
      });
      h += "</div>";
    }
    var rows = Object.keys(r).filter(function (key) { var v = r[key]; return !SKIP.test(key) && v != null && v !== "" && (typeof v === "string" || typeof v === "number" || typeof v === "boolean"); })
      .map(function (key) { var v = r[key]; if (typeof v === "boolean") v = v ? "Yes" : "No"; if (/date|dob|birth/i.test(key)) v = fmtD(v) || v; return [pretty(key), String(v)]; });
    if (rows.length) { h += '<div class="xp-h">Details</div><div class="xp-card">'; rows.forEach(function (x) { var dl = /^dam( tag)?$/i.test(x[0]) && eweFor(x[1]); h += '<div class="xp-row"><span>' + esc(x[0]) + "</span><b" + (dl ? ' class="wl-damlink" data-ewe="' + esc(x[1]) + '"' : "") + ">" + esc(x[1]) + "</b></div>"; }); h += "</div>"; }
    h += '<div class="xp-acts"><button type="button" class="xp-op" data-a="rfull">Full profile</button>' + (c.hasEdit ? '<button type="button" class="xp-op" data-a="redit">Edit</button>' : "") + "</div>";
    b.innerHTML = h;
  }
  function recAction(c, btnLabel) {
    var tab = c.tab; closeAll();
    setTimeout(function () {
      var row = recRowEl(c.rec.id); if (!row) return;
      bypass = true;
      try {
        if (btnLabel) { var bt = [].filter.call(row.querySelectorAll("button"), function (x) { return x.textContent.trim() === btnLabel; })[0]; if (bt) bt.click(); }
        else { var tgt = [].filter.call(row.querySelectorAll("td,span,b,div"), function (x) { return x.children.length === 0 && ids(c.rec).some(function (v) { return norm(x.textContent) === norm(v); }); })[0] || row; tgt.click(); }
      } finally { bypass = false; }
      try { row.scrollIntoView({ block: "center" }); } catch (e) {}
    }, 60);
  }
  function recRowEl(id) {
    var els = document.querySelectorAll(".gx-body tr, .gx-body div");
    for (var i = 0; i < els.length; i++) { var k = fiberKeyOwn(els[i]); if (k != null && String(k) === String(id)) return els[i]; }
    return null;
  }
  function fiberKeyOwn(el) { for (var k in el) if (k.indexOf("__reactFiber") === 0) { var f = el[k], n = 0; while (f && n < 6) { if (f.key != null) return f.key; f = f.return; n++; if (f && typeof f.type === "string") break; } return null; } return null; }
  function onHerdClick(e) {
    if (bypass || isSM() || document.documentElement.classList.contains("gsc-xp")) return;
    var dh = damValueEl(e.target); if (dh && dh.v && eweFor(dh.v)) return; // dam tags open the ewe (v40)
    var tab = window.__gscTab || "", c = collFor(tab); if (!c || !c.list.length) return;
    var t = e.target; if (!t.closest || !t.closest(".gx-body") || t.closest("input,select,textarea,label,a,.gx-tabs,#gsc-qe,#gsc-qe-host")) return;
    var byId = {}; c.list.forEach(function (r) { if (r && r.id != null) byId[String(r.id)] = r; });
    var el = t, rec = null, rowEl = null;
    for (var n = 0; el && n < 12 && !rec; n++, el = el.parentElement) { if (el.classList && el.classList.contains("gx-body")) break; var key = fiberKeyOwn(el); if (key != null && byId[String(key)]) { rec = byId[String(key)]; rowEl = el; } }
    if (!rec) return;
    var bt = t.closest("button"); if (bt && bt !== rowEl && rowEl.contains(bt)) return;
    if (t.closest("td.gx-act[data-opts],th.gx-colbtn")) return; // the ••• menu and ⚙ picker handle their own taps
    var hasEdit = [].some.call(rowEl.querySelectorAll("button"), function (x) { return x.textContent.trim() === "Edit"; });
    e.preventDefault(); e.stopImmediatePropagation();
    open("rec", { rec: rec, k: recKind(c, rec), where: c.where, farm: c.farm || null, tab: tab, hasEdit: hasEdit });
  }
  window.addEventListener("click", onHerdClick, true);

  // ---------- finding the roster rows ----------
  function cardWith(re) {
    var hs = document.querySelectorAll(".gx-body .gx-h, .gx-body h2, .gx-body h3");
    for (var i = 0; i < hs.length; i++) if (re.test(hs[i].textContent.trim())) { var c = hs[i]; for (var n = 0; n < 6 && c; n++) { c = c.parentElement; if (c && (c.querySelector(".space-y-2") || c.querySelector("table"))) return c; } }
    return null;
  }
  function exRows() {
    var mark = document.querySelector(".gx-body .gx-exh-mark"), card = mark ? cardWith(/^Exhibitors \(/) : null; if (!card) return [];
    var list = card.querySelector(".space-y-2"); if (!list) return [];
    return [].map.call(list.children, function (el) { return { el: el, id: fiberKey(el) }; }).filter(function (r) { return r.id && exById(r.id); });
  }
  function sheepRows() {
    var card = cardWith(/^Sheep Roster \(/); if (!card) return [];
    var all = (SB() && SB().a) || [];
    return [].map.call(card.querySelectorAll("tbody > tr"), function (tr) {
      var cells = [].map.call(tr.querySelectorAll("td"), function (td) { return norm(td.textContent); });
      var s = all.filter(function (x) { return x && cells.indexOf(norm(sheepName(x))) >= 0; })[0];
      return { el: tr, id: s ? s.id : null };
    }).filter(function (r) { return r.id; });
  }
  function onRosterClick(e) {
    if (bypass || isSM() || document.documentElement.classList.contains("gsc-xp")) return;
    if (!/:roster$/.test(window.__gscTab || "") || !/^sl:/.test(window.__gscTab || "")) return;
    var t = e.target; if (!t.closest || !t.closest(".gx-body")) return;
    if (t.closest("input,select,textarea,label,a")) return;
    var btn = t.closest("button");
    // exhibitors: tap the card or its View button
    var exr = exRows().filter(function (r) { return r.el.contains(t); })[0];
    if (exr) {
      if (btn && !/^view$/i.test(btn.textContent.trim())) return;
      e.preventDefault(); e.stopImmediatePropagation(); open("ex", exr.id); return;
    }
    // sheep roster: tap the row (buttons on the row keep working as they do now)
    if (btn) return;
    var sr = sheepRows().filter(function (r) { return r.el.contains(t); })[0];
    if (sr) { e.preventDefault(); e.stopImmediatePropagation(); open("lamb", sr.id); }
  }
  // any bottom-bar tap, tab change or year change leaves the page
  document.addEventListener("click", function (e) { if (e.target.closest && (e.target.closest("#gsc-nav") || e.target.closest("#wn-bar") || e.target.closest(".gx-tabs") || e.target.closest(".gx-rootbar"))) closeAll(); }, true);
  document.addEventListener("change", function (e) { if (e.target.closest && e.target.closest(".gx-hdr")) closeAll(); }, true);
  // keep the page fresh when data changes underneath (sync, other device)
  var lastSB = null;
  setInterval(function () { if (!cur) return; var b = SB(); if (b && b !== lastSB) { lastSB = b; var ae = document.activeElement; if (!(ae && ae.closest && ae.closest("#gsc-xp") && ae.tagName === "INPUT")) render(); } if (isSM()) closeAll(); }, 700);

  window.gscOpenExPage = function (id) { return open("ex", id); };
  window.gscOpenLambPage = function (id) { return open("lamb", id); };

  // ---------- v40: every dam tag links to that Herd ewe (like sire names link to the buck) ----------
  function eweFor(tag) {
    var n = norm(tag); if (!n) return null;
    var H = herd(), F = function (e) { return !/ram|buck|wether|^male/i.test(e.sex || ""); };
    var L = (H.herdSheep || []).filter(F).concat((H.soldEwes || []).filter(F));
    for (var i = 0; i < L.length; i++) if (ids(L[i]).some(function (x) { return norm(x) === n; })) return L[i];
    return null;
  }
  function eweCtx(e) { var sold = (herd().soldEwes || []).some(function (x) { return x === e || (x.id != null && x.id === e.id); }) && !(herd().herdSheep || []).some(function (x) { return x.id != null && x.id === e.id; }); return { rec: e, k: "ewe", where: sold ? "Herd › Sold / Removed" : "Herd › Roster", tab: sold ? "hd:soldewes" : "hd:roster", hasEdit: false }; }
  function openEwe(tag) { var e = eweFor(tag); if (!e) return false; return open("rec", eweCtx(e)); }
  window.gscOpenEwe = openEwe;
  // the dam value inside a "Dam" / "Dam Tag" line, or a cell under a DAM / DAM TAG column
  function damValueEl(t) {
    var kv = t.closest && t.closest(".gx-body div.text-xs");
    if (kv) { var lab = kv.querySelector(":scope > span"); if (lab && /^dam( tag)?$/i.test(lab.textContent.trim())) { var v = kv.textContent.slice(lab.textContent.length).trim(); return { el: kv, v: v.replace(/\s*\(.*\)\s*$/, "") }; } }
    var td = t.closest && t.closest(".gx-body td");
    if (td) { var tb = td.closest("table"), tr = td.parentElement, idx = [].indexOf.call(tr.children, td), th = tb && tb.querySelectorAll("thead th")[idx];
      if (th && /^dam( tag)?$/i.test(th.textContent.trim())) return { el: td, v: td.textContent.trim() }; }
    return null;
  }
  window.addEventListener("click", function (e) {
    if (isSM()) return;
    var ds = e.target.closest && e.target.closest("#gsc-xp [data-sire]");
    if (ds) { e.preventDefault(); e.stopImmediatePropagation(); try { window.dispatchEvent(new CustomEvent("gsc-tree", { detail: { name: ds.getAttribute("data-sire") } })); } catch (er) {} return; }
    var t = e.target, de = t.closest && t.closest("[data-ewe]");
    if (de) { e.preventDefault(); e.stopImmediatePropagation(); var from = cur ? { kind: cur.kind, id: cur.id } : null; var ew = eweFor(de.getAttribute("data-ewe")); if (ew) open("rec", eweCtx(ew), from); return; }
    if (document.documentElement.classList.contains("gsc-xp")) return; if (!t.closest || t.closest("button,input,select,textarea,a")) return;
    var d = damValueEl(t); if (!d || !d.v) return;
    if (openEwe(d.v)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  // underline linked dam values so they look tappable
  var mk = null;
  function markDams() {
    mk = null;
    [].forEach.call(document.querySelectorAll(".gx-body div.text-xs > span:first-child"), function (lab) {
      if (!/^dam( tag)?$/i.test(lab.textContent.trim())) return; var kv = lab.parentElement, v = kv.textContent.slice(lab.textContent.length).trim().replace(/\s*\(.*\)\s*$/, "");
      var on = !!eweFor(v); if (kv.classList.contains("wl-damlink") !== on) kv.classList.toggle("wl-damlink", on);
    });
    [].forEach.call(document.querySelectorAll(".gx-body table"), function (tb) {
      var ths = tb.querySelectorAll("thead th"), col = -1; [].forEach.call(ths, function (th, i) { if (/^dam( tag)?$/i.test(th.textContent.trim())) col = i; });
      if (col < 0) return;
      [].forEach.call(tb.querySelectorAll("tbody tr"), function (tr) { var td = tr.children[col]; if (!td) return; var on = !!eweFor(td.textContent.trim()); if (td.classList.contains("wl-damlink") !== on) td.classList.toggle("wl-damlink", on); });
    });
  }
  var st = document.createElement("style");
  st.textContent = "#gsc-xp .wl-money{color:#1F7A3A;font-weight:700}#gsc-xp .wl-damtile{cursor:pointer;border-color:#3E64C8}#gsc-xp .wl-damtile .xp-v{text-decoration:underline dotted;text-underline-offset:4px}#gsc-xp .wl-damtile .xp-s{color:#1C3F99;font-weight:600}.wl-damlink{cursor:pointer}td.wl-damlink,div.wl-damlink>span:first-child~*,div.wl-damlink{text-decoration-line:underline;text-decoration-style:dotted;text-underline-offset:3px}div.wl-damlink>span:first-child{text-decoration:none;display:inline-block}";
  document.head.appendChild(st);
  new MutationObserver(function () { if (!mk) mk = setTimeout(markDams, 300); }).observe(document.documentElement, { childList: true, subtree: true });
})();
