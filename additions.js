// Dec 2026 additions (v85)
//
// Loaded BEFORE bundle.js. bundle.js calls window.gscAdditions(K) the first time one of these
// screens is drawn, handing over React and the app's own building blocks (cards, inputs, colors),
// so everything here looks like the rest of the app.
//
//   Show Lambs  > Exercise        program for each lamb, set up like Feeds (what they need to be doing)
//   Show Lambs  > Weekly Report   Sun–Sat summary, browse past weeks, attention flags
//   Herd        > Barn Notebook   notes, reminders (badge on the tab), to-dos, optional lamb links
//   Herd        > Activity Log    deletes + settings changes (with undo) and showman entries; owner only
//   Exhibitors  > Goals (up to 3, check off) + private Notes
//
// Also (whole app, no bundle changes needed):
//   * "Are you sure?" before every delete, then an Undo bar for a few seconds
//   * a View button beside every Edit (pencil) button: read-only pop-up with every field,
//     linked records and the last logged change. Tapping a table row opens View too.
(function () {
  "use strict";

  var LS = "wcl:";
  var K_EX = "sheepwrld:exercise", K_EXLIB = "sheepwrld:exerciselib", K_NB = "sheepwrld:notebook", K_AUDIT = "sheepwrld:auditlog", K_SMLOG = "sheepwrld:showmanlog";
  var TYPES = ["Walking", "Running/Sprints", "Treadmill", "Bracing Box", "Showmanship"];
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var NB_TAGS = ["General", "Reminder", "To-do"];
  var VIEW_EYE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';

  function lsGet(k) { try { var v = localStorage.getItem(LS + k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function rid() { return Math.random().toString(36).slice(2, 10); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function addDays(s, n) { var d = parse(s); if (!d) return s; d.setDate(d.getDate() + n); return iso(d); }
  function daysBetween(a, b) { var x = parse(a), y = parse(b); return x && y ? Math.round((y - x) / 864e5) : 0; }
  function fmt(s) { var d = parse(s); return d ? (d.getMonth() + 1) + "/" + d.getDate() + "/" + d.getFullYear() : (s || ""); }
  function fmtShort(s) { var d = parse(s); return d ? (d.getMonth() + 1) + "/" + d.getDate() : (s || ""); }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function norm(s) { return String(s == null ? "" : s).trim().toLowerCase(); }
  function isSM() { return !!window.__gscShowman; }
  function flOn(g, f) { try { return !window.gscFL || window.gscFL.isOn(g, f); } catch (e) { return true; } }
  function curYear() { return window.__gscYear || String(new Date().getFullYear()); }

  // ---------------------------------------------------------------- exercise helpers
  function exLineAmount(l) {
    var a = [];
    if (num(l.minutes) != null) a.push(l.minutes + " min");
    if (num(l.reps) != null) a.push(l.reps + " reps/laps");
    if (num(l.speed) != null) a.push(l.speed + " mph");
    if (num(l.incline) != null) a.push(l.incline + "% incline");
    return a.join(" · ");
  }
  function exLineFreq(l) {
    var a = [];
    if (num(l.perDay) != null) a.push(l.perDay + "x a day");
    if (num(l.perWeek) != null) a.push(l.perWeek + " days a week");
    if (l.days && l.days.length) a.push(DAYS.filter(function (d) { return l.days.indexOf(d) >= 0; }).join(" "));
    if (l.ampm) a.push(l.ampm === "Both" ? "AM & PM" : l.ampm);
    return a.join(" · ");
  }
  function exSummary(u) {
    if (!u || !u.lines || !u.lines.length) return "Not set";
    var l = u.lines[0], amt = exLineAmount(l);
    return l.type + (amt ? " — " + amt : "") + (u.lines.length > 1 ? "  (+" + (u.lines.length - 1) + " more)" : "");
  }
  function exSorted(list) { return (list || []).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || (b.ts || 0) - (a.ts || 0); }); }
  function exCurrent(list, asOf) { var s = exSorted(list); if (!asOf) return s[0] || null; return s.filter(function (u) { return (u.date || "") <= asOf; })[0] || null; }
  function exYearPrograms(year) {
    if (isSM()) { var b = lsGet("__smbase:" + year) || {}; return b.exercise || {}; }
    return (lsGet(K_EX) || {})[year] || {};
  }
  function writeKey(k, v) {
    var s = JSON.stringify(v);
    try { window.storage ? window.storage.set(k, s) : localStorage.setItem(LS + k, s); } catch (e) { localStorage.setItem(LS + k, s); }
    if (window.gxExtSet) window.gxExtSet(k, v);
  }
  // copy-sheep carries the lamb's exercise program into the year it's pasted into
  window.gscExCopy = function (sid) { return clone(exYearPrograms(curYear())[sid] || []); };
  window.gscExPaste = function (sid, list) {
    if (isSM() || !list || !list.length) return;
    var all = lsGet(K_EX) || {}, y = curYear();
    all[y] = all[y] || {};
    all[y][sid] = (all[y][sid] || []).concat(list.map(function (u) {
      var c = clone(u); c.id = rid(); c.lines = (c.lines || []).map(function (l) { l.id = rid(); return l; }); return c;
    }));
    writeKey(K_EX, all);
  };

  // ---------------------------------------------------------------- notebook helpers
  function nbDue(all) {
    all = all || lsGet(K_NB) || {}; var t = today(), n = 0;
    Object.keys(all).forEach(function (y) { (all[y] || []).forEach(function (x) { if (x.remind && x.remind <= t && !x.remDone) n++; }); });
    return n;
  }

  // =====================================================================================
  // Components (built once React is handed over)
  // =====================================================================================
  window.gscAdditions = function (K) {
    var ge = K.ge, h = K.h, GOLD = K.gold || "#1C3F99", LINE = K.line || "#3E64C8", INK = K.ink || "#1B1B1B", CREAM = K.cream || "#F1EFEA";
    var Gn = K.Gn, mn = K.mn, tt = K.tt, Fe = K.Fe, Re = K.Re, Vn = K.Vn, btn = K.gxBtn, note = K.gxNote;
    var useState = ge.useState;
    function useV90R() { var s = useState(0); ge.useEffect(function () { var f = function () { s[1](function (n) { return n + 1; }); }; var L = window.gscV90Subs || []; L.push(f); return function () { var i = L.indexOf(f); if (i >= 0) L.splice(i, 1); }; }, []); return s[0]; }
    var BOX = { background: "#FFFFFF", border: "1px solid #CDD3DD", borderRadius: "10px", padding: "10px 12px", marginBottom: 8 };
    var SMALL = { fontSize: 11, color: "#6B6457" };
    function row(kids, st) { return h("div", { style: Object.assign({ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }, st || {}) }, kids); }
    function chip(label, on, onClick, st) {
      return h("button", { type: "button", onClick: onClick, style: Object.assign({ border: "1px solid " + (on ? GOLD : "#CDD3DD"), background: on ? LINE : "#FFFFFF", color: INK, borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 600 }, st || {}) }, label);
    }
    function input(p) { return h(Re, p); }
    function field(label, el, st) { return h("div", { style: Object.assign({ minWidth: 90 }, st || {}) }, h("div", { style: { fontSize: 10, textTransform: "uppercase", letterSpacing: ".05em", color: GOLD, fontWeight: 600, marginBottom: 3 } }, label), el); }
    function card(title, kids) { return h(Gn, null, h(mn, null, title), kids); }
    function delBtn(label, onClick) { return btn(label || "Delete", onClick, { danger: true }); }

    // ------------------------------------------------------------------ Exercise
    function ExLineEdit(p) {
      var l = p.line, set = function (patch) { p.onChange(Object.assign({}, l, patch)); };
      function n(k, ph, w) { return field(ph, input({ type: "number", inputMode: "decimal", value: l[k] || "", onChange: function (e) { var o = {}; o[k] = e.target.value; set(o); }, style: { width: w || 80 } })); }
      var days = l.days || [];
      return h("div", { style: BOX },
        row([h("strong", { key: "t", style: { color: GOLD, fontSize: 12, textTransform: "uppercase", letterSpacing: ".05em" } }, l.type),
          h("span", { key: "s", style: { flex: 1 } }),
          h("button", { key: "x", type: "button", "data-gsc-noconfirm": "1", onClick: p.onRemove, style: { border: "none", background: "none", color: "#8C4A4A", fontWeight: 700 } }, "✕")]),
        h("div", { style: { marginTop: 6 } }, row([
          h("div", { key: "m" }, n("minutes", "Minutes")),
          h("div", { key: "r" }, n("reps", "Reps / laps")),
          l.type === "Treadmill" ? h("div", { key: "sp" }, n("speed", "Speed (mph)")) : null,
          l.type === "Treadmill" ? h("div", { key: "in" }, n("incline", "Incline %")) : null
        ])),
        h("div", { style: { marginTop: 8 } }, row([
          h("div", { key: "pd" }, n("perDay", "Times a day", 70)),
          h("div", { key: "pw" }, n("perWeek", "Days a week", 70)),
          h("div", { key: "ap" }, field("AM / PM", row(["AM", "PM", "Both"].map(function (x) { return h("span", { key: x }, chip(x, l.ampm === x, function () { set({ ampm: l.ampm === x ? "" : x }); })); }), { gap: 4 })))
        ])),
        h("div", { style: { marginTop: 8 } }, field("Which days", row(DAYS.map(function (d) {
          return h("span", { key: d }, chip(d, days.indexOf(d) >= 0, function () { set({ days: days.indexOf(d) >= 0 ? days.filter(function (x) { return x !== d; }) : days.concat([d]) }); }));
        }), { gap: 4 })))
      );
    }
    function ExLineView(l, k) {
      var amt = exLineAmount(l), fq = exLineFreq(l);
      return h("div", { key: k, style: { padding: "6px 0", borderTop: "1px solid #EFEAE0" } },
        h("div", { style: { fontWeight: 600, color: INK } }, l.type),
        amt ? h("div", { style: { fontSize: 13 } }, amt) : null,
        fq ? h("div", { style: SMALL }, fq) : null);
    }
    function Exercise(p) {
      useV90R();
      var sheep = p.sheep || [], year = p.year, sm = isSM();
      K.useGx(K.GXK.exercise, {}); var lib = K.useGx(K.GXK.exlib, []);
      var progs = exYearPrograms(year);
      var st = useState(sheep[0] ? sheep[0].id : null), act = st[0], setAct = st[1];
      var dr = useState(null), draft = dr[0], setDraft = dr[1];
      var cp = useState(null), copy = cp[0], setCopy = cp[1];
      var lb = useState(""), libName = lb[0], setLibName = lb[1];
      var hs = useState(false), showHist = hs[0], setShowHist = hs[1];
      if (!sheep.length) return h("div", { style: { padding: 16, color: "#6B6457" } }, "Add sheep to the roster first to set exercise programs.");
      if (!sheep.some(function (s) { return s.id === act; })) act = sheep[0].id;
      var lamb = sheep.filter(function (s) { return s.id === act; })[0];
      var list = exSorted(progs[act]), cur = list[0] || null;
      function saveAll(fn) {
        var all = clone(K.gxGet(K.GXK.exercise, lsGet(K_EX) || {}) || {});
        all[year] = all[year] || {}; fn(all[year]); K.gxSet(K.GXK.exercise, all);
      }
      function startNew() { setCopy(null); setDraft({ date: today(), notes: cur ? cur.notes || "" : "", lines: cur ? clone(cur.lines || []).map(function (l) { l.id = rid(); return l; }) : [] }); }
      function addLine(t) { setDraft(Object.assign({}, draft, { lines: draft.lines.concat([{ id: rid(), type: t }]) })); }
      function saveDraft() {
        if (!draft.lines.length) { alert("Add at least one exercise line."); return; }
        var u = { id: rid(), date: draft.date || today(), ts: Date.now(), notes: draft.notes || "", lines: draft.lines };
        saveAll(function (y) { y[act] = (y[act] || []).concat([u]); }); setDraft(null);
      }
      function removeUpdate(id) { saveAll(function (y) { y[act] = (y[act] || []).filter(function (u) { return u.id !== id; }); }); }
      function doCopy() {
        var ids = Object.keys(copy).filter(function (k) { return copy[k]; });
        if (!ids.length || !cur) { setCopy(null); return; }
        saveAll(function (y) {
          ids.forEach(function (sid) { var c = clone(cur); c.id = rid(); c.ts = Date.now(); c.date = today(); c.lines = c.lines.map(function (l) { l.id = rid(); return l; }); y[sid] = (y[sid] || []).concat([c]); });
        });
        setCopy(null); alert("Copied to " + ids.length + " lamb" + (ids.length > 1 ? "s" : "") + ".");
      }
      var types = TYPES.concat((lib || []).map(function (x) { return x.name; }).filter(function (n) { return TYPES.indexOf(n) < 0; }));

      var left = h("div", { style: { background: "#FFFFFF", border: "1px solid " + LINE, borderRadius: 10, maxHeight: 600, overflowY: "auto", minWidth: 220, flex: "1 1 240px" } },
        sheep.map(function (s) {
          var u = exCurrent(progs[s.id]);
          var sub = [];
          if (flOn("sl.exercise", "program")) sub.push(exSummary(u));
          if (u && flOn("sl.exercise", "started") && window.gscFL && window.gscFL.isOn("sl.exercise", "started")) sub.push("since " + fmtShort(u.date));
          if (s.showman && window.gscFL && window.gscFL.isOn("sl.exercise", "showman")) sub.push(s.showman);
          return h("button", { key: s.id, type: "button", className: "w-full text-left", onClick: function () { setAct(s.id); setDraft(null); setCopy(null); }, style: { display: "block", width: "100%", textAlign: "left", padding: "8px 12px", border: "none", borderBottom: "1px solid #EFEAE0", background: act === s.id ? CREAM : "transparent", borderRadius: 0 } },
            h("div", { style: { fontWeight: 600, color: INK } }, s.name || "Unnamed"),
            sub.length ? h("div", { style: SMALL }, sub.join(" · ")) : null);
        }));

      var right;
      if (draft) {
        right = h("div", null,
          h("div", { style: { fontWeight: 600, marginBottom: 8 } }, "New program for " + (lamb.name || "this lamb")),
          row([field("Starts", input({ type: "date", value: draft.date, onChange: function (e) { setDraft(Object.assign({}, draft, { date: e.target.value })); }, style: { width: 160 } }))]),
          h("div", { style: { marginTop: 10 } }, draft.lines.map(function (l, i) {
            return h(ExLineEdit, { key: l.id, line: l, onChange: function (nl) { var a = draft.lines.slice(); a[i] = nl; setDraft(Object.assign({}, draft, { lines: a })); }, onRemove: function () { setDraft(Object.assign({}, draft, { lines: draft.lines.filter(function (x) { return x.id !== l.id; }) })); } });
          })),
          h("div", { style: Object.assign({}, SMALL, { margin: "6px 0" }) }, "Add an exercise:"),
          row(types.map(function (t) { return h("span", { key: t }, btn("+ " + t, function () { addLine(t); })); }), { gap: 6 }),
          h("div", { style: { marginTop: 10 } }, field("Notes / instructions", h("textarea", { value: draft.notes || "", onChange: function (e) { setDraft(Object.assign({}, draft, { notes: e.target.value })); }, rows: 3, placeholder: "e.g. slow walk, no pulling on the halter", style: { width: "100%", border: "1px solid #CDD3DD", borderRadius: 10, padding: 8, fontSize: 14, boxSizing: "border-box" } }))),
          row([h(tt, { key: "c", variant: "outline", onClick: function () { setDraft(null); } }, "Cancel"), h(tt, { key: "s", onClick: saveDraft }, "Save Program")], { marginTop: 10, justifyContent: "flex-end" }));
      } else if (copy) {
        right = h("div", null,
          h("div", { style: { fontWeight: 600, marginBottom: 6 } }, "Copy " + (lamb.name || "this lamb") + "'s program to:"),
          sheep.filter(function (s) { return s.id !== act; }).map(function (s) {
            return h("label", { key: s.id, style: { display: "flex", gap: 8, alignItems: "center", padding: "4px 0" } },
              h("input", { type: "checkbox", checked: !!copy[s.id], onChange: function () { var c = Object.assign({}, copy); c[s.id] = !c[s.id]; setCopy(c); } }),
              h("span", null, s.name || "Unnamed"), h("span", { style: SMALL }, exSummary(exCurrent(progs[s.id]))));
          }),
          row([h(tt, { key: "c", variant: "outline", onClick: function () { setCopy(null); } }, "Cancel"), h(tt, { key: "s", onClick: doCopy }, "Copy Program")], { marginTop: 10, justifyContent: "flex-end" }));
      } else {
        right = h("div", null,
          row([h("div", { key: "n", style: { fontWeight: 600, fontSize: 15, flex: 1 } }, (lamb.name || "Unnamed") + " — Exercise Program"),
            sm ? null : h("span", { key: "b1" }, h(tt, { onClick: startNew }, cur ? "Update Program" : "Set Program")),
            sm || !cur ? null : h("span", { key: "b2" }, h(tt, { variant: "outline", onClick: function () { setCopy({}); } }, "Copy to other lambs"))]),
          cur ? h("div", { style: Object.assign({}, BOX, { marginTop: 10 }) },
            h("div", { style: SMALL }, "Current program · since " + fmt(cur.date)),
            (cur.lines || []).map(function (l, i) { return ExLineView(l, i); }),
            cur.notes ? h("div", { style: { marginTop: 6, fontSize: 13, whiteSpace: "pre-wrap" } }, h("span", { style: { color: GOLD, fontWeight: 600 } }, "Notes: "), cur.notes) : null)
            : h("div", { style: { marginTop: 10, color: "#6B6457" } }, sm ? "No exercise program set yet." : "No program yet. Tap Set Program to tell them what this lamb needs to be doing."),
          list.length > 1 ? h("div", { style: { marginTop: 8 } },
            btn(showHist ? "Hide earlier programs" : "Earlier programs (" + (list.length - 1) + ")", function () { setShowHist(!showHist); }),
            showHist ? list.slice(1).map(function (u) {
              return h("div", { key: u.id, style: Object.assign({}, BOX, { marginTop: 6, opacity: .85 }) },
                row([h("div", { key: "d", style: Object.assign({ flex: 1 }, SMALL) }, "From " + fmt(u.date)), sm ? null : h("span", { key: "x" }, delBtn("Delete", function () { removeUpdate(u.id); }))]),
                (u.lines || []).map(function (l, i) { return ExLineView(l, i); }),
                u.notes ? h("div", { style: { fontSize: 12, whiteSpace: "pre-wrap" } }, "Notes: " + u.notes) : null);
            }) : null) : null,
          !sm && cur ? h("div", { style: { marginTop: 8 } }, delBtn("Delete current program", function () { removeUpdate(cur.id); })) : null);
      }

      // v90: the program panel only opens after Edit in the pop-up
      var V90UI = window.gscV90UI;
      if (V90UI && !draft && !copy) {
        if (V90UI.inline.exercise !== act) right = null;
        else right = h("div", null, h("div", { "data-v90-inline": "1", style: { textAlign: "right", marginBottom: 6 } }, h(tt, { variant: "outline", onClick: function () { V90UI.inline.exercise = null; (window.gscV90Subs || []).forEach(function (f) { f(); }); } }, "Done")), right);
      }
      var libCard = sm ? null : card("My Exercises", h("div", null,
        note("Add your own exercises. They show up as choices when you set a program."),
        row([input({ key: "i", value: libName, placeholder: "e.g. Hill walk", onChange: function (e) { setLibName(e.target.value); }, style: { width: 200 } }),
          h("span", { key: "b" }, btn("Add", function () { var n = libName.trim(); if (!n) return; if (types.indexOf(n) >= 0) { setLibName(""); return; } K.gxSet(K.GXK.exlib, (lib || []).concat([{ id: rid(), name: n }])); setLibName(""); }))], { marginTop: 6 }),
        (lib || []).length ? h("div", { style: { marginTop: 8 } }, (lib || []).map(function (x) {
          return row([h("span", { key: "n", style: { flex: 1 } }, x.name), h("span", { key: "d" }, delBtn("Remove", function () { K.gxSet(K.GXK.exlib, (lib || []).filter(function (y) { return y.id !== x.id; })); }))], { padding: "3px 0" });
        })) : null));

      return h("div", null,
        card("Exercise Programs", h("div", null,
          note(sm ? "What each of your lambs should be doing. Set by the farm." : "Set what each lamb needs to be doing, the same way Feeds works. Each update keeps the old program in its history."),
          h("div", { style: { display: "flex", flexWrap: "wrap", gap: 12, marginTop: 10, alignItems: "flex-start" } }, left, h("div", { style: { flex: "3 1 320px", minWidth: 280 } }, right)))),
        libCard);
    }

    // ------------------------------------------------------------------ Exhibitor goals + notes
    function ExGoalsEdit(p) {
      var ex = p.ex || {}, goals = ex.goals || [], set = function (patch) { p.set(Object.assign({}, ex, patch)); };
      var y = lsGet("sheepwrld:showbarn:" + curYear()) || {}, shows = (y.shows || []).map(function (s) { return s.name; }).filter(Boolean);
      var lid = "gsc-goal-shows";
      return h("div", { style: { gridColumn: "1 / -1", width: "100%" } },
        h("datalist", { id: lid }, shows.map(function (n, i) { return h("option", { key: i, value: n }); })),
        field("Goals (up to 3)", h("div", null,
          goals.map(function (g, i) {
            function upd(patch) { var a = goals.slice(); a[i] = Object.assign({}, g, patch); set({ goals: a }); }
            return row([
              h("input", { key: "c", type: "checkbox", checked: !!g.done, title: "Met", onChange: function () { upd({ done: !g.done }); } }),
              h("div", { key: "t", style: { flex: "2 1 180px" } }, input({ value: g.text || "", placeholder: "Goal", onChange: function (e) { upd({ text: e.target.value }); } })),
              h("div", { key: "s", style: { flex: "1 1 140px" } }, input({ value: g.show || "", list: lid, placeholder: "Show (optional)", onChange: function (e) { upd({ show: e.target.value }); } })),
              h("button", { key: "x", type: "button", "data-gsc-noconfirm": "1", onClick: function () { set({ goals: goals.filter(function (_, j) { return j !== i; }) }); }, style: { border: "none", background: "none", color: "#8C4A4A", fontWeight: 700 } }, "✕")
            ], { marginBottom: 6 });
          }),
          goals.length < 3 ? btn("+ Add Goal", function () { set({ goals: goals.concat([{ id: rid(), text: "", done: false, show: "" }]) }); }) : null)),
        h("div", { style: { marginTop: 8 } }, field("Notes (private — showmen can't see)", h("textarea", { value: ex.notes || "", rows: 3, onChange: function (e) { set({ notes: e.target.value }); }, style: { width: "100%", border: "1px solid #CDD3DD", borderRadius: 10, padding: 8, fontSize: 14, boxSizing: "border-box" } }))));
    }
    function ExGoalsCard(p) {
      var ex = p.ex || {}, goals = (ex.goals || []).filter(function (g) { return g && String(g.text || "").trim(); });
      if (!goals.length) return null;
      var sm = isSM();
      return h("div", { style: { marginTop: 4 } }, goals.map(function (g, i) {
        return h("label", { key: g.id || i, style: { display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: g.done ? "#6B6457" : INK } },
          h("input", { type: "checkbox", checked: !!g.done, disabled: sm, onChange: function () {
            var all = (ex.goals || []).map(function (x) { return x === g ? Object.assign({}, x, { done: !x.done }) : x; });
            p.update(ex.id, Object.assign({}, ex, { goals: all }));
          } }),
          h("span", { style: { textDecoration: g.done ? "line-through" : "none" } }, "Goal: " + g.text + (g.show ? " (" + g.show + ")" : "")));
      }));
    }

    // ------------------------------------------------------------------ Weekly report
    function weekStart(offset) { var d = new Date(); d.setDate(d.getDate() - d.getDay() - 7 * offset); return iso(d); }
    function sortedW(list) { return (list || []).filter(function (w) { return w && w.date && num(w.weight) != null; }).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }); }
    function lastOnOrBefore(ws, d) { var r = null; ws.forEach(function (w) { if (w.date <= d) r = w; }); return r; }
    function weekStats(sheep, weights, ws, we) {
      var per = {}, adgs = [], total = 0, weighed = 0;
      sheep.forEach(function (s) {
        var w = sortedW(weights[s.id]), inWeek = w.filter(function (x) { return x.date >= ws && x.date <= we; });
        var end = lastOnOrBefore(w, we), start = lastOnOrBefore(w, addDays(ws, -1)) || inWeek[0];
        var r = { weighed: inWeek.length > 0, gain: null, adg: null, lost: false };
        if (inWeek.length) weighed++;
        if (end && start && end.date > start.date && end.date >= ws) {
          r.gain = num(end.weight) - num(start.weight); r.adg = r.gain / daysBetween(start.date, end.date);
          total += r.gain; adgs.push(r.adg);
        }
        var prev = lastOnOrBefore(w, addDays(ws, -1));
        inWeek.forEach(function (x) { if (prev && num(x.weight) < num(prev.weight)) r.lost = true; prev = x; });
        per[s.id] = r;
      });
      return { per: per, weighed: weighed, total: total, avg: adgs.length ? adgs.reduce(function (a, b) { return a + b; }, 0) / adgs.length : null };
    }
    function feedDaily(u) {
      if (!u) return null; var lbs = 0, any = false;
      (u.lines || []).forEach(function (l) { if (l.type === "Feed") { var x = window.gscFeedLbs ? window.gscFeedLbs(l) : (num(l.lbs) || 0) + (num(l.oz) || 0) / 16; if (x != null) { any = true; lbs += x; } } });
      return any ? lbs : null;
    }
    function arrow(a, b, dec) {
      if (a == null || b == null) return "";
      var d = a - b; if (Math.abs(d) < Math.pow(10, -(dec || 2))) return " →";
      return d > 0 ? " ▲" : " ▼";
    }
    function f2(v, d) { return v == null || isNaN(v) ? "—" : Number(v).toFixed(d == null ? 2 : d); }
    function Weekly(p) {
      useV90R();
      var sheep = p.sheep || [], weights = p.weights || {}, feedLog = p.feedLog || {}, year = p.year;
      K.useGx(K.GXK.exercise, {});
      var os = useState(0), off = os[0], setOff = os[1];
      var ws = weekStart(off), we = addDays(ws, 6), pws = addDays(ws, -7), pwe = addDays(ws, -1);
      var cur = weekStats(sheep, weights, ws, we), prv = weekStats(sheep, weights, pws, pwe);
      var progs = exYearPrograms(year);
      var flags = [];
      sheep.forEach(function (s) {
        var r = cur.per[s.id], w = sortedW(weights[s.id]), last = lastOnOrBefore(w, we), msgs = [];
        if (window.gscSeasonDone && window.gscSeasonDone(year, s.id)) return;
        if (r.lost) msgs.push("Lost weight this week");
        if (r.adg != null && cur.avg != null && r.adg < cur.avg) msgs.push("Low gain: " + f2(r.adg) + " lb/day vs group " + f2(cur.avg));
        if (!last) msgs.push("No weigh-in yet");
        else if (daysBetween(last.date, we) >= 10) msgs.push("No weigh-in in " + daysBetween(last.date, we) + " days");
        var tw = num(s.targetWeight), td = s.targetDate;
        if (tw != null && td && last && td > we) {
          var rec = w.filter(function (x) { return x.date <= we; }).slice(-3), adg = null;
          if (rec.length >= 2) adg = (num(rec[rec.length - 1].weight) - num(rec[0].weight)) / Math.max(1, daysBetween(rec[0].date, rec[rec.length - 1].date));
          if (adg != null) {
            var proj = num(last.weight) + adg * daysBetween(last.date, td);
            if (proj < tw - 1) msgs.push("Behind target: projected " + Math.round(proj) + " lbs vs " + tw + " by " + fmtShort(td));
          }
        }
        if (msgs.length) flags.push({ s: s, msgs: msgs });
      });
      var th = { textAlign: "left", fontSize: 11, color: GOLD, textTransform: "uppercase", letterSpacing: ".05em", padding: "4px 6px", borderBottom: "1px solid " + LINE };
      var td_ = { padding: "5px 6px", borderBottom: "1px solid #EFEAE0", fontSize: 13, verticalAlign: "top" };
      function stat(label, v, a) { return h("div", { style: Object.assign({}, BOX, { flex: "1 1 140px", textAlign: "center" }) }, h("div", { style: SMALL }, label), h("div", { style: { fontSize: 20, fontWeight: 700, color: INK } }, v, h("span", { style: { fontSize: 13, color: GOLD } }, a || ""))); }
      return h("div", null,
        h(Gn, null,
          row([h("span", { key: "a" }, btn("◀ Prior week", function () { setOff(off + 1); })),
            h("div", { key: "t", style: { flex: 1, textAlign: "center", fontWeight: 700, fontSize: 15 } }, "Week of " + fmt(ws) + " – " + fmt(we)),
            h("span", { key: "b" }, btn("Next week ▶", function () { if (off > 0) setOff(off - 1); }, { disabled: off === 0 }))]),
          off > 0 ? h("div", { style: { textAlign: "center", marginTop: 4 } }, btn("Back to this week", function () { setOff(0); })) : null),
        !flOn("sl.weekly", "totals") ? null : card("Weights (group totals)", h("div", null,
          row([stat("Lambs weighed", cur.weighed + " of " + sheep.length, arrow(cur.weighed, prv.weighed, 0)),
            stat("Total gained", f2(cur.total, 1) + " lbs", arrow(cur.total, prv.total, 1)),
            stat("Avg daily gain", f2(cur.avg) + " lb", arrow(cur.avg, prv.avg))]),
          h("div", { style: SMALL }, "Arrows compare with the week before (" + fmtShort(pws) + "–" + fmtShort(pwe) + "): " + prv.weighed + " weighed, " + f2(prv.total, 1) + " lbs, " + f2(prv.avg) + " lb/day."))),
        !flOn("sl.weekly", "attention") ? null : card("Needs Attention (" + flags.length + ")", flags.length ? h("div", null, flags.map(function (f) {
          return h("div", { key: f.s.id, style: { padding: "5px 0", borderBottom: "1px solid #EFEAE0" } }, h("strong", null, f.s.name || "Unnamed"), h("div", { style: { fontSize: 13, color: "#8C4A4A" } }, f.msgs.join(" · ")));
        })) : note("Nothing flagged this week.")),
        !flOn("sl.weekly", "feed") ? null : card("Feed (per lamb)", h("table", { style: { width: "100%", borderCollapse: "collapse" } },
          h("thead", null, h("tr", null, ["Lamb", "Daily feed", "Program", "Changed"].map(function (x) { return h("th", { key: x, style: th }, x); }))),
          h("tbody", null, sheep.map(function (s) {
            var u = exCurrentFeed(feedLog[s.id], we), pu = exCurrentFeed(feedLog[s.id], pwe), d = feedDaily(u), pd = feedDaily(pu);
            var prog = u ? (u.lines || []).map(function (l) { return (l.product && window.gscFeedShort ? window.gscFeedShort(l.product) : l.product) || l.type; }).filter(Boolean).join(", ") : "Not set";
            var ch = u && u.date >= ws && u.date <= we;
            return h("tr", { key: s.id, "data-gsc-noview": "1" }, h("td", { style: td_ }, s.name || "Unnamed"), h("td", { style: td_ }, d == null ? "—" : f2(d) + " lbs" + arrow(d, pd)), h("td", { style: Object.assign({}, td_, { fontSize: 12 }) }, prog), h("td", { style: td_ }, ch ? "Yes, " + fmtShort(u.date) : ""));
          })))),
        !flOn("sl.weekly", "exercise") ? null : card("Exercise", h("table", { style: { width: "100%", borderCollapse: "collapse" } },
          h("thead", null, h("tr", null, ["Lamb", "Current program", "Changed"].map(function (x) { return h("th", { key: x, style: th }, x); }))),
          h("tbody", null, sheep.map(function (s) {
            var u = exCurrent(progs[s.id], we), ch = u && u.date >= ws && u.date <= we;
            return h("tr", { key: s.id, "data-gsc-noview": "1" }, h("td", { style: td_ }, s.name || "Unnamed"), h("td", { style: Object.assign({}, td_, { fontSize: 12 }) }, exSummary(u)), h("td", { style: td_ }, ch ? "Yes, " + fmtShort(u.date) : ""));
          })))));
    }
    function exCurrentFeed(list, asOf) { return (list || []).filter(function (u) { return u && (u.date || "") <= asOf; }).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); })[0] || null; }

    // ------------------------------------------------------------------ Barn notebook
    function Notebook() {
      var all = K.useGx(K.GXK.notebook, {}) || {}, yrs = (K.useGx(K.GXK.years, []) || []).filter(function (y) { return y !== "All Time"; });
      var cy = String(new Date().getFullYear());
      var ys = useState(yrs.indexOf(cy) >= 0 ? cy : (yrs[0] || cy)), yr = ys[0], setYr = ys[1];
      var es = useState(null), ed = es[0], setEd = es[1];
      var qs = useState({ q: "", tag: "", from: "", to: "" }), f = qs[0], setF = qs[1];
      var notes = all[yr] || [];
      var lambs = ((lsGet("sheepwrld:showbarn:" + yr) || {}).sheep || []).map(function (s) { return s.name; }).filter(Boolean);
      function save(list) { var a = clone(all); a[yr] = list; K.gxSet(K.GXK.notebook, a); }
      function put(n) { var l = notes.filter(function (x) { return x.id !== n.id; }); l.push(n); save(l); }
      function saveEd() { if (!String(ed.text || "").trim() && !(ed.todos || []).length) { alert("Write something first."); return; } put(Object.assign({}, ed, { ts: ed.ts || Date.now() })); setEd(null); }
      var t = today();
      var shown = notes.filter(function (n) {
        if (f.tag && n.tag !== f.tag) return false;
        if (f.from && (n.date || "") < f.from) return false;
        if (f.to && (n.date || "") > f.to) return false;
        if (f.q) { var hay = norm([n.text, (n.lambs || []).join(" "), (n.todos || []).map(function (x) { return x.text; }).join(" ")].join(" ")); if (hay.indexOf(norm(f.q)) < 0) return false; }
        return true;
      }).sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.date || "").localeCompare(a.date || "") || (b.ts || 0) - (a.ts || 0); });

      if (ed) {
        var todos = ed.todos || [], el = ed.lambs || [];
        return card(ed._new ? "New Note" : "Edit Note", h("div", null,
          row([field("Date", input({ type: "date", value: ed.date, onChange: function (e) { setEd(Object.assign({}, ed, { date: e.target.value })); }, style: { width: 160 } })),
            field("Tag", h(Vn, { value: ed.tag, onChange: function (e) { setEd(Object.assign({}, ed, { tag: e.target.value })); }, options: NB_TAGS })),
            field("Remind me on", input({ type: "date", value: ed.remind || "", onChange: function (e) { setEd(Object.assign({}, ed, { remind: e.target.value, remDone: false })); }, style: { width: 160 } })),
            field("Pinned", chip(ed.pinned ? "Pinned" : "Not pinned", !!ed.pinned, function () { setEd(Object.assign({}, ed, { pinned: !ed.pinned })); }))]),
          h("div", { style: { marginTop: 8 } }, field("Note", h("textarea", { value: ed.text || "", rows: 4, onChange: function (e) { setEd(Object.assign({}, ed, { text: e.target.value })); }, style: { width: "100%", border: "1px solid #CDD3DD", borderRadius: 10, padding: 8, fontSize: 14, boxSizing: "border-box" } }))),
          h("div", { style: { marginTop: 8 } }, field("To-do items", h("div", null,
            todos.map(function (x, i) {
              return row([h("input", { key: "c", type: "checkbox", checked: !!x.done, onChange: function () { var a = todos.slice(); a[i] = Object.assign({}, x, { done: !x.done }); setEd(Object.assign({}, ed, { todos: a })); } }),
                h("div", { key: "t", style: { flex: 1 } }, input({ value: x.text, onChange: function (e) { var a = todos.slice(); a[i] = Object.assign({}, x, { text: e.target.value }); setEd(Object.assign({}, ed, { todos: a })); } })),
                h("button", { key: "x", type: "button", "data-gsc-noconfirm": "1", onClick: function () { setEd(Object.assign({}, ed, { todos: todos.filter(function (_, j) { return j !== i; }) })); }, style: { border: "none", background: "none", color: "#8C4A4A", fontWeight: 700 } }, "✕")], { marginBottom: 4 });
            }),
            btn("+ Add item", function () { setEd(Object.assign({}, ed, { todos: todos.concat([{ id: rid(), text: "", done: false }]) })); })))),
          lambs.length ? h("div", { style: { marginTop: 8 } }, field("Lambs (optional)", row(lambs.map(function (n) {
            var on = el.indexOf(n) >= 0;
            return h("span", { key: n }, chip(n, on, function () { setEd(Object.assign({}, ed, { lambs: on ? el.filter(function (x) { return x !== n; }) : el.concat([n]) })); }));
          }), { gap: 4 }))) : null,
          row([h(tt, { key: "c", variant: "outline", onClick: function () { setEd(null); } }, "Cancel"), h(tt, { key: "s", onClick: saveEd }, "Save Note")], { marginTop: 10, justifyContent: "flex-end" })));
      }

      return h("div", null,
        card("Barn Notebook", h("div", null,
          row([field("Year", h(Vn, { value: yr, onChange: function (e) { setYr(e.target.value); }, options: yrs.length ? yrs : [cy] })),
            h("span", { key: "s", style: { flex: 1 } }),
            h("span", { key: "n" }, h(tt, { onClick: function () { setEd({ _new: true, id: rid(), date: today(), tag: "General", text: "", todos: [], lambs: [], pinned: false }); } }, "+ New Note"))]),
          row([field("Search", input({ value: f.q, placeholder: "Search notes", onChange: function (e) { setF(Object.assign({}, f, { q: e.target.value })); }, style: { width: 180 } })),
            field("Tag", h(Vn, { value: f.tag, onChange: function (e) { setF(Object.assign({}, f, { tag: e.target.value })); }, options: [""].concat(NB_TAGS) })),
            field("From", input({ type: "date", value: f.from, onChange: function (e) { setF(Object.assign({}, f, { from: e.target.value })); }, style: { width: 150 } })),
            field("To", input({ type: "date", value: f.to, onChange: function (e) { setF(Object.assign({}, f, { to: e.target.value })); }, style: { width: 150 } }))], { marginTop: 10 }))),
        shown.length ? shown.map(function (n) {
          var due = n.remind && n.remind <= t && !n.remDone;
          return h("div", { key: n.id, "data-gsc-noview": "1", style: Object.assign({}, BOX, { borderColor: due ? "#C97B6B" : n.pinned ? GOLD : "#CDD3DD" }) },
            row([h("span", { key: "g", style: { fontSize: 11, fontWeight: 700, color: GOLD, textTransform: "uppercase" } }, (n.pinned ? "★ " : "") + n.tag),
              h("span", { key: "d", style: SMALL }, fmt(n.date)),
              n.remind ? h("span", { key: "r", style: { fontSize: 11, fontWeight: 700, color: due ? "#8C4A4A" : "#6B6457" } }, (n.remDone ? "Reminder done · " : due ? "Due · " : "Remind ") + fmt(n.remind)) : null,
              h("span", { key: "sp", style: { flex: 1 } }),
              due ? h("span", { key: "md" }, btn("Mark done", function () { put(Object.assign({}, n, { remDone: true })); })) : null,
              h("span", { key: "p" }, btn(n.pinned ? "Unpin" : "Pin", function () { put(Object.assign({}, n, { pinned: !n.pinned })); })),
              h("span", { key: "e" }, btn("Edit", function () { setEd(clone(n)); })),
              h("span", { key: "x" }, delBtn("Delete", function () { save(notes.filter(function (x) { return x.id !== n.id; })); }))]),
            n.text ? h("div", { style: { marginTop: 6, whiteSpace: "pre-wrap", fontSize: 14 } }, n.text) : null,
            (n.todos || []).length ? h("div", { style: { marginTop: 6 } }, n.todos.map(function (x) {
              return h("label", { key: x.id, style: { display: "flex", gap: 6, alignItems: "center", fontSize: 13 } },
                h("input", { type: "checkbox", checked: !!x.done, onChange: function () { put(Object.assign({}, n, { todos: n.todos.map(function (y) { return y.id === x.id ? Object.assign({}, y, { done: !y.done }) : y; }) })); } }),
                h("span", { style: { textDecoration: x.done ? "line-through" : "none" } }, x.text));
            })) : null,
            (n.lambs || []).length ? h("div", { style: Object.assign({ marginTop: 6 }, SMALL) }, "Lambs: " + n.lambs.join(", ")) : null);
        }) : h("div", { style: { padding: 12, color: "#6B6457" } }, notes.length ? "No notes match." : "No notes for " + yr + " yet."));
    }

    // ------------------------------------------------------------------ Activity log
    function AuditLog() {
      var log = K.useGx(K.GXK.audit, []) || [], sml = K.useGx(K.GXK.smlog, []) || [];
      var fs = useState({ who: "", lamb: "", from: "", to: "" }), f = fs[0], setF = fs[1];
      var os = useState({}), open = os[0], setOpen = os[1];
      var cut = Date.now() - 90 * 864e5;
      var rows = log.map(function (e) { return Object.assign({ src: "a" }, e); }).concat(sml.filter(function (x) { return !x.hidden; }).map(function (x) {
        return { src: "s", id: "s" + x.id, ts: x.ts, who: x.label || "Showman", lamb: x.sheep || "", what: (x.text || (x.k + " " + x.a)) + (x.denied ? " (denied)" : x.approved === false || x.rejected ? " (not applied: " + (x.rejected || "") + ")" : ""), year: x.y };
      })).filter(function (e) { return (e.ts || 0) >= cut; });
      var people = {}; rows.forEach(function (e) { people[e.who || "Owner"] = 1; });
      var shown = rows.filter(function (e) {
        if (f.who && (e.who || "Owner") !== f.who) return false;
        if (f.lamb && norm(e.lamb).indexOf(norm(f.lamb)) < 0) return false;
        var d = iso(new Date(e.ts || 0));
        if (f.from && d < f.from) return false;
        if (f.to && d > f.to) return false;
        return true;
      }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
      return h("div", null,
        card("Activity Log", h("div", null,
          note("Deletes and Settings changes on this account, plus everything showmen sent in. Kept 90 days and synced to your other phones. Only you can see this."),
          row([field("Person", h(Vn, { value: f.who, onChange: function (e) { setF(Object.assign({}, f, { who: e.target.value })); }, options: [""].concat(Object.keys(people)) })),
            field("Lamb", input({ value: f.lamb, placeholder: "Lamb name", onChange: function (e) { setF(Object.assign({}, f, { lamb: e.target.value })); }, style: { width: 150 } })),
            field("From", input({ type: "date", value: f.from, onChange: function (e) { setF(Object.assign({}, f, { from: e.target.value })); }, style: { width: 150 } })),
            field("To", input({ type: "date", value: f.to, onChange: function (e) { setF(Object.assign({}, f, { to: e.target.value })); }, style: { width: 150 } }))], { marginTop: 8 }))),
        shown.length ? shown.map(function (e) {
          var d = new Date(e.ts || 0), when = (d.getMonth() + 1) + "/" + d.getDate() + "/" + d.getFullYear() + " " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
          return h("div", { key: e.id, "data-gsc-noview": "1", style: Object.assign({}, BOX, { opacity: e.undone ? .6 : 1 }) },
            row([h("span", { key: "w", style: { fontWeight: 700 } }, e.who || "Owner"),
              h("span", { key: "t", style: SMALL }, when + (e.year ? " · " + e.year : "")),
              h("span", { key: "s", style: { flex: 1 } }),
              e.src === "a" && (e.before != null || e.items) ? h("span", { key: "d" }, btn(open[e.id] ? "Hide details" : "Details", function () { var o = Object.assign({}, open); o[e.id] = !o[e.id]; setOpen(o); })) : null,
              e.src === "a" && e.canUndo && !e.undone ? h("span", { key: "u" }, btn("Undo", function () { if (confirm("Undo this change?")) window.gscAuditUndo(e.id); })) : null,
              e.undone ? h("span", { key: "ud", style: SMALL }, "Undone") : null]),
            h("div", { style: { marginTop: 4, fontSize: 14 } }, e.what),
            e.lamb ? h("div", { style: SMALL }, "Lamb: " + e.lamb) : null,
            open[e.id] ? h("pre", { style: { whiteSpace: "pre-wrap", fontSize: 11, background: CREAM, padding: 8, borderRadius: 8, marginTop: 6, maxHeight: 260, overflow: "auto" } }, window.gscAuditDetail ? window.gscAuditDetail(e) : "") : null);
        }) : h("div", { style: { padding: 12, color: "#6B6457" } }, "Nothing logged in the last 90 days."));
    }

    // ------------------------------------------------------------------ Show Calendar events (v88/v89)
    // An event (e.g. Madison County Fair) holds several shows. Each show stays a normal record in the
    // year's `shows` list (so results, weigh breaks and weighbacks keep working) and carries eventId,
    // showType, ring and time. Event info lives in sheepwrld:events {year:[event]}.
    // v89: events are listed INSIDE the Show Calendar, mixed with single shows by date.
    var SHOW_TYPES = ["Open Show", "Jr Show", "Breeding Show", "Market Show", "Showmanship", "Commercial Ewe"];
    var EV_OPEN = {};
    var EV_UI = { ed: null, subs: [] };   // new-event editor shared by the header button and the editor
    function evUiSet(v) { EV_UI.ed = v; EV_UI.subs.forEach(function (f) { f(); }); }
    function useEvUi() { var s = useState(0); ge.useEffect(function () { var f = function () { s[1](function (n) { return n + 1; }); }; EV_UI.subs.push(f); return function () { EV_UI.subs = EV_UI.subs.filter(function (x) { return x !== f; }); }; }, []); return EV_UI.ed; }
    function yearData(y) { return lsGet("sheepwrld:showbarn:" + y) || {}; }
    function saveYear(y, d) { writeKey("sheepwrld:showbarn:" + y, d); try { window.dispatchEvent(new Event("gsc-reload-season")); } catch (e) {} }
    function showFullName(ev, sh) { return (ev.name || "Event") + " — " + (sh.showType || "Show") + (sh.ring ? " (Ring " + sh.ring + ")" : ""); }
    function evDates(shows) {
      var ds = shows.map(function (s) { return s.date; }).filter(Boolean).sort();
      if (!ds.length) return ""; return ds[0] === ds[ds.length - 1] ? fmt(ds[0]) : fmt(ds[0]) + " – " + fmt(ds[ds.length - 1]);
    }
    function eventsFor(year) { return isSM() ? ((lsGet("__smbase:" + year) || {}).events || []) : ((K.gxGet(K.GXK.events, null) || lsGet("sheepwrld:events") || {})[year] || []); }
    function eventDate(ev, allShows) { return (allShows || []).filter(function (s) { return s.eventId === ev.id; }).map(function (s) { return s.date; }).filter(Boolean).sort()[0] || ev.weighDate || ""; }
    function getTpls(v) { return v || [{ id: "t-fair", name: "County Fair", shows: ["Open Show", "Jr Show", "Breeding Show", "Showmanship"] }, { id: "t-jack", name: "Jackpot", shows: ["Show 1", "Show 2", "Show 3"] }]; }
    var area = { width: "100%", border: "1px solid #CDD3DD", borderRadius: 10, padding: 8, fontSize: 14, boxSizing: "border-box" };

    function evApi(p) {
      var year = p.year, sheep = p.sheep || [], allShows = p.shows || [];
      var events = eventsFor(year), tpls = getTpls(K.gxGet(K.GXK.evtpl, null));
      var api = { events: events, tpls: tpls };
      api.saveEvents = function (list) { var a = clone(K.gxGet(K.GXK.events, null) || lsGet("sheepwrld:events") || {}); a[year] = list; K.gxSet(K.GXK.events, a); };
      api.sheepName = function (id) { var s = sheep.filter(function (x) { return x.id === id; })[0]; return s ? (s.name || "Unnamed") + (s.showman ? " (" + s.showman + ")" : "") : "?"; };
      api.showsOf = function (ev) { return allShows.filter(function (s) { return s.eventId === ev.id; }).sort(function (a, b) { return ((a.date || "9999") + (a.time || "")).localeCompare((b.date || "9999") + (b.time || "")) || String(a.ring || "").localeCompare(String(b.ring || "")); }); };
      api.putShows = function (fn) { var d = yearData(year); d.shows = d.shows || []; d.showResults = d.showResults || []; fn(d); saveYear(year, d); };
      api.saveEvent = function (evEd) {
        var ev = Object.assign({}, evEd); delete ev._new; delete ev._tpl;
        if (!String(ev.name || "").trim()) { alert("Give the event a name."); return false; }
        api.saveEvents(events.filter(function (x) { return x.id !== ev.id; }).concat([ev]));
        if (evEd._new && evEd._tpl) {
          var t = tpls.filter(function (x) { return x.id === evEd._tpl; })[0];
          if (t) api.putShows(function (d) { t.shows.forEach(function (nm) { var sh = { id: rid(), eventId: ev.id, showType: nm, ring: "", date: "", time: "", judge: "", attendees: [], notes: "" }; sh.name = showFullName(ev, sh); sh.city = ev.city || ""; sh.state = ev.state || ""; d.shows.push(sh); }); });
        } else if (!evEd._new) api.putShows(function (d) {
          d.shows.forEach(function (s) {
            if (s.eventId !== ev.id) return;
            var old = s.name, nn = showFullName(ev, s);
            s.name = nn; s.city = ev.city || ""; s.state = ev.state || "";
            d.showResults.forEach(function (r) { if (r.showId === s.id || (old && r.showName === old)) { r.showName = nn; r.showId = s.id; } });
          });
        });
        EV_OPEN[ev.id] = true;
        return true;
      };
      return api;
    }

    function EventEditor(p) {
      var api = evApi(p), sheep = p.sheep || [], evEd = p.value, setEvEd = p.onChange, tpls = api.tpls;
      return h("div", { style: Object.assign({}, BOX, { background: CREAM, borderColor: LINE }) },
        h("div", { style: { fontWeight: 700, marginBottom: 8 } }, evEd._new ? "New Event" : "Edit Event"),
        row([field("Event name", input({ value: evEd.name || "", placeholder: "e.g. Madison County Fair", onChange: function (e) { setEvEd(Object.assign({}, evEd, { name: e.target.value })); }, style: { width: 240 } })),
          field("City", input({ value: evEd.city || "", onChange: function (e) { setEvEd(Object.assign({}, evEd, { city: e.target.value })); }, style: { width: 140 } })),
          field("State", input({ value: evEd.state || "", onChange: function (e) { setEvEd(Object.assign({}, evEd, { state: e.target.value })); }, style: { width: 70 } }))]),
        row([field("Weigh-in / check-in date", input({ type: "date", value: evEd.weighDate || "", onChange: function (e) { setEvEd(Object.assign({}, evEd, { weighDate: e.target.value })); }, style: { width: 160 } })),
          field("Time", input({ type: "time", value: evEd.weighTime || "", onChange: function (e) { setEvEd(Object.assign({}, evEd, { weighTime: e.target.value })); }, style: { width: 120 } }))], { marginTop: 8 }),
        h("div", { style: { marginTop: 8 } }, field("Sheep going to this event", sheep.length ? h("div", null,
          row([h("span", { key: "a" }, btn("Select all", function () { setEvEd(Object.assign({}, evEd, { going: sheep.map(function (s) { return s.id; }) })); })), h("span", { key: "n" }, btn("Clear", function () { setEvEd(Object.assign({}, evEd, { going: [] })); }))], { marginBottom: 6 }),
          row(sheep.map(function (s) { var on = (evEd.going || []).indexOf(s.id) >= 0; return h("span", { key: s.id }, chip((s.name || "Unnamed") + (s.showman ? " (" + s.showman + ")" : ""), on, function () { var g = evEd.going || []; setEvEd(Object.assign({}, evEd, { going: on ? g.filter(function (x) { return x !== s.id; }) : g.concat([s.id]) })); })); }), { gap: 4 })) : note("No sheep on the roster yet."))),
        evEd._new ? h("div", { style: { marginTop: 8 } }, field("Start from a template", row([h("span", { key: "none" }, chip("None", !evEd._tpl, function () { setEvEd(Object.assign({}, evEd, { _tpl: null })); }))].concat(tpls.map(function (t) {
          return h("span", { key: t.id }, chip(t.name + " (" + t.shows.length + ")", evEd._tpl === t.id, function () { setEvEd(Object.assign({}, evEd, { _tpl: t.id })); }));
        })), { gap: 4 }))) : null,
        evEd._new && tpls.length ? h("div", { style: { marginTop: 6 } }, field("Remove a saved template", row(tpls.map(function (t) {
          return h("span", { key: t.id }, chip(t.name + " ✕", false, function () { if (confirm("Remove template “" + t.name + "”?")) K.gxSet(K.GXK.evtpl, tpls.filter(function (x) { return x.id !== t.id; })); }, { fontWeight: 500 }));
        }), { gap: 4 }))) : null,
        h("label", { style: { display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 14, fontWeight: 600, color: INK } },
          h("input", { type: "checkbox", checked: !!evEd.lastShow, onChange: function () { setEvEd(Object.assign({}, evEd, { lastShow: !evEd.lastShow })); }, style: { width: 18, height: 18, accentColor: GOLD } }),
          "Last show of the season", h("span", { style: { fontWeight: 400, fontSize: 12, color: "#6B6457" } }, "(weigh-in reminders stop once each lamb's results are in)")),
        h("div", { style: { marginTop: 8 } }, field("Event notes", h("textarea", { value: evEd.notes || "", rows: 3, onChange: function (e) { setEvEd(Object.assign({}, evEd, { notes: e.target.value })); }, style: area }))),
        row([h(tt, { key: "c", variant: "outline", onClick: p.onCancel }, "Cancel"), h(tt, { key: "s", onClick: function () { if (api.saveEvent(evEd)) p.onDone(); } }, "Save Event")], { marginTop: 10, justifyContent: "flex-end" }));
    }
    // "+ Add Event" button that sits next to "Add Show" in the Show Calendar header
    function EventAddBtn() {
      if (isSM()) return null;
      return h(tt, { variant: "outline", onClick: function () { evUiSet({ _new: true, id: rid(), name: "", city: "", state: "", going: [], notes: "", _tpl: null }); } }, "+ Add Event");
    }
    // the new-event form, shown under the Show Calendar header while you're adding one
    function EventNew(p) {
      K.useGx(K.GXK.evtpl, null);
      var ed = useEvUi();
      if (!ed) return null;
      return h(EventEditor, { year: p.year, sheep: p.sheep, shows: p.shows, value: ed, onChange: evUiSet, onCancel: function () { evUiSet(null); }, onDone: function () { evUiSet(null); } });
    }
    // one event inside the Show Calendar list
    function EventCard(p) {
      var ev = p.ev, year = p.year, sheep = p.sheep || [], allShows = p.shows || [], results = p.results || [], sm = isSM();
      K.useGx(K.GXK.events, {}); K.useGx(K.GXK.evtpl, null);
      var api = evApi(p), events = api.events, sheepName = api.sheepName;
      var os = useState(0), isOpen = !!EV_OPEN[ev.id], toggle = function () { EV_OPEN[ev.id] = !isOpen; os[1](os[0] + 1); };
      var es = useState(null), evEd = es[0], setEvEd = es[1];
      var ss = useState(null), shEd = ss[0], setShEd = ss[1];
      var rs = useState(null), resEd = rs[0], setResEd = rs[1];
      var ms = useState(false), moving = ms[0], setMoving = ms[1];
      var shows = api.showsOf(ev), loose = allShows.filter(function (s) { return !s.eventId; });
      function saveShow() {
        var sh = Object.assign({}, shEd); delete sh._new;
        if (!String(sh.showType || "").trim()) { alert("Pick or type the show name."); return; }
        api.putShows(function (d) {
          var i = d.shows.findIndex(function (x) { return x.id === sh.id; }), old = i >= 0 ? d.shows[i].name : null;
          sh.name = showFullName(ev, sh); sh.city = ev.city || ""; sh.state = ev.state || "";
          if (i >= 0) d.shows[i] = Object.assign({}, d.shows[i], sh); else d.shows.push(sh);
          d.showResults.forEach(function (r) { if (r.showId === sh.id || (old && r.showName === old)) { r.showName = sh.name; r.showId = sh.id; } });
        });
        setShEd(null);
      }
      function splitRings(sh) {
        api.putShows(function (d) {
          var i = d.shows.findIndex(function (x) { return x.id === sh.id; }); if (i < 0) return;
          var a = Object.assign({}, d.shows[i], { ring: "A" }), b = clone(d.shows[i]); b.id = rid(); b.ring = "B";
          var old = d.shows[i].name; a.name = showFullName(ev, a); b.name = showFullName(ev, b);
          d.shows[i] = a; d.shows.splice(i + 1, 0, b);
          d.showResults.forEach(function (r) { if (r.showId === a.id || r.showName === old) { r.showName = a.name; r.showId = a.id; } });
        });
      }
      function removeShow(sh) { api.putShows(function (d) { d.shows = d.shows.filter(function (x) { return x.id !== sh.id; }); }); }
      function deleteEvent() {
        api.putShows(function (d) { d.shows = d.shows.filter(function (s) { return s.eventId !== ev.id; }); });
        api.saveEvents(events.filter(function (x) { return x.id !== ev.id; }));
      }
      function moveIn(s0) {
        var e2 = clone(ev);
        api.putShows(function (d) {
          var s = d.shows.filter(function (x) { return x.id === s0.id; })[0]; if (!s) return;
          s.eventId = e2.id; s.showType = s.showType || s.name || "Show"; s.ring = s.ring || "";
          var old = s.name; s.name = showFullName(e2, s); s.city = e2.city || s.city || ""; s.state = e2.state || s.state || "";
          d.showResults.forEach(function (r) { if (r.showName === old) { r.showName = s.name; r.showId = s.id; } });
          e2.going = (e2.going || []).concat((s.attendees || []).filter(function (id) { return (e2.going || []).indexOf(id) < 0; }));
        });
        api.saveEvents(events.map(function (x) { return x.id === e2.id ? e2 : x; }));
        setMoving(false);
      }
      function saveResults() {
        var sh = resEd.show;
        api.putShows(function (d) {
          Object.keys(resEd.rows).forEach(function (sid) {
            var r = resEd.rows[sid], s = sheep.filter(function (x) { return x.id === sid; })[0] || {};
            var ex = d.showResults.filter(function (x) { return x.sheepId === sid && (x.showId === sh.id || x.showName === sh.name); })[0];
            if (!String(r.placing || "").trim() && !String(r.showedAs || "").trim()) { if (ex && !ex.placing && !ex.showedAs) d.showResults = d.showResults.filter(function (x) { return x !== ex; }); return; }
            if (ex) { ex.placing = r.placing; ex.showedAs = r.showedAs; ex.showName = sh.name; ex.showId = sh.id; }
            else d.showResults.push({ id: rid(), showId: sh.id, showName: sh.name, sheepId: sid, exhibitor: s.showman || "", showedAs: r.showedAs || "", placing: r.placing || "" });
          });
        });
        setResEd(null);
      }
      function saveTemplate() {
        var nm = prompt("Name this template (e.g. Madison Co. Fair):", ev.name || ""); if (!nm) return;
        var names = shows.map(function (s) { return s.showType; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
        K.gxSet(K.GXK.evtpl, api.tpls.concat([{ id: rid(), name: nm, shows: names }]));
        alert("Saved template “" + nm + "”.");
      }
      var wrap = function (kids) { return h("div", { "data-gsc-noview": "1", style: { background: CREAM, borderRadius: 10, padding: 12, border: "1px solid " + LINE } }, kids); };

      if (evEd) return h(EventEditor, { year: year, sheep: sheep, shows: allShows, value: evEd, onChange: setEvEd, onCancel: function () { setEvEd(null); }, onDone: function () { setEvEd(null); } });
      if (shEd) {
        var going = sheep.filter(function (s) { return (ev.going || []).indexOf(s.id) >= 0; });
        var isOther = shEd.showType && SHOW_TYPES.indexOf(shEd.showType) < 0;
        return wrap([
          h("div", { key: "t", style: { fontWeight: 700, marginBottom: 8 } }, (shEd._new ? "Add Show to " : "Edit Show — ") + ev.name),
          h("div", { key: "f" }, field("Show", row(SHOW_TYPES.map(function (t) { return h("span", { key: t }, chip(t, shEd.showType === t, function () { setShEd(Object.assign({}, shEd, { showType: t })); })); }).concat([
            h("span", { key: "o" }, input({ value: isOther ? shEd.showType : "", placeholder: "Other name", onChange: function (e) { setShEd(Object.assign({}, shEd, { showType: e.target.value })); }, style: { width: 150 } }))]), { gap: 4 }))),
          row([field("Date", input({ type: "date", value: shEd.date || "", onChange: function (e) { setShEd(Object.assign({}, shEd, { date: e.target.value })); }, style: { width: 160 } })),
            field("Start time", input({ type: "time", value: shEd.time || "", onChange: function (e) { setShEd(Object.assign({}, shEd, { time: e.target.value })); }, style: { width: 120 } })),
            field("Judge", input({ value: shEd.judge || "", onChange: function (e) { setShEd(Object.assign({}, shEd, { judge: e.target.value })); }, style: { width: 180 } })),
            field("Ring", row(["", "A", "B"].map(function (r) { return h("span", { key: r || "none" }, chip(r ? "Ring " + r : "None", (shEd.ring || "") === r, function () { setShEd(Object.assign({}, shEd, { ring: r })); })); }), { gap: 4 }))], { marginTop: 8, key: "r1" }),
          h("div", { key: "sh", style: { marginTop: 8 } }, field("Sheep showing", going.length ? h("div", null,
            row([h("span", { key: "a" }, btn("Select all going", function () { setShEd(Object.assign({}, shEd, { attendees: going.map(function (s) { return s.id; }) })); })), h("span", { key: "n" }, btn("Clear", function () { setShEd(Object.assign({}, shEd, { attendees: [] })); }))], { marginBottom: 6 }),
            row(going.map(function (s) { var on = (shEd.attendees || []).indexOf(s.id) >= 0; return h("span", { key: s.id }, chip((s.name || "Unnamed") + (s.showman ? " (" + s.showman + ")" : ""), on, function () { var g = shEd.attendees || []; setShEd(Object.assign({}, shEd, { attendees: on ? g.filter(function (x) { return x !== s.id; }) : g.concat([s.id]) })); })); }), { gap: 4 })) : note("Pick the sheep going on the event first (Edit Event)."))),
          K.GxWbShowFields ? h("div", { key: "wb", style: { marginTop: 8 } }, h(K.GxWbShowFields, { draft: shEd, setDraft: setShEd, sheep: sheep })) : null,
          K.GxShowWeighs ? h("div", { key: "ww", style: { marginTop: 8 } }, h(K.GxShowWeighs, { draft: shEd, setDraft: setShEd, sheep: sheep, weights: p.weights || {} })) : null,
          h("div", { key: "n", style: { marginTop: 8 } }, field("Show notes", h("textarea", { value: shEd.notes || "", rows: 2, onChange: function (e) { setShEd(Object.assign({}, shEd, { notes: e.target.value })); }, style: area }))),
          row([h(tt, { key: "c", variant: "outline", onClick: function () { setShEd(null); } }, "Cancel"), h(tt, { key: "s", onClick: saveShow }, "Save Show")], { marginTop: 10, justifyContent: "flex-end", key: "b" })]);
      }
      if (resEd) {
        var shR = resEd.show;
        return wrap([
          h("div", { key: "t", style: { fontWeight: 700, marginBottom: 6 } }, "Results — " + shR.name),
          h("div", { key: "n" }, note("One line per sheep showing. Leave a line blank to skip it. These go straight into Show Results.")),
          (shR.attendees || []).map(function (sid) {
            var r = resEd.rows[sid] || {};
            function up(k, v) { var rows = Object.assign({}, resEd.rows); rows[sid] = Object.assign({}, r); rows[sid][k] = v; setResEd(Object.assign({}, resEd, { rows: rows })); }
            return h("div", { key: sid, style: BOX }, h("div", { style: { fontWeight: 600, marginBottom: 6 } }, sheepName(sid)),
              row([field("Placing", input({ value: r.placing || "", placeholder: "e.g. 2nd in class", onChange: function (e) { up("placing", e.target.value); }, style: { width: 180 } })),
                field("Showed as", input({ value: r.showedAs || "", placeholder: "e.g. Crossbred Wether", onChange: function (e) { up("showedAs", e.target.value); }, style: { width: 200 } }))]));
          }),
          !(shR.attendees || []).length ? h("div", { key: "e" }, note("No sheep marked as showing in this show yet. Edit the show first.")) : null,
          row([h(tt, { key: "c", variant: "outline", onClick: function () { setResEd(null); } }, "Cancel"), h(tt, { key: "s", onClick: saveResults }, "Save Results")], { marginTop: 10, justifyContent: "flex-end", key: "b" })]);
      }

      return wrap([
        h("button", { key: "hd", type: "button", onClick: function () { if (!isOpen && window.gscV90OpenRec) window.gscV90OpenRec("event", ev, function () { EV_OPEN[ev.id] = true; os[1](os[0] + 1); }); else toggle(); }, style: { display: "block", width: "100%", textAlign: "left", background: "none", border: "none", padding: 0 } },
          row([h("span", { key: "c", style: { color: GOLD, fontWeight: 700, width: 14 } }, isOpen ? "▾" : "▸"),
            h("span", { key: "n", style: { fontWeight: 700, fontSize: 15, color: INK } }, ev.name),
            h("span", { key: "tag", style: { fontSize: 10, fontWeight: 700, color: GOLD, border: "1px solid " + LINE, borderRadius: 999, padding: "1px 8px", textTransform: "uppercase", letterSpacing: ".05em" } }, "Event"),
            ev.lastShow ? h("span", { key: "ls", style: { fontSize: 10, fontWeight: 700, color: "#22356B", border: "1px solid #3E64C8", borderRadius: 999, padding: "1px 8px" } }, "Last show") : null]),
          h("div", { style: Object.assign({ marginTop: 2, marginLeft: 22 }, SMALL) }, [[ev.city, ev.state].filter(Boolean).join(", "), evDates(shows), shows.length + " show" + (shows.length === 1 ? "" : "s"), (ev.going || []).length + " going"].filter(Boolean).join(" · "))),
        isOpen ? h("div", { key: "body", style: { marginTop: 8 } },
          ev.weighDate || ev.weighTime ? h("div", { style: { fontSize: 13 } }, h("span", { style: { color: GOLD, fontWeight: 600 } }, "Weigh-in: "), [fmt(ev.weighDate), ev.weighTime].filter(Boolean).join(" at ")) : null,
          (ev.going || []).length ? h("div", { style: Object.assign({ marginTop: 4 }, SMALL) }, "Going: " + ev.going.map(sheepName).join(", ")) : null,
          ev.notes ? h("div", { style: { marginTop: 4, fontSize: 13, whiteSpace: "pre-wrap" } }, ev.notes) : null,
          shows.map(function (sh) {
            var res = results.filter(function (r) { return r.showId === sh.id || r.showName === sh.name; });
            return h("div", { key: sh.id, style: Object.assign({}, BOX, { marginTop: 8 }) },
              row([h("strong", { key: "n", style: { color: INK } }, (sh.showType || sh.name) + (sh.ring ? " · Ring " + sh.ring : "")),
                h("span", { key: "d", style: SMALL }, [fmt(sh.date), sh.time, sh.judge ? "Judge: " + sh.judge : ""].filter(Boolean).join(" · "))]),
              (sh.attendees || []).length ? h("div", { style: Object.assign({ marginTop: 4 }, SMALL) }, "Showing: " + sh.attendees.map(sheepName).join(", ")) : null,
              sh.notes ? h("div", { style: { marginTop: 4, fontSize: 13 } }, sh.notes) : null,
              res.length ? h("div", { style: { marginTop: 6 } }, res.map(function (r) { return h("div", { key: r.id, style: { fontSize: 13 } }, h("span", null, sheepName(r.sheepId) + ": "), h("span", { style: { color: GOLD, fontWeight: 700 } }, r.placing || "—"), r.showedAs ? h("span", { style: SMALL }, " · " + r.showedAs) : null); })) : null,
              sm ? null : row([
                h("span", { key: "r" }, btn("Results", function () { var rows = {}; (sh.attendees || []).forEach(function (sid) { var r = res.filter(function (x) { return x.sheepId === sid; })[0]; rows[sid] = r ? { placing: r.placing || "", showedAs: r.showedAs || "" } : {}; }); setResEd({ show: sh, rows: rows }); })),
                h("span", { key: "e" }, btn("Edit", function () { setShEd(clone(sh)); })),
                sh.ring ? null : h("span", { key: "sp" }, btn("Split into Ring A / B", function () { splitRings(sh); })),
                h("span", { key: "x" }, delBtn("Delete show", function () { removeShow(sh); }))], { marginTop: 8, gap: 6 }));
          }),
          sm ? null : row([
            h("span", { key: "a" }, h(tt, { onClick: function () { setShEd({ _new: true, id: rid(), eventId: ev.id, showType: "", ring: "", date: (shows[shows.length - 1] || {}).date || ev.weighDate || "", time: "", judge: "", attendees: [], notes: "" }); } }, "+ Add Show")),
            loose.length ? h("span", { key: "m" }, btn("Move an existing show in", function () { setMoving(!moving); })) : null,
            h("span", { key: "e" }, btn("Edit Event", function () { setEvEd(clone(ev)); })),
            shows.length ? h("span", { key: "t" }, btn("Save as template", saveTemplate)) : null,
            h("span", { key: "x" }, delBtn("Delete event", deleteEvent))], { marginTop: 10, gap: 6 }),
          moving ? h("div", { style: Object.assign({}, BOX, { marginTop: 8 }) }, h("div", { style: SMALL }, "Tap a show to move it into " + ev.name + ":"),
            loose.map(function (s) { return h("div", { key: s.id, style: { marginTop: 4 } }, btn((s.name || "Unnamed") + (s.date ? " · " + fmt(s.date) : ""), function () { moveIn(s); })); })) : null) : null]);
    }

    // ------------------------------------------------------------------ View + "More" menu for a row
    function ExRowActions(p) {
      var os = useState(false), open = os[0], setOpen = os[1], ref = ge.useRef(null);
      ge.useEffect(function () {
        if (!open) return;
        function off(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
        document.addEventListener("pointerdown", off, true);
        return function () { document.removeEventListener("pointerdown", off, true); };
      }, [open]);
      var pill = { display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 12px", border: "1px solid " + LINE, borderRadius: 999, background: "#FFFFFF", color: GOLD, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" };
      var items = (p.items || []).filter(function (it) { return !(isSM() && (it.label === "Edit" || it.label === "Delete")); });
      return h("div", { ref: ref, "data-gsc-noview": "1", style: { position: "relative", display: "flex", gap: 6, alignItems: "center", flexShrink: 0 } },
        h("button", { type: "button", onClick: p.onView, style: pill, dangerouslySetInnerHTML: { __html: VIEW_EYE + "<span>View</span>" } }),
        items.length ? h("button", { type: "button", "aria-haspopup": "menu", "aria-expanded": open, onClick: function () { setOpen(!open); }, style: Object.assign({}, pill, { color: INK, background: "linear-gradient(180deg,#3E64C8,#1C3F99)", border: "none" }) }, "More \u25BE") : null,
        open ? h("div", { role: "menu", style: { position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 50, background: "#FFFFFF", border: "1px solid " + LINE, borderRadius: 12, boxShadow: "0 8px 22px rgba(0,0,0,.18)", minWidth: 190, padding: 4 } },
          items.map(function (it, i) {
            return h("button", { key: i, type: "button", role: "menuitem", onClick: function () { setOpen(false); it.onClick && it.onClick(); },
              style: { display: "block", width: "100%", textAlign: "left", padding: "9px 12px", border: "none", background: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, color: it.danger ? "#8C4A4A" : INK, borderTop: i && it.danger ? "1px solid #EFEAE0" : "none" } }, it.label);
          })) : null);
    }

    return { EventCard: EventCard, EventNew: EventNew, EventAddBtn: EventAddBtn, eventsFor: eventsFor, eventDate: eventDate, ExRowActions: ExRowActions, Exercise: Exercise, Weekly: Weekly, Notebook: Notebook, AuditLog: AuditLog, ExGoalsEdit: ExGoalsEdit, ExGoalsCard: ExGoalsCard, notebookDue: function () { return nbDue(K.gxGet(K.GXK.notebook, null) || lsGet(K_NB) || {}); } };
  };

  // =====================================================================================
  // Whole-app safety layer: delete confirm, activity log, undo bar, View buttons
  // =====================================================================================
  var lastPointer = 0, deleteIntent = 0, skipConfirmUntil = 0;
  document.addEventListener("pointerdown", function () { lastPointer = Date.now(); }, true);
  document.addEventListener("keydown", function () { lastPointer = Date.now(); }, true);

  // ---- "Are you sure?" before any delete ------------------------------------------
  var nativeConfirm = window.confirm.bind(window);
  window.confirm = function (msg) {
    if (Date.now() < skipConfirmUntil) { skipConfirmUntil = 0; deleteIntent = Date.now(); return true; }
    var ok = nativeConfirm(msg);
    if (ok) deleteIntent = Date.now();
    return ok;
  };
  function isDeleteBtn(b) {
    if (!b || b.tagName !== "BUTTON" || b.disabled) return false;
    if (b.closest("[data-gsc-noconfirm], #gsc-view-pop, #gsc-undo-bar")) return false;
    if (b.querySelector("svg.lucide-trash-2")) return true;
    var t = String(b.textContent || "").trim();
    return /^(delete|remove)\b/i.test(t) && !/^remove examples/i.test(t);
  }
  window.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if (!isDeleteBtn(b)) return;
    if (!nativeConfirm("Are you sure you want to delete this?\n\nYou can undo it right after, or later from Herd › Activity Log.")) {
      ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); return;
    }
    deleteIntent = Date.now(); skipConfirmUntil = Date.now() + 2500;
  }, true);

  // ---- activity log + undo ----------------------------------------------------------
  var SETTINGS_RE = /^sheepwrld:(years|tabnames|tabvis|tabOrder|herdTabOrder|rootViewOrder|colvis:.+|showman|breeds|healthproducts|exerciselib)$/;
  var DATA_RE = /^sheepwrld:(showbarn:.+|herd|exercise|notebook|otherfarms|learn)$/;
  var MAX_UNDO = 30000, MAX_LOG = 300, MAX_CHARS = 600000;
  function nice(key) {
    var m = /^sheepwrld:(.*)$/.exec(key || ""), k = m ? m[1] : key;
    var map = { years: "Year tabs", tabnames: "Tab names", tabvis: "Hidden/deleted tabs", tabOrder: "Show Lambs tab order", herdTabOrder: "Herd tab order", rootViewOrder: "Section order", showman: "Showman codes", breeds: "Breed list", healthproducts: "Health products", exerciselib: "My Exercises" };
    if (/^colvis:/.test(k)) return "Visible columns (" + k.slice(7) + ")";
    return map[k] || k;
  }
  var KIND = { weights: "weight", records: "health record", feedLog: "feed update", sheep: "lamb", exhibitors: "exhibitor", shows: "show", showResults: "show result", customFeeds: "feed product", herdSheep: "ewe", breeding: "breeding record", lambing: "lambing record", soldEwes: "sold ewe", herdShowResults: "herd result" };
  function collect(o, path, out, depth) {
    if (depth > 6 || o == null || typeof o !== "object") return;
    if (Array.isArray(o)) {
      o.forEach(function (it, i) {
        if (it && typeof it === "object" && !Array.isArray(it) && it.id != null) out[String(it.id)] = { path: path, item: it, idx: i };
        else collect(it, path.concat([i]), out, depth + 1);
      });
      return;
    }
    Object.keys(o).forEach(function (k) { collect(o[k], path.concat([k]), out, depth + 1); });
  }
  function sheepNames(data) {
    var m = {}; if (!data) return m;
    (data.sheep || []).concat(data.herdSheep || [], data.soldEwes || []).forEach(function (s) { if (s && s.id) m[s.id] = s.name || s.tag || ""; });
    return m;
  }
  function describe(key, d, names) {
    var it = d.item, p = d.path, kind;
    if (key === "sheepwrld:exercise") kind = "exercise program";
    else if (key === "sheepwrld:notebook") kind = "barn note";
    else kind = KIND[p[0]] || "record";
    var lamb = it.sheepId ? names[it.sheepId] : (p.length > 1 && names[p[1]]) ? names[p[1]] : (key === "sheepwrld:exercise" && p.length > 1) ? (exLambName(p[0], p[1]) || "") : "";
    if (kind === "lamb" || kind === "ewe" || kind === "sold ewe") lamb = it.name || it.tag || lamb;
    var detail = it.weight != null ? it.weight + " lbs" : it.showName || it.name || it.text || it.product || it.type || "";
    if (it.date) detail += (detail ? " · " : "") + fmt(it.date);
    return { kind: kind, lamb: lamb || "", text: kind + (detail ? " (" + String(detail).slice(0, 60) + ")" : "") };
  }
  function exLambName(year, sid) { var d = lsGet("sheepwrld:showbarn:" + year) || {}; var s = (d.sheep || []).filter(function (x) { return x.id === sid; })[0]; return s ? s.name : ""; }
  function yearOf(key) { var m = /^sheepwrld:showbarn:(.+)$/.exec(key); return m ? m[1] : ""; }
  function loadLog() { return lsGet(K_AUDIT) || []; }
  var auditOrigSet = null;
  function saveLog(log) {
    var cut = Date.now() - 90 * 864e5;
    log = log.filter(function (e) { return (e.ts || 0) >= cut; });
    if (log.length > MAX_LOG) log = log.slice(-MAX_LOG);
    var s = JSON.stringify(log);
    for (var i = 0; s.length > MAX_CHARS && i < log.length; i++) { if (log[i].before != null || log[i].items) { delete log[i].before; delete log[i].items; log[i].canUndo = false; s = JSON.stringify(log); } }
    if (auditOrigSet) { try { auditOrigSet(K_AUDIT, s); } catch (e) { localStorage.setItem(LS + K_AUDIT, s); } } else localStorage.setItem(LS + K_AUDIT, s);
    if (window.gxExtSet) window.gxExtSet(K_AUDIT, log);
  }
  function addEntry(e) { e.id = e.id || rid(); e.ts = Date.now(); e.who = "Owner"; var log = loadLog(); log.push(e); saveLog(log); return e; }

  function onWrite(key, oldS, newS) {
    if (isSM() || key === K_AUDIT || oldS === newS) return;
    var now = Date.now();
    if (SETTINGS_RE.test(key)) {
      if (now - lastPointer > 8000) return;
      var big = (oldS || "").length > MAX_UNDO;
      addEntry({ kind: "setting", key: key, what: "Changed setting: " + nice(key), before: big ? null : oldS, after: big ? null : newS, canUndo: !big });
      return;
    }
    if (!DATA_RE.test(key)) return;
    var a, b; try { a = oldS ? JSON.parse(oldS) : null; b = newS ? JSON.parse(newS) : null; } catch (e) { return; }
    if (!a || typeof a !== "object") return;
    if (/^sheepwrld:showbarn:/.test(key) && b && now - lastPointer < 8000 && JSON.stringify(a.customFeeds || []) !== JSON.stringify(b.customFeeds || [])) {
      addEntry({ kind: "setting", key: key, sub: "customFeeds", year: yearOf(key), what: "Changed setting: Manage Feeds (" + yearOf(key) + ")", before: JSON.stringify(a.customFeeds || []), after: JSON.stringify(b.customFeeds || []), canUndo: true });
    }
    if (now - deleteIntent > 10000) return; // only log deletes someone actually asked for
    var A = {}, B = {}; collect(a, [], A, 0); collect(b || {}, [], B, 0);
    var gone = Object.keys(A).filter(function (id) { return !B[id]; });
    // a lamb's own weights/feed/health go with it: list the lamb, keep everything for undo
    if (!gone.length) return;
    var names = sheepNames(a), items = gone.map(function (id) { return A[id]; });
    var top = items.filter(function (d) { return !(d.item.sheepId && gone.indexOf(String(d.item.sheepId)) >= 0) && !(d.path.length > 1 && gone.indexOf(String(d.path[1])) >= 0 && KIND[d.path[0]]); });
    if (!top.length) top = items;
    var desc = top.map(function (d) { return describe(key, d, names); });
    var lambs = desc.map(function (x) { return x.lamb; }).filter(Boolean).filter(function (v, i, s) { return s.indexOf(v) === i; });
    var extra = items.length - top.length;
    var what = "Deleted " + (desc.length === 1 ? desc[0].text : desc.length + " records: " + desc.slice(0, 4).map(function (x) { return x.text; }).join(", ") + (desc.length > 4 ? "…" : "")) + (extra > 0 ? " (with " + extra + " linked record" + (extra > 1 ? "s" : "") + ")" : "");
    var payload = items.map(function (d) { return { path: d.path, idx: d.idx, item: d.item }; });
    var big = JSON.stringify(payload).length > MAX_UNDO;
    var e = addEntry({ kind: "delete", key: key, year: yearOf(key), lamb: lambs.join(", "), what: what + (big ? " — too large to undo here" : ""), items: big ? null : payload, canUndo: !big });
    undoBar(e);
  }
  function onRemoveKey(key, oldS) {
    if (isSM() || !oldS || !DATA_RE.test(key)) return;
    if (Date.now() - deleteIntent > 10000 && Date.now() - lastPointer > 8000) return;
    var big = oldS.length > MAX_UNDO * 6;
    var e = addEntry({ kind: "removekey", key: key, year: yearOf(key), what: "Deleted " + (yearOf(key) ? "year tab " + yearOf(key) : nice(key)) + (big ? " — too large to undo here" : ""), before: big ? null : oldS, canUndo: !big });
    undoBar(e);
  }
  function ensurePath(root, path) {
    var o = root;
    for (var i = 0; i < path.length; i++) {
      var k = path[i], last = i === path.length - 1;
      if (o[k] == null || typeof o[k] !== "object") o[k] = last ? [] : (typeof path[i + 1] === "number" ? [] : {});
      o = o[k];
    }
    return o;
  }
  function refreshUI(key, val) {
    if (window.gxExtSet && !/^sheepwrld:(showbarn:|herd$)/.test(key)) window.gxExtSet(key, val);
    try { window.dispatchEvent(new Event("gsc-reload-season")); } catch (e) {}
    try { window.dispatchEvent(new Event("gsc-reload-herd")); } catch (e) {}
  }
  window.gscAuditUndo = function (id) {
    var log = loadLog(), e = log.filter(function (x) { return x.id === id; })[0];
    if (!e || !e.canUndo || e.undone) return false;
    var set = window.storage ? window.storage.set : null, reload = false;
    if (e.kind === "delete") {
      var cur = lsGet(e.key) || {};
      (e.items || []).forEach(function (d) {
        var arr = ensurePath(cur, d.path); if (!Array.isArray(arr)) return;
        if (arr.some(function (x) { return x && x.id === d.item.id; })) return;
        arr.splice(Math.min(d.idx, arr.length), 0, d.item);
      });
      set(e.key, JSON.stringify(cur)); refreshUI(e.key, cur);
    } else if (e.kind === "setting" && e.sub === "customFeeds") {
      var y = lsGet(e.key) || {}; y.customFeeds = JSON.parse(e.before || "[]"); set(e.key, JSON.stringify(y)); refreshUI(e.key, y);
    } else if (e.kind === "setting") {
      set(e.key, e.before == null ? "null" : e.before); reload = true;
    } else if (e.kind === "removekey") {
      set(e.key, e.before);
      if (e.year) { var ys = lsGet("sheepwrld:years") || []; if (ys.indexOf(e.year) < 0) { ys.unshift(e.year); set("sheepwrld:years", JSON.stringify(ys)); } }
      reload = true;
    }
    log = loadLog(); log.forEach(function (x) { if (x.id === id) { x.undone = true; x.undoneTs = Date.now(); } }); saveLog(log);
    if (reload) setTimeout(function () { location.reload(); }, 400);
    return true;
  };
  window.gscAuditDetail = function (e) {
    function pretty(s) { try { return JSON.stringify(JSON.parse(s), null, 1); } catch (x) { return String(s); } }
    if (e.kind === "setting") return "Before:\n" + (e.before == null ? "(not kept)" : pretty(e.before)).slice(0, 4000) + "\n\nAfter:\n" + (e.after == null ? "(not kept)" : pretty(e.after)).slice(0, 4000);
    if (e.items) return "Before (deleted):\n" + e.items.map(function (d) { return JSON.stringify(d.item, null, 1); }).join("\n").slice(0, 6000) + "\n\nAfter: removed";
    if (e.before) return "Before: " + Math.round(e.before.length / 1024) + " KB of records\nAfter: removed";
    return "";
  };
  function undoBar(e) {
    if (!e || !e.canUndo || !document.body) return;
    var old = document.getElementById("gsc-undo-bar"); if (old) old.remove();
    var el = document.createElement("div"); el.id = "gsc-undo-bar";
    el.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom));z-index:99997;background:#1B1B1B;color:#fff;font:600 13px -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:10px 12px 10px 16px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.4);display:flex;gap:12px;align-items:center;max-width:92vw;";
    var t = document.createElement("span"); t.textContent = e.what.length > 70 ? e.what.slice(0, 68) + "…" : e.what; t.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
    var b = document.createElement("button"); b.type = "button"; b.textContent = "Undo";
    b.style.cssText = "background:linear-gradient(180deg,#3E64C8,#1C3F99);color:#1B1B1B;border:none;border-radius:999px;padding:5px 14px;font-weight:700;";
    b.onclick = function () { window.gscAuditUndo(e.id); el.remove(); };
    el.appendChild(t); el.appendChild(b); document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 9000);
  }
  function installAudit() {
    var st = window.storage;
    if (!st || !st.set) { setTimeout(installAudit, 50); return; }
    if (st.__gscAudit) return;
    var oset = st.set, odel = st.delete;
    auditOrigSet = function (k, v) { return oset.call(st, k, v); };
    st.set = async function (k, v) {
      var before = null; try { before = localStorage.getItem(LS + k); } catch (e) {}
      var r = await oset.call(st, k, v);
      try { onWrite(k, before, v); } catch (e) { console.error("[GSC] activity log", e); }
      return r;
    };
    if (odel) st.delete = async function (k) {
      var before = null; try { before = localStorage.getItem(LS + k); } catch (e) {}
      var r = await odel.call(st, k);
      try { onRemoveKey(k, before); } catch (e) { console.error("[GSC] activity log", e); }
      return r;
    };
    st.__gscAudit = true;
  }
  installAudit();

  // ---- View buttons -------------------------------------------------------------------
  var EYE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  function isEditBtn(b) {
    if (!b || b.tagName !== "BUTTON" || b.__gscViewBtn) return false;
    if (b.closest("#gsc-view-pop, [data-gsc-noview]")) return false;
    if (/rename/i.test(b.title || "")) return false;
    if (b.querySelector("svg.lucide-pencil")) return true;
    return /^\s*edit\s*$/i.test(b.textContent || "");
  }
  function fieldsNow() { return Array.prototype.slice.call(document.querySelectorAll("input, select, textarea")); }
  function visible(el) { if (el.offsetWidth || el.offsetHeight || el.getClientRects().length) return true; try { for (var n = el; n && n.nodeType === 1; n = n.parentElement) { if (n.hidden || getComputedStyle(n).display === "none") return false; } } catch (e) {} return true; }
  function valueOf(el) {
    if (el.tagName === "SELECT") { var o = el.options[el.selectedIndex]; return o ? o.text : ""; }
    if (el.type === "checkbox" || el.type === "radio") return el.checked ? "Yes" : "No";
    if (el.type === "date") return fmt(el.value);
    return el.value;
  }
  function labelOf(el) {
    var n = el;
    for (var i = 0; i < 4 && n && n.parentElement; i++) {
      var p = n.parentElement, prev = n.previousElementSibling;
      while (prev) {
        var tx = String(prev.textContent || "").trim();
        if (tx && tx.length <= 40 && !prev.querySelector("input,select,textarea,button")) return tx;
        prev = prev.previousElementSibling;
      }
      n = p;
    }
    return el.placeholder || el.getAttribute("aria-label") || el.name || "";
  }
  function commonParent(els) {
    if (!els.length) return null;
    var p = els[0].parentElement;
    while (p && !els.every(function (e) { return p.contains(e); })) p = p.parentElement;
    return p;
  }
  function toggleButtons(box, newFields) {
    // Yes/No style toggle buttons (like OSF?) that sit where a field would
    var out = [];
    Array.prototype.slice.call(box.querySelectorAll("button")).forEach(function (b) {
      var t = String(b.textContent || "").trim();
      if (!/^(yes|no)$/i.test(t)) return;
      out.push({ label: labelOf(b), value: t });
    });
    return out;
  }
  function linkedFor(pairs) {
    var nm = ""; pairs.forEach(function (p) { if (!nm && /^name$/i.test(p.label)) nm = p.value; });
    if (!nm) return null;
    var y = curYear(), d = lsGet("sheepwrld:showbarn:" + y) || {}, s = (d.sheep || []).filter(function (x) { return norm(x.name) === norm(nm); })[0];
    var out = [];
    if (s) {
      var w = sortedW2((d.weights || {})[s.id]);
      out.push("Weights: " + (w.length ? w.length + " (last " + w[w.length - 1].weight + " lbs on " + fmt(w[w.length - 1].date) + ")" : "none"));
      var fl = ((d.feedLog || {})[s.id] || []).slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
      out.push("Feed: " + (fl.length ? (fl[0].lines || []).map(function (l) { return (l.product && window.gscFeedShort ? window.gscFeedShort(l.product) : l.product) || l.type; }).join(", ") + " (since " + fmt(fl[0].date) + ")" : "not set"));
      var hr = ((d.records || {})[s.id] || []);
      out.push("Health records: " + hr.length);
      var rs = (d.showResults || []).filter(function (r) { return r.sheepId === s.id; });
      out.push("Show results: " + (rs.length ? rs.map(function (r) { return r.showName + " — " + (r.placing || "?"); }).join("; ") : "none"));
      out.push("Exercise: " + exSummary(exCurrent(exYearPrograms(y)[s.id])));
    }
    var all = loadLog().filter(function (e) { return norm(e.lamb).indexOf(norm(nm)) >= 0; })
      .concat((lsGet(K_SMLOG) || []).filter(function (x) { return !x.hidden && norm(x.sheep) === norm(nm); }).map(function (x) { return { ts: x.ts, who: x.label, what: x.text }; }))
      .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    var last = all[0];
    out.push("Last logged change: " + (last ? (last.who || "Owner") + ", " + new Date(last.ts).toLocaleString() + " — " + last.what : "none logged"));
    return { name: nm, lines: out };
  }
  function sortedW2(list) { return (list || []).filter(function (w) { return w && w.date; }).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }); }
  function closePop() { var p = document.getElementById("gsc-view-pop"); if (p) p.remove(); }
  function showPop(pairs, linked, editBtn, rowText) {
    closePop();
    var wrap = document.createElement("div"); wrap.id = "gsc-view-pop";
    wrap.style.cssText = "position:fixed;inset:0;z-index:99996;background:rgba(0,0,0,.45);display:flex;align-items:flex-start;justify-content:center;padding:6vh 12px;overflow:auto;";
    var box = document.createElement("div");
    box.style.cssText = "background:#FFFFFF;border:1px solid #3E64C8;border-radius:14px;max-width:560px;width:100%;padding:16px;font:14px -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1B1B1B;box-shadow:0 10px 30px rgba(0,0,0,.35);";
    var h = document.createElement("div"); h.textContent = "View"; h.style.cssText = "font-weight:700;color:#1C3F99;text-transform:uppercase;letter-spacing:.06em;font-size:12px;margin-bottom:10px;";
    box.appendChild(h);
    if (pairs.length) {
      var tbl = document.createElement("div"); tbl.style.cssText = "display:grid;grid-template-columns:minmax(90px,38%) 1fr;gap:6px 12px;";
      pairs.forEach(function (p) {
        var a = document.createElement("div"); a.textContent = p.label || "—"; a.style.cssText = "font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#1C3F99;font-weight:600;padding-top:2px;";
        var b = document.createElement("div"); b.textContent = String(p.value == null || p.value === "" ? "—" : p.value); b.style.cssText = "white-space:pre-wrap;word-break:break-word;";
        tbl.appendChild(a); tbl.appendChild(b);
      });
      box.appendChild(tbl);
    } else {
      var r = document.createElement("div"); r.textContent = rowText || "No details found."; r.style.cssText = "white-space:pre-wrap;"; box.appendChild(r);
    }
    if (linked) {
      var lh = document.createElement("div"); lh.textContent = "Linked records — " + linked.name; lh.style.cssText = "font-weight:700;color:#1C3F99;margin:14px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;";
      box.appendChild(lh);
      linked.lines.forEach(function (t) { var d = document.createElement("div"); d.textContent = t; d.style.cssText = "font-size:13px;padding:2px 0;border-top:1px solid #EFEAE0;"; box.appendChild(d); });
    }
    var bar = document.createElement("div"); bar.style.cssText = "display:flex;gap:8px;justify-content:flex-end;margin-top:14px;";
    function mk(label, gold, fn) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = label;
      b.style.cssText = gold ? "background:linear-gradient(180deg,#3E64C8,#1C3F99);color:#1B1B1B;border:none;border-radius:999px;padding:7px 16px;font-weight:700;" : "background:#fff;color:#1C3F99;border:1px solid #3E64C8;border-radius:999px;padding:7px 16px;font-weight:700;";
      b.onclick = fn; return b;
    }
    if (editBtn && !isSM()) bar.appendChild(mk("Edit", false, function () { closePop(); if (typeof editBtn === "function") editBtn(); else if (editBtn.isConnected) editBtn.click(); else alert("Tap the pencil on that record to edit it."); }));
    bar.appendChild(mk("Close", true, closePop));
    box.appendChild(bar);
    wrap.appendChild(box);
    wrap.addEventListener("click", function (e) { if (e.target === wrap) closePop(); });
    document.body.appendChild(wrap);
  }
  function openView(editBtn) {
    var before = fieldsNow(), seen = new Set(before), fn = typeof editBtn === "function";
    var row = fn ? null : (editBtn.closest("tr") || editBtn.parentElement && editBtn.parentElement.parentElement);
    var rowText = row ? String(row.innerText || row.textContent || "").trim() : "";
    if (fn) editBtn(); else editBtn.click();
    setTimeout(function () {
      var fresh = fieldsNow().filter(function (f) { return !seen.has(f) && visible(f) && f.type !== "hidden" && f.type !== "file"; });
      var pairs = fresh.map(function (f) { return { label: labelOf(f), value: valueOf(f) }; });
      var box = commonParent(fresh);
      if (box) pairs = pairs.concat(toggleButtons(box, fresh));
      // close the edit form again without saving
      if (box) {
        var scope = box, cancel = null;
        for (var i = 0; i < 4 && scope && !cancel; i++) {
          cancel = Array.prototype.slice.call(scope.querySelectorAll("button")).filter(function (b) { return /^\s*(cancel|close)\s*$/i.test(b.textContent || ""); })[0] || null;
          scope = scope.parentElement;
        }
        if (cancel) cancel.click();
      }
      showPop(pairs, linkedFor(pairs), editBtn, rowText);
    }, 80);
  }
  window.gscOpenView = function (opener) { openView(opener); };
  function addViewButtons() {
    var btns = document.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.__gscHasView || !isEditBtn(b)) continue;
      var v = document.createElement("button"); v.type = "button"; v.__gscViewBtn = true; v.__gscFor = b;
      v.innerHTML = EYE + '<span style="margin-left:4px">View</span>';
      v.title = "View everything on this record";
      v.style.cssText = "display:inline-flex;align-items:center;justify-content:center;gap:0;padding:4px 10px;margin-right:6px;border:1px solid #3E64C8;border-radius:999px;background:#FFFFFF;color:#1C3F99;font-size:12px;font-weight:600;white-space:nowrap;";
      (function (eb) { v.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); openView(eb); }); })(b);
      b.__gscHasView = v;
      try { b.parentNode.insertBefore(v, b); } catch (e) {}
    }
    Array.prototype.slice.call(document.querySelectorAll("button")).forEach(function (v) {
      if (v.__gscViewBtn && (!v.__gscFor || !v.__gscFor.isConnected || v.__gscFor.previousSibling !== v)) { if (v.__gscFor) v.__gscFor.__gscHasView = null; v.remove(); }
    });
  }
  function reactProps(el) { var k = Object.keys(el).filter(function (x) { return x.indexOf("__reactProps") === 0; })[0]; return k ? el[k] : null; }
  document.addEventListener("click", function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    if (t.closest("button, input, select, textarea, a, label, #gsc-view-pop")) return;
    var tr = t.closest("tr"); if (!tr || tr.closest("thead, [data-gsc-noview]")) return;
    var p = reactProps(tr); if (p && p.onClick) return;
    var eb = Array.prototype.slice.call(tr.querySelectorAll("button")).filter(isEditBtn)[0];
    if (eb) openView(eb);
  });
  var vt = null;
  function schedule() { clearTimeout(vt); vt = setTimeout(function () { try { addViewButtons(); } catch (e) {} }, 150); }
  function startObserver() {
    if (!document.body) { document.addEventListener("DOMContentLoaded", startObserver); return; }
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    schedule();
  }
  startObserver();
})();
