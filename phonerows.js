/* v50: on phones every table shows as short rows: the name in bold, a few labeled details on one gray line,
   and the ••• menu on the right. Which details show is picked with the ⚙ button above the list (the
   "Columns on your phone" picker). Computers, printouts and Excel keep the full table. Nothing here
   changes any saved record. */
(function () {
  var PHONE = matchMedia("(max-width:640px)");
  var NICE = { "BUCK": "Bred to", "EXP. LAMBING": "Due", "ACTUAL LAMBING": "Lambed", "BRED": "Bred", "LAMBS": "Lambs", "BREED": "Breed", "SIRE": "Sire", "DAM": "Dam", "SEX": "Sex", "DOB": "Born", "PRICE": "Price", "SOLD": "Sold", "SOLD TO": "Sold to", "VIA": "Via", "CTT": "CTT", "BORN ALIVE": "Born alive", "M": "M", "F": "F", "RE-BREED": "Re-breed", "ULTRASOUND": "Ultrasound", "FARM TAG": "Tag", "TAG": "Tag" };
  function nice(h) { h = String(h || "").trim().toUpperCase(); return NICE[h] || (h.charAt(0) + h.slice(1).toLowerCase()); }
  var ISO = /^(\d{4})-(\d{2})-(\d{2})$/, ISOM = /^(\d{4})-(\d{2})$/;
  function fmtDates(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, m;
    while ((n = w.nextNode())) { var t = n.nodeValue.trim(); if ((m = ISO.exec(t))) n.nodeValue = (+m[2]) + "/" + (+m[3]) + "/" + m[1].slice(2); else if ((m = ISOM.exec(t))) n.nodeValue = (+m[2]) + "/" + m[1]; }
  }
  function skip(t) { return t.closest("[class*=gx-set],#gsc-xp,.gx-opts-menu") || !t.querySelector("tbody"); }
  function txt(td) { return (td.innerText || "").replace(/\s+/g, " ").trim(); }
  function btnText(td) { return [].map.call(td.querySelectorAll("button"), function (b) { return (b.innerText || "").replace(/\s+/g, ""); }).join(""); }
  function mark() {
    var on = PHONE.matches; document.documentElement.classList.toggle("gx-rows", on);
    if (!on) return;
    document.querySelectorAll(".gx-body table").forEach(function (t) {
      if (skip(t)) { t.classList.remove("gx-rt"); return; }
      t.classList.add("gx-rt");
      var hs = [].map.call(t.querySelectorAll("thead th"), function (h) { return h.getAttribute("data-h") || (h.innerText || "").trim().toUpperCase(); });
      t.querySelectorAll("tbody tr").forEach(function (tr) {
        var i = 0, first = null, firstTxt = "", n = 0;
        [].forEach.call(tr.children, function (td) {
          var cs = td.colSpan || 1, h = hs[i]; i += cs;
          td.classList.remove("gx-first", "gx-d", "gx-sep", "gx-empty", "gx-arr", "gx-xact");
          if (cs > 1 || td.classList.contains("gx-act")) return;
          var x = txt(td), hasB = !!td.querySelector("button");
          if (hasB && x && !/^[↑↓☰\s]+$/.test(x) && x.replace(/\s/g, "") === btnText(td)) { td.classList.add("gx-xact"); return; } // e.g. the Active pill: it goes into the ••• menu
          if (td.classList.contains("gx-ph")) return;
          if (hasB && (!x || /^[↑↓☰\s]+$/.test(x))) { td.classList.add("gx-arr"); return; }
          if (hasB && x.replace(/\s/g, "") === btnText(td)) { td.classList.add("gx-xact"); return; }
          if (!x || /^[—–-]$/.test(x)) { td.classList.add("gx-empty"); return; }
          if (!first) { first = td; firstTxt = x; td.classList.add("gx-first"); return; }
          if (x === firstTxt) { td.classList.add("gx-empty"); return; }
          td.classList.add("gx-d"); if (n++) td.classList.add("gx-sep");
          var l = nice(h); if (td.getAttribute("data-rl") !== l) td.setAttribute("data-rl", l);
        });
        fmtDates(tr);
      });
    });
  }
  var q = 0;
  function sched() { if (q) return; q = 1; requestAnimationFrame(function () { q = 0; mark(); }); }
  new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.type === "characterData" || m.type === "childList") { sched(); return; } } })
    .observe(document, { childList: true, subtree: true, characterData: true });
  addEventListener("resize", sched); PHONE.addEventListener && PHONE.addEventListener("change", sched); sched();
  var st = document.createElement("style"); st.id = "gx-rows-css";
  var R = "html.gx-rows .gx-body table.gx-rt";
  st.textContent = [
    R + "{display:block!important;width:100%!important;table-layout:auto!important}",
    R + " thead{display:block!important}",
    R + " thead tr{display:flex!important;justify-content:flex-end!important;border:0!important;background:none!important}",
    R + " thead th{display:none!important}",
    R + " thead th.gx-colbtn{display:block!important;font-size:0!important;padding:0 0 6px!important;border:0!important;background:none!important}",
    R + " thead th.gx-colbtn::after{content:'⚙ Choose details'!important;font-size:13px!important;font-weight:700;padding:8px 14px!important;border:1px solid #C3C9D3!important;border-radius:999px;color:#1C3F99!important;background:#fff;display:inline-block;margin:0!important}",
    R + " tbody{display:block!important}",
    R + " tbody tr{display:flex!important;flex-wrap:wrap!important;align-items:baseline!important;position:relative!important;padding:11px 50px 11px 0!important;border-top:1px solid #E6E9EF!important;background:none!important;height:auto!important}",
    R + " tbody tr:first-child{border-top:0!important}",
    R + " tbody td{display:inline!important;padding:0!important;border:0!important;background:none!important;width:auto!important;white-space:normal!important;font-size:13px!important;line-height:1.45!important;color:#5B6270!important;text-align:left!important}",
    R + " tbody td *{font-size:inherit!important;line-height:inherit!important;white-space:normal!important}",
    R + " tbody td:not(.gx-act) div{display:inline!important;margin:0 0 0 4px!important}",
    R + " tbody td.gx-act[data-opts]>*{display:none!important}",
    R + " tbody td:is(.gx-ph,.gx-empty,.gx-arr,.gx-xact){display:none!important}",
    R + " tbody td.gx-first{flex-basis:100%!important;font-size:16px!important;font-weight:700!important;color:#0F1115!important;margin-bottom:2px!important}",
    R + " tbody td.gx-first div{margin:0!important}",
    R + " tbody td.gx-d::before{content:attr(data-rl) ' ';color:#8A90A0;font-weight:600}",
    R + " tbody td.gx-sep::before{content:'\\00a0·\\00a0 ' attr(data-rl) ' '}",
    R + " tbody td.gx-act{position:absolute!important;right:0!important;top:50%!important;transform:translateY(-50%)!important;width:auto!important}",
    R + " tbody td.gx-act[data-opts]::after{content:'•••'!important;display:inline-flex!important;align-items:center;justify-content:center;min-width:44px;height:36px;padding:0 10px!important;font-size:14px!important;font-weight:800;letter-spacing:1px;border:1.5px solid #3E64C8!important;border-radius:999px!important;color:#1C3F99!important;background:#fff!important;box-sizing:border-box}",
    R + " tbody td.gx-span{display:block!important;flex-basis:100%!important;padding:14px 0 4px!important;font-size:12px!important;font-weight:800!important;letter-spacing:.08em;text-transform:uppercase;color:#1C3F99!important}",
    R + " tbody tr:has(>td.gx-span){padding:0!important;border-top:0!important}",
    R + " tbody td:not(.gx-act) :is(.block,div,p){display:inline!important;margin-left:6px!important}",
    R + " tbody td.gx-first :is(.block,div,p){margin-left:0!important}",
    R + " tbody tr[style*='inset']{padding-left:10px!important;border-radius:8px}",
    ".gx-opts-menu>button:not(.gx-opts-item){display:none!important}",
    R + " tbody td .text-red-500," + R + " tbody td [style*='color: rgb(180']{color:#B4413C!important;font-weight:700}"
  ].join("\n");
  document.head.appendChild(st);
})();
