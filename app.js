(function () {
  "use strict";

  var root = document.documentElement;
  var themeBtn = document.getElementById("theme-toggle");
  var menuBtn = document.getElementById("menu-toggle");
  var nav = document.getElementById("site-nav");
  var live = document.getElementById("live-status");

  function announce(msg) {
    if (!live) return;
    live.textContent = "";
    setTimeout(function () { live.textContent = msg; }, 20);
  }

  function applyTheme(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("blood-libs-theme", t); } catch (_) {}
    if (themeBtn) {
      var label = t === "dark" ? "Light" : "Dark";
      themeBtn.setAttribute("aria-label", "Switch to " + label.toLowerCase() + " theme");
      var textEl = themeBtn.querySelector(".theme-label");
      if (textEl) textEl.textContent = label;
    }
  }

  applyTheme(root.getAttribute("data-theme") || "light");

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      announce("Theme switched to " + next);
    });
  }

  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (ev) {
      if (ev.target.tagName === "A" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.focus();
      }
    });
  }

  // Copy buttons
  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-copy]");
    if (!btn) return;
    var targetId = btn.getAttribute("data-copy");
    var text = btn.getAttribute("data-copy-text");
    if (!text && targetId) {
      var el = document.getElementById(targetId);
      if (el) text = el.textContent;
    }
    if (!text) return;
    var orig = btn.textContent;
    function done(ok) {
      btn.setAttribute("data-copied", ok ? "true" : "false");
      btn.textContent = ok ? "Copied" : "Copy failed";
      announce(ok ? "Copied to clipboard" : "Copy failed");
      setTimeout(function () {
        btn.removeAttribute("data-copied");
        btn.textContent = orig;
      }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  });

  function fallbackCopy(text, cb) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      cb(ok);
    } catch (_) {
      cb(false);
    }
  }

  // Keyboard shortcut "/" focuses primary search input
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = (ev.target && ev.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    var s = document.querySelector("[data-shortcut-search]");
    if (s) {
      ev.preventDefault();
      s.focus();
    }
  });

  // Hub catalog filter + sort + grid/table toggle
  var hubGrid = document.getElementById("pkg-grid");
  var hubTableWrap = document.getElementById("pkg-table-wrap");
  var hubTableBody = document.getElementById("pkg-table-body");
  var hubSearch = document.getElementById("hub-search");
  var hubCat = document.getElementById("hub-category");
  var hubStatus = document.getElementById("hub-status");
  var hubSort = document.getElementById("hub-sort");
  var hubCount = document.getElementById("hub-count");
  var hubEmpty = document.getElementById("hub-empty");
  var hubReset = document.getElementById("hub-reset");
  var viewGridBtn = document.getElementById("view-grid");
  var viewTableBtn = document.getElementById("view-table");

  if (hubGrid && hubTableBody) {
    var cards = Array.prototype.slice.call(hubGrid.querySelectorAll(".pkg-card"));
    var rows = Array.prototype.slice.call(hubTableBody.querySelectorAll("tr"));
    var rowByName = {};
    rows.forEach(function (r) { rowByName[r.getAttribute("data-name")] = r; });

    function numAttr(el, k, fallback) {
      var v = parseFloat(el.getAttribute(k));
      return isNaN(v) ? fallback : v;
    }

    function applyHub() {
      var q = (hubSearch ? hubSearch.value : "").trim().toLowerCase();
      var cat = hubCat ? hubCat.value : "all";
      var st = hubStatus ? hubStatus.value : "all";
      var sortKey = hubSort ? hubSort.value : "order";

      var matched = cards.filter(function (c) {
        if (cat !== "all" && c.getAttribute("data-category") !== cat) return false;
        if (st === "blood-win" && c.getAttribute("data-native-win") !== "1") return false;
        if (st === "rust-win" && c.getAttribute("data-native-win") !== "0") return false;
        if (st === "rust-na-wasm" && c.getAttribute("data-rust-na-wasm") !== "1") return false;
        if (st === "wave1" && c.getAttribute("data-wave1") !== "1") return false;
        if (st === "pending" && c.getAttribute("data-has-bench") !== "0") return false;
        if (q) {
          var hay = c.getAttribute("data-search") || "";
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      matched.sort(function (a, b) {
        if (sortKey === "name") return a.getAttribute("data-name").localeCompare(b.getAttribute("data-name"));
        if (sortKey === "native") return numAttr(b, "data-native-ratio", -1) - numAttr(a, "data-native-ratio", -1);
        if (sortKey === "wasm") return numAttr(b, "data-wasm-ratio", -1) - numAttr(a, "data-wasm-ratio", -1);
        if (sortKey === "wasm-size") return numAttr(a, "data-wasm-kb", 1e9) - numAttr(b, "data-wasm-kb", 1e9);
        if (sortKey === "elf-delta") return numAttr(a, "data-elf-delta", 1e9) - numAttr(b, "data-elf-delta", 1e9);
        if (sortKey === "rss-delta") return numAttr(a, "data-rss-delta", 1e9) - numAttr(b, "data-rss-delta", 1e9);
        return numAttr(a, "data-order", 9999) - numAttr(b, "data-order", 9999);
      });

      var matchedSet = {};
      matched.forEach(function (c) { matchedSet[c.getAttribute("data-name")] = true; });

      var fragG = document.createDocumentFragment();
      var fragT = document.createDocumentFragment();
      matched.forEach(function (c) {
        c.hidden = false;
        fragG.appendChild(c);
        var row = rowByName[c.getAttribute("data-name")];
        if (row) {
          row.hidden = false;
          fragT.appendChild(row);
        }
      });
      cards.forEach(function (c) {
        var nm = c.getAttribute("data-name");
        if (!matchedSet[nm]) {
          c.hidden = true;
          fragG.appendChild(c);
          if (rowByName[nm]) {
            rowByName[nm].hidden = true;
            fragT.appendChild(rowByName[nm]);
          }
        }
      });
      hubGrid.appendChild(fragG);
      hubTableBody.appendChild(fragT);

      if (hubCount) {
        hubCount.textContent = "Showing " + matched.length + " of " + cards.length + " packages";
      }
      if (hubEmpty) {
        hubEmpty.hidden = matched.length > 0;
      }
    }

    function setHubView(mode) {
      var isTable = mode === "table";
      hubGrid.hidden = isTable;
      if (hubTableWrap) hubTableWrap.hidden = !isTable;
      if (viewGridBtn) viewGridBtn.setAttribute("aria-pressed", isTable ? "false" : "true");
      if (viewTableBtn) viewTableBtn.setAttribute("aria-pressed", isTable ? "true" : "false");
    }

    if (hubSearch) hubSearch.addEventListener("input", applyHub);
    if (hubCat) hubCat.addEventListener("change", applyHub);
    if (hubStatus) hubStatus.addEventListener("change", applyHub);
    if (hubSort) hubSort.addEventListener("change", applyHub);
    if (viewGridBtn) viewGridBtn.addEventListener("click", function () { setHubView("grid"); });
    if (viewTableBtn) viewTableBtn.addEventListener("click", function () { setHubView("table"); });
    if (hubReset) {
      hubReset.addEventListener("click", function () {
        if (hubSearch) hubSearch.value = "";
        if (hubCat) hubCat.value = "all";
        if (hubStatus) hubStatus.value = "all";
        if (hubSort) hubSort.value = "order";
        applyHub();
        if (hubSearch) hubSearch.focus();
      });
    }
    var hubEmptyReset = document.getElementById("hub-empty-reset");
    if (hubEmptyReset && hubReset) {
      hubEmptyReset.addEventListener("click", function () { hubReset.click(); });
    }
    applyHub();
  }

  // Benchmarks table filter & column sort
  var bTable = document.getElementById("bench-table");
  var bSearch = document.getElementById("bench-search");
  var bFilter = document.getElementById("bench-filter");
  var bCount = document.getElementById("bench-count");
  var bEmpty = document.getElementById("bench-empty");
  var bReset = document.getElementById("bench-reset");

  if (bTable) {
    var bBody = bTable.querySelector("tbody");
    var bRows = Array.prototype.slice.call(bBody.querySelectorAll("tr"));
    var sortState = { col: 0, dir: "asc", type: "num" };

    function getCellVal(tr, col, type) {
      var td = tr.children[col];
      if (!td) return type === "num" ? 1e12 : "";
      var raw = td.getAttribute("data-val");
      if (raw === null) raw = td.textContent;
      if (type === "num") {
        var n = parseFloat(raw);
        return isNaN(n) ? -1e12 : n;
      }
      return String(raw).toLowerCase();
    }

    function applyBench() {
      var q = (bSearch ? bSearch.value : "").trim().toLowerCase();
      var f = bFilter ? bFilter.value : "all";
      var shown = bRows.filter(function (r) {
        if (f === "blood-win" && r.getAttribute("data-win") !== "1") return false;
        if (f === "rust-win" && r.getAttribute("data-win") !== "0") return false;
        if (f === "rust-na-wasm" && r.getAttribute("data-na-wasm") !== "1") return false;
        if (f === "wave1" && r.getAttribute("data-wave1") !== "1") return false;
        if (q && (r.getAttribute("data-search") || "").indexOf(q) === -1) return false;
        return true;
      });
      shown.sort(function (a, b) {
        var va = getCellVal(a, sortState.col, sortState.type);
        var vb = getCellVal(b, sortState.col, sortState.type);
        var cmp = sortState.type === "num" ? (va - vb) : va.localeCompare(vb);
        return sortState.dir === "asc" ? cmp : -cmp;
      });
      var set = {};
      var frag = document.createDocumentFragment();
      shown.forEach(function (r) { r.hidden = false; set[r.getAttribute("data-slug")] = true; frag.appendChild(r); });
      bRows.forEach(function (r) { if (!set[r.getAttribute("data-slug")]) { r.hidden = true; frag.appendChild(r); } });
      bBody.appendChild(frag);
      if (bCount) bCount.textContent = "Showing " + shown.length + " of " + bRows.length + " benchmarked libraries";
      if (bEmpty) bEmpty.hidden = shown.length > 0;
    }

    var sortBtns = Array.prototype.slice.call(bTable.querySelectorAll("th button.sort-btn"));
    sortBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var th = btn.closest("th");
        var col = parseInt(btn.getAttribute("data-col"), 10);
        var type = btn.getAttribute("data-type") || "num";
        if (sortState.col === col) {
          sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
        } else {
          sortState.col = col;
          sortState.type = type;
          sortState.dir = type === "num" && col >= 2 ? "desc" : "asc";
        }
        bTable.querySelectorAll("thead th").forEach(function (h) { h.removeAttribute("aria-sort"); });
        if (th) th.setAttribute("aria-sort", sortState.dir === "asc" ? "ascending" : "descending");
        applyBench();
      });
    });

    if (bSearch) bSearch.addEventListener("input", applyBench);
    if (bFilter) bFilter.addEventListener("change", applyBench);
    if (bReset) {
      bReset.addEventListener("click", function () {
        if (bSearch) bSearch.value = "";
        if (bFilter) bFilter.value = "all";
        applyBench();
      });
    }
    var bEmptyReset = document.getElementById("bench-empty-reset");
    if (bEmptyReset && bReset) bEmptyReset.addEventListener("click", function () { bReset.click(); });
  }

  // Caveats filter on benchmarks page
  var cavSearch = document.getElementById("caveats-search");
  var cavList = document.getElementById("caveats-list");
  if (cavSearch && cavList) {
    var cavItems = Array.prototype.slice.call(cavList.querySelectorAll("li"));
    cavSearch.addEventListener("input", function () {
      var q = cavSearch.value.trim().toLowerCase();
      cavItems.forEach(function (li) {
        li.hidden = Boolean(q && li.textContent.toLowerCase().indexOf(q) === -1);
      });
    });
  }

  // Per-repo module filter
  var modSearch = document.getElementById("mod-search");
  var modList = document.getElementById("mod-list");
  var modCount = document.getElementById("mod-count");
  if (modSearch && modList) {
    var mods = Array.prototype.slice.call(modList.querySelectorAll("details.module-row"));
    modSearch.addEventListener("input", function () {
      var q = modSearch.value.trim().toLowerCase();
      var shown = 0;
      mods.forEach(function (d) {
        var hit = !q || (d.getAttribute("data-search") || "").indexOf(q) !== -1;
        d.hidden = !hit;
        if (hit) shown++;
      });
      if (modCount) modCount.textContent = "Showing " + shown + " of " + mods.length + " files";
    });
  }
})();
