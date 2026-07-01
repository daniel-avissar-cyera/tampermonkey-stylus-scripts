// ==UserScript==
// @name         Cyera KB - Resizable & Collapsible Sidebar
// @namespace    https://support.cyera.io
// @version      1.6
// @description  Adds resize handle and collapse/expand toggle to the Knowledge Tree sidebar
// @match        https://support.cyera.io/hc/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  var LOG_PREFIX = '[CyeraKB:Resize]';
  function log() {
    var args = [LOG_PREFIX].concat(Array.prototype.slice.call(arguments));
    console.log.apply(console, args);
  }

  log('Script loaded at', new Date().toISOString());

  const CONFIG = {
    minWidth: 200,
    maxWidth: 800,
    defaultWidth: 288,
    storageKeyWidth: 'cyera-sidebar-width',
    storageKeyCollapsed: 'cyera-sidebar-collapsed',
    mobileBreakpoint: 1023
  };

  function init() {
    log('init() called, window.innerWidth =', window.innerWidth);

    if (window.innerWidth <= CONFIG.mobileBreakpoint) {
      log('ABORT: mobile breakpoint');
      return;
    }

    const sidebar = document.querySelector('aside.knowledge-tree');
    if (!sidebar) { log('ABORT: no sidebar'); return; }

    const parent = sidebar.parentElement;
    if (!parent) { log('ABORT: no parent'); return; }

    if (sidebar.dataset.resizable) {
      log('ABORT: already initialized');
      return;
    }
    sidebar.dataset.resizable = 'true';

    injectStyles();

    const isCollapsed = localStorage.getItem(CONFIG.storageKeyCollapsed) === 'true';
    const savedWidth = parseInt(localStorage.getItem(CONFIG.storageKeyWidth), 10) || CONFIG.defaultWidth;
    const validWidth = Math.max(CONFIG.minWidth, Math.min(CONFIG.maxWidth, savedWidth));

    sidebar.style.transition = 'width 0.2s ease, padding 0.2s ease, opacity 0.2s ease';
    sidebar.style.overflow = 'hidden';
    sidebar.style.position = 'relative';
    sidebar.style.flexShrink = '0';

    if (isCollapsed) {
      collapse(sidebar, false);
    } else {
      sidebar.style.width = validWidth + 'px';
    }

    // Resize handle (inside sidebar)
    const handle = document.createElement('div');
    handle.className = 'kt-resize-handle';
    sidebar.appendChild(handle);

    // Collapse toggle — placed OUTSIDE sidebar in a fixed-position wrapper
    // so it's never clipped by overflow:hidden
    const toggle = document.createElement('button');
    toggle.className = 'kt-collapse-toggle';
    toggle.title = isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
    toggle.innerHTML = isCollapsed ? chevronRight() : chevronLeft();
    toggle.addEventListener('click', function () {
      const currentlyCollapsed = sidebar.dataset.collapsed === 'true';
      if (currentlyCollapsed) {
        expand(sidebar);
        toggle.innerHTML = chevronLeft();
        toggle.title = 'Collapse sidebar';
      } else {
        collapse(sidebar, true);
        toggle.innerHTML = chevronRight();
        toggle.title = 'Expand sidebar';
      }
      positionToggle();
    });
    document.body.appendChild(toggle);

    function positionToggle() {
      var rect = sidebar.getBoundingClientRect();
      toggle.style.top = (rect.top + 12) + 'px';
      toggle.style.left = Math.max(8, rect.right - 12) + 'px';
    }

    // Position on init and on scroll/resize
    positionToggle();
    window.addEventListener('scroll', positionToggle);
    window.addEventListener('resize', positionToggle);

    // Also reposition after transitions
    sidebar.addEventListener('transitionend', positionToggle);

    let isDragging = false;

    handle.addEventListener('mousedown', function (e) {
      if (sidebar.dataset.collapsed === 'true') return;
      isDragging = true;
      handle.classList.add('dragging');
      sidebar.style.transition = 'none';
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    });

    document.addEventListener('mousemove', function (e) {
      if (!isDragging) return;
      const rect = sidebar.getBoundingClientRect();
      const renderedWidth = rect.width;
      const cssWidth = parseFloat(sidebar.style.width) || renderedWidth;
      const scaleFactor = renderedWidth / cssWidth;
      const mouseOffset = e.clientX - rect.left;
      const newWidth = Math.round(mouseOffset / scaleFactor);
      if (newWidth >= CONFIG.minWidth && newWidth <= CONFIG.maxWidth) {
        sidebar.style.width = newWidth + 'px';
        positionToggle();
      }
    });

    document.addEventListener('mouseup', function () {
      if (!isDragging) return;
      isDragging = false;
      handle.classList.remove('dragging');
      sidebar.style.transition = 'width 0.2s ease, padding 0.2s ease, opacity 0.2s ease';
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      const finalWidth = parseInt(sidebar.style.width, 10);
      if (finalWidth >= CONFIG.minWidth && finalWidth <= CONFIG.maxWidth) {
        localStorage.setItem(CONFIG.storageKeyWidth, finalWidth);
      }
      positionToggle();
    });

    handle.addEventListener('dblclick', function () {
      if (sidebar.dataset.collapsed === 'true') return;
      sidebar.style.width = CONFIG.defaultWidth + 'px';
      localStorage.setItem(CONFIG.storageKeyWidth, CONFIG.defaultWidth);
      positionToggle();
    });

    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
      if (e.key === '[') toggle.click();
    });

    log('init() COMPLETE');
  }

  function collapse(sidebar, animate) {
    sidebar.dataset.collapsed = 'true';
    if (!animate) sidebar.style.transition = 'none';
    sidebar.style.width = '0px';
    sidebar.style.padding = '0';
    sidebar.style.borderRight = 'none';
    sidebar.style.minWidth = '0';
    localStorage.setItem(CONFIG.storageKeyCollapsed, 'true');
    if (!animate) {
      requestAnimationFrame(function () {
        sidebar.style.transition = 'width 0.2s ease, padding 0.2s ease, opacity 0.2s ease';
      });
    }
  }

  function expand(sidebar) {
    sidebar.dataset.collapsed = 'false';
    const savedWidth = parseInt(localStorage.getItem(CONFIG.storageKeyWidth), 10) || CONFIG.defaultWidth;
    const validWidth = Math.max(CONFIG.minWidth, Math.min(CONFIG.maxWidth, savedWidth));
    sidebar.style.width = validWidth + 'px';
    sidebar.style.padding = '';
    sidebar.style.borderRight = '';
    sidebar.style.minWidth = '';
    localStorage.setItem(CONFIG.storageKeyCollapsed, 'false');
  }

  function chevronLeft() {
    return '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M10 12L6 8L10 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function chevronRight() {
    return '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6 4L10 8L6 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function injectStyles() {
    const style = document.createElement('style');
    style.textContent = [
      '.kt-resize-handle {',
      '  width: 6px; cursor: col-resize; position: absolute;',
      '  top: 0; right: 0; bottom: 0; z-index: 10;',
      '  background: transparent; transition: background 0.2s ease;',
      '}',
      '.kt-resize-handle:hover, .kt-resize-handle.dragging { background: #e0e0e0; }',
      '.kt-collapse-toggle {',
      '  position: fixed;',
      '  width: 24px; height: 24px; border-radius: 50%;',
      '  background: #fff; border: 1px solid #ddd; cursor: pointer;',
      '  display: flex; align-items: center; justify-content: center;',
      '  z-index: 9999; box-shadow: 0 1px 3px rgba(0,0,0,0.1);',
      '  padding: 0; color: #666; transition: background 0.15s;',
      '}',
      '.kt-collapse-toggle:hover { background: #f5f5f5; }',
      'aside.knowledge-tree[data-collapsed="true"] .kt-resize-handle { display: none; }',
      'aside.knowledge-tree[data-resizable="true"] { min-width: 0 !important; max-width: none !important; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function waitForSidebar() {
    log('waitForSidebar() called');

    var attempts = 0;
    var maxAttempts = 50;

    function check() {
      attempts++;
      var sidebar = document.querySelector('aside.knowledge-tree');
      var hasCats = sidebar ? sidebar.querySelectorAll('.kt-category').length : 0;

      if (sidebar && hasCats > 0) {
        log('Sidebar ready after', attempts, 'checks (' + (attempts * 200) + 'ms)');
        init();
      } else if (attempts < maxAttempts) {
        setTimeout(check, 200);
      } else {
        log('FATAL: Gave up after', maxAttempts, 'attempts. sidebar:', !!sidebar, 'categories:', hasCats);
      }
    }

    check();
  }

  waitForSidebar();
})();
