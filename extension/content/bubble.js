// bubble.js — Floating bubble with compact and expanded views
'use strict';

const Bubble = {
  host: null,
  shadow: null,
  currentData: null,
  visible: false,

  /** Create Shadow DOM container once */
  ensureHost() {
    if (this.host) return;
    this.host = document.createElement('div');
    this.host.id = 'lingnote-bubble-host';
    this.host.style.cssText = 'position:fixed;z-index:2147483647;';
    document.body.appendChild(this.host);
    this.shadow = this.host.attachShadow({ mode: 'open' });
  },

  /** Inject CSS into Shadow DOM */
  injectStyles(darkMode) {
    const bg = darkMode ? '#1e1e2e' : '#ffffff';
    const text = darkMode ? '#cdd6f4' : '#333333';
    const surface = darkMode ? '#313244' : '#f5f5f5';
    const border = darkMode ? '#45475a' : '#e0e0e0';

    const style = document.createElement('style');
    style.textContent = `
      .bubble {
        background: ${bg};
        color: ${text};
        border-radius: 12px;
        padding: 14px 18px;
        max-width: 300px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 14px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.25);
        border: 1px solid ${border};
        user-select: none;
      }
      .bubble-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }
      .bubble-text {
        font-weight: 600;
        font-size: 16px;
      }
      .bubble-translation {
        color: ${darkMode ? '#a6e3a1' : '#2e7d32'};
        margin-bottom: 6px;
        font-size: 13px;
      }
      .bubble-tokens {
        font-size: 12px;
        color: ${darkMode ? '#bac2de' : '#666'};
        margin-bottom: 10px;
      }
      .bubble-token-muted {
        color: ${darkMode ? '#6c7086' : '#999'};
      }
      .bubble-actions {
        display: flex;
        gap: 6px;
      }
      .bubble-btn {
        background: ${surface};
        color: ${text};
        border: 1px solid ${border};
        border-radius: 6px;
        padding: 5px 10px;
        font-size: 12px;
        cursor: pointer;
      }
      .bubble-btn.primary {
        background: ${darkMode ? '#a6e3a1' : '#2e7d32'};
        color: ${darkMode ? '#1e1e2e' : '#fff'};
        border: none;
        font-weight: 600;
      }
      .loading {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 0;
        font-size: 13px;
        color: ${darkMode ? '#6c7086' : '#999'};
      }
      .spinner {
        width: 16px;
        height: 16px;
        border: 2px solid ${border};
        border-top-color: ${darkMode ? '#89b4fa' : '#1a73e8'};
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
    `;
    return style;
  },

  /** Show compact bubble at position */
  showCompact(x, y, text) {
    this.ensureHost();
    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(true)); // default dark

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-text">${this.escapeHtml(text)}</span>
        <span class="bubble-btn" id="ln-speak" style="border:none;background:none;cursor:pointer;">🔊</span>
      </div>
      <div class="loading">
        <div class="spinner"></div>
        正在翻译...
      </div>
    `;
    this.shadow.appendChild(bubble);

    this.host.style.left = Math.min(x, window.innerWidth - 320) + 'px';
    this.host.style.top = Math.min(y + 10, window.innerHeight - 200) + 'px';
    this.host.style.display = 'block';
    this.visible = true;

    // Bind speak button
    bubble.querySelector('#ln-speak').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SPEAK', text, lang: 'ja' });
    });
  },

  /** Update with analysis result */
  showResult(data, isPro) {
    if (!this.shadow) return;
    this.currentData = data;

    const darkMode = true;
    const bubble = this.shadow.querySelector('.bubble');
    if (!bubble) return;

    bubble.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-text">${this.escapeHtml(data.text || '')}</span>
        <div style="display:flex;gap:6px;">
          <span class="bubble-btn" id="ln-speak" style="border:none;background:none;cursor:pointer;">🔊</span>
          <span class="bubble-btn" id="ln-theme" style="border:none;background:none;cursor:pointer;">☀️</span>
          <span class="bubble-btn" id="ln-close" style="border:none;background:none;cursor:pointer;color:${darkMode?'#f38ba8':'#e53935'};">✕</span>
        </div>
      </div>
      <div class="bubble-translation">${this.escapeHtml(data.translation || '')}</div>
      ${this.renderTokens(data.tokens || [], darkMode)}
      <div class="bubble-actions">
        <button class="bubble-btn primary" id="ln-save">💾 加入笔记</button>
        <button class="bubble-btn" id="ln-expand">📌 展开</button>
      </div>
    `;

    // Re-bind events
    bubble.querySelector('#ln-speak').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SPEAK', text: data.text, lang: data.lang });
    });
    bubble.querySelector('#ln-theme').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'TOGGLE_THEME' });
    });
    bubble.querySelector('#ln-close').addEventListener('click', () => this.hide());
    bubble.querySelector('#ln-save').addEventListener('click', () => {
      // Change highlight color to "saved" (green)
      if (data._hlSpan) {
        data._hlSpan.classList.remove('lingnote-hl');
        data._hlSpan.classList.add('lingnote-hl-saved');
      }
      chrome.runtime.sendMessage({ type: 'SAVE_MODULE', data });
      this.hide();
    });
    bubble.querySelector('#ln-expand').addEventListener('click', () => {
      if (data._hlSpan) {
        data._hlSpan.classList.remove('lingnote-hl');
        data._hlSpan.classList.add('lingnote-hl-saved');
      }
      chrome.runtime.sendMessage({ type: 'OPEN_SIDEBAR' });
      chrome.runtime.sendMessage({ type: 'SAVE_MODULE', data });
      this.hide();
    });
  },

  /** Render token list */
  renderTokens(tokens, darkMode) {
    if (!tokens || tokens.length === 0) return '';
    const parts = tokens.map(t =>
      `${this.escapeHtml(t.text)}<span class="bubble-token-muted">(${this.escapeHtml(t.pos)})</span>`
    );
    return `<div class="bubble-tokens">${parts.join(' · ')}</div>`;
  },

  /** Show error message in the bubble */
  showError(message) {
    if (!this.shadow) return;
    const bubble = this.shadow.querySelector('.bubble');
    if (!bubble) return;

    const darkMode = true;
    bubble.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-text" style="color:${darkMode?'#f38ba8':'#e53935'};">出错了</span>
        <span class="bubble-btn" id="ln-close" style="border:none;background:none;cursor:pointer;color:${darkMode?'#f38ba8':'#e53935'};">✕</span>
      </div>
      <div style="font-size:12px;margin-bottom:10px;">${this.escapeHtml(message)}</div>
      <button class="bubble-btn" id="ln-retry" style="width:100%;">🔄 重试</button>
    `;
    bubble.querySelector('#ln-close').addEventListener('click', () => this.hide());
  },

  /** Hide bubble */
  hide() {
    if (this.host) this.host.style.display = 'none';
    this.visible = false;
    this.currentData = null;
  },

  /** Escape HTML entities */
  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
