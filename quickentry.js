// quickentry.js — Herd › Quick Entry (before Lamb Roster). Quick field entry of a newborn:
// lamb tag, group #, sire, dam tag, rating 1-10. Saved on the phone at once; "Send to Roster" adds it to the Lamb Roster.
// To turn off, remove the <script src="./quickentry.js"> line from index.html.
(function () {
  "use strict";
  if (window.__gscQuickEntry) return; window.__gscQuickEntry = true;
  var INK = "#0F1115", GOLD = "#1C3F99", GOLD2 = "#C3C9D3", GOLDD = "#1C3F99", LINE = "#C3C9D3", SOFT = "#5B6270";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function iso(t) { var d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fmtD(s) { var mo = /^(\d{4})-(\d{1,2})$/.exec(String(s || "")); if (mo) return (+mo[2]) + "/" + mo[1]; var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s || "")); return m ? (+m[2]) + "/" + (+m[3]) + "/" + m[1].slice(2) : (s || ""); }
  function key(k) { try { return window.gscLS ? window.gscLS(k) : "gsc:" + k; } catch (e) { return "gsc:" + k; } }
  function lsGet(k) { try { var v = localStorage.getItem(key(k)); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function lsSet(k, v) { var s2 = JSON.stringify(v); try { if (window.storage && window.storage.set) window.storage.set(k, s2); else localStorage.setItem(key(k), s2); } catch (e) { try { localStorage.setItem(key(k), s2); } catch (e2) {} } }
  function farmData(id) { try { var d = window.gscOfData && window.gscOfData(id); if (d) return d; } catch (e) {} return lsGet("sheepwrld:of:" + id) || {}; }
  // ================= Other Farms › Quick Entry (v130) =================
  var QK = "sheepwrld:quickentry";
  function qAll() { return lsGet(QK) || {}; }
  function qList(f) { return (qAll()[f] || []).slice(); }
  function qSave(f, list) { var a = qAll(); a[f] = list; lsSet(QK, a); }

  // ---- link a quick-entry lamb to its dam: Lamb Roster entry, born on the dam's due date ----
  function herdData() { return lsGet("sheepwrld:herd") || {}; }
  function dnum(x) { var m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(String(x || "").trim()) || /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(x || "")); return m ? new Date(+m[1], +m[2] - 1, +(m[3] || 1), 12).getTime() : null; }
  function findEwe(tag) {
    var t = norm(tag); if (!t) return null; var H = herdData();
    return (H.herdSheep || []).concat(H.soldEwes || []).filter(function (e) { return e && [e.name, e.farmTag, e.tag, e.rEar, e.lEar, e.scrapieTag].some(function (v) { return v && norm(v) === t; }); })[0] || null;
  }
  function dueDate(ewe) {
    var H = herdData(), names = [ewe.name, ewe.farmTag, ewe.tag, ewe.rEar, ewe.lEar].filter(Boolean).map(norm);
    var br = (H.breeding || []).filter(function (b) { return names.indexOf(norm(b.ewe)) >= 0 || names.indexOf(norm(b.eweTag)) >= 0; })
      .sort(function (x, y) { return (dnum(y.breedingDate) || 0) - (dnum(x.breedingDate) || 0); })[0];
    if (!br) return "";
    var t = dnum(br.expLambing || br.expectedLambing); if (t == null && dnum(br.breedingDate) != null) t = dnum(br.breedingDate) + 147 * 864e5;
    return t == null ? "" : iso(t);
  }
  function sendQ(f, list, q, ask) {
    if (!window.gscOfSave) return "Update the app, then try again.";
    var ewe = findEwe(q.damTag), dob = ewe ? dueDate(ewe) : "";
    var d0 = farmData(f), yrs = (d0.years || []).slice(); (d0.roster || []).forEach(function (r) { if (r.year && yrs.indexOf(r.year) < 0) yrs.push(r.year); });
    var thisYr = dob ? dob.slice(0, 4) : String(new Date().getFullYear()), yr = (dob || yrs.indexOf(thisYr) >= 0) ? thisYr : (yrs.sort().reverse()[0] || thisYr);
    if (ask && q.tag && (d0.roster || []).some(function (r) { return norm(r.farmTag) === norm(q.tag); }) && !window.confirm(q.tag + " is already on the Roster. Add it again?")) return "";
    var note = [q.group ? "Group " + q.group : "", q.rating ? "Rating " + q.rating + "/10" : ""].filter(Boolean).join(" · ");
    var rec = { id: rid(), year: yr, farmTag: q.tag || "", sire: q.sire || "", dam: q.damTag || "", myNotes: note };
    if (dob) rec.dob = dob;
    window.gscOfSave(f, function (x) { x.roster = (x.roster || []).concat([rec]); if ((x.years || []).indexOf(yr) < 0) x.years = (x.years || []).concat([yr]); return x; });
    qSave(f, qList(f).map(function (y) { return y.id === q.id ? Object.assign({}, y, { done: true, movedTo: rec.id, movedYear: yr, dob: dob }) : y; }));
    return "Sent " + (q.tag || "lamb") + " to Roster " + yr + (ewe ? " · on " + (ewe.name || q.damTag) + "'s page" + (dob ? ", born " + fmtD(dob) : "") : "") + " ✓";
  }
  var qEdit = null, qMsg = "";
  var qcss = document.createElement("style"); qcss.textContent = [
    "#gsc-qe{color:" + INK + ";font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:40rem}",
    "#gsc-qe .qe-card{background:#fff;border:1px solid " + LINE + ";border-radius:16px;padding:14px;margin-bottom:14px}",
    "#gsc-qe .qe-t{font:700 20px Georgia,serif;margin:0 0 2px}",
    "#gsc-qe .qe-n{font-size:12.5px;color:" + SOFT + ";margin:0 0 10px}",
    "#gsc-qe .qe-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}",
    "#gsc-qe label{display:block;font-size:12px;font-weight:700;color:" + GOLDD + ";min-width:0}",
    "#gsc-qe input{display:block;width:100%;margin-top:4px;border:1px solid #DDD8CC;border-radius:10px;padding:10px 11px;font-size:17px;box-sizing:border-box;background:#fff;color:" + INK + "}",
    "#gsc-qe .qe-rate{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px;margin-top:4px}",
    "#gsc-qe .qe-rate button{border:1px solid #DDD8CC;background:#fff;border-radius:8px;padding:9px 0;font-size:15px;font-weight:700;color:" + INK + "}",
    "#gsc-qe .qe-rate button.on{background:" + GOLD + ";border-color:" + GOLD + ";color:#fff}",
    "#gsc-qe .qe-bar{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:12px;flex-wrap:wrap}",
    "#gsc-qe .qe-msg{font-size:13px;color:#3B6D11;min-width:0}",
    "#gsc-qe .qe-gp{background:" + GOLD + ";color:#fff;border:0;border-radius:999px;padding:11px 22px;font-weight:800;font-size:15px}",
    "#gsc-qe .qe-op{background:#fff;color:" + GOLDD + ";border:1px solid #D9C089;border-radius:999px;padding:7px 14px;font-weight:700;font-size:13px}",
    "#gsc-qe .qe-it{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:11px 0;border-top:1px solid #F1EBDD;min-width:0}",
    "#gsc-qe .qe-it:first-child{border-top:0}",
    "#gsc-qe .qe-it .t{flex:1 1 0;min-width:0}",
    "#gsc-qe .qe-it b{display:block;font-size:15.5px;overflow-wrap:anywhere}",
    "#gsc-qe .qe-it small{display:block;font-size:12.5px;color:" + SOFT + ";overflow-wrap:anywhere}",
    "#gsc-qe .qe-r{flex-shrink:0;width:38px;height:38px;border-radius:10px;background:" + GOLD + ";color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px}",
    "#gsc-qe .qe-it.done{opacity:.55}",
    "#gsc-qe .qe-act{display:flex;gap:8px;flex:1 0 100%;justify-content:flex-end}"
  ].join("\n"); document.head.appendChild(qcss);
  function qRender(host) {
    var f = host.getAttribute("data-farm"), list = qList(f), e = qEdit && qEdit.f === f ? qEdit : null, v = (e && e.v) || {};
    var h = '<div id="gsc-qe"><div class="qe-card"><div class="qe-t">' + (e && e.id ? "Edit entry" : "Quick Entry") + '</div><div class="qe-n">Saved on this phone right away, even with no signal. Fill in the rest later.</div>' +
      '<div class="qe-g"><label>Lamb tag<input data-q="tag" value="' + esc(v.tag || "") + '" autocomplete="off" autocapitalize="characters" enterkeyhint="next"></label>' +
      '<label>Group #<input data-q="group" value="' + esc(v.group || "") + '" inputmode="numeric" autocomplete="off" enterkeyhint="next"></label>' +
      '<label>Sire<input data-q="sire" value="' + esc(v.sire || "") + '" autocomplete="off" enterkeyhint="next"></label>' +
      '<label>Dam tag<input data-q="damTag" value="' + esc(v.damTag || "") + '" autocomplete="off" autocapitalize="characters" enterkeyhint="done"></label></div>' +
      '<label style="margin-top:10px">Rating (1–10)<div class="qe-rate">';
    for (var i = 1; i <= 10; i++) h += '<button type="button" data-rate="' + i + '"' + (String(v.rating) === String(i) ? ' class="on"' : "") + ">" + i + "</button>";
    h += '</div></label><div class="qe-bar"><span class="qe-msg">' + esc(qMsg) + "</span><span>" + (e && e.id ? '<button type="button" class="qe-op" data-qa="cancel">Cancel</button> ' : "") + '<button type="button" class="qe-gp" data-qa="save">' + (e && e.id ? "Save changes" : "Save + add another") + "</button></span></div></div>";
    h += '<div class="xp-h" style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:' + GOLD2 + ';font-weight:700;margin:4px 4px 8px">Entered (' + list.length + ")</div><div class=\"qe-card\" style=\"padding:4px 14px\">";
    if (!list.length) h += '<div style="font-size:13px;color:' + SOFT + ';padding:10px 0">Nothing entered yet.</div>';
    list.slice().reverse().forEach(function (x) {
      h += '<div class="qe-it' + (x.done ? " done" : "") + '"><div class="qe-r">' + esc(x.rating || "–") + '</div><div class="t"><b>' + esc(x.tag || "No tag") + (x.group ? " · Group " + esc(x.group) : "") + "</b><small>" + esc(["Sire " + (x.sire || "—"), "Dam " + (x.damTag || "—")].join(" · ")) + "</small><small>" + esc(fmtD(iso(x.ts)) + (x.done ? (x.movedYear ? " · on Roster " + x.movedYear + " ✓" : " · moved ✓") : "")) + '</small></div><div class="qe-act">' + (x.done ? "" : '<button type="button" class="qe-gp" style="padding:7px 14px;font-size:13px" data-qa="send" data-id="' + esc(x.id) + '">Send to Roster</button>') + '' + (x.movedTo ? "" : '<button type="button" class="qe-op" data-qa="done" data-id="' + esc(x.id) + '">' + (x.done ? "Undo" : "Moved") + '</button>') + '<button type="button" class="qe-op" data-qa="edit" data-id="' + esc(x.id) + '">Edit</button><button type="button" class="qe-op" style="color:#8C4A4A;border-color:#E0B9B9" data-qa="del" data-id="' + esc(x.id) + '">✕</button></div></div>';
    });
    host.innerHTML = h + "</div></div>";
    host.__qf = f;
  }
  function qForm(host) { var v = {}; [].forEach.call(host.querySelectorAll("input[data-q]"), function (i) { v[i.getAttribute("data-q")] = i.value.trim(); }); var on = host.querySelector(".qe-rate button.on"); v.rating = on ? on.getAttribute("data-rate") : ""; return v; }
  document.addEventListener("click", function (ev) {
    var host = ev.target.closest && ev.target.closest("#gsc-qe-host"); if (!host) return;
    var f = host.getAttribute("data-farm"), rb = ev.target.closest("[data-rate]");
    if (rb) { [].forEach.call(host.querySelectorAll(".qe-rate button"), function (x) { x.classList.toggle("on", x === rb && !rb.classList.contains("on") ? true : false); }); if (!host.querySelector(".qe-rate button.on")) {} return; }
    var a = ev.target.closest("[data-qa]"); if (!a) return;
    var k = a.getAttribute("data-qa"), id = a.getAttribute("data-id"), list = qList(f), nq = null;
    if (k === "save") {
      var v = qForm(host); if (!v.tag && !v.damTag && !v.sire) { qMsg = "Type at least a tag, sire or dam tag."; qRender(host); return; }
      if (qEdit && qEdit.id) { list = list.map(function (x) { return x.id === qEdit.id ? Object.assign({}, x, v) : x; }); qMsg = "Saved changes"; }
      else { var nq = Object.assign({ id: rid(), ts: Date.now(), done: false }, v); list.push(nq); qMsg = "Saved " + (v.tag || "lamb") + " ✓ — ready for the next one"; }
      qSave(f, list);
      if (nq && nq.damTag && findEwe(nq.damTag)) { var m2 = sendQ(f, list, nq, false); if (m2) qMsg = "Saved " + m2.replace(/^Sent /, ""); } var keep = { sire: v.sire, group: v.group }; qEdit = qEdit && qEdit.id ? null : { f: f, v: keep }; qRender(host);
      var first = host.querySelector('input[data-q="tag"]'); if (first) try { first.focus(); } catch (e2) {}
      return;
    }
    if (k === "send") {
      var q = list.filter(function (y) { return y.id === id; })[0]; if (!q) return;
      qMsg = sendQ(f, list, q, true) || qMsg; qRender(host); return;
    }
    if (k === "cancel") { qEdit = null; qMsg = ""; qRender(host); return; }
    if (k === "edit") { var x = list.filter(function (y) { return y.id === id; })[0]; if (x) { qEdit = { f: f, id: id, v: x }; qMsg = ""; qRender(host); try { window.scrollTo(0, host.getBoundingClientRect().top + window.scrollY - 80); } catch (e3) {} } return; }
    if (k === "done") { qSave(f, list.map(function (y) { return y.id === id ? Object.assign({}, y, { done: !y.done }) : y; })); qRender(host); return; }
    if (k === "del") { if (!window.confirm("Delete this quick entry?")) return; qSave(f, list.filter(function (y) { return y.id !== id; })); qRender(host); return; }
  }, true);
  setInterval(function () { var host = document.getElementById("gsc-qe-host"); if (host && (!host.firstChild || host.__qf !== host.getAttribute("data-farm"))) { qEdit = null; qMsg = ""; qRender(host); } }, 300);
})();
