// sidebar.js — Sidebar note editor for current session
'use strict';

const Sidebar = {
  host: null,
  shadow: null,
  open: false,
  session: null,

  /** Create sidebar DOM */
  ensureHost() {
    if (this.host) return;
    this.host = document.createElement('div');
    this.host.id = 'lingnote-sidebar-host';
    this.host.style.cssText = `
      position: fixed;
      top: 0; right: 0;
      width: 340px; height: 100vh;
      z-index: 2147483646;
      display: none;
    `;
    document.body.appendChild(this.host);
    this.shadow = this.host.attachShadow({ mode: 'open' });
  },

  /** Inject sidebar styles */
  injectStyles(darkMode) {
    const bg = darkMode ? '#11111b' : '#ffffff';
    const surface = darkMode ? '#1e1e2e' : '#f5f5f5';
    const text = darkMode ? '#cdd6f4' : '#333333';

    const style = document.createElement('style');
    style.textContent = `
      :host { display: block; height: 100%; }
      .sidebar {
        display: flex; flex-direction: column; height: 100%;
        background: ${bg}; color: ${text};
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 13px;
        box-shadow: -4px 0 20px rgba(0,0,0,0.2);
      }
      .sidebar-header {
        padding: 14px 16px;
        border-bottom: 1px solid ${darkMode ? '#313244' : '#e0e0e0'};
        display: flex; justify-content: space-between; align-items: center;
      }
      .sidebar-title { font-weight: 700; font-size: 14px; }
      .sidebar-subtitle { font-size: 10px; color: ${darkMode ? '#6c7086' : '#999'}; }
      .sidebar-body { flex: 1; overflow-y: auto; padding: 10px; }
      .sidebar-footer {
        padding: 10px 14px;
        border-top: 1px solid ${darkMode ? '#313244' : '#e0e0e0'};
      }
      .card {
        background: ${surface};
        border-radius: 10px; padding: 12px; margin-bottom: 8px;
        border-left: 3px solid;
        position: relative;
      }
      .card.vocab { border-left-color: ${darkMode ? '#a6e3a1' : '#2e7d32'}; }
      .card.sentence { border-left-color: ${darkMode ? '#89b4fa' : '#1a73e8'}; }
      .card-type {
        font-size: 10px; padding: 2px 6px; border-radius: 3px; display: inline-block;
        margin-bottom: 4px;
      }
      .card-type.vocab { background: ${darkMode ? '#1e3a1e' : '#e8f5e9'}; color: ${darkMode ? '#a6e3a1' : '#2e7d32'}; }
      .card-type.sentence { background: ${darkMode ? '#1e2a3e' : '#e3f2fd'}; color: ${darkMode ? '#89b4fa' : '#1565c0'}; }
      .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
      .card-text { font-size: 15px; font-weight: 600; }
      .card-translation { font-size: 12px; color: ${darkMode ? '#a6e3a1' : '#2e7d32'}; margin-bottom: 4px; }
      .card-detail { font-size: 11px; color: ${darkMode ? '#bac2de' : '#666'}; }
      .card-actions { display: flex; gap: 8px; font-size: 11px; }
      .card-actions span { cursor: pointer; }
      .btn { padding: 7px 12px; border-radius: 6px; cursor: pointer; font-size: 11px; }
      .btn-primary { background: ${darkMode ? '#a6e3a1' : '#2e7d32'}; color: ${darkMode ? '#1e1e2e' : '#fff'}; border: none; font-weight: 600; }
      .note-input {
        width: 100%; padding: 7px 10px; background: ${surface};
        color: ${text}; border: 1px solid ${darkMode ? '#45475a' : '#ddd'};
        border-radius: 6px; font-size: 11px; margin-bottom: 6px;
      }
      .pro-lock {
        text-align: center; padding: 6px; background: ${darkMode ? '#3e351e' : '#fff8e1'};
        border-radius: 4px; font-size: 10px; margin-top: 6px;
      }
    `;
    return style;
  },

  /** Show the sidebar with session data */
  async show(session) {
    this.ensureHost();
    this.session = session;
    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(true));

    // Load all sessions for the switcher dropdown
    let allSessions = [];
    try {
      const res = await new Promise(r => chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }, r));
      allSessions = (res && res.sessions) || [];
    } catch (e) {}

    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = this.renderSidebar(session, allSessions);

    this.shadow.appendChild(sidebar);
    this.host.style.display = 'block';
    this.open = true;

    document.body.style.marginRight = '340px';

    this.bindEvents(sidebar, session);
  },

  /** Render full sidebar HTML */
  renderSidebar(session, allSessions) {
    const summary = NoteEngine.getSummary(session);
    const cards = session.modules.map(m => this.renderCard(m)).join('');
    allSessions = allSessions || [];

    // Session switcher dropdown options
    const sessionOptions = allSessions.map(s => {
      const sel = s.id === session.id ? ' selected' : '';
      return `<option value="${s.id}"${sel}>${s.lang==='ja'?'🇯🇵':'🇰🇷'} ${this.escapeHtml(s.title)} (${s.modules.length}条)</option>`;
    }).join('');

    const dropdownHtml = allSessions.length > 1 ? `
      <select id="ln-session-switcher" style="width:100%;margin-top:6px;padding:4px;font-size:11px;background:${this.isDark()?'#313244':'#fff'};color:inherit;border:1px solid ${this.isDark()?'#45475a':'#ddd'};border-radius:4px;">
        ${sessionOptions}
      </select>
    ` : '';

    return `
      <div class="sidebar-header">
        <div style="flex:1;min-width:0;">
          <div class="sidebar-title">📄 ${this.escapeHtml(session.title)}</div>
          <div class="sidebar-subtitle">${summary.total}个模块 · ${new Date(session.updatedAt).toLocaleTimeString()}</div>
          ${dropdownHtml}
        </div>
        <div style="display:flex;gap:8px;">
          <span id="ln-sidebar-close" style="cursor:pointer;">◀</span>
        </div>
      </div>
      <div class="sidebar-body">
        ${cards || '<div style="text-align:center;color:#999;padding:20px;">还没有笔记模块，选中文本开始学习吧</div>'}
      </div>
      <div class="sidebar-footer">
        <input class="note-input" id="ln-note-input" placeholder="✏️ 添加你的备注..." value="${this.escapeHtml(session.note || '')}">
        <div style="display:flex;gap:6px;margin-bottom:6px;">
          <button class="btn" id="ln-clear-highlights" style="flex:1;background:transparent;border:1px solid ${this.isDark()?'#45475a':'#ddd'};color:inherit;">🖊️ 清除荧光笔</button>
          <button class="btn btn-primary" id="ln-export-md" style="flex:1;">📥 导出MD</button>
        </div>
        <div class="pro-lock">💎 Pro 解锁 MD 导出 · <span id="ln-upgrade" style="color:#f9e2af;cursor:pointer;">升级</span></div>
      </div>
    `;
  },

  /** Render a single module card */
  renderCard(module) {
    return `
      <div class="card ${module.type}" data-module-id="${module.id}">
        <div class="card-header">
          <span class="card-type ${module.type}">${module.type === 'vocab' ? '词汇' : '句子'}</span>
          <div class="card-actions">
            <span class="ln-speak-module" data-text="${this.escapeHtml(module.text)}">🔊</span>
            <span class="ln-move-up">⬆</span>
            <span class="ln-move-down">⬇</span>
            <span class="ln-delete-module" style="color:${this.isDark()?'#f38ba8':'#e53935'};">✕</span>
          </div>
        </div>
        <div class="card-text">${this.escapeHtml(module.text)}</div>
        <div class="card-translation">${this.escapeHtml(module.translation)}</div>
        ${module.type === 'vocab' ? this.renderVocabDetail(module) : this.renderSentenceDetail(module)}
      </div>
    `;
  },

  renderVocabDetail(m) {
    return `<div class="card-detail">${this.escapeHtml(m.pos)}${m.reading ? ' · ' + this.escapeHtml(m.reading) : ''}</div>`;
  },

  renderSentenceDetail(m) {
    const tokens = (m.tokens || []).map(t => `${this.escapeHtml(t.text)}(${this.escapeHtml(t.pos)})`).join(' · ');
    const grammar = (m.grammarPoints || []).length > 0
      ? `<div style="margin-top:4px;">💡 ${this.escapeHtml(m.grammarPoints[0].pattern)}: ${this.escapeHtml(m.grammarPoints[0].explanation)}</div>`
      : '';
    return `<div class="card-detail">${tokens}${grammar}</div>`;
  },

  /** Bind event listeners */
  bindEvents(container, session) {
    container.querySelector('#ln-sidebar-close').addEventListener('click', () => this.hide());

    // Session switcher dropdown
    const switcher = container.querySelector('#ln-session-switcher');
    if (switcher) {
      switcher.addEventListener('change', (e) => {
        const newId = e.target.value;
        chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }, (res) => {
          const sessions = (res && res.sessions) || [];
          const newSession = sessions.find(s => s.id === newId);
          if (newSession) this.refresh(newSession);
        });
      });
    }

    container.querySelectorAll('.ln-speak-module').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.runtime.sendMessage({ type: 'SPEAK', text: btn.dataset.text, lang: session.lang });
      });
    });

    container.querySelectorAll('.ln-move-up').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.card');
        const moduleId = card.dataset.moduleId;
        chrome.runtime.sendMessage({ type: 'MOVE_MODULE', sessionId: session.id, moduleId, direction: 'up' });
      });
    });

    container.querySelectorAll('.ln-move-down').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.card');
        const moduleId = card.dataset.moduleId;
        chrome.runtime.sendMessage({ type: 'MOVE_MODULE', sessionId: session.id, moduleId, direction: 'down' });
      });
    });

    container.querySelectorAll('.ln-delete-module').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.card');
        const moduleId = card.dataset.moduleId;
        chrome.runtime.sendMessage({ type: 'DELETE_MODULE', sessionId: session.id, moduleId });
      });
    });

    container.querySelector('#ln-note-input').addEventListener('input', (e) => {
      chrome.runtime.sendMessage({ type: 'UPDATE_NOTE', sessionId: session.id, note: e.target.value });
    });

    container.querySelector('#ln-export-md').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'EXPORT_MD', sessionId: session.id });
    });

    container.querySelector('#ln-clear-highlights').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'CLEAR_HIGHLIGHTS' });
    });
  },

  /** Hide sidebar */
  hide() {
    if (this.host) this.host.style.display = 'none';
    document.body.style.marginRight = '';
    this.open = false;
  },

  /** Refresh content */
  refresh(session) {
    if (!this.open) return;
    this.session = session;
    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(true));
    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = this.renderSidebar(session);
    this.shadow.appendChild(sidebar);
    this.bindEvents(sidebar, session);
  },

  isDark() { return true; },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }
};
