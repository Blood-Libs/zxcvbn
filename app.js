(function () {
  "use strict";

  var root = document.documentElement;
  var header = document.querySelector(".site-header");
  var themeBtn = document.getElementById("theme-toggle");
  var menuBtn = document.getElementById("menu-toggle");
  var nav = document.getElementById("site-nav");
  var live = document.getElementById("live-status");
  var backTop = document.getElementById("back-top");
  var toastEl = document.getElementById("toast");
  var reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var toastTimer = null;
  var switchTimer = null;

  function announce(msg) {
    if (!live) return;
    live.textContent = "";
    setTimeout(function () { live.textContent = msg; }, 20);
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-open");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-open");
    }, 1800);
  }

  function applyTheme(t, animate) {
    if (animate && !reducedMotion) {
      root.classList.add("theme-switching");
      if (switchTimer) clearTimeout(switchTimer);
      switchTimer = setTimeout(function () {
        root.classList.remove("theme-switching");
      }, 240);
    }
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("blood-libs-theme", t); } catch (_) {}
    if (themeBtn) {
      var label = t === "dark" ? "Light" : "Dark";
      themeBtn.setAttribute("aria-label", "Switch to " + label.toLowerCase() + " theme");
      var textEl = themeBtn.querySelector(".theme-label");
      if (textEl) textEl.textContent = label;
    }
  }

  applyTheme(root.getAttribute("data-theme") || "light", false);

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next, true);
      announce("Theme switched to " + next);
    });
  }

  // Mobile menu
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
    document.addEventListener("click", function (ev) {
      if (!nav.classList.contains("open")) return;
      if (nav.contains(ev.target) || menuBtn.contains(ev.target)) return;
      nav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.focus();
      }
    });
  }

  // Scroll reading progress + sticky header elevation + back-to-top
  var scrollTicking = false;
  function updateScrollUI() {
    scrollTicking = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    var prog = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;
    if (header) {
      header.style.setProperty("--scroll-progress", prog.toFixed(4));
      header.classList.toggle("is-scrolled", y > 8);
    }
    if (backTop) {
      backTop.classList.toggle("is-visible", y > 520);
    }
  }
  window.addEventListener("scroll", function () {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollUI);
    }
  }, { passive: true });
  window.addEventListener("resize", updateScrollUI, { passive: true });
  updateScrollUI();

  if (backTop) {
    backTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    });
  }

  // Metric counter roll-up (runs once, never obscures real SSR numbers)
  function animateCounter(el) {
    if (reducedMotion || el.getAttribute("data-counted") === "1") return;
    el.setAttribute("data-counted", "1");
    var raw = el.getAttribute("data-count-to");
    var fmt = el.getAttribute("data-count-fmt") || "int";
    var suffix = el.getAttribute("data-count-suffix") || "";
    var prefix = el.getAttribute("data-count-prefix") || "";
    var target = parseFloat(raw);
    if (isNaN(target)) return;
    var finalText = el.textContent;
    var start = null;
    var dur = 640;

    function format(v) {
      if (fmt === "comma") return prefix + Math.round(v).toLocaleString("en-US") + suffix;
      if (fmt === "dec2") return prefix + v.toFixed(2) + suffix;
      if (fmt === "signed") return (v > 0 ? "+" : "") + Math.round(v) + suffix;
      return prefix + Math.round(v) + suffix;
    }

    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      if (t < 1) {
        el.textContent = format(target * eased);
        requestAnimationFrame(step);
      } else {
        el.textContent = finalText;
      }
    }
    requestAnimationFrame(step);
  }

  // Viewport reveals for major sections, bars, charts, and counters
  var revealTargets = Array.prototype.slice.call(
    document.querySelectorAll("[data-reveal], [data-bar-anim], .chart-card")
  );
  var counterTargets = Array.prototype.slice.call(
    document.querySelectorAll("[data-count-to]")
  );

  function markIn(el) {
    el.classList.add("is-in");
  }

  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealTargets.forEach(markIn);
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        markIn(entry.target);
        io.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -24px 0px", threshold: 0.04 });

    revealTargets.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        markIn(el);
      } else {
        io.observe(el);
      }
    });

    // Safety fallback so nothing can stay invisible if a tall element misses IO
    setTimeout(function () {
      revealTargets.forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight * 1.15) {
          markIn(el);
        }
      });
    }, 900);

    var cIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        cIo.unobserve(entry.target);
      });
    }, { threshold: 0.2 });
    counterTargets.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) {
        setTimeout(function () { animateCounter(el); }, 180);
      } else {
        cIo.observe(el);
      }
    });
  }

  // Scrollspy for anchor links in header nav and TOC bar
  var anchorLinks = Array.prototype.slice.call(
    document.querySelectorAll('.site-nav a[href^="#"], .toc-bar a[href^="#"]')
  );
  if (anchorLinks.length && "IntersectionObserver" in window) {
    var secMap = {};
    anchorLinks.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      if (!id) return;
      var sec = document.getElementById(id);
      if (sec) {
        if (!secMap[id]) secMap[id] = [];
        secMap[id].push(a);
      }
    });
    var sectionIds = Object.keys(secMap);
    if (sectionIds.length >= 2) {
      var activeId = null;
      function setActive(id) {
        if (!id || id === activeId) return;
        activeId = id;
        anchorLinks.forEach(function (a) {
          var match = a.getAttribute("href") === "#" + id;
          a.classList.toggle("is-active", match);
          if (match) a.setAttribute("aria-current", "location");
          else if (a.getAttribute("aria-current") === "location") a.removeAttribute("aria-current");
        });
      }
      var spyIo = new IntersectionObserver(function (entries) {
        var visible = entries
          .filter(function (e) { return e.isIntersecting; })
          .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
        if (visible.length) setActive(visible[0].target.id);
      }, { rootMargin: "-72px 0px -65% 0px", threshold: 0 });
      sectionIds.forEach(function (id) { spyIo.observe(document.getElementById(id)); });
    }
  }

  // Clipboard helper + copy buttons + section heading anchors
  function writeClipboard(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(text).then(function () { cb(true); }, function () {
          fallbackCopy(text, cb);
        });
      } catch (_) {
        fallbackCopy(text, cb);
      }
    } else {
      fallbackCopy(text, cb);
    }
  }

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

  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-copy], [data-copy-text]");
    if (btn) {
      var targetId = btn.getAttribute("data-copy");
      var text = btn.getAttribute("data-copy-text");
      if (!text && targetId) {
        var el = document.getElementById(targetId);
        if (el) text = el.textContent;
      }
      if (!text) return;
      var orig = btn.textContent;
      writeClipboard(text, function (ok) {
        btn.setAttribute("data-copied", ok ? "true" : "false");
        btn.textContent = ok ? "Copied" : "Failed";
        announce(ok ? "Copied to clipboard" : "Copy failed");
        showToast(ok ? "Copied to clipboard" : "Could not copy");
        setTimeout(function () {
          btn.removeAttribute("data-copied");
          btn.textContent = orig;
        }, 1500);
      });
      return;
    }

    var anchor = ev.target.closest("a.heading-anchor");
    if (anchor) {
      var href = anchor.getAttribute("href");
      if (href && href.charAt(0) === "#") {
        var fullUrl = location.href.split("#")[0] + href;
        writeClipboard(fullUrl, function (ok) {
          if (ok) {
            announce("Section link copied");
            showToast("Section link copied");
          }
        });
      }
    }
  });

  // Keyboard shortcut "/" focuses primary search; Escape clears when focused
  document.addEventListener("keydown", function (ev) {
    var tag = (ev.target && ev.target.tagName) || "";
    if (ev.key === "/" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      var s = document.querySelector("[data-shortcut-search]");
      if (s) {
        ev.preventDefault();
        s.focus();
      }
      return;
    }
    if (ev.key === "Escape" && ev.target && ev.target.type === "search" && ev.target.value) {
      ev.target.value = "";
      ev.target.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  // URL query helper
  function syncQuery(paramsObj) {
    if (!window.history || !window.history.replaceState) return;
    try {
      var sp = new URLSearchParams();
      Object.keys(paramsObj).forEach(function (k) {
        var v = paramsObj[k];
        if (v && v !== "all" && v !== "order" && v !== "grid") {
          sp.set(k, v);
        }
      });
      var qs = sp.toString();
      var nextUrl = location.pathname + (qs ? "?" + qs : "") + location.hash;
      window.history.replaceState(null, "", nextUrl);
    } catch (_) {}
  }

  // Hub catalog filter + category quick-chips + sort + grid/table toggle + URL sync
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
  var catChipRow = document.getElementById("cat-chips");

  if (hubGrid && hubTableBody) {
    var cards = Array.prototype.slice.call(hubGrid.querySelectorAll(".pkg-card"));
    var rows = Array.prototype.slice.call(hubTableBody.querySelectorAll("tr"));
    var rowByName = {};
    rows.forEach(function (r) { rowByName[r.getAttribute("data-name")] = r; });
    var catChips = catChipRow
      ? Array.prototype.slice.call(catChipRow.querySelectorAll("button[data-cat]"))
      : [];
    var currentView = "grid";

    // Hydrate state from URL query params (enables SearchAction /?q=...)
    try {
      var initSp = new URLSearchParams(location.search);
      if (hubSearch && initSp.get("q")) hubSearch.value = initSp.get("q");
      if (hubCat && initSp.get("cat")) {
        var reqCat = initSp.get("cat");
        for (var i = 0; i < hubCat.options.length; i++) {
          if (hubCat.options[i].value === reqCat) { hubCat.value = reqCat; break; }
        }
      }
      if (hubStatus && initSp.get("status")) {
        var reqSt = initSp.get("status");
        for (var j = 0; j < hubStatus.options.length; j++) {
          if (hubStatus.options[j].value === reqSt) { hubStatus.value = reqSt; break; }
        }
      }
      if (hubSort && initSp.get("sort")) {
        var reqSo = initSp.get("sort");
        for (var k = 0; k < hubSort.options.length; k++) {
          if (hubSort.options[k].value === reqSo) { hubSort.value = reqSo; break; }
        }
      }
      if (initSp.get("view") === "table") currentView = "table";
    } catch (_) {}

    function numAttr(el, k, fallback) {
      var v = parseFloat(el.getAttribute(k));
      return isNaN(v) ? fallback : v;
    }

    function syncChips(cat) {
      catChips.forEach(function (ch) {
        ch.setAttribute("aria-pressed", ch.getAttribute("data-cat") === cat ? "true" : "false");
      });
    }

    function applyHub(skipUrl) {
      var qRaw = hubSearch ? hubSearch.value : "";
      var q = qRaw.trim().toLowerCase();
      var cat = hubCat ? hubCat.value : "all";
      var st = hubStatus ? hubStatus.value : "all";
      var sortKey = hubSort ? hubSort.value : "order";

      syncChips(cat);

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
      if (!skipUrl) {
        syncQuery({
          q: qRaw.trim(),
          cat: cat,
          status: st,
          sort: sortKey,
          view: currentView
        });
      }
    }

    function setHubView(mode, skipUrl) {
      currentView = mode === "table" ? "table" : "grid";
      var isTable = currentView === "table";
      hubGrid.hidden = isTable;
      if (hubTableWrap) hubTableWrap.hidden = !isTable;
      if (viewGridBtn) viewGridBtn.setAttribute("aria-pressed", isTable ? "false" : "true");
      if (viewTableBtn) viewTableBtn.setAttribute("aria-pressed", isTable ? "true" : "false");
      if (!skipUrl) {
        syncQuery({
          q: (hubSearch ? hubSearch.value : "").trim(),
          cat: hubCat ? hubCat.value : "all",
          status: hubStatus ? hubStatus.value : "all",
          sort: hubSort ? hubSort.value : "order",
          view: currentView
        });
      }
    }

    if (hubSearch) hubSearch.addEventListener("input", function () { applyHub(false); });
    if (hubCat) hubCat.addEventListener("change", function () { applyHub(false); });
    if (hubStatus) hubStatus.addEventListener("change", function () { applyHub(false); });
    if (hubSort) hubSort.addEventListener("change", function () { applyHub(false); });
    catChips.forEach(function (ch) {
      ch.addEventListener("click", function () {
        if (hubCat) {
          hubCat.value = ch.getAttribute("data-cat") || "all";
          applyHub(false);
        }
      });
    });
    if (viewGridBtn) viewGridBtn.addEventListener("click", function () { setHubView("grid", false); });
    if (viewTableBtn) viewTableBtn.addEventListener("click", function () { setHubView("table", false); });
    if (hubReset) {
      hubReset.addEventListener("click", function () {
        if (hubSearch) hubSearch.value = "";
        if (hubCat) hubCat.value = "all";
        if (hubStatus) hubStatus.value = "all";
        if (hubSort) hubSort.value = "order";
        applyHub(false);
        if (hubSearch) hubSearch.focus();
      });
    }
    var hubEmptyReset = document.getElementById("hub-empty-reset");
    if (hubEmptyReset && hubReset) {
      hubEmptyReset.addEventListener("click", function () { hubReset.click(); });
    }
    setHubView(currentView, true);
    applyHub(true);
  }

  // Benchmarks table filter, column sort & URL sync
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

    try {
      var bSp = new URLSearchParams(location.search);
      if (bSearch && bSp.get("q")) bSearch.value = bSp.get("q");
      if (bFilter && bSp.get("filter")) {
        var reqF = bSp.get("filter");
        for (var fi = 0; fi < bFilter.options.length; fi++) {
          if (bFilter.options[fi].value === reqF) { bFilter.value = reqF; break; }
        }
      }
    } catch (_) {}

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

    function applyBench(skipUrl) {
      var qRaw = bSearch ? bSearch.value : "";
      var q = qRaw.trim().toLowerCase();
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
      if (!skipUrl) {
        syncQuery({ q: qRaw.trim(), filter: f });
      }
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
        applyBench(false);
      });
    });

    if (bSearch) bSearch.addEventListener("input", function () { applyBench(false); });
    if (bFilter) bFilter.addEventListener("change", function () { applyBench(false); });
    if (bReset) {
      bReset.addEventListener("click", function () {
        if (bSearch) bSearch.value = "";
        if (bFilter) bFilter.value = "all";
        applyBench(false);
      });
    }
    var bEmptyReset = document.getElementById("bench-empty-reset");
    if (bEmptyReset && bReset) bEmptyReset.addEventListener("click", function () { bReset.click(); });
    applyBench(true);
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

  // Optional Expand/Collapse all FAQ button
  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-faq-toggle]");
    if (!btn) return;
    var containerId = btn.getAttribute("data-faq-toggle");
    var box = document.getElementById(containerId);
    if (!box) return;
    var items = Array.prototype.slice.call(box.querySelectorAll("details.faq-item"));
    var anyClosed = items.some(function (d) { return !d.open; });
    items.forEach(function (d) { d.open = anyClosed; });
    btn.textContent = anyClosed ? "Collapse all" : "Expand all";
    announce(anyClosed ? "Expanded all FAQ items" : "Collapsed all FAQ items");
  });
})();
