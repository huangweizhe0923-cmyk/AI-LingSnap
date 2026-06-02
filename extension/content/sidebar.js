// sidebar.js — Sidebar with two views: session list + session detail
'use strict';

const Sidebar = {
  host: null,
  shadow: null,
  open: false,
  currentView: 'list',   // 'list' | 'detail' | 'analysis'
  _previousView: 'list', // track which view to return to from analysis
  _isDark: true,         // 当前主题
  session: null,
  allSessions: [],
  sortBy: 'updated',     // 'updated' | 'created' | 'name'
  searchQuery: '',

  /** Create sidebar DOM container */
  ensureHost() {
    if (this.host) return;
    this.host = document.createElement('div');
    this.host.id = 'lingnote-sidebar-host';
    this.host.style.cssText = `
      position: fixed;
      top: 0; right: 0;
      width: 360px; height: 100vh;
      z-index: 2147483646;
      display: none;
    `;
    document.body.appendChild(this.host);
    this.shadow = this.host.attachShadow({ mode: 'open' });
  },

  /** Inject sidebar styles */
  injectStyles(darkMode) {
    const bg = darkMode ? '#11111b' : '#fafaf7';
    const surface = darkMode ? '#1e1e2e' : '#f0f0eb';
    const text = darkMode ? '#cdd6f4' : '#3a3a3a';
    const border = darkMode ? '#313244' : '#d5d5d0';
    const accent = darkMode ? '#a6e3a1' : '#3a7d44';
    const pink = darkMode ? '#f38ba8' : '#c62828';
    const hoverBg = darkMode ? '#252536' : '#e8e8e3';
    const muted = darkMode ? '#9399b2' : '#777';

    const style = document.createElement('style');
    style.textContent = `
      :host { display: block; height: 100%; }
      .sidebar {
        display: flex; flex-direction: column; height: 100%;
        background: ${bg}; color: ${text};
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
        font-size: 13.5px;
        line-height: 1.65;
        box-shadow: -4px 0 20px rgba(0,0,0,0.12);
      }
      /* ── Header ── */
      .sidebar-header {
        padding: 12px 18px;
        border-bottom: 1px solid ${border};
        flex-shrink: 0;
      }
      .header-row {
        display: flex; align-items: center; gap: 8px;
      }
      .btn-icon {
        cursor: pointer; font-size: 16px; flex-shrink: 0;
        opacity: 0.7; transition: opacity 0.15s;
        background: none; border: none; color: inherit;
      }
      .btn-icon:hover { opacity: 1; }
      .btn-icon.danger { color: ${pink}; }
      .sidebar-title {
        font-weight: 700; font-size: 14px; flex: 1; min-width: 0;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .sidebar-title.editable { cursor: pointer; }
      .sidebar-title.editable:hover { text-decoration: underline; }
      .rename-input {
        flex: 1; font-size: 14px; font-weight: 700;
        background: ${surface}; color: ${text};
        border: 1px solid ${darkMode ? '#45475a' : '#ddd'};
        border-radius: 4px; padding: 2px 6px;
      }
      .sidebar-subtitle { font-size: 10px; color: ${darkMode ? '#6c7086' : '#999'}; margin-top: 2px; }
      .search-box {
        width: 100%; margin-top: 8px; padding: 7px 10px;
        background: ${surface}; color: ${text};
        border: 1px solid ${darkMode ? '#45475a' : '#d5d5d0'};
        border-radius: 7px; font-size: 11.5px;
        box-sizing: border-box;
      }
      .sort-select {
        width: 100%; margin-top: 6px; padding: 6px 10px;
        font-size: 11.5px; background: ${surface}; color: ${text};
        border: 1px solid ${darkMode ? '#45475a' : '#d5d5d0'};
        border-radius: 7px;
      }
      /* ── Body ── */
      .sidebar-body { flex: 1; overflow-y: auto; padding: 12px; }
      .sidebar-body::after {
        content: 'built by THATGUY';
        display: block; text-align: right;
        font-size: 9px; opacity: 0.22;
        padding: 16px 0 4px;
        flex-shrink: 0;
      }
      .sidebar-body.empty {
        display: flex; align-items: center; justify-content: center;
      }
      /* ── Footer ── */
      .sidebar-footer {
        padding: 12px 18px;
        border-top: 1px solid ${border};
        flex-shrink: 0;
      }
      /* ── Session Card (list view) ── */
      .session-card {
        background: ${surface};
        border-radius: 11px; padding: 14px; margin-bottom: 8px;
        cursor: pointer; transition: background 0.15s;
        border: 1px solid transparent;
      }
      .session-card:hover { background: ${hoverBg}; border-color: ${border}; }
      .session-card-header {
        display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 4px;
      }
      .session-card-title { font-weight: 600; font-size: 14px; }
      .session-card-count {
        font-size: 10px; color: ${darkMode ? '#6c7086' : '#999'};
        background: ${bg}; padding: 2px 8px; border-radius: 10px;
        white-space: nowrap;
      }
      .session-card-meta { font-size: 10px; color: ${darkMode ? '#6c7086' : '#999'}; margin-bottom: 6px; }
      .session-card-actions { display: flex; gap: 12px; font-size: 11px; }
      .session-card-actions span {
        cursor: pointer; opacity: 0.7; transition: opacity 0.15s;
      }
      .session-card-actions span:hover { opacity: 1; }
      .session-card-actions .action-rename { color: ${darkMode ? '#89b4fa' : '#1a73e8'}; }
      .session-card-actions .action-delete { color: ${pink}; }
      /* ── Module Card (detail view) ── */
      .card {
        background: ${surface};
        border-radius: 11px; padding: 14px; margin-bottom: 9px;
        border-left: 3px solid;
        position: relative;
        cursor: pointer;
      }
      .card.vocab { border-left-color: ${darkMode ? '#a6e3a1' : '#2e7d32'}; }
      .card.sentence { border-left-color: ${darkMode ? '#89b4fa' : '#1a73e8'}; }
      .card.hidden { display: none; }
      .card-type {
        font-size: 10px; padding: 2px 6px; border-radius: 3px; display: inline-block;
        margin-bottom: 4px;
      }
      .card-type.vocab { background: ${darkMode ? '#1e3a1e' : '#e8f5e9'}; color: ${darkMode ? '#a6e3a1' : '#2e7d32'}; }
      .card-type.sentence { background: ${darkMode ? '#1e2a3e' : '#e3f2fd'}; color: ${darkMode ? '#89b4fa' : '#1565c0'}; }
      .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 7px; }
      .card-text { font-size: 15px; font-weight: 600; line-height: 1.5; }
      .card-translation { font-size: 12px; color: ${accent}; margin-bottom: 5px; line-height: 1.5; }
      .card-detail { font-size: 11.5px; color: ${darkMode ? '#bac2de' : '#666'}; line-height: 1.5; }
      .card-actions { display: flex; gap: 8px; font-size: 11px; }
      .card-actions span { cursor: pointer; }
      /* ── Buttons ── */
      .btn {
        padding: 8px 14px; border-radius: 7px; cursor: pointer; font-size: 11.5px;
        background: transparent; color: ${text};
        border: 1px solid ${border};
        line-height: 1.4;
      }
      .btn-primary {
        background: ${accent}; color: ${darkMode ? '#1e1e2e' : '#fff'};
        border: none; font-weight: 600;
      }
      .btn-block { display: block; width: 100%; }
      .note-input {
        width: 100%; padding: 8px 12px; background: ${surface};
        color: ${text}; border: 1px solid ${darkMode ? '#45475a' : '#d5d5d0'};
        border-radius: 7px; font-size: 12px; margin-bottom: 8px; box-sizing: border-box;
        line-height: 1.5;
      }
      .pro-lock {
        text-align: center; padding: 6px; background: ${darkMode ? '#3e351e' : '#fff8e1'};
        border-radius: 4px; font-size: 10px; margin-top: 6px;
      }
      select {
        width: 100%; margin-top: 4px; padding: 4px; font-size: 11px;
        background: ${surface}; color: ${text};
        border: 1px solid ${darkMode ? '#45475a' : '#ddd'}; border-radius: 4px;
      }
      .empty-state { text-align: center; color: #999; padding: 30px 20px; }
      .empty-state-icon { font-size: 32px; margin-bottom: 8px; }
      /* ── Analysis blocks ── */
      .analysis-block {
        background: ${surface}; border-radius: 9px;
        padding: 12px; margin-bottom: 9px;
      }
      .analysis-label { font-size: 10.5px; font-weight: 600; margin-bottom: 5px; }
      .analysis-table { width: 100%; font-size: 11.5px; color: ${text}; border-collapse: collapse; }
      .analysis-table td { padding: 4px 6px; line-height: 1.5; }
      .analysis-table th {
        font-size: 10px; color: ${darkMode?'#6c7086':'#999'};
        text-align: left; padding: 3px 6px; font-weight: 400;
      }
      /* ── Analysis note selector ── */
      .analysis-note-area {
        display: flex; align-items: center; gap: 8px;
        padding: 9px 12px; background: ${surface};
        border-radius: 9px; margin-bottom: 8px;
      }
      .analysis-note-area.warning { border: 1px solid ${pink}; }
      .analysis-note-label { font-size: 12.5px; flex: 1; min-width: 0; line-height: 1.5; }
      .analysis-note-label.placeholder { color: ${darkMode?'#6c7086':'#999'}; }
      .analysis-note-label.selected { color: ${accent}; font-weight: 500; }
      .analysis-note-label.warning-text { color: ${pink}; }
      .picker-list { max-height: 180px; overflow-y: auto; margin-bottom: 6px; }
      .picker-item {
        padding: 9px 12px; cursor: pointer; font-size: 12.5px;
        border-radius: 7px; margin: 2px 0; line-height: 1.4;
      }
      .picker-item:hover { background: ${hoverBg}; }
      /* ── Export picker ── */
      .export-picker {
        position: absolute; bottom: 100%; right: 0;
        margin-bottom: 6px;
        background: ${bg}; border: 1px solid ${border};
        border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,0.15);
        min-width: 180px; z-index: 10; overflow: hidden;
      }
      .export-picker-item {
        display: flex; align-items: center; gap: 8px;
        padding: 10px 14px; cursor: pointer; font-size: 12px;
        transition: background 0.15s;
      }
      .export-picker-item:hover { background: ${hoverBg}; }
      .export-picker-item:not(:last-child) { border-bottom: 1px solid ${border}; }
      .export-picker-icon { font-size: 16px; width: 22px; text-align: center; }
      .export-picker-label { font-weight: 500; }
      .export-picker-ext { color: ${darkMode ? '#6c7086' : '#999'}; font-size: 10px; margin-left: auto; }
    `;
    return style;
  },

  // ═══════════════════════════════════════════
  //  VIEW 1: Session List (笔记汇总页面)
  // ═══════════════════════════════════════════

  async showSessionList() {
    this.ensureHost();
    this.currentView = 'list';

    let sessions = [];
    try {
      const res = await new Promise(r => chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }, r));
      sessions = (res && res.sessions) || [];
    } catch (e) {
      sessions = [];
    }
    this.allSessions = sessions;
    // 同步到 Bubble 缓存，让气泡也能读到
    if (typeof Bubble !== 'undefined') Bubble.sessionsCache = sessions;

    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(this._isDark));

    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = this.renderSessionList(sessions);
    this.shadow.appendChild(sidebar);

    this.host.style.display = 'block';
    this.open = true;
    document.body.style.marginRight = '360px';

    this.bindSessionListEvents(sidebar);
  },

  /** Render the session list HTML */
  renderSessionList(sessions) {
    const filtered = sessions.filter(s => {
      if (!this.searchQuery) return true;
      return s.title.toLowerCase().includes(this.searchQuery.toLowerCase());
    });

    const sorted = this.sortSessions(filtered, this.sortBy);

    const listHtml = sorted.length === 0
      ? `<div class="empty-state">
           <div class="empty-state-icon">📝</div>
           <div>${this.searchQuery ? '没有匹配的笔记' : '还没有笔记'}</div>
           <div style="font-size:11px;margin-top:4px;">${this.searchQuery ? '试试其他关键词' : '选中文本开始学习吧'}</div>
         </div>`
      : sorted.map(s => this.renderSessionCard(s)).join('');

    return `
      <div class="sidebar-header">
        <div class="header-row">
          <span class="sidebar-title">📔 我的笔记</span>
          <span class="btn-icon" id="ln-new-session" title="新建笔记" style="font-size:18px;">＋</span>
          <span class="btn-icon" id="ln-open-settings" title="设置" style="font-size:15px;">⚙️</span>
          <span class="btn-icon" id="ln-sidebar-close" title="关闭侧边栏">✕</span>
        </div>
        <input class="search-box" id="ln-session-search" placeholder="🔍 搜索笔记..." value="${this.escapeHtml(this.searchQuery)}" style="display:block;">
        <select class="sort-select" id="ln-sort-by">
          <option value="updated"${this.sortBy === 'updated' ? ' selected' : ''}>📅 按最新修改</option>
          <option value="created"${this.sortBy === 'created' ? ' selected' : ''}>🕐 按创建时间</option>
          <option value="name"${this.sortBy === 'name' ? ' selected' : ''}>🔤 按名称 A-Z</option>
        </select>
      </div>
      <div class="sidebar-body${sorted.length === 0 ? ' empty' : ''}" id="ln-session-list-body">
        ${listHtml}
      </div>
    `;
  },

  /** Render a single session card for the list view */
  renderSessionCard(s) {
    const summary = NoteEngine.getSummary(s);
    return `
      <div class="session-card" data-sid="${s.id}">
        <div class="session-card-header">
          <span class="session-card-title">${languageFlag(s.lang)} ${this.escapeHtml(s.title)}</span>
          <span class="session-card-count">${summary.total}个模块</span>
        </div>
        <div class="session-card-meta">
          ${summary.vocabCount}词汇 · ${summary.sentenceCount}句子 · ${this.formatTime(s.updatedAt)}
        </div>
        <div class="session-card-actions">
          <span class="action-rename ln-rename-session" data-sid="${s.id}">✏️ 重命名</span>
          <span class="action-delete ln-delete-session-card" data-sid="${s.id}">🗑️ 删除</span>
        </div>
      </div>
    `;
  },

  /** Bind events for the session list view */
  bindSessionListEvents(container) {
    // Close sidebar
    container.querySelector('#ln-sidebar-close').addEventListener('click', () => this.hide());

    // Open settings
    container.querySelector('#ln-open-settings').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' });
    });

    // New session
    container.querySelector('#ln-new-session').addEventListener('click', () => {
      const title = prompt('请输入笔记名称:');
      if (!title || !title.trim()) return;
      chrome.runtime.sendMessage({ type: 'CREATE_SESSION', title: title.trim(), lang: 'ja' }, (res) => {
        if (res && res.session) {
          this.searchQuery = '';
          this.showSessionList();
        }
      });
    });

    // Search input
    const searchBox = container.querySelector('#ln-session-search');
    searchBox.addEventListener('input', () => {
      this.searchQuery = searchBox.value;
      // Re-render list body only
      this._refreshListBody(container);
    });
    // Focus search box
    setTimeout(() => searchBox.focus(), 100);

    // Sort dropdown
    container.querySelector('#ln-sort-by').addEventListener('change', (e) => {
      this.sortBy = e.target.value;
      this._refreshListBody(container);
    });

    // Click session card → open detail view
    container.querySelectorAll('.session-card').forEach(card => {
      card.addEventListener('click', (e) => {
        // Don't trigger if clicking action buttons
        if (e.target.closest('.session-card-actions')) return;
        const sid = card.dataset.sid;
        const session = this.allSessions.find(s => s.id === sid);
        if (session) this.show(session);
      });
    });

    // Rename (inline on card)
    container.querySelectorAll('.ln-rename-session').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sid = btn.dataset.sid;
        const session = this.allSessions.find(s => s.id === sid);
        if (!session) return;
        const newTitle = prompt('重命名笔记:', session.title);
        if (newTitle && newTitle.trim() && newTitle.trim() !== session.title) {
          chrome.runtime.sendMessage({ type: 'RENAME_SESSION', sessionId: sid, title: newTitle.trim() }, () => {
            this.showSessionList();
          });
        }
      });
    });

    // Delete from card
    container.querySelectorAll('.ln-delete-session-card').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sid = btn.dataset.sid;
        const session = this.allSessions.find(s => s.id === sid);
        if (!session) return;
        if (!confirm(`确认删除笔记「${session.title}」？此操作不可撤销。`)) return;
        chrome.runtime.sendMessage({ type: 'DELETE_SESSION', sessionId: sid }, () => {
          this.showSessionList();
        });
      });
    });
  },

  /** Refresh just the list body (for search/filter without full re-render) */
  _refreshListBody(container) {
    const filtered = this.allSessions.filter(s => {
      if (!this.searchQuery) return true;
      return s.title.toLowerCase().includes(this.searchQuery.toLowerCase());
    });
    const sorted = this.sortSessions(filtered, this.sortBy);

    const body = container.querySelector('#ln-session-list-body') || container.querySelector('.sidebar-body');
    if (!body) return;

    if (sorted.length === 0) {
      body.className = 'sidebar-body empty';
      body.innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">📝</div>
        <div>${this.searchQuery ? '没有匹配的笔记' : '还没有笔记'}</div>
        <div style="font-size:11px;margin-top:4px;">${this.searchQuery ? '试试其他关键词' : '选中文本开始学习吧'}</div>
      </div>`;
    } else {
      body.className = 'sidebar-body';
      body.innerHTML = sorted.map(s => this.renderSessionCard(s)).join('');
      // Re-bind card events
      this._bindCardEvents(body);
    }
  },

  /** Re-bind session card events after list refresh */
  _bindCardEvents(body) {
    body.querySelectorAll('.session-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.session-card-actions')) return;
        const sid = card.dataset.sid;
        const session = this.allSessions.find(s => s.id === sid);
        if (session) this.show(session);
      });
    });

    body.querySelectorAll('.ln-rename-session').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sid = btn.dataset.sid;
        const session = this.allSessions.find(s => s.id === sid);
        if (!session) return;
        const newTitle = prompt('重命名笔记:', session.title);
        if (newTitle && newTitle.trim() && newTitle.trim() !== session.title) {
          chrome.runtime.sendMessage({ type: 'RENAME_SESSION', sessionId: sid, title: newTitle.trim() }, () => {
            this.showSessionList();
          });
        }
      });
    });

    body.querySelectorAll('.ln-delete-session-card').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sid = btn.dataset.sid;
        const session = this.allSessions.find(s => s.id === sid);
        if (!session) return;
        if (!confirm(`确认删除笔记「${session.title}」？此操作不可撤销。`)) return;
        chrome.runtime.sendMessage({ type: 'DELETE_SESSION', sessionId: sid }, () => {
          this.showSessionList();
        });
      });
    });
  },

  /** Sort sessions array (returns new array) */
  sortSessions(sessions, sortBy) {
    const sorted = [...sessions];
    switch (sortBy) {
      case 'created':
        return sorted.sort((a, b) => b.createdAt - a.createdAt);
      case 'name':
        return sorted.sort((a, b) => a.title.localeCompare(b.title, 'zh'));
      case 'updated':
      default:
        return sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    }
  },

  /** Format relative time */
  formatTime(ts) {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    const hrs = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (mins < 1) return '刚刚更新';
    if (mins < 60) return `${mins}分钟前`;
    if (hrs < 24) return `${hrs}小时前`;
    if (days < 7) return `${days}天前`;
    return new Date(ts).toLocaleDateString('zh-CN');
  },

  // ═══════════════════════════════════════════
  //  VIEW 2: Session Detail (笔记详情页面)
  // ═══════════════════════════════════════════

  /** Show the detail view for a session */
  async show(session) {
    this.ensureHost();
    this.currentView = 'detail';
    this.session = session;

    let allSessions = [];
    try {
      const res = await new Promise(r => chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }, r));
      allSessions = (res && res.sessions) || [];
    } catch (e) {}
    this.allSessions = allSessions;

    // Refresh session from storage (may have been updated)
    const fresh = allSessions.find(s => s.id === session.id);
    if (fresh) this.session = fresh;

    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(this._isDark));

    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = this.renderSidebar(this.session, allSessions);
    this.shadow.appendChild(sidebar);

    this.host.style.display = 'block';
    this.open = true;
    document.body.style.marginRight = '360px';

    this.bindEvents(sidebar, this.session);
  },

  /** Render detail view HTML */
  renderSidebar(session, allSessions) {
    const summary = NoteEngine.getSummary(session);
    const cards = session.modules.length === 0
      ? `<div style="text-align:center;color:#999;padding:20px;">还没有模块，选中文本开始学习吧</div>`
      : session.modules.map(m => this.renderCard(m)).join('');
    allSessions = allSessions || [];

    const sessionOptions = allSessions.map(s => {
      const sel = s.id === session.id ? ' selected' : '';
      return `<option value="${s.id}"${sel}>${languageFlag(s.lang)} ${this.escapeHtml(s.title)} (${s.modules.length}条)</option>`;
    }).join('');

    const dropdownHtml = allSessions.length > 1 ? `
      <select id="ln-session-switcher">
        ${sessionOptions}
      </select>
    ` : '';

    return `
      <div class="sidebar-header">
        <div class="header-row">
          <span class="btn-icon" id="ln-back-list" title="返回笔记列表">⬅</span>
          <span class="sidebar-title editable" id="ln-title-display" title="点击重命名">📄 ${this.escapeHtml(session.title)}</span>
          <input class="rename-input" id="ln-rename-input" style="display:none;" maxlength="60">
          <span class="btn-icon" id="ln-search-toggle" title="搜索模块">🔍</span>
          <span class="btn-icon danger" id="ln-delete-session" title="删除此笔记">🗑️</span>
          <span class="btn-icon" id="ln-open-settings-detail" title="设置" style="font-size:15px;">⚙️</span>
          <span class="btn-icon" id="ln-sidebar-close" title="关闭侧边栏">✕</span>
        </div>
        <input class="search-box" id="ln-module-search" placeholder="搜索模块...">
        <div class="sidebar-subtitle">${summary.total}个模块 · ${summary.vocabCount}词汇 · ${summary.sentenceCount}句子 · ${this.formatTime(session.updatedAt)}</div>
        ${dropdownHtml}
      </div>
      <div class="sidebar-body">
        <div id="ln-no-results" style="display:none;text-align:center;color:#999;padding:20px;">没有匹配的模块</div>
        ${cards}
      </div>
      <div class="sidebar-footer">
        <input class="note-input" id="ln-note-input" placeholder="✏️ 添加你的备注..." value="${this.escapeHtml(session.note || '')}">
        <div style="display:flex;gap:6px;">
          <button class="btn" id="ln-clear-highlights" style="flex:1;">🖊️ 清除荧光笔</button>
          <div style="position:relative;flex:1;" id="ln-export-container">
            <button class="btn btn-primary" id="ln-export-btn" style="width:100%;">📥 导出</button>
            <div id="ln-export-picker" class="export-picker" style="display:none;"></div>
          </div>
        </div>
      </div>
    `;
  },

  /** Render a single module card for detail view */
  renderCard(module) {
    return `
      <div class="card ${module.type}" data-module-id="${module.id}">
        <div class="card-header">
          <span class="card-type ${module.type}">${module.type === 'vocab' ? '词汇' : '句子'}</span>
          <div class="card-actions">
            <span class="ln-speak-module" data-text="${this.escapeHtml(module.text)}">🔊</span>
            <span class="ln-move-up" title="上移">⬆</span>
            <span class="ln-move-down" title="下移">⬇</span>
            <span class="ln-delete-module" title="删除" style="color:${this.isDark() ? '#f38ba8' : '#e53935'};">✕</span>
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

  /** Bind events for detail view */
  bindEvents(container, session) {
    // Back to session list
    container.querySelector('#ln-back-list').addEventListener('click', () => {
      this.showSessionList();
    });

    // Close sidebar
    container.querySelector('#ln-sidebar-close').addEventListener('click', () => this.hide());

    // Open settings
    const settingsBtn = container.querySelector('#ln-open-settings-detail');
    if (settingsBtn) settingsBtn.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' }));

    // Delete current session
    container.querySelector('#ln-delete-session').addEventListener('click', () => {
      if (!confirm(`确认删除笔记「${session.title}」？此操作不可撤销。`)) return;
      chrome.runtime.sendMessage({ type: 'DELETE_SESSION', sessionId: session.id }, () => {
        this.showSessionList();
      });
    });

    // Search toggle
    let searchVisible = false;
    container.querySelector('#ln-search-toggle').addEventListener('click', () => {
      searchVisible = !searchVisible;
      const box = container.querySelector('#ln-module-search');
      box.style.display = searchVisible ? 'block' : 'none';
      if (!searchVisible) {
        box.value = '';
        this.filterModules(container, '');
      }
      if (searchVisible) box.focus();
    });

    // Search input
    container.querySelector('#ln-module-search').addEventListener('input', (e) => {
      this.filterModules(container, e.target.value.toLowerCase());
    });

    // Inline rename
    const titleDisplay = container.querySelector('#ln-title-display');
    const renameInput = container.querySelector('#ln-rename-input');
    let renaming = false;

    titleDisplay.addEventListener('click', () => {
      if (renaming) return;
      renaming = true;
      titleDisplay.style.display = 'none';
      renameInput.style.display = 'block';
      renameInput.value = session.title;
      renameInput.focus();
      renameInput.select();
    });

    const finishRename = () => {
      if (!renaming) return;
      renaming = false;
      const newTitle = renameInput.value.trim() || session.title;
      renameInput.style.display = 'none';
      titleDisplay.style.display = 'block';
      titleDisplay.textContent = '📄 ' + newTitle;
      if (newTitle !== session.title) {
        chrome.runtime.sendMessage({ type: 'RENAME_SESSION', sessionId: session.id, title: newTitle }, (res) => {
          if (res && res.ok) {
            session.title = newTitle;
            this.session = session;
          }
        });
      }
    };

    renameInput.addEventListener('blur', finishRename);
    renameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { renameInput.blur(); }
      if (e.key === 'Escape') { renameInput.value = session.title; renameInput.blur(); }
    });

    // Session switcher
    const switcher = container.querySelector('#ln-session-switcher');
    if (switcher) {
      switcher.addEventListener('change', (e) => {
        const newId = e.target.value;
        const newSession = this.allSessions.find(s => s.id === newId);
        if (newSession) this.show(newSession);
      });
    }

    // Speak module
    container.querySelectorAll('.ln-speak-module').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.runtime.sendMessage({ type: 'SPEAK', text: btn.dataset.text, lang: session.lang });
      });
    });

    // Move up
    container.querySelectorAll('.ln-move-up').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.card');
        const moduleId = card.dataset.moduleId;
        chrome.runtime.sendMessage({ type: 'MOVE_MODULE', sessionId: session.id, moduleId, direction: 'up' });
      });
    });

    // Move down
    container.querySelectorAll('.ln-move-down').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.card');
        const moduleId = card.dataset.moduleId;
        chrome.runtime.sendMessage({ type: 'MOVE_MODULE', sessionId: session.id, moduleId, direction: 'down' });
      });
    });

    // Delete module
    container.querySelectorAll('.ln-delete-module').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.card');
        const moduleId = card.dataset.moduleId;
        chrome.runtime.sendMessage({ type: 'DELETE_MODULE', sessionId: session.id, moduleId });
      });
    });

    // Click module card → open analysis view (same as bubble "📌 展开详情")
    container.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', (e) => {
        // Don't trigger if clicking action buttons
        if (e.target.closest('.card-actions')) return;
        const moduleId = card.dataset.moduleId;
        const module = session.modules.find(m => m.id === moduleId);
        if (!module) return;

        // Map module data to analysis format (module may have partial analysis data)
        const analysisData = {
          text: module.text,
          lang: session.lang,
          translation: module.translation || '',
          tokens: module.tokens || [],
          grammarPoints: module.grammarPoints || [],
          structure: module.structure || null,
          examples: module.examples || [],
          synonyms: module.synonyms || []
        };
        this.showAnalysis(analysisData);
      });
    });

    // Note input
    const noteInput = container.querySelector('#ln-note-input');
    let noteTimer;
    noteInput.addEventListener('input', () => {
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        chrome.runtime.sendMessage({ type: 'UPDATE_NOTE', sessionId: session.id, note: noteInput.value });
      }, 400);
    });

    // Export — format picker
    const exportBtn = container.querySelector('#ln-export-btn');
    const exportPicker = container.querySelector('#ln-export-picker');
    let exportOpen = false;

    exportBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (exportOpen) {
        exportPicker.style.display = 'none';
        exportOpen = false;
      } else {
        exportPicker.innerHTML = this._renderExportPicker();
        exportPicker.style.display = 'block';
        exportOpen = true;
        // Bind picker items
        exportPicker.querySelectorAll('.export-picker-item').forEach(item => {
          item.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const fmt = item.dataset.format;
            chrome.runtime.sendMessage({ type: 'EXPORT_SESSION', sessionId: session.id, format: fmt }, (res) => {
              if (res && res.error) {
                alert('导出失败: ' + res.error);
              }
            });
            exportPicker.style.display = 'none';
            exportOpen = false;
          });
        });
      }
    });

    // Close picker on outside click
    document.addEventListener('click', function closeExport() {
      if (exportOpen) {
        exportPicker.style.display = 'none';
        exportOpen = false;
      }
    }, { once: true });

    // Clear highlights
    container.querySelector('#ln-clear-highlights').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'CLEAR_HIGHLIGHTS' });
    });
  },

  /** Filter module cards by search text */
  filterModules(container, query) {
    const cards = container.querySelectorAll('.card');
    const noResults = container.querySelector('#ln-no-results');
    let hasMatch = false;

    cards.forEach(card => {
      const text = card.querySelector('.card-text')?.textContent || '';
      const trans = card.querySelector('.card-translation')?.textContent || '';
      const detail = card.querySelector('.card-detail')?.textContent || '';
      const all = (text + trans + detail).toLowerCase();
      if (!query || all.includes(query)) {
        card.classList.remove('hidden');
        hasMatch = true;
      } else {
        card.classList.add('hidden');
      }
    });

    if (noResults) noResults.style.display = (query && !hasMatch) ? 'block' : 'none';
  },

  // ═══════════════════════════════════════════
  //  Shared
  // ═══════════════════════════════════════════

  /** Refresh current view */
  async refresh(session) {
    if (!this.open) return;

    if (this.currentView === 'detail') {
      this.session = session;
      let allSessions = [];
      try {
        const res = await new Promise(r => chrome.runtime.sendMessage({ type: 'GET_SESSIONS' }, r));
        allSessions = (res && res.sessions) || [];
      } catch (e) {}
      this.allSessions = allSessions;

      this.shadow.innerHTML = '';
      this.shadow.appendChild(this.injectStyles(this._isDark));
      const sidebar = document.createElement('div');
      sidebar.className = 'sidebar';
      sidebar.innerHTML = this.renderSidebar(session, allSessions);
      this.shadow.appendChild(sidebar);
      this.bindEvents(sidebar, session);
    } else {
      await this.showSessionList();
    }
  },

  // ═══════════════════════════════════════════
  //  VIEW 3: Analysis (展开详情 → 侧边栏展示)
  // ═══════════════════════════════════════════

  /** Show analysis in sidebar */
  showAnalysis(data) {
    this.ensureHost();
    this._previousView = this.currentView;  // remember where we came from
    this.currentView = 'analysis';
    this._analysisData = data;

    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(this._isDark));

    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = this.renderAnalysis(data);
    this.shadow.appendChild(sidebar);

    this.host.style.display = 'block';
    this.open = true;
    document.body.style.marginRight = '360px';

    this.bindAnalysisEvents(sidebar, data);
  },

  /** Render analysis HTML */
  renderAnalysis(data) {
    const langLabel = `${languageFlag(data.lang)} ${languageName(data.lang)}`;
    const tokens = data.tokens || [];
    const grammarPoints = data.grammarPoints || [];
    const structure = data.structure;
    const examples = data.examples || [];
    const synonyms = data.synonyms || [];

    // ── translation block ──
    const transBlock = `
      <div class="analysis-block">
        <div class="analysis-label" style="color:#a6e3a1;">📝 翻译</div>
        <div style="font-size:14px;">${this.escapeHtml(data.translation || '')}</div>
      </div>`;

    // ── tokens block ──
    const tokensBlock = tokens.length > 0 ? `
      <div class="analysis-block">
        <div class="analysis-label" style="color:#89b4fa;">🔍 语法分析</div>
        <table class="analysis-table">
          <tr><th>原形</th><th>词性</th><th>读音</th><th>辞书形</th></tr>
          ${tokens.map(t => `
            <tr>
              <td style="font-weight:600;">${this.escapeHtml(t.text)}</td>
              <td style="color:#6c7086;">${this.escapeHtml(t.pos||'')}</td>
              <td style="color:#a6e3a1;">${this.escapeHtml(t.reading||'')}</td>
              <td style="color:#bac2de;">${this.escapeHtml(t.baseForm||t.lemma||'—')}</td>
            </tr>
          `).join('')}
        </table>
      </div>` : '';

    // ── grammar points block ──
    const grammarBlock = grammarPoints.length > 0 ? `
      <div class="analysis-block">
        <div class="analysis-label" style="color:#f9e2af;">📚 语法点</div>
        ${grammarPoints.map(gp => `
          <div style="margin-bottom:8px;">
            <div>
              <span style="color:#f9e2af;font-weight:600;">${this.escapeHtml(gp.pattern)}</span>
              ${gp.level?`<span style="font-size:10px;color:#a6e3a1;margin-left:6px;">${this.escapeHtml(gp.level)}</span>`:''}
            </div>
            <div style="font-size:11px;color:#bac2de;margin-top:2px;">${this.escapeHtml(gp.explanation||'')}</div>
            ${gp.comparison?`<div style="font-size:10px;color:#6c7086;margin-top:2px;">🔄 对比: ${this.escapeHtml(gp.comparison)}</div>`:''}
            ${gp.example?`<div style="font-size:10px;color:#a6e3a1;margin-top:2px;">📎 例句: ${this.escapeHtml(gp.example)}</div>`:''}
          </div>
        `).join('')}
      </div>` : '';

    // ── structure block ──
    const structureBlock = structure ? `
      <div class="analysis-block">
        <div class="analysis-label" style="color:#cba6f7;">🏗️ 句子结构</div>
        <div style="font-size:12px;">
          <div>📌 主语: ${this.escapeHtml(structure.subject||'省略')}</div>
          <div>📌 谓语: ${this.escapeHtml(structure.predicate||'')}</div>
          ${(structure.modifiers||[]).map((m,i)=>`<div>📌 修饰${i+1}: ${this.escapeHtml(m)}</div>`).join('')}
        </div>
      </div>` : '';

    // ── examples block ──
    const examplesBlock = examples.length > 0 ? `
      <div class="analysis-block">
        <div class="analysis-label" style="color:#89b4fa;">💬 例句</div>
        ${examples.map(e => {
          const txt = typeof e === 'string' ? e : (e.text||e.sentence||'');
          const trans = typeof e === 'object' ? (e.translation||e.meaning||'') : '';
          return `<div style="margin-bottom:4px;font-size:11px;">
            <div>📎 ${this.escapeHtml(txt)}</div>
            ${trans?`<div style="color:#a6e3a1;">${this.escapeHtml(trans)}</div>`:''}
          </div>`;
        }).join('')}
      </div>` : '';

    // ── synonyms block ──
    const synonymsBlock = synonyms.length > 0 ? `
      <div class="analysis-block">
        <div class="analysis-label" style="color:#f9e2af;">🔗 同义/近义词</div>
        <div style="font-size:12px;">
          ${synonyms.map(s => {
            if (typeof s === 'string') return `<span style="color:#f9e2af;">${this.escapeHtml(s)}</span>`;
            return `<span style="color:#f9e2af;">${this.escapeHtml(s.word||s.text||'')}</span>${s.explanation?`<span style="font-size:10px;color:#6c7086;"> (${this.escapeHtml(s.explanation)})</span>`:''}`;
          }).join('<span style="color:#6c7086;"> · </span>')}
        </div>
      </div>` : '';

    return `
      <div class="sidebar-header">
        <div class="header-row">
          <span class="btn-icon" id="ln-analysis-back" title="返回笔记列表">⬅</span>
          <span class="sidebar-title">📖 详细分析</span>
          <span class="btn-icon" id="ln-open-settings-analysis" title="设置" style="font-size:15px;">⚙️</span>
          <span class="btn-icon" id="ln-sidebar-close" title="关闭侧边栏">✕</span>
        </div>
        <div class="sidebar-subtitle">${langLabel} · ${this.escapeHtml((data.text||'').substring(0, 50))}</div>
      </div>
      <div class="sidebar-body">
        ${transBlock}
        ${tokensBlock}
        ${grammarBlock}
        ${structureBlock}
        ${examplesBlock}
        ${synonymsBlock}
      </div>
      <div class="sidebar-footer">
        <div id="ln-analysis-note-area">${this._renderAnalysisNoteArea()}</div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-primary" id="ln-analysis-save" style="flex:1;">💾 加入笔记</button>
          <button class="btn" id="ln-analysis-speak" style="flex:1;">🔊 发音</button>
        </div>
      </div>`;
  },

  /** Render note selector area for analysis view */
  _renderAnalysisNoteArea() {
    const sid = (typeof Bubble !== 'undefined') ? Bubble.selectedSessionId : null;
    const stitle = (typeof Bubble !== 'undefined') ? Bubble.selectedSessionTitle : null;
    if (sid) {
      return `
        <div class="analysis-note-area">
          <span style="font-size:12px;">📋</span>
          <span class="analysis-note-label selected">「${this.escapeHtml(stitle || '')}」</span>
          <button class="btn" id="ln-analysis-select-note" style="font-size:11px;">更换 ▾</button>
        </div>`;
    } else {
      return `
        <div class="analysis-note-area">
          <span style="font-size:12px;">📋</span>
          <span class="analysis-note-label placeholder">未选择笔记</span>
          <button class="btn" id="ln-analysis-select-note" style="font-size:11px;">选择 ▾</button>
        </div>`;
    }
  },

  /** Render export format picker */
  _renderExportPicker() {
    const formats = [
      { fmt: 'doc', icon: '📝', label: 'Word 文档', ext: '.doc' },
      { fmt: 'pdf', icon: '📄', label: 'PDF 文件', ext: '.pdf' },
      { fmt: 'md',  icon: '📕', label: 'Markdown',  ext: '.md' },
      { fmt: 'txt', icon: '📃', label: '纯文本',     ext: '.txt' }
    ];
    return formats.map(f => `
      <div class="export-picker-item" data-format="${f.fmt}">
        <span class="export-picker-icon">${f.icon}</span>
        <span class="export-picker-label">${f.label}</span>
        <span class="export-picker-ext">${f.ext}</span>
      </div>
    `).join('');
  },

  /** Open note picker dropdown in analysis view */
  _openAnalysisNotePicker(container) {
    const area = container.querySelector('#ln-analysis-note-area');
    if (!area) return;

    const sessions = (typeof Bubble !== 'undefined') ? Bubble.sessionsCache : [];
    const dark = true;
    const bg = dark ? '#1e1e2e' : '#fafafa';
    const borderColor = dark ? '#45475a' : '#ddd';

    const listHtml = sessions.length === 0
      ? `<div style="padding:12px;font-size:12px;color:#999;text-align:center;">暂无笔记，请创建</div>`
      : sessions.map(s => `
          <div class="picker-item" data-sid="${s.id}">
            ${languageFlag(s.lang)} ${this.escapeHtml(s.title)}
            <span style="color:#999;font-size:10px;margin-left:4px;">(${s.modules.length}条)</span>
          </div>
        `).join('');

    area.innerHTML = `
      <div style="background:${bg};border-radius:8px;padding:8px;border:1px solid ${borderColor};">
        <div style="font-size:11px;color:#999;margin-bottom:4px;padding:2px 6px;">选择笔记:</div>
        <div class="picker-list">${listHtml}</div>
        <div style="display:flex;gap:6px;">
          <button class="btn" id="ln-picker-new" style="flex:1;">＋ 新建笔记</button>
          <button class="btn" id="ln-picker-cancel" style="flex:1;">取消</button>
        </div>
      </div>`;

    const data = this._analysisData;

    // Select session
    area.querySelectorAll('.picker-item').forEach(item => {
      item.addEventListener('click', () => {
        const sid = item.dataset.sid;
        const title = item.textContent.replace(/^[🇯🇵🇰🇷🇬🇧]\s*/, '').replace(/\s*\(\d+条\)$/, '').trim();
        if (typeof Bubble !== 'undefined') {
          Bubble.selectedSessionId = sid;
          Bubble.selectedSessionTitle = title;
        }
        this._restoreAnalysisNoteArea(container);
      });
    });

    // New session
    area.querySelector('#ln-picker-new').addEventListener('click', () => {
      const title = prompt('请输入新笔记名称:');
      if (!title || !title.trim()) return;
      const session = NoteEngine.createSession(title.trim(), (data && data.lang) || 'ja', '');
      chrome.storage.local.get('sessions', (result) => {
        const sessions = result.sessions || [];
        sessions.push(session);
        chrome.storage.local.set({ sessions }, () => {
          if (typeof Bubble !== 'undefined') {
            Bubble.sessionsCache = sessions;
            Bubble.selectedSessionId = session.id;
            Bubble.selectedSessionTitle = session.title;
          }
          this._restoreAnalysisNoteArea(container);
        });
      });
    });

    // Cancel
    area.querySelector('#ln-picker-cancel').addEventListener('click', () => {
      this._restoreAnalysisNoteArea(container);
    });
  },

  /** Restore note area to compact display */
  _restoreAnalysisNoteArea(container) {
    const area = container.querySelector('#ln-analysis-note-area');
    if (area) area.innerHTML = this._renderAnalysisNoteArea();
    const btn = area && area.querySelector('#ln-analysis-select-note');
    if (btn) {
      btn.addEventListener('click', () => this._openAnalysisNotePicker(container));
    }
  },

  /** Flash warning when trying to save without selecting a note */
  _flashAnalysisWarning(container) {
    const area = container.querySelector('#ln-analysis-note-area');
    if (!area) return;
    area.innerHTML = `
      <div class="analysis-note-area warning">
        <span style="font-size:12px;">⚠️</span>
        <span class="analysis-note-label warning-text">请先选择笔记</span>
        <button class="btn" id="ln-analysis-select-note" style="font-size:11px;">选择 ▾</button>
      </div>`;
    const btn = area.querySelector('#ln-analysis-select-note');
    if (btn) btn.addEventListener('click', () => this._openAnalysisNotePicker(container));
    setTimeout(() => {
      const cur = container.querySelector('#ln-analysis-note-area');
      if (cur && cur.querySelector('.warning')) {
        this._restoreAnalysisNoteArea(container);
      }
    }, 2000);
  },

  /** Bind events for analysis view */
  bindAnalysisEvents(container, data) {
    // Open settings
    container.querySelector('#ln-open-settings-analysis').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' });
    });

    // Back to previous view (detail or list)
    container.querySelector('#ln-analysis-back').addEventListener('click', () => {
      if (this._previousView === 'detail' && this.session) {
        this.show(this.session);
      } else {
        this.showSessionList();
      }
    });

    // Close sidebar
    container.querySelector('#ln-sidebar-close').addEventListener('click', () => this.hide());

    // Speak
    container.querySelector('#ln-analysis-speak').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SPEAK', text: data.text, lang: data.lang });
    });

    // Note selector button
    const selectBtn = container.querySelector('#ln-analysis-select-note');
    if (selectBtn) {
      selectBtn.addEventListener('click', () => this._openAnalysisNotePicker(container));
    }

    // Save to notes
    container.querySelector('#ln-analysis-save').addEventListener('click', () => {
      const btn = container.querySelector('#ln-analysis-save');
      const sessionId = (typeof Bubble !== 'undefined') ? Bubble.selectedSessionId : null;

      if (!sessionId) {
        this._flashAnalysisWarning(container);
        return;
      }

      chrome.runtime.sendMessage({
        type: 'SAVE_MODULE',
        data,
        sessionId
      }, () => {
        btn.textContent = '✓ 已保存';
        btn.disabled = true;
        setTimeout(() => {
          btn.textContent = '💾 加入笔记';
          btn.disabled = false;
        }, 1500);
      });
    });
  },

  /** Hide sidebar */
  hide() {
    if (this.host) this.host.style.display = 'none';
    document.body.style.marginRight = '';
    this.open = false;
    this.currentView = 'list';
  },

  isDark() { return this._isDark; },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }
};
