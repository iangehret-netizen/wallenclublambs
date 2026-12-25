// wnav.js — Wallen v33: floating bottom bar (Today · Lambs · Ewes · Bucks · Other) + herd Today view.
// Spec: claude/wallen-bar-today-spec.md (GSC SHEEP WRLD APP project). Every tab and button still works;
// the tab row only shows the chosen group's tabs. Barn Sort + the animal search show only on Today.
// To turn off, remove the <script src="./wnav.js"> line from index.html.
(function () {
  "use strict";
  if (window.__wnav) return; window.__wnav = true;
  var INK = "#0F1115", BLUE = "#1C3F99", BLUE2 = "#3E64C8", GRAY = "#C3C9D3", SOFT = "#5B6270", MUTE = "#8A90A0", LINE = "#C3C9D3";
  var SHEEP = "M544,20 L538,15 L526,11 L462,9 L456,11 L441,26 L438,26 L416,15 L408,16 L402,19 L401,26 L404,35 L414,45 L420,48 L437,51 L442,56 L443,60 L440,99 L435,131 L430,142 L420,150 L338,162 L157,180 L143,185 L133,199 L112,238 L101,263 L99,276 L100,317 L97,325 L86,338 L51,362 L38,376 L31,403 L18,474 L18,483 L21,489 L42,505 L63,517 L88,517 L103,515 L111,510 L115,492 L122,419 L127,396 L133,384 L184,324 L194,315 L202,316 L241,337 L254,340 L264,340 L269,344 L273,344 L408,300 L417,299 L420,302 L422,309 L422,461 L427,474 L434,480 L441,483 L462,486 L471,493 L482,497 L498,497 L509,494 L511,490 L494,299 L495,276 L499,267 L507,257 L510,235 L510,204 L502,150 L499,85 L503,77 L546,38 L547,26Z";
  function svg(inner) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + "</svg>"; }
  var ICONS = {
    today: svg('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/><path d="M9 15h2v2H9z"/>'),
    lambs: '<svg viewBox="-20 -20 616 572" width="24" height="22" fill="currentColor" aria-hidden="true"><path d="' + SHEEP + '"/></svg>',
    ewes: svg('<path d="M3 21V10l4-5h10l4 5v11z"/><path d="M9 21v-7h6v7"/>'),
    bucks: svg('<path d="M12 20a6 6 0 0 1-6-6c0-3 2-5 5-5 2 0 3.5 1.5 3.5 3.3 0 1.4-1 2.4-2.4 2.4-1.1 0-1.9-.8-1.9-1.8"/><path d="M14 6a5 5 0 0 1 6 5"/>'),
    other: svg('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>')
  };
  var GROUPS = {
    lambs: ["lambroster", "sales", "quick"],
    ewes: ["roster", "breeding", "lambing", "results"],
    bucks: ["bucks", "refsires"],
    other: ["lookup", "hhealth", "soldewes", "notes", "notebook", "activity", "hsettings"]
  };
  var BAR = [["today", "Today"], ["lambs", "Lambs"], ["ewes", "Ewes"], ["bucks", "Bucks"], ["other", "Other"]];

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mk(tag, id, html) { var e = document.createElement(tag); if (id) e.id = id; if (html != null) e.innerHTML = html; return e; }
  function later(fn, ms) { setTimeout(fn, ms || 60); }
  function lsKey(k) { try { return window.gscLS ? window.gscLS(k) : "wcl:" + k; } catch (e) { return "wcl:" + k; } }
  function lsGet(k) { try { var v = localStorage.getItem(lsKey(k)); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function dnum(s) {
    if (!s) return null; s = String(s).trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
    m = /^(\d{4})-(\d{1,2})$/.exec(s); if (m) return new Date(+m[1], +m[2] - 1, 1, 12).getTime(); // month and year only
    m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/.exec(s); if (m) { var y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[1] - 1, +m[2], 12).getTime(); }
    var t = Date.parse(s); return isFinite(t) ? t : null;
  }
  var DAY = 864e5, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function today0() { var d = new Date(); d.setHours(12, 0, 0, 0); return d.getTime(); }
  function fmtD(t) { if (t == null) return ""; var d = new Date(t); return (d.getMonth() + 1) + "/" + d.getDate() + "/" + String(d.getFullYear()).slice(2); }
  function inToday() { return document.documentElement.classList.contains("wn-today"); }
  function tabBtns() { return [].slice.call(document.querySelectorAll(".gx-body .gx-tabs > button[data-tab]")); }
  function curTab() { var k = window.__gscTab || ""; return k.indexOf("hd:") === 0 ? k.slice(3) : k; }
  function groupOf(tab) { for (var g in GROUPS) if (GROUPS[g].indexOf(tab) >= 0) return g; return "other"; }
  function clickTab(id) { var b = tabBtns().filter(function (x) { return x.getAttribute("data-tab") === id; })[0]; if (b) b.click(); return !!b; }

  // ---------- CSS ----------
  var css = [
    "body{padding-bottom:calc(92px + env(safe-area-inset-bottom))!important}",
    "#gsc-update-banner{bottom:calc(88px + env(safe-area-inset-bottom))!important}",
    "html.wcl-upd body{padding-bottom:calc(150px + env(safe-area-inset-bottom))!important}",
    "#gsc-sync-pill{bottom:calc(84px + env(safe-area-inset-bottom))!important}",
    "#wn-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));z-index:9980;width:calc(100vw - 20px);max-width:460px;box-sizing:border-box;background:" + INK + ";border:1px solid " + BLUE2 + ";border-radius:999px;display:flex;gap:2px;padding:5px}",
    "#wn-bar button{flex:1 1 0;min-width:0;background:none;border:0;color:" + MUTE + ";display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:6px 0 5px;border-radius:999px;font:600 10.5px -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background-color .18s ease,color .18s ease}",
    "#wn-bar button span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}",
    "#wn-bar button.on{background:" + BLUE2 + ";color:#fff}",
    ".wn-hidetab{display:none!important}",
    "html:not(.wn-today) .wn-keep{display:none!important}",
    ".gx-body > .wn-nobarn{display:none!important}",
    "html.wn-today .gx-body > *:not(.wn-keep){display:none!important}",
    "html:not(.wn-today) #wn-today{display:none!important}",
    "#wn-today{max-width:72rem;margin:0 auto;padding:0 16px 24px;box-sizing:border-box;color:" + INK + ";font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;overflow-x:hidden}",
    "#wn-today .t-day{font-size:12px;color:" + GRAY + ";font-weight:600;letter-spacing:.04em;margin-top:4px}",
    "#wn-today .t-ttl{font-size:22px;font-weight:700;margin:2px 0 12px;color:#F3F5F9}",
    "#wn-today .t-hero{display:block;width:100%;text-align:left;background:" + BLUE + ";color:#fff;border:0;border-radius:16px;padding:14px 16px;margin:0 0 10px;cursor:pointer;font:inherit;box-sizing:border-box}",
    "#wn-today .t-hero .k{font-size:11px;color:" + GRAY + ";font-weight:700;letter-spacing:.08em;text-transform:uppercase}",
    "#wn-today .t-hero .n{font-size:20px;font-weight:700;margin-top:3px;overflow-wrap:anywhere}",
    "#wn-today .t-hero .s{font-size:13px;color:" + GRAY + ";margin-top:3px}",
    "#wn-today .t-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}",
    "#wn-today .t-tile{background:#fff;border:1px solid " + LINE + ";border-radius:16px;padding:12px 13px;min-width:0;text-align:left;cursor:pointer;font:inherit;color:" + INK + "}",
    "#wn-today .t-tile .k{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:" + BLUE + ";font-weight:700}",
    "#wn-today .t-tile .v{font-size:24px;font-weight:700;line-height:1.15;margin-top:4px}",
    "#wn-today .t-tile .s{font-size:12px;color:" + SOFT + ";margin-top:2px}",
    "#wn-today .t-h{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:" + GRAY + ";font-weight:700;margin:18px 2px 8px}",
    "#wn-today .t-li{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid " + LINE + ";border-radius:14px;padding:10px 14px;margin-bottom:8px;cursor:pointer;min-width:0}",
    "#wn-today .t-li .t{flex:1;min-width:0}",
    "#wn-today .t-li b{display:block;font-size:15px;overflow-wrap:anywhere;white-space:normal}",
    "#wn-today .t-li small{display:block;font-size:13px;color:" + SOFT + ";overflow-wrap:anywhere;white-space:normal}",
    "#wn-today .t-li .r{font-size:12px;color:" + MUTE + ";flex-shrink:0}",
    "#wn-today .t-empty{font-size:13px;color:" + GRAY + ";padding:10px 2px}",
    "html.wn-row2 .gx-body{display:flex;flex-wrap:wrap;align-items:center;column-gap:12px}",
    "html.wn-row2 .gx-body>*{flex:0 0 100%;min-width:0;box-sizing:border-box}",
    "html.wn-row2 .gx-body>.wn-breed,html.wn-row2 .gx-body>.wn-ewes{flex:0 1 auto;width:auto;margin-top:0;margin-bottom:12px}",
    "html.wn-row2 .gx-body>.wn-ewes{justify-content:flex-start;gap:0}",
    "html.wn-row2 .gx-body>.wn-ewes>:not(select){display:none!important}",
    "html.wn-row2 .wn-breed select{min-width:0!important;width:138px}",
    "html.wn-row2 .wn-ewes select{max-width:150px}",
    "#wn-tcset{background:#fff;border:1px solid " + LINE + ";border-radius:16px;padding:14px 16px;margin:0 0 14px;color:" + INK + ";font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;box-sizing:border-box;max-width:100%}",
    "#wn-tcset h3{font-size:17px;font-weight:700;margin:0 0 4px}",
    "#wn-tcset p{font-size:13px;color:" + SOFT + ";margin:0 0 8px}",
    "#wn-tcset .tcr{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #E6E9EF}",
    "#wn-tcset .tcr:first-of-type{border-top:0}",
    "#wn-tcset label{flex:1;min-width:0;display:flex;align-items:center;gap:10px;font-size:14.5px;cursor:pointer}",
    "#wn-tcset label input{width:20px;height:20px;flex-shrink:0;accent-color:" + BLUE2 + "}",
    "#wn-tcset button{flex-shrink:0;width:34px;height:32px;border:1px solid " + LINE + ";border-radius:10px;background:#fff;color:" + INK + ";font-size:15px;cursor:pointer}",
    "#wn-tcset button:disabled{opacity:.35}",
    // v50: the logo shows only on Today; elsewhere the header is one slim line and PDF / Excel sit behind •••
    ":is(html:not(.wn-today),html.gsc-xp) .gx-hdr{padding-top:calc(10px + env(safe-area-inset-top))!important;padding-bottom:8px!important}",
    ":is(html:not(.wn-today),html.gsc-xp) .gx-hdr .pt-1{display:none!important}",
    ":is(html:not(.wn-today),html.gsc-xp) .gx-hdr>div:first-child{align-items:center!important;flex-wrap:nowrap!important}",
    ":is(html:not(.wn-today),html.gsc-xp) .gx-hdr>div:first-child>div:nth-child(2){display:none!important}",
    "#wn-hmore{display:none;margin-left:auto;min-width:48px;height:40px;border-radius:999px;border:1.5px solid #3E64C8;background:transparent;color:#F3F5F9;font-size:16px;font-weight:800;letter-spacing:2px;padding:0 12px;cursor:pointer}",
    ":is(html:not(.wn-today),html.gsc-xp) #wn-hmore{display:inline-flex;align-items:center;justify-content:center}",
    "#wn-hmenu{position:fixed;z-index:10000;right:14px;background:#fff;border:1px solid #C3C9D3;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.3);padding:6px;min-width:200px}",
    "#wn-hmenu button{display:flex;align-items:center;gap:10px;width:100%;min-height:46px;padding:0 12px;border:0;background:none;border-radius:10px;font:600 15px -apple-system,sans-serif;color:#0F1115;text-align:left}",
    "#wn-hmenu button:active{background:#E8ECF5}",
    "@media print{#wn-bar,#wn-today,#wn-tcset,#wn-hmore,#wn-hmenu{display:none!important}}"
  ].join("\n");
  var st = mk("style", "wn-css"); st.textContent = css; document.head.appendChild(st);

  // ---------- data ----------
  function herd() { return lsGet("sheepwrld:herd") || {}; }
  function farm() { try { var d = window.gscOfData && window.gscOfData("wallen"); if (d) return d; } catch (e) {} return lsGet("sheepwrld:of:wallen") || {}; }
  function expLamb(b) { var t = dnum(b.expLambing || b.expectedLambing || b.expLamb); if (t != null) return t; var bd = dnum(b.breedingDate); return bd != null ? bd + 147 * DAY : null; }
  function lambName(l) { return l.farmTag || l.tag || l.nickname || l.name || l.scrapieTag || "Lamb"; }

  // ---------- Today (v41: snapshots, each on/off + ↑↓ order in Other › Settings) ----------
  var TC_K = "sheepwrld:todaycards", PART = "wallen";
  var TC = [["next", "Next lambing"], ["lambsyr", "Lambs this year"], ["due30", "Due in 30 days"], ["due", "Ewes due to lamb (names)"], ["births", "Recent births (last 30 days)"],
    ["tally", "Lambing tally this year (born, alive, M/F)"], ["open", "Ewes open / not bred this season"], ["sold", "Lambs sold this year + total $"], ["unsold", "Unsold lambs in the Lamb Roster"],
    ["recentwins", "Recent wins (last 30 days)"], ["bestwins", "Best wins (Grand, Reserve, Top 5 Overall)"], ["recent", "Recent activity"]];
  function lsSet(k, v) { var s = JSON.stringify(v); try { if (window.storage && window.storage.set) window.storage.set(k, s); else localStorage.setItem(lsKey(k), s); } catch (e) {} try { localStorage.setItem(lsKey(k), s); } catch (e) {} }
  function tcOn(k) { var c = lsGet(TC_K) || {}; return !(c[PART] && c[PART][k] === false); }
  function tcOrder() { var c = lsGet(TC_K) || {}, o = ((c.order || {})[PART] || []).slice(), all = TC.map(function (x) { return x[0]; }); o = o.filter(function (k) { return all.indexOf(k) >= 0; }); all.forEach(function (k) { if (o.indexOf(k) < 0) o.push(k); }); return o; }
  function tcMove(k, dir) { var o = tcOrder(), i = o.indexOf(k), j = i + dir; if (i < 0 || j < 0 || j >= o.length) return; var t = o[i]; o[i] = o[j]; o[j] = t; var c = lsGet(TC_K) || {}; c.order = c.order || {}; c.order[PART] = o; lsSet(TC_K, c); }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : null; }
  function rankOf(p) { p = String(p || "").toLowerCase(); if (/\bgrand\b|\bsupreme\b/.test(p)) return 1; if (/\breserve\b/.test(p)) return 2; var m = /(\d+)\s*(st|nd|rd|th)?\s+overall/.exec(p); if (m && +m[1] <= 5) return 2 + +m[1]; return 0; }
  function isMale(l) { return /^(male|ram|wether|buck)/i.test(l.sex || ""); }
  function names(arr, f, n) { n = n || 3; return arr.slice(0, n).map(f).join(", ") + (arr.length > n ? " +" + (arr.length - n) : ""); }
  function tile(go, k, v, sub, yr) { return { tile: true, html: '<button type="button" class="t-tile" data-go="' + go + '"' + (yr ? ' data-yr="' + yr + '"' : "") + '><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div><div class="s">' + sub + "</div></button>" }; }
  function layout(items) { var h = "", run = []; var flush = function () { if (!run.length) return; h += '<div class="t-tiles">' + run.join("") + "</div>"; run = []; }; items.forEach(function (it) { if (!it) return; if (it.tile) run.push(it.html); else { flush(); h += it.html; } }); flush(); return h; }
  function showDates() { var out = {}, ev = lsGet("sheepwrld:events") || {}; Object.keys(ev).forEach(function (y) { (ev[y] || []).forEach(function (e) { if (e && e.name && e.date) out[String(e.name).trim().toLowerCase()] = e.date; }); }); return out; }
  function cards() {
    var H = herd(), F = farm(), t0 = today0(), now = new Date(), yr = String(now.getFullYear()), Y = now.getFullYear(), C = {};
    var due = (H.breeding || []).filter(function (b) { return !b.actualLambing && !b.lambed; }).map(function (b) { return { b: b, t: expLamb(b) }; })
      .filter(function (x) { return x.t != null && x.t >= t0 - DAY; }).sort(function (a, c) { return a.t - c.t; });
    var month = due.filter(function (x) { return x.t - t0 <= 30 * DAY; });
    var roster = (F.roster || []).filter(function (r) { return String(r.year || "") === yr; });
    var lambsYr = roster.length ? roster : (H.lambing || []).filter(function (l) { return String(l.dob || "").slice(0, 4) === yr; });
    var sold = lambsYr.filter(function (l) { return l.soldTo || l.price || l.sold; }).length;
    if (due.length) { var d0 = due[0], dd = Math.max(0, Math.round((d0.t - t0) / DAY));
      C.next = { html: '<button type="button" class="t-hero" data-go="breeding" data-ewetag="' + esc(d0.b.ewe || d0.b.eweTag || "") + '"><div class="k">Next lambing</div><div class="n">' + esc(d0.b.ewe || "Ewe") + " · " + (dd === 0 ? "today" : dd + (dd === 1 ? " day" : " days")) + '</div><div class="s">Due ' + fmtD(d0.t) + (month.length > 1 ? " · " + (month.length - 1) + " more due in the next 30 days" : "") + "</div></button>" };
    } else C.next = { html: '<button type="button" class="t-hero" data-go="breeding"><div class="k">Next lambing</div><div class="n">No ewes due</div><div class="s">Tap to open Breeding Records</div></button>' };
    C.lambsyr = tile("lambroster", "Lambs " + yr, lambsYr.length, sold + " sold", yr);
    C.due30 = tile("breeding", "Due in 30 days", month.length, due.length ? "ewes to lamb" : "none on record");
    var dueW = due.filter(function (x) { return x.t >= t0 - 7 * DAY && x.t <= t0 + 45 * DAY; });
    C.due = tile("breeding", "Ewes due to lamb", dueW.length, dueW.length ? esc(names(dueW, function (x) { return x.b.ewe || x.b.eweTag || "Ewe"; })) + " · first " + fmtD(dueW[0].t) : "None in the next 45 days");
    var births = (H.lambing || []).filter(function (l) { var t = dnum(l.dob); return t != null && t <= t0 + DAY && t >= t0 - 30 * DAY; }), bm = births.filter(isMale).length;
    var cropY = now.getMonth() >= 7 ? Y + 1 : Y; C.births = tile(births.length ? "lambroster" : "lambing", "Born last 30 days", births.length, births.length ? bm + " male · " + (births.length - bm) + " female" : "No new lambs", births.length ? cropY : "");
    var yearOf = function (v) { var t = dnum(v); return t == null ? null : new Date(t).getFullYear(); };
    var lambed = (H.breeding || []).filter(function (b) { return yearOf(b.actualLambing) === Y; }), sum = function (k) { return lambed.reduce(function (a, b) { return a + (num(b[k]) || 0); }, 0); };
    var born = sum("carriedToTerm") || sum("bornAlive");
    C.tally = tile("breeding", "Lambing " + yr, born, lambed.length ? sum("bornAlive") + " alive · " + sum("males") + " M · " + sum("females") + " F · " + lambed.length + (lambed.length === 1 ? " ewe" : " ewes") : "No ewes lambed yet");
    var bred = {}; (H.breeding || []).forEach(function (b) { var t = dnum(b.breedingDate); if (t != null && t >= t0 - 300 * DAY) [b.ewe, b.eweTag].forEach(function (k) { k = String(k || "").trim().toLowerCase(); if (k) bred[k] = 1; }); });
    var open = (H.herdSheep || []).filter(function (s) { return /^ewe/i.test(s.sex || "Ewe") && s.active !== false && ![s.name, s.farmTag, s.rEar, s.lEar].some(function (k) { k = String(k || "").trim().toLowerCase(); return k && bred[k]; }); });
    C.open = tile("roster", "Ewes open", open.length, open.length ? esc(names(open, function (e) { return e.name || e.farmTag || e.rEar || e.lEar; })) : "Every ewe has a breeding");
    var lots = []; (F.sales || []).forEach(function (sa) { if (yearOf(sa.date) !== Y) return; (sa.lots || []).forEach(function (l) { if (num(l.finalPrice) || String(l.soldTo || l.buyer || "").trim()) lots.push(l); }); });
    var tot = lots.reduce(function (a, l) { return a + (num(l.finalPrice) || 0); }, 0);
    C.sold = tile("sales", "Sold " + yr, lots.length, lots.length ? "$" + Math.round(tot).toLocaleString() + " total" : "None sold yet");
    var crop = now.getMonth() >= 7 ? Y + 1 : Y, un = (F.roster || []).filter(function (r) { return String(r.year || "") === String(crop) && !String(r.soldTo || "").trim() && !num(r.price); }), um = un.filter(isMale).length;
    C.unsold = tile("lambroster", "Unsold " + crop + " lambs", un.length, un.length ? um + " male · " + (un.length - um) + " ewe" : "All sold", crop);
    var sd = showDates(), res = (H.herdShowResults || []).map(function (r) { return Object.assign({ _d: r.date || sd[String(r.showName || "").trim().toLowerCase()] || "" }, r); });
    var L = H.lambing || [], lname = function (id) { var l = L.filter(function (x) { return x.id === id; })[0]; return l ? (l.tag || l.name || "Lamb") + (l.dam ? " · out of " + l.dam : "") : "Lamb"; };
    var list = function (title, arr, empty) { var h = '<div class="t-h">' + title + "</div>"; if (!arr.length) return null; // v50: empty sections hide
      arr.forEach(function (r) { h += '<div class="t-li" data-go="results"><div class="t"><b>' + esc(r.placing) + " · " + esc(lname(r.lambId)) + "</b><small>" + esc(r.showName || "Show") + (r.showedAs ? " · " + esc(r.showedAs) : "") + '</small></div><div class="r">' + (r._d ? fmtD(dnum(r._d)) : "") + "</div></div>"; });
      return { html: h }; };
    C.recentwins = list("Recent wins", res.filter(function (r) { var t = dnum(r._d); return r.placing && t != null && t <= t0 + DAY && t >= t0 - 30 * DAY; }).sort(function (a, c) { return dnum(c._d) - dnum(a._d); }).slice(0, 5), "No results in the last 30 days.");
    C.bestwins = list("Best wins", res.filter(function (r) { return rankOf(r.placing) > 0; }).sort(function (a, c) { return rankOf(a.placing) - rankOf(c.placing); }).slice(0, 5), "No Grand, Reserve or Top 5 Overall yet.");
    var acts = [];
    (H.lambing || []).forEach(function (l) { var t = dnum(l.dob); if (t != null) acts.push({ t: t, title: lambName(l) + " born", sub: "Out of " + (l.dam || "?") + (l.sire ? " × " + l.sire : ""), go: "lambing", lamb: l.tag || l.farmTag || "" }); });
    (H.breeding || []).forEach(function (b) { var t = dnum(b.breedingDate); if (t != null) acts.push({ t: t, title: (b.ewe || "Ewe") + " bred", sub: b.buck ? "To " + b.buck : "Breeding", go: "breeding" }); });
    (F.sales || []).forEach(function (sa) { var t = dnum(sa.date); if (t == null) return; var n = (sa.lots || []).filter(function (l) { return l.price || l.finalPrice || l.buyer || l.soldTo; }).length; acts.push({ t: t, title: (sa.name || "Sale") + (n ? " · " + n + " sold" : ""), sub: "Sale", go: "sales" }); });
    acts = acts.filter(function (x) { return x.t <= t0 + DAY; }).sort(function (x, y) { return y.t - x.t; }).slice(0, 6);
    var h = '<div class="t-h">Recent activity</div>';
    if (!acts.length) { C.recent = null; return C; }
    acts.forEach(function (x) { h += '<div class="t-li" data-go="' + x.go + '"' + (x.lamb ? ' data-lamb="' + esc(x.lamb) + '"' : "") + '><div class="t"><b>' + esc(x.title) + "</b><small>" + esc(x.sub) + '</small></div><div class="r">' + fmtD(x.t) + "</div></div>"; });
    C.recent = { html: h };
    return C;
  }
  function renderToday() {
    var body = document.querySelector(".gx-body"); if (!body) return;
    var box = document.getElementById("wn-today");
    if (!box) { box = mk("div", "wn-today"); box.setAttribute("data-gsc-noview", ""); box.addEventListener("click", todayClick); }
    if (box.parentNode !== body.parentNode || box.previousSibling !== body) body.parentNode.insertBefore(box, body.nextSibling);
    var now = new Date(), C = cards(), items = tcOrder().filter(tcOn).map(function (k) { return C[k]; }).filter(Boolean);
    var h = '<div class="t-day">' + DOW[now.getDay()] + ", " + MON[now.getMonth()] + " " + now.getDate() + '</div><div class="t-ttl">Today</div>';
    h += items.length ? layout(items) : '<div class="t-empty">Every Today snapshot is turned off in Other › Settings.</div>';
    if (box.__h !== h) { box.innerHTML = h; box.__h = h; }
  }
  // Settings card: which snapshots show on Today, and their order
  function drawTcSet() {
    var box = document.getElementById("wn-tcset"), te = document.querySelector(".gx-body .gx-tabs");
    if (inToday() || curTab() !== "hsettings" || !te) { if (box) box.remove(); return; }
    if (!box) {
      box = mk("div", "wn-tcset");
      box.addEventListener("click", function (e) { var b = e.target.closest("button[data-mv]"); if (!b) return; e.preventDefault(); tcMove(b.getAttribute("data-k"), +b.getAttribute("data-mv")); box.__h = ""; drawTcSet(); });
      box.addEventListener("change", function (e) { var i = e.target; if (!i || !i.hasAttribute("data-tc")) return; var k = i.getAttribute("data-tc"), c = lsGet(TC_K) || {}; c[PART] = c[PART] || {}; if (i.checked) delete c[PART][k]; else c[PART][k] = false; lsSet(TC_K, c); box.__h = ""; drawTcSet(); });
    }
    if (box.parentNode !== te.parentNode || box.previousSibling !== te) te.parentNode.insertBefore(box, te.nextSibling);
    var lab = {}; TC.forEach(function (x) { lab[x[0]] = x[1]; }); var ord = tcOrder();
    var h = "<h3>Today Snapshots</h3><p>Check what shows on Today. Use ↑ ↓ to change the order.</p>" + ord.map(function (k, i) {
      return '<div class="tcr"><label><input type="checkbox" data-tc="' + k + '"' + (tcOn(k) ? " checked" : "") + "><span>" + esc(lab[k]) + '</span></label><button type="button" data-k="' + k + '" data-mv="-1"' + (i === 0 ? " disabled" : "") + ' aria-label="Move up">↑</button><button type="button" data-k="' + k + '" data-mv="1"' + (i === ord.length - 1 ? " disabled" : "") + ' aria-label="Move down">↓</button></div>'; }).join("");
    if (box.__h !== h) { box.innerHTML = h; box.__h = h; }
  }
  function todayClick(e) {
    var t = e.target.closest("[data-go]"); if (!t) return;
    var ew = t.getAttribute("data-ewetag"), lb = t.getAttribute("data-lamb"), yr = t.getAttribute("data-yr");
    if (ew && window.gscOpenEwe && window.gscOpenEwe(ew)) return;            // her card
    if (lb && window.wlOpenRosterLamb && window.wlOpenRosterLamb(lb)) return; // that lamb's page
    goTab(t.getAttribute("data-go"));
    if (yr) openYear(yr);                                                      // that year's lamb list
  }
  function openYear(yr) {
    var t0 = Date.now(), backed = false;
    (function go() {
      var bs = [].slice.call(document.querySelectorAll(".gx-body button"));
      var b = bs.filter(function (x) { var s = (x.innerText || "").replace(/\s+/g, " ").trim(); return s.indexOf(String(yr)) === 0 && /lamb/i.test(s); })[0];
      if (b) { b.click(); try { window.scrollTo(0, 0); } catch (e) {} return; }
      var back = bs.filter(function (x) { return /All years/.test(x.innerText || ""); })[0];
      if (back && !backed) { var here = [].slice.call(document.querySelectorAll(".gx-body h2,.gx-body h3,.gx-body div")).some(function (x) { return (x.innerText || "").trim() === yr + " Lamb Roster"; }); if (here) return; backed = true; back.click(); }
      if (Date.now() - t0 < 2000) setTimeout(go, 80);
    })();
  }
  function showToday(on) {
    document.documentElement.classList.toggle("wn-today", !!on);
    if (on) { renderToday(); try { window.scrollTo(0, 0); } catch (e) {} }
    renderBar();
  }
  // v50: header ••• holds Generate PDF / Generate Excel
  function hdrBtns() { return [].slice.call(document.querySelectorAll(".gx-hdr>div:first-child>div:nth-child(2) button")).filter(function (b) { return /generate/i.test(b.textContent || ""); }); }
  function closeHMenu() { var m = document.getElementById("wn-hmenu"); if (m) m.remove(); }
  function drawHMore() {
    var row = document.querySelector(".gx-hdr>div:first-child"); if (!row) return;
    var b = document.getElementById("wn-hmore");
    if (!b) { b = mk("button", "wn-hmore", "•••"); b.type = "button"; b.setAttribute("aria-label", "PDF and Excel"); b.addEventListener("click", function (e) {
      e.stopPropagation(); if (document.getElementById("wn-hmenu")) { closeHMenu(); return; }
      var m = mk("div", "wn-hmenu"), r = b.getBoundingClientRect(); m.style.top = (r.bottom + 6) + "px";
      hdrBtns().forEach(function (rb) { var it = mk("button", null, rb.innerHTML); it.type = "button"; it.addEventListener("click", function () { closeHMenu(); rb.click(); }); m.appendChild(it); });
      document.body.appendChild(m); }); }
    if (b.parentNode !== row) row.appendChild(b);
  }
  document.addEventListener("click", function (e) { if (!e.target.closest || !e.target.closest("#wn-hmenu,#wn-hmore")) closeHMenu(); }, true);
  addEventListener("scroll", closeHMenu, true);
  function goTab(id) { showToday(false); later(function () { clickTab(id); later(render, 60); try { window.scrollTo(0, 0); } catch (e) {} }, 30); }

  // ---------- bar ----------
  var lastIn = {};
  function renderBar() {
    if (!document.querySelector(".gx-body")) { var o = document.getElementById("wn-bar"); if (o) o.style.display = "none"; return; }
    var bar = document.getElementById("wn-bar");
    if (!bar) {
      bar = mk("nav", "wn-bar"); bar.setAttribute("aria-label", "Main");
      BAR.forEach(function (a) { var b = mk("button", null, ICONS[a[0]] + "<span>" + a[1] + "</span>"); b.type = "button"; b.setAttribute("data-k", a[0]); b.addEventListener("click", function () { barTap(a[0]); }); bar.appendChild(b); });
      document.body.appendChild(bar);
    }
    bar.style.display = "";
    var on = inToday() ? "today" : groupOf(curTab());
    [].forEach.call(bar.children, function (b) { var x = b.getAttribute("data-k") === on; if (b.classList.contains("on") !== x) b.classList.toggle("on", x); });
  }
  function barTap(k) {
    if (k === "today") { showToday(true); return; }
    showToday(false);
    var tab = curTab();
    if (groupOf(tab) !== k || inToday()) {
      var want = lastIn[k], vis = tabBtns().map(function (b) { return b.getAttribute("data-tab"); });
      if (!want || vis.indexOf(want) < 0) want = GROUPS[k].filter(function (id) { return vis.indexOf(id) >= 0; })[0];
      if (want) clickTab(want);
    }
    later(function () { render(); try { window.scrollTo(0, 0); } catch (e) {} }, 60);
  }

  // ---------- keep the tab row, Barn Sort and search in step ----------
  function arrange() {
    var tab = curTab(), g = groupOf(tab), today = inToday();
    if (!today && tab) lastIn[g] = tab;
    tabBtns().forEach(function (b) { var id = b.getAttribute("data-tab"), hide = today || groupOf(id) !== g; if (b.classList.contains("wn-hidetab") !== hide) b.classList.toggle("wn-hidetab", hide); var o = String(GROUPS[groupOf(id)].indexOf(id)); if (b.style.order !== o) b.style.order = o; });
    var body = document.querySelector(".gx-body"); if (!body) return;
    [].forEach.call(body.children, function (c) {
      var barn = c.tagName === "BUTTON" && /^Barn Sort/.test((c.textContent || "").trim());
      if (c.classList.contains("wn-nobarn") !== barn) c.classList.toggle("wn-nobarn", barn); // v38: Barn Sort box removed at Ian's request
      var keep = !barn && !!c.querySelector && !!c.querySelector(':scope > input[placeholder^="Search tag"]');
      if (c.classList.contains("wn-keep") !== keep) c.classList.toggle("wn-keep", keep);
      var sel = c.tagName === "DIV" && c.querySelector(":scope > select, :scope > * > select"), first = sel && sel.options[0] ? sel.options[0].text : "";
      var br = first === "All breeds", ew = first === "All ewes";
      if (c.classList.contains("wn-breed") !== br) c.classList.toggle("wn-breed", br);
      if (c.classList.contains("wn-ewes") !== ew) c.classList.toggle("wn-ewes", ew);
    });
    var two = !today && !!body.querySelector(":scope > .wn-breed") && !!body.querySelector(":scope > .wn-ewes");
    if (document.documentElement.classList.contains("wn-row2") !== two) document.documentElement.classList.toggle("wn-row2", two);
  }
  var opened = false;
  function maybeOpenToday() {
    if (opened || !document.querySelector(".gx-body")) return; opened = true;
    var pf = lsGet("sheepwrld:prefs") || {};
    if (pf.openToday) showToday(true);
  }
  function render() { maybeOpenToday(); arrange(); renderBar(); if (inToday()) renderToday(); drawTcSet(); drawHMore(); }
  var pend = false;
  function schedule() { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; try { render(); } catch (e) { if (window.console) console.warn("wnav", e); } }); }
  function start() {
    render();
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t && t.closest && (t.closest("#wn-bar") || t.closest("#wn-today") || t.closest("#wn-tcset"))) continue; schedule(); return; }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  }
  // any tab tap leaves Today
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".gx-tabs") && inToday()) showToday(false); }, true);
  // tap elsewhere closes an open ••• menu
  document.addEventListener("click", function (e) { if (e.target.closest && (e.target.closest(".gx-lrmenu") || e.target.closest('button[aria-label="Options"]'))) return; [].forEach.call(document.querySelectorAll(".gx-lrmenu"), function (m) { if (m.style.display !== "none") m.style.display = "none"; }); }, true);
  window.wnShowToday = showToday;
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
