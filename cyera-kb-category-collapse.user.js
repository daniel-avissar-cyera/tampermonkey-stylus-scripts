// ==UserScript==
// @name         Cyera KB - Category & Section Collapse
// @namespace    https://support.cyera.io
// @version      1.6
// @description  Collapse/expand categories in the Knowledge Tree sidebar with persistent state. Sections also persist expand state across page loads.
// @match        https://support.cyera.io/hc/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  var LOG_PREFIX = '[CyeraKB:CatCollapse]';
  function log() {
    var args = [LOG_PREFIX].concat(Array.prototype.slice.call(arguments));
    console.log.apply(console, args);
  }

  log('Script loaded at', new Date().toISOString());

  var STORAGE = {
    collapsedCategories: 'cyera-kb-collapsed-categories',
    expandedSections: 'cyera-kb-expanded-sections'
  };

  // ─── Utilities ─────────────────────────────────────────────────────

  function loadSet(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch (e) {
      return new Set();
    }
  }

  function saveSet(key, set) {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  }

  function injectStyles() {
    var style = document.createElement('style');
    style.textContent =
      /* Category spacing */
      '#kt-body { gap: 0 !important; }' +
      '.kt-category { margin-top: 16px; }' +
      '.kt-category:first-child { margin-top: 0; }' +
      '.kt-category.kt-cat-collapsed { margin-top: 8px; }' +
      '.kt-category.kt-cat-collapsed:first-child { margin-top: 0; }' +
      /* Category heading */
      '.kt-category h4 { cursor: pointer; user-select: none; display: flex; align-items: center; }' +
      '.kt-category h4 a { pointer-events: none; flex: 1; }' +
      /* Per-category chevron */
      '.kt-cat-toggle {' +
      '  display: inline-flex; align-items: center; justify-content: center;' +
      '  width: 16px; height: 16px; margin-left: 8px;' +
      '  background: none; border: none; padding: 0;' +
      '  color: #888; cursor: pointer; transition: transform 0.2s ease; flex-shrink: 0;' +
      '}' +
      '.kt-cat-toggle svg { display: block; }' +
      '.kt-cat-toggle { transform: rotate(90deg); }' +
      '.kt-category.kt-cat-collapsed .kt-cat-toggle { transform: rotate(0deg); }' +
      /* Collapsed category sections */
      '.kt-category.kt-cat-collapsed > .kt-sections {' +
      '  height: 0 !important; overflow: hidden !important;' +
      '  margin: 0 !important; padding: 0 !important; gap: 0 !important; opacity: 0;' +
      '  transition: opacity 0.15s ease;' +
      '}' +
      '.kt-category > .kt-sections { opacity: 1; transition: opacity 0.15s ease; }' +
      /* Search container — make room for toggle button on the right */
      '.kt-container .search-container { display: flex; align-items: center; }' +
      /* Toggle all button — sits right of search bar */
      '.kt-cat-toggle-all {' +
      '  background: none; border: none; padding: 4px; cursor: pointer;' +
      '  color: #888; display: flex; align-items: center; justify-content: center;' +
      '  border-radius: 4px; transition: background 0.15s, color 0.15s;' +
      '  margin-left: 6px; flex-shrink: 0;' +
      '}' +
      '.kt-cat-toggle-all:hover { background: #f0f0f0; color: #333; }' +
      '.kt-cat-toggle-all svg { width: 18px; height: 18px; }';
    document.head.appendChild(style);
  }

  function chevronSvg() {
    return '<svg width="12" height="12" viewBox="0 0 12 12" fill="none">' +
      '<path d="M4 2L8 6L4 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
  }

  // ─── Category Collapse ─────────────────────────────────────────────

  function initCategoryCollapse(ktBody) {
    var collapsedSet = loadSet(STORAGE.collapsedCategories);
    var categories = ktBody.querySelectorAll('.kt-category');
    var currentUrl = window.location.href;

    log('initCategoryCollapse: found', categories.length, 'categories');

    // Find current article's category
    var currentCategoryId = null;
    categories.forEach(function (cat) {
      if (cat.querySelector('a.kt-article[href="' + currentUrl + '"]')) {
        currentCategoryId = cat.id;
      }
    });
    log('  currentCategoryId:', currentCategoryId);

    // Default: collapse everything except current article's category
    var isFirstRun = !localStorage.getItem(STORAGE.collapsedCategories);
    if (isFirstRun) {
      log('  First run - collapsing all except current');
      categories.forEach(function (cat) {
        if (cat.id !== currentCategoryId) collapsedSet.add(cat.id);
      });
      saveSet(STORAGE.collapsedCategories, collapsedSet);
    }

    // Toggle expand/collapse all button
    var ICON_EXPAND = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M0 0h32v32H0z" fill="none"/><path fill="currentColor" d="M20 26h6v2h-6zm0-8h8v2h-8zm0-8h10v2H20zm-5-6h2v24h-2zm-4.414-.041L7 7.249L3.412 3.958L2 5.373L7 10l5-4.627z"/></svg>';
    var ICON_COLLAPSE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M0 0h32v32H0z" fill="none"/><path fill="currentColor" d="M14 25h14v2H14zm-6.83 1l-2.58 2.58L6 30l4-4l-4-4l-1.42 1.41zM14 15h14v2H14zm-6.83 1l-2.58 2.58L6 20l4-4l-4-4l-1.42 1.41zM14 5h14v2H14zM7.17 6L4.59 8.58L6 10l4-4l-4-4l-1.42 1.41z"/></svg>';

    var allCollapsed = collapsedSet.size > 0;

    // Place toggle button next to the search bar
    var searchContainer = ktBody.parentElement.querySelector('.search-container');
    var toggleAllBtn = document.createElement('button');
    toggleAllBtn.className = 'kt-cat-toggle-all';
    toggleAllBtn.title = allCollapsed ? 'Expand all categories' : 'Collapse all categories';
    toggleAllBtn.innerHTML = allCollapsed ? ICON_EXPAND : ICON_COLLAPSE;

    toggleAllBtn.addEventListener('click', function () {
      var anyExpanded = false;
      categories.forEach(function (cat) {
        if (cat.id !== currentCategoryId && !cat.classList.contains('kt-cat-collapsed')) {
          anyExpanded = true;
        }
      });

      if (anyExpanded) {
        // Collapse all
        var newSet = new Set();
        categories.forEach(function (cat) {
          if (cat.id !== currentCategoryId) {
            cat.classList.add('kt-cat-collapsed');
            newSet.add(cat.id);
          }
        });
        collapsedSet = newSet;
        toggleAllBtn.innerHTML = ICON_EXPAND;
        toggleAllBtn.title = 'Expand all categories';
      } else {
        // Expand all
        categories.forEach(function (cat) { cat.classList.remove('kt-cat-collapsed'); });
        collapsedSet = new Set();
        toggleAllBtn.innerHTML = ICON_COLLAPSE;
        toggleAllBtn.title = 'Collapse all categories';
      }
      saveSet(STORAGE.collapsedCategories, collapsedSet);
    });

    if (searchContainer) {
      searchContainer.appendChild(toggleAllBtn);
    } else {
      ktBody.insertBefore(toggleAllBtn, ktBody.firstChild);
    }

    // Set up each category
    categories.forEach(function (cat) {
      var h4 = cat.querySelector('h4');
      if (!h4) return;

      var toggle = document.createElement('span');
      toggle.className = 'kt-cat-toggle';
      toggle.innerHTML = chevronSvg();
      h4.appendChild(toggle);

      h4.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (cat.classList.contains('kt-cat-collapsed')) {
          cat.classList.remove('kt-cat-collapsed');
          collapsedSet.delete(cat.id);
        } else {
          cat.classList.add('kt-cat-collapsed');
          collapsedSet.add(cat.id);
        }
        saveSet(STORAGE.collapsedCategories, collapsedSet);
      });

      if (collapsedSet.has(cat.id) && cat.id !== currentCategoryId) {
        cat.classList.add('kt-cat-collapsed');
      }
    });

    log('initCategoryCollapse COMPLETE');
  }

  // ─── Section Persistence ───────────────────────────────────────────

  function initSectionPersistence(ktBody) {
    var expandedSet = loadSet(STORAGE.expandedSections);
    var sections = ktBody.querySelectorAll('.kt-section');

    log('initSectionPersistence:', sections.length, 'sections');

    sections.forEach(function (section) {
      if (expandedSet.has(section.id) && !section.classList.contains('active')) {
        section.classList.add('active');
      }
    });

    var originalToggle = window.toggleSection;
    if (originalToggle && !originalToggle._patched) {
      window.toggleSection = function (parent) {
        originalToggle.call(this, parent);
        var sectionId = parent.id;
        if (!sectionId) return;
        if (parent.classList.contains('active')) {
          expandedSet.add(sectionId);
        } else {
          expandedSet.delete(sectionId);
        }
        saveSet(STORAGE.expandedSections, expandedSet);
      };
      window.toggleSection._patched = true;
      log('  toggleSection patched');
    }
  }

  // ─── Bootstrap ─────────────────────────────────────────────────────

  function init() {
    log('init() called');

    if (window.innerWidth <= 1023) {
      log('ABORT: mobile breakpoint');
      return;
    }

    var sidebar = document.querySelector('aside.knowledge-tree');
    if (!sidebar) { log('ABORT: no sidebar'); return; }
    if (sidebar.dataset.catCollapseInit) { log('ABORT: already initialized'); return; }
    sidebar.dataset.catCollapseInit = 'true';

    injectStyles();

    var bodies = sidebar.querySelectorAll('#kt-body');
    log('Found', bodies.length, 'kt-body elements');

    bodies.forEach(function (ktBody, i) {
      var h = ktBody.offsetHeight;
      var cats = ktBody.querySelectorAll('.kt-category').length;
      log('  kt-body[' + i + ']: offsetHeight=' + h + ', categories=' + cats);
      if (h > 0 && cats > 0) {
        initCategoryCollapse(ktBody);
        initSectionPersistence(ktBody);
      }
    });
  }

  // Wait for the sidebar to be fully populated (categories + articles)
  function waitForSidebar() {
    log('waitForSidebar() called');

    var attempts = 0;
    var maxAttempts = 50; // 50 * 200ms = 10 seconds

    function check() {
      attempts++;
      var sidebar = document.querySelector('aside.knowledge-tree');
      var cats = sidebar ? sidebar.querySelectorAll('.kt-category').length : 0;
      var articles = sidebar ? sidebar.querySelectorAll('a.kt-article').length : 0;
      var sections = sidebar ? sidebar.querySelectorAll('.kt-section').length : 0;

      // Wait until we have categories AND articles (sections are built per-category)
      if (sidebar && cats > 0 && articles > 0 && sections > 0) {
        log('Sidebar ready after', attempts, 'checks (' + (attempts * 200) + 'ms):',
          cats, 'categories,', sections, 'sections,', articles, 'articles');
        init();
      } else if (attempts < maxAttempts) {
        setTimeout(check, 200);
      } else {
        log('TIMEOUT: sidebar:', !!sidebar, 'cats:', cats, 'articles:', articles, 'sections:', sections);
        // Try to init anyway with what we have
        if (sidebar && cats > 0) {
          log('  Proceeding with partial load');
          init();
        }
      }
    }

    check();
  }

  waitForSidebar();
})();
