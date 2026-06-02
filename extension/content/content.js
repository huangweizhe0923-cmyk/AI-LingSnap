// content.js — Content Script entry: text selection + message routing
(function () {
  'use strict';

  if (window.__lingnote_loaded) return;
  window.__lingnote_loaded = true;

  console.log('[LingNote] Content script ready');

  let pendingRequest = null;

  // ── Highlight Styles (low saturation, transparent) ──
  const hlStyle = document.createElement('style');
  hlStyle.textContent = `
    .lingnote-hl { background: rgba(255,235,59,0.25); border-radius: 2px; cursor: pointer; }
    .lingnote-hl:hover { background: rgba(255,235,59,0.45); }
    .lingnote-hl-saved { background: rgba(76,175,80,0.20); }
    .lingnote-hl-saved:hover { background: rgba(76,175,80,0.40); }
  `;
  document.head.appendChild(hlStyle);

  // Track highlighted spans
  const highlightedSpans = [];

  /** Wrap the current selection in a highlight span */
  function highlightSelection() {
    try {
      const selection = window.getSelection();
      if (!selection.rangeCount) return null;
      const range = selection.getRangeAt(0);
      if (range.collapsed) return null;

      if (range.startContainer !== range.endContainer) return null;

      const span = document.createElement('span');
      span.className = 'lingnote-hl';
      range.surroundContents(span);
      highlightedSpans.push(span);
      return span;
    } catch (e) {
      return null;
    }
  }

  /** Clear all highlights — unwrap spans and restore plain text */
  function clearAllHighlights() {
    highlightedSpans.forEach(span => {
      if (span.parentNode) {
        span.parentNode.replaceChild(document.createTextNode(span.textContent), span);
      }
    });
    highlightedSpans.length = 0;
  }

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

      // Highlight selected text on page
      const hlSpan = highlightSelection();

      // Show bubble near the selection
      Bubble.showCompact(
        rect.left,
        rect.bottom + 6,
        text
      );

      // Request analysis from Service Worker
      pendingRequest = text;
      try {
        chrome.runtime.sendMessage({
          type: 'ANALYZE',
          text,
          lang
        }, (response) => {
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
          if (hlSpan) response._hlSpan = hlSpan;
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
      case 'CLEAR_HIGHLIGHTS':
        clearAllHighlights();
        break;
      case 'OPEN_SIDEBAR_FROM_CONTEXT':
        chrome.runtime.sendMessage({ type: 'OPEN_SIDEBAR' });
        break;
    }
  });
})();
