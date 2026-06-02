// content.js — Content Script entry: text selection + message routing
(function () {
  'use strict';

  if (window.__lingnote_loaded) return;
  window.__lingnote_loaded = true;

  console.log('[LingNote] Content script ready');

  // ── Text Selection Handler ──
  document.addEventListener('mouseup', () => {
    const selection = window.getSelection();
    const text = selection.toString().trim();
    if (!text || text.length < 1) {
      return;
    }

    // Detect language
    const lang = detectLanguage(text);
    if (!lang) return; // Not Japanese or Korean

    // Get position
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // Show bubble at selection position
    Bubble.showCompact(
      rect.left + window.scrollX,
      rect.bottom + window.scrollY,
      text
    );

    // Request analysis from Service Worker
    chrome.runtime.sendMessage({
      type: 'ANALYZE',
      text,
      lang
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('[LingNote] Analyze error:', chrome.runtime.lastError);
        return;
      }
      if (response && response.error) {
        Bubble.showError(response.error);
        return;
      }
      if (response) {
        response.text = text;
        response.lang = lang;
        Bubble.showResult(response);
      }
    });
  });

  // ── Message Listener (from Service Worker) ──
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case 'SHOW_SIDEBAR':
        Sidebar.show(message.session);
        break;
      case 'REFRESH_SIDEBAR':
        Sidebar.refresh(message.session);
        break;
      case 'HIDE_SIDEBAR':
        Sidebar.hide();
        break;
    }
  });
})();
