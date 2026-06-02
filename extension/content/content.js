// content.js — Entry point for content script
(function () {
  'use strict';

  if (window.__lingnote_loaded) return;
  window.__lingnote_loaded = true;

  console.log('[LingNote] Content script loaded');

  document.addEventListener('mouseup', () => {
    const selection = window.getSelection();
    const text = selection.toString().trim();
    if (!text) return;
    console.log('[LingNote] Selected:', text);
  });
})();
