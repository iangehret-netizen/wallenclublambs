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
    "#wn-today .t-li b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#wn-today .t-li small{display:block;font-size:12px;color:" + SOFT + ";overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#wn-today .t-li .r{font-size:12px;color:" + MUTE + ";flex-shrink:0}",
    "#wn-today .t-empty{font-size:13px;color:" + GRAY + ";padding:10px 2px}",
    "html.wn-row2 .gx-body{display:flex;flex-wrap:wrap;align-items:center;column-gap:12px}",
    "html.wn-row2 .gx-body>*{flex:0 0 100%;min-width:0;box-sizing:border-box}",
    "html.wn-row2 .gx-body>.wn-breed,html.wn-row2 .gx-body>.wn-ewes{flex:0 1 auto;width:auto;margin-top:0;margin-bottom:12px}",
    "html.wn-row2 .gx-body>.wn-ewes{justify-content:flex-start;gap:0}",
    "html.wn-row2 .gx-body>.wn-ewes>:not(select){display:none!important}",
    "html.wn-row2 .wn-breed select{min-width:0!important;width:138px}",
    "html.wn-row2 .wn-ewes select{max-width:150px}",
    "@media print{#wn-bar,#wn-today{display:none!important}}"
  ].join("\n");
  var st = mk("style", "wn-css"); st.textContent = css; document.head.appendChild(st);

  // ---------- data ----------
  function herd() { return lsGet("sheepwrld:herd") || {}; }
  function farm() { try { var d = window.gscOfData && window.gscOfData("wallen"); if (d) return d; } catch (e) {} return lsGet("sheepwrld:of:wallen") || {}; }
  function expLamb(b) { var t = dnum(b.expLambing || b.expectedLambing || b.expLamb); if (t != null) return t; var bd = dnum(b.breedingDate); return bd != null ? bd + 147 * DAY : null; }
  function lambName(l) { return l.farmTag || l.tag || l.nickname || l.name || l.scrapieTag || "Lamb"; }

  // ---------- Today ----------
  function renderToday() {
    var body = document.querySelector(".gx-body"); if (!body) return;
    var box = document.getElementById("wn-today");
    if (!box) { box = mk("div", "wn-today"); box.setAttribute("data-gsc-noview", ""); box.addEventListener("click", todayClick); }
    if (box.parentNode !== body.parentNode || box.previousSibling !== body) body.parentNode.insertBefore(box, body.nextSibling);
    var H = herd(), F = farm(), t0 = today0(), now = new Date(), yr = String(now.getFullYear());
    var due = (H.breeding || []).filter(function (b) { return !b.actualLambing && !b.lambed; }).map(function (b) { return { b: b, t: expLamb(b) }; })
      .filter(function (x) { return x.t != null && x.t >= t0 - DAY; }).sort(function (a, c) { return a.t - c.t; });
    var month = due.filter(function (x) { return x.t - t0 <= 30 * DAY; });
    var roster = (F.roster || []).filter(function (r) { return String(r.year || "") === yr; });
    var lambsYr = roster.length ? roster : (H.lambing || []).filter(function (l) { return String(l.dob || "").slice(0, 4) === yr; });
    var sold = lambsYr.filter(function (l) { return l.soldTo || l.price || l.sold; }).length;
    var h = '<div class="t-day">' + DOW[now.getDay()] + ", " + MON[now.getMonth()] + " " + now.getDate() + '</div><div class="t-ttl">Today</div>';
    if (due.length) {
      var d0 = due[0], dd = Math.max(0, Math.round((d0.t - t0) / DAY));
      h += '<button type="button" class="t-hero" data-go="breeding"><div class="k">Next lambing</div><div class="n">' + esc(d0.b.ewe || "Ewe") + " · " + (dd === 0 ? "today" : dd + (dd === 1 ? " day" : " days")) + '</div><div class="s">Due ' + fmtD(d0.t) + (month.length > 1 ? " · " + (month.length - 1) + " more due in the next 30 days" : "") + "</div></button>";
    } else h += '<button type="button" class="t-hero" data-go="breeding"><div class="k">Next lambing</div><div class="n">No ewes due</div><div class="s">Tap to open Breeding Records</div></button>';
    h += '<div class="t-tiles"><button type="button" class="t-tile" data-go="lambroster"><div class="k">Lambs ' + yr + '</div><div class="v">' + lambsYr.length + '</div><div class="s">' + sold + " sold</div></button>";
    h += '<button type="button" class="t-tile" data-go="breeding"><div class="k">Due in 30 days</div><div class="v">' + month.length + '</div><div class="s">' + (due.length ? "ewes to lamb" : "none on record") + "</div></button></div>";
    // recent: born, bred, sold
    var acts = [];
    (H.lambing || []).forEach(function (l) { var t = dnum(l.dob); if (t != null) acts.push({ t: t, title: lambName(l) + " born", sub: "Out of " + (l.dam || "?") + (l.sire ? " × " + l.sire : ""), go: "lambing" }); });
    (H.breeding || []).forEach(function (b) { var t = dnum(b.breedingDate); if (t != null) acts.push({ t: t, title: (b.ewe || "Ewe") + " bred", sub: b.buck ? "To " + b.buck : "Breeding", go: "breeding" }); });
    (F.sales || []).forEach(function (s) { var t = dnum(s.date); if (t == null) return; var lots = (s.lots || []).filter(function (l) { return l.price || l.buyer || l.soldTo; }).length; acts.push({ t: t, title: (s.name || "Sale") + (lots ? " · " + lots + " sold" : ""), sub: "Sale", go: "sales" }); });
    acts = acts.filter(function (a) { return a.t <= t0 + DAY; }).sort(function (a, c) { return c.t - a.t; }).slice(0, 6);
    h += '<div class="t-h">Recent activity</div>';
    if (!acts.length) h += '<div class="t-empty">Nothing logged yet.</div>';
    acts.forEach(function (a) { h += '<div class="t-li" data-go="' + a.go + '"><div class="t"><b>' + esc(a.title) + "</b><small>" + esc(a.sub) + '</small></div><div class="r">' + fmtD(a.t) + "</div></div>"; });
    if (box.__h !== h) { box.innerHTML = h; box.__h = h; }
  }
  function todayClick(e) { var t = e.target.closest("[data-go]"); if (!t) return; goTab(t.getAttribute("data-go")); }
  function showToday(on) {
    document.documentElement.classList.toggle("wn-today", !!on);
    if (on) { renderToday(); try { window.scrollTo(0, 0); } catch (e) {} }
    renderBar();
  }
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
  function render() { maybeOpenToday(); arrange(); renderBar(); if (inToday()) renderToday(); }
  var pend = false;
  function schedule() { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; try { render(); } catch (e) { if (window.console) console.warn("wnav", e); } }); }
  function start() {
    render();
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t && t.closest && (t.closest("#wn-bar") || t.closest("#wn-today"))) continue; schedule(); return; }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  }
  // any tab tap leaves Today
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".gx-tabs") && inToday()) showToday(false); }, true);
  // tap elsewhere closes an open ••• menu
  document.addEventListener("click", function (e) { if (e.target.closest && (e.target.closest(".gx-lrmenu") || e.target.closest('button[aria-label="Options"]'))) return; [].forEach.call(document.querySelectorAll(".gx-lrmenu"), function (m) { if (m.style.display !== "none") m.style.display = "none"; }); }, true);
  window.wnShowToday = showToday;
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
