// content.js — Content Script entry: text selection + message routing
(function () {
  'use strict';

  if (window.__lingnote_loaded) return;
  window.__lingnote_loaded = true;

  console.log('[LingNote] Content script ready');

  let pendingRequest = null;

  // ── Text Selection Handler ──
  document.addEventListener('mouseup', () => {
    setTimeout(() => {
      const selection = window.getSelection();
      const text = selection.toString().trim();
      if (!text || text.length < 1) {
        return;
      }

      // Detect language
      const lang = detectLanguage(text);
      if (!lang) return;

      // Get viewport-relative position (bubble uses position:fixed)
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Show bubble near the selection
      Bubble.showCompact(
        rect.left,
        rect.bottom + 6,
        text
      );

      // Request analysis from Service Worker
      pendingRequest = text;
      console.log('[LingNote] CS sending ANALYZE:', text, 'lang:', lang, 'extId:', chrome.runtime.id);
      try {
        chrome.runtime.sendMessage({
          type: 'ANALYZE',
          text,
          lang
        }, (response) => {
          console.log('[LingNote] CS got response:', response, 'lastError:', chrome.runtime.lastError);
          // Only show result if user hasn't selected something else
          if (pendingRequest !== text) return;

          if (chrome.runtime.lastError) {
            console.error('[LingNote] SW error:', chrome.runtime.lastError.message);
            Bubble.showError('Service Worker 未响应，请刷新扩展');
            return;
          }
          if (!response) {
            Bubble.showError('未收到响应');
            return;
          }
          if (response.error) {
            Bubble.showError(response.error);
            return;
          }
          response.text = text;
          response.lang = lang;
          Bubble.showResult(response);
        });
      } catch (err) {
        console.error('[LingNote] sendMessage failed:', err.message);
        Bubble.showError('扩展已更新，请刷新网页（F5）后重试');
      }
    }, 10);
  });

  // ── Hide bubble on click elsewhere ──
  document.addEventListener('mousedown', (e) => {
    if (e.target.closest('#lingnote-bubble-host') ||
        e.target.closest('#lingnote-sidebar-host')) {
      return;
    }
    Bubble.hide();
  });

  // ── Hide bubble on scroll (text moved out of view) ──
  window.addEventListener('scroll', () => {
    if (Bubble.visible) Bubble.hide();
  }, { passive: true });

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
