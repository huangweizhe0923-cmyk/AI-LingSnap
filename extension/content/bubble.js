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
      .bubble.expanded { max-width: 400px; }
      .bubble-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }
      .bubble-text { font-weight: 600; font-size: 16px; }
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
      .bubble-token-muted { color: ${darkMode ? '#6c7086' : '#999'}; }
      .bubble-actions { display: flex; gap: 6px; }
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
        width: 16px; height: 16px;
        border: 2px solid ${border};
        border-top-color: ${darkMode ? '#89b4fa' : '#1a73e8'};
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      .detail-block {
        background: ${surface};
        border-radius: 8px;
        padding: 10px;
        margin-bottom: 8px;
      }
      .detail-label {
        font-size: 10px;
        margin-bottom: 4px;
      }
      table.detail-table {
        width: 100%;
        font-size: 12px;
        color: ${text};
        border-collapse: collapse;
      }
      table.detail-table td {
        padding: 3px 6px;
      }
    `;
    return style;
  },

  /** Show compact bubble at position */
  showCompact(x, y, text) {
    this.ensureHost();
    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(true));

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

    bubble.querySelector('#ln-speak').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SPEAK', text, lang: 'ja' });
    });
  },

  /** Update with analysis result */
  showResult(data) {
    if (!this.shadow) return;
    this.currentData = data;

    const darkMode = true;
    const bubble = this.shadow.querySelector('.bubble');
    if (!bubble) return;

    bubble.className = 'bubble';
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
        <button class="bubble-btn" id="ln-expand">📌 展开详情</button>
      </div>
    `;

    this.bindCompactEvents(bubble, data, darkMode);
  },

  /** Bind compact view events */
  bindCompactEvents(bubble, data, darkMode) {
    bubble.querySelector('#ln-speak').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SPEAK', text: data.text, lang: data.lang });
    });
    bubble.querySelector('#ln-theme').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'TOGGLE_THEME' });
    });
    bubble.querySelector('#ln-close').addEventListener('click', () => this.hide());
    bubble.querySelector('#ln-save').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }, (res) => {
        const sessions = (res && res.sessions) || [];
        this._showPicker(data, sessions, bubble, darkMode);
      });
    });
    bubble.querySelector('#ln-expand').addEventListener('click', () => {
      this.showDetail(data);
    });
  },

  /** Show expanded detail panel */
  showDetail(data) {
    if (!this.shadow) return;
    this.currentData = data;

    const darkMode = true;
    const bubble = this.shadow.querySelector('.bubble');
    if (!bubble) return;

    bubble.className = 'bubble expanded';
    bubble.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-text">${this.escapeHtml(data.text || '')}</span>
        <div style="display:flex;gap:6px;">
          <span class="bubble-btn" id="ln-speak" style="border:none;background:none;cursor:pointer;">🔊</span>
          <span class="bubble-btn" id="ln-copy" style="border:none;background:none;cursor:pointer;">📋</span>
          <span class="bubble-btn" id="ln-collapse" style="border:none;background:none;cursor:pointer;">🔼</span>
          <span class="bubble-btn" id="ln-close" style="border:none;background:none;cursor:pointer;color:${darkMode?'#f38ba8':'#e53935'};">✕</span>
        </div>
      </div>
      <div class="detail-block">
        <div class="detail-label" style="color:#a6e3a1;">翻译</div>
        <div style="font-size:14px;color:#fff;">${this.escapeHtml(data.translation || '')}</div>
      </div>
      ${this.renderDetailTokens(data.tokens || [], darkMode)}
      ${this.renderGrammarPoints(data.grammarPoints || [], darkMode)}
      ${this.renderStructure(data.structure, darkMode)}
      <div class="bubble-actions">
        <button class="bubble-btn primary" id="ln-save">💾 加入笔记</button>
        <button class="bubble-btn" id="ln-collapse2">🔼 收起详情</button>
      </div>
    `;

    this.bindDetailEvents(bubble, data, darkMode);
  },

  /** Bind detail view events */
  bindDetailEvents(bubble, data, darkMode) {
    bubble.querySelector('#ln-speak').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SPEAK', text: data.text, lang: data.lang });
    });

    bubble.querySelector('#ln-copy').addEventListener('click', () => {
      const text = `${data.text}\n${data.translation}`;
      navigator.clipboard.writeText(text).catch(() => {});
      const btn = bubble.querySelector('#ln-copy');
      btn.textContent = '✅';
      setTimeout(() => { btn.textContent = '📋'; }, 1000);
    });

    const collapse = () => this.showResult(data);
    bubble.querySelector('#ln-collapse').addEventListener('click', collapse);
    bubble.querySelector('#ln-collapse2').addEventListener('click', collapse);

    bubble.querySelector('#ln-close').addEventListener('click', () => this.hide());

    bubble.querySelector('#ln-save').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }, (res) => {
        const sessions = (res && res.sessions) || [];
        this._showPicker(data, sessions, bubble, darkMode);
      });
    });
  },

  /** Render token list for compact view */
  renderTokens(tokens, darkMode) {
    if (!tokens || tokens.length === 0) return '';
    const parts = tokens.map(t =>
      `${this.escapeHtml(t.text)}<span class="bubble-token-muted">(${this.escapeHtml(t.pos)})</span>`
    );
    return `<div class="bubble-tokens">${parts.join(' · ')}</div>`;
  },

  /** Render token table for detail view */
  renderDetailTokens(tokens, darkMode) {
    if (!tokens || tokens.length === 0) return '';
    const rows = tokens.map(t => `
      <tr>
        <td style="font-weight:600;">${this.escapeHtml(t.text)}</td>
        <td style="color:${darkMode?'#6c7086':'#999'};">${this.escapeHtml(t.pos || '')}</td>
        <td style="color:${darkMode?'#a6e3a1':'#2e7d32'};">${this.escapeHtml(t.reading || '')}</td>
      </tr>
    `).join('');
    return `
      <div class="detail-block">
        <div class="detail-label" style="color:#89b4fa;">语法分析</div>
        <table class="detail-table">
          <tr style="color:${darkMode?'#6c7086':'#999'};font-size:10px;"><td>原形</td><td>词性</td><td>读音</td></tr>
          ${rows}
        </table>
      </div>
    `;
  },

  /** Render grammar points for detail view */
  renderGrammarPoints(points, darkMode) {
    if (!points || points.length === 0) return '';
    const items = points.map(gp => `
      <div style="margin-bottom:6px;">
        <span style="color:#f9e2af;font-weight:600;">${this.escapeHtml(gp.pattern)}</span>
        <span style="font-size:10px;color:#a6e3a1;margin-left:6px;">${this.escapeHtml(gp.level || '')}</span>
        <div style="font-size:11px;color:${darkMode?'#bac2de':'#666'};">${this.escapeHtml(gp.explanation || '')}</div>
        ${gp.comparison ? `<div style="font-size:10px;color:${darkMode?'#6c7086':'#999'};">对比: ${this.escapeHtml(gp.comparison)}</div>` : ''}
        ${gp.example ? `<div style="font-size:10px;color:${darkMode?'#a6e3a1':'#2e7d32'};">例句: ${this.escapeHtml(gp.example)}</div>` : ''}
      </div>
    `).join('');
    return `
      <div class="detail-block">
        <div class="detail-label" style="color:#f9e2af;">语法点</div>
        ${items}
      </div>
    `;
  },

  /** Render sentence structure for detail view */
  renderStructure(structure, darkMode) {
    if (!structure) return '';
    return `
      <div class="detail-block">
        <div class="detail-label" style="color:#cba6f7;">句子结构</div>
        <div style="font-size:12px;">
          <div>主语: ${this.escapeHtml(structure.subject || '省略')}</div>
          <div>谓语: ${this.escapeHtml(structure.predicate || '')}</div>
          ${(structure.modifiers || []).map((m, i) => `<div>修饰${i+1}: ${this.escapeHtml(m)}</div>`).join('')}
        </div>
      </div>
    `;
  },

  /** Show session picker inside the bubble */
  _showPicker(data, sessions, bubbleEl, darkMode) {
    const bg = darkMode ? '#313244' : '#f5f5f5';
    const text = darkMode ? '#cdd6f4' : '#333';
    const hoverBg = darkMode ? '#45475a' : '#e8e8e8';

    const listHtml = sessions.length === 0
      ? `<div style="padding:8px;font-size:12px;color:#999;">暂无笔记，将创建新笔记</div>`
      : sessions.slice(0, 5).map(s => `
          <div class="ln-session-opt" data-sid="${s.id}" style="padding:8px 10px;cursor:pointer;font-size:12px;border-radius:6px;margin:2px 0;color:${text};">
            ${s.lang === 'ja' ? '🇯🇵' : '🇰🇷'} ${this.escapeHtml(s.title)}
            <span style="color:#999;font-size:10px;">(${s.modules.length}条)</span>
          </div>
        `).join('');

    bubbleEl.querySelector('.bubble-actions').innerHTML = `
      <div style="width:100%;">
        <div style="font-size:12px;margin-bottom:6px;color:${darkMode?'#a6adc8':'#666'};">选择笔记或创建新笔记:</div>
        <div style="max-height:150px;overflow-y:auto;margin-bottom:6px;background:${bg};border-radius:6px;padding:4px;">
          ${listHtml}
        </div>
        <div style="display:flex;gap:6px;">
          <button class="bubble-btn ln-new-session" style="flex:1;">＋ 新建笔记</button>
          <button class="bubble-btn ln-cancel-save" style="flex:1;">取消</button>
        </div>
      </div>
    `;

    bubbleEl.querySelectorAll('.ln-session-opt').forEach(opt => {
      opt.addEventListener('mouseenter', () => { opt.style.background = hoverBg; });
      opt.addEventListener('mouseleave', () => { opt.style.background = ''; });
      opt.addEventListener('click', () => {
        if (data._hlSpan) {
          data._hlSpan.classList.remove('lingnote-hl');
          data._hlSpan.classList.add('lingnote-hl-saved');
        }
        chrome.runtime.sendMessage({ type: 'SAVE_MODULE', data, sessionId: opt.dataset.sid });
        this.hide();
      });
    });

    bubbleEl.querySelector('.ln-new-session').addEventListener('click', () => {
      if (data._hlSpan) {
        data._hlSpan.classList.remove('lingnote-hl');
        data._hlSpan.classList.add('lingnote-hl-saved');
      }
      chrome.runtime.sendMessage({ type: 'SAVE_MODULE', data });
      this.hide();
    });

    bubbleEl.querySelector('.ln-cancel-save').addEventListener('click', () => {
      this.hide();
    });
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
    div.textContent = str || '';
    return div.innerHTML;
  }
};
