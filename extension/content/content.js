// content.js — Content Script entry: text selection + message routing
(function () {
  'use strict';

  if (window.__lingnote_loaded) return;
  window.__lingnote_loaded = true;

  console.log('[LingNote] ✅ Content script v2.0 已加载');

  // ── Toast notification (non-bubble) ──
  let _toastTimer = null;
  function showToast(message, type) {
    // Remove existing toast
    const old = document.getElementById('__ln_toast');
    if (old) old.remove();
    if (_toastTimer) clearTimeout(_toastTimer);

    const isError = type === 'error';
    const toast = document.createElement('div');
    toast.id = '__ln_toast';
    toast.style.cssText = `
      position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
      z-index: 2147483647;
      background: ${isError ? '#c62828' : '#3a7d44'}; color: #fff;
      padding: 10px 20px; border-radius: 8px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', sans-serif;
      font-size: 13px; line-height: 1.5; max-width: 400px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
      display: flex; align-items: center; gap: 10px;
      animation: ln-toast-in 0.25s ease;
    `;
    toast.innerHTML = `
      <span>${isError ? '⚠️' : '✅'}</span>
      <span style="flex:1;">${escapeHtml(message)}</span>
      <span style="cursor:pointer;opacity:0.7;font-size:16px;" onclick="this.parentElement.remove()">✕</span>
    `;

    // Inject animation CSS once
    if (!document.getElementById('__ln_toast_style')) {
      const s = document.createElement('style');
      s.id = '__ln_toast_style';
      s.textContent = '@keyframes ln-toast-in{from{opacity:0;transform:translateX(-50%) translateY(12px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}';
      document.head.appendChild(s);
    }

    document.body.appendChild(toast);
    _toastTimer = setTimeout(() => { toast.remove(); _toastTimer = null; }, 6000);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  // 预加载 sessions 到 Bubble 缓存（避免 SW 依赖）
  Bubble.preloadSessions();

  // ── Theme setup ──
  function applyTheme(theme) {
    let isDark;
    if (theme === 'light') isDark = false;
    else if (theme === 'dark') isDark = true;
    else isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    Bubble._isDark = isDark;
    Sidebar._isDark = isDark;

    // Refresh sidebar if open
    if (Sidebar.open) {
      if (Sidebar.currentView === 'detail' && Sidebar.session) {
        Sidebar.show(Sidebar.session);
      } else if (Sidebar.currentView === 'analysis' && Sidebar._analysisData) {
        Sidebar.showAnalysis(Sidebar._analysisData);
      } else {
        Sidebar.showSessionList();
      }
    }
  }

  // Load initial theme
  chrome.storage.local.get('theme', (data) => {
    applyTheme(data.theme || 'dark');
  });

  // Listen for system theme changes
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    chrome.storage.local.get('theme', (data) => {
      if (!data.theme || data.theme === 'system') applyTheme('system');
    });
  });

  let pendingRequest = null;

  // ── Highlight Styles ──
  const hlStyle = document.createElement('style');
  hlStyle.textContent = `
    .lingnote-hl { background: transparent; border-radius: 2px; }
  `;
  document.head.appendChild(hlStyle);

  // Track highlighted spans for cleanup
  const highlightedSpans = [];

  /** Wrap the current selection in a span (invisible until marked) */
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
      console.warn('[LingNote] highlightSelection failed:', e.message);
      return null;
    }
  }

  /** Clear all highlights — 扫描全文档，清除所有 .lingnote-hl span */
  function clearAllHighlights() {
    const allSpans = document.querySelectorAll('.lingnote-hl');
    allSpans.forEach(span => {
      if (span.parentNode) {
        span.parentNode.replaceChild(document.createTextNode(span.textContent), span);
        span.parentNode.normalize();
      }
    });
    highlightedSpans.length = 0;
  }

  // ── Text Selection Handler ──
  document.addEventListener('mouseup', (e) => {
    // 如果点击在气泡或侧边栏内，不触发新的文本选取
    if (e.target.closest('#lingnote-bubble-host') ||
        e.target.closest('#lingnote-sidebar-host')) {
      return;
    }
    setTimeout(() => {
      const selection = window.getSelection();
      const text = selection.toString().trim();
      if (!text || text.length < 1) return;

      console.log('[LingNote] 📌 选中文本:', text.substring(0, 50));

      const lang = detectLanguage(text);
      if (!lang) {
        console.log('[LingNote] ⏭️ 非日/韩/英语，跳过');
        return;
      }
      console.log('[LingNote] 🔍 检测语言:', lang);

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      const hlSpan = highlightSelection();
      console.log('[LingNote] 📝 荧光笔span:', hlSpan ? '已创建' : '未创建');

      // Show loading bubble
      console.log('[LingNote] 💬 显示气泡...');
      Bubble.showCompact(rect.left, rect.bottom + 6, text, lang);

      // Request analysis
      pendingRequest = text;
      try {
        console.log('[LingNote] 📡 发送 ANALYZE 到 SW...');
        chrome.runtime.sendMessage({
          type: 'ANALYZE',
          text,
          lang
        }, (response) => {
          if (pendingRequest !== text) {
            console.log('[LingNote] ⏭️ 请求已过期，忽略');
            return;
          }

          if (chrome.runtime.lastError) {
            console.error('[LingNote] ❌ SW错误:', chrome.runtime.lastError.message);
            Bubble.hide();
            showToast('Service Worker 未响应，请刷新扩展', 'error');
            return;
          }
          if (!response) {
            console.error('[LingNote] ❌ SW返回空');
            Bubble.hide();
            showToast('未收到响应', 'error');
            return;
          }
          if (response.error) {
            console.error('[LingNote] ❌ 分析错误:', response.error);
            Bubble.hide();
            showToast(response.error, 'error');
            return;
          }
          console.log('[LingNote] ✅ 收到分析结果:', Object.keys(response).join(', '));
          response.text = text;
          response.lang = lang;
          if (hlSpan) response._hlSpan = hlSpan;
          Bubble.showResult(response);
        });
      } catch (err) {
        console.error('[LingNote] ❌ sendMessage异常:', err.message);
        Bubble.hide();
        showToast('扩展已更新，请刷新网页（F5）后重试', 'error');
      }
    }, 10);
  });

  // ── Hide bubble on click elsewhere ──
  document.addEventListener('mousedown', (e) => {
    if (e.target.closest('#lingnote-bubble-host') ||
        e.target.closest('#lingnote-sidebar-host')) {
      return;
    }
    if (Bubble.visible) Bubble.hide();
  });

  // ── Hide bubble on scroll ──
  window.addEventListener('scroll', () => {
    if (Bubble.visible) Bubble.hide();
  }, { passive: true });

  // ── Message Listener (from Service Worker) ──
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('[LingNote] 📩 收到SW消息:', message.type);
    switch (message.type) {
      case 'SHOW_SIDEBAR':
        Sidebar.show(message.session);
        break;
      case 'SHOW_SESSION_LIST':
        Sidebar.showSessionList();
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
      case 'THEME_CHANGED':
        applyTheme(message.theme);
        break;
      case 'OPEN_SIDEBAR_FROM_CONTEXT':
        Sidebar.showSessionList();
        break;
    }
  });

  console.log('[LingNote] ✅ 所有事件监听器已就绪');
})();
