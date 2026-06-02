// bubble.js — Floating bubble with compact and expanded views
'use strict';

const Bubble = {
  host: null,
  shadow: null,
  currentData: null,
  visible: false,
  selectedSessionId: null,
  selectedSessionTitle: null,
  sessionsCache: [],       // 本地缓存，避免 SW 依赖
  _isDark: true,           // 当前主题，默认暗色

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
    const bg = darkMode ? '#1e1e2e' : '#fafaf7';
    const text = darkMode ? '#cdd6f4' : '#3a3a3a';
    const surface = darkMode ? '#313244' : '#f0f0eb';
    const border = darkMode ? '#45475a' : '#d5d5d0';
    const accent = darkMode ? '#a6e3a1' : '#3a7d44';
    const blue = darkMode ? '#89b4fa' : '#2c6fce';
    const pink = darkMode ? '#f38ba8' : '#c62828';
    const muted = darkMode ? '#9399b2' : '#777';

    const style = document.createElement('style');
    style.textContent = `
      .bubble {
        background: ${bg};
        color: ${text};
        border-radius: 14px;
        padding: 16px 20px;
        max-width: 360px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
        font-size: 14px;
        line-height: 1.7;
        box-shadow: 0 4px 24px rgba(0,0,0,0.12);
        border: 1px solid ${border};
        user-select: none;
      }
      .bubble.expanded { max-width: 440px; max-height: 80vh; overflow-y: auto; }
      .bubble-header {
        display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 10px;
      }
      .bubble-text {
        font-weight: 600; font-size: 16px; flex: 1; min-width: 0;
        line-height: 1.6;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .bubble-translation { color: ${accent}; margin-bottom: 8px; font-size: 13.5px; line-height: 1.65; }
      .bubble-tokens { font-size: 12.5px; color: ${darkMode?'#bac2de':'#666'}; margin-bottom: 8px; line-height: 1.6; }
      .bubble-token-muted { color: ${darkMode?'#6c7086':'#999'}; }
      .bubble-actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
      .bubble-btn {
        background: ${surface}; color: ${text};
        border: 1px solid ${border}; border-radius: 7px;
        padding: 6px 12px; font-size: 12px; cursor: pointer;
        transition: background 0.15s; white-space: nowrap;
        line-height: 1.5;
      }
      .bubble-btn:hover { background: ${darkMode?'#45475a':'#e4e4de'}; }
      .bubble-btn.primary {
        background: ${accent}; color: ${darkMode?'#1e1e2e':'#fff'};
        border: none; font-weight: 600;
      }
      .bubble-btn.primary:hover { opacity: 0.85; }
      .bubble-btn.danger { color: ${pink}; border-color: ${pink}; }
      .bubble-btn.icon-only {
        border: none; background: none; cursor: pointer;
        font-size: 16px; padding: 2px 4px; opacity: 0.7;
      }
      .bubble-btn.icon-only:hover { opacity: 1; }
      .note-area {
        display: flex; align-items: center; gap: 8px;
        padding: 9px 12px; background: ${surface};
        border-radius: 9px; margin-bottom: 6px;
      }
      .note-area.warning { border: 1px solid ${pink}; }
      .note-label { font-size: 12.5px; flex: 1; min-width: 0; line-height: 1.5; }
      .note-label.placeholder { color: ${darkMode?'#6c7086':'#999'}; }
      .note-label.selected { color: ${accent}; font-weight: 500; }
      .note-label.warning-text { color: ${pink}; }
      .loading {
        display: flex; align-items: center; gap: 8px;
        padding: 10px 0; font-size: 13px; line-height: 1.5;
        color: ${darkMode?'#6c7086':'#999'};
      }
      .spinner {
        width: 16px; height: 16px;
        border: 2px solid ${border}; border-top-color: ${blue};
        border-radius: 50%; animation: spin 0.8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      .detail-block {
        background: ${surface}; border-radius: 9px;
        padding: 12px; margin-bottom: 9px;
      }
      .detail-label { font-size: 10.5px; font-weight: 600; margin-bottom: 5px; }
      table.detail-table { width: 100%; font-size: 12px; color: ${text}; border-collapse: collapse; }
      table.detail-table td { padding: 4px 6px; line-height: 1.5; }
      table.detail-table th {
        font-size: 10px; color: ${darkMode?'#6c7086':'#999'};
        text-align: left; padding: 3px 6px; font-weight: 400;
      }
      .picker-list { max-height: 180px; overflow-y: auto; margin-bottom: 6px; }
      .picker-item {
        padding: 9px 12px; cursor: pointer; font-size: 12.5px;
        border-radius: 7px; margin: 2px 0; line-height: 1.4;
      }
      .picker-item:hover { background: ${darkMode?'#45475a':'#e4e4de'}; }
      .mark-grid { display: flex; gap: 7px; flex-wrap: wrap; margin-bottom: 10px; }
      .mark-swatch {
        width: 30px; height: 30px; border-radius: 50%;
        cursor: pointer; border: 2px solid transparent;
        transition: border-color 0.15s, transform 0.15s;
      }
      .mark-swatch:hover { transform: scale(1.18); }
      .mark-swatch.active { border-color: ${text}; box-shadow: 0 0 0 2px ${accent}; }
      .opacity-row { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
      .opacity-slider { flex: 1; accent-color: ${accent}; }
      .opacity-val { font-size: 11px; min-width: 36px; text-align: right; }
    `;
    return style;
  },

  /** Show compact bubble at position with loading state */
  showCompact(x, y, text, lang) {
    this.ensureHost();
    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(this._isDark));

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-text">${this.escapeHtml(text)}</span>
        <span class="bubble-btn icon-only" data-action="speak" title="发音">🔊</span>
      </div>
      <div class="loading">
        <div class="spinner"></div>
        正在翻译...
      </div>
    `;
    this.shadow.appendChild(bubble);

    this.host.style.left = Math.min(x, window.innerWidth - 360) + 'px';
    this.host.style.top = Math.min(y + 10, window.innerHeight - 220) + 'px';
    this.host.style.display = 'block';
    this.visible = true;

    // 在 bubble 上绑定事件委托（showCompact 时还没有 bindCompactEvents）
    bubble.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="speak"]');
      if (btn) {
        chrome.runtime.sendMessage({ type: 'SPEAK', text, lang: lang || 'ja' });
      }
    });
  },

  // ══════════════════════════════════════
  //  COMPACT VIEW
  // ══════════════════════════════════════

  showResult(data) {
    console.log('[Bubble] showResult, selected:', this.selectedSessionId || 'none');
    if (!this.shadow) return;
    this.currentData = data;

    const dark = true;
    const bubble = this.shadow.querySelector('.bubble');
    if (!bubble) return;

    bubble.className = 'bubble';
    bubble.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-text">${this.escapeHtml(data.text || '')}</span>
        <div style="display:flex;gap:2px;">
          <span class="bubble-btn icon-only" data-action="speak" title="发音">🔊</span>
          <span class="bubble-btn icon-only" data-action="close" title="关闭" style="color:#f38ba8;">✕</span>
        </div>
      </div>
      <div class="bubble-translation">${this.escapeHtml(data.translation || '')}</div>
      ${this.renderTokens(data.tokens || [], dark)}
      <div id="ln-note-area">${this._renderNoteArea(dark)}</div>
      <div class="bubble-actions">
        <button class="bubble-btn primary" data-action="save">💾 加入笔记</button>
        <button class="bubble-btn" data-action="expand">📌 展开详情</button>
        <button class="bubble-btn" data-action="mark">🏷️ 标记</button>
        <button class="bubble-btn danger" data-action="unmark" title="取消此处标记">↩️ 取消标记</button>
      </div>
      <div style="text-align:right;font-size:9px;opacity:0.22;margin-top:2px;">built by THATGUY</div>
    `;

    this.bindCompactEvents(bubble, data, dark);
  },

  /** Render the note selector area */
  _renderNoteArea(dark) {
    const surface = dark ? '#313244' : '#f5f5f5';
    if (this.selectedSessionId) {
      return `
        <div class="note-area">
          <span style="font-size:12px;">📋</span>
          <span class="note-label selected">「${this.escapeHtml(this.selectedSessionTitle || '')}」</span>
          <button class="bubble-btn" data-action="select-note" style="font-size:11px;">更换 ▾</button>
        </div>`;
    } else {
      return `
        <div class="note-area">
          <span style="font-size:12px;">📋</span>
          <span class="note-label placeholder">未选择笔记</span>
          <button class="bubble-btn" data-action="select-note" style="font-size:11px;">选择 ▾</button>
        </div>`;
    }
  },

  bindCompactEvents(bubble, data, dark) {
    // ── 事件委托：所有按钮点击统一在这里处理 ──
    // 用法：给按钮加 data-action 属性，这里统一分发
    // 这样无论 innerHTML 怎么重建，事件都不会丢失
    bubble.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      console.log('[Bubble] action:', action);

      switch (action) {
        case 'speak':
          chrome.runtime.sendMessage({ type: 'SPEAK', text: data.text, lang: data.lang });
          break;
        case 'close':
          this.hide();
          break;
        case 'select-note':
          this._openNotePicker(bubble, dark);
          break;
        case 'save':
          if (!this.selectedSessionId) {
            this._flashWarning(bubble);
          } else {
            this._doSave(data, this.selectedSessionId);
          }
          break;
        case 'expand':
          Sidebar.showAnalysis(data);
          this.hide();
          break;
        case 'mark':
          this._showMarkPicker(data, bubble, dark);
          break;
        case 'unmark':
          this._doUnmark(data);
          break;
      }
    });
  },

  /** Flash warning when user tries to save without selecting a note */
  _flashWarning(bubble) {
    const area = bubble.querySelector('#ln-note-area');
    if (!area) return;

    const dark = true;
    area.innerHTML = `
      <div class="note-area warning">
        <span style="font-size:12px;">⚠️</span>
        <span class="note-label warning-text">请先选择笔记</span>
        <button class="bubble-btn" data-action="select-note" style="font-size:11px;">选择 ▾</button>
      </div>`;

    // Restore after 2 seconds
    setTimeout(() => {
      const currentArea = bubble.querySelector('#ln-note-area');
      if (currentArea && currentArea.querySelector('.note-area.warning')) {
        currentArea.innerHTML = this._renderNoteArea(dark);
      }
    }, 2000);
  },

  /** Preload sessions into cache — call once at startup */
  async preloadSessions() {
    try {
      const result = await chrome.storage.local.get('sessions');
      this.sessionsCache = result.sessions || [];
      console.log('[Bubble] 预加载', this.sessionsCache.length, '个笔记到缓存');
    } catch (e) {
      this.sessionsCache = [];
      console.warn('[Bubble] 预加载失败, 用空缓存');
    }
  },

  // ══════════════════════════════════════
  //  NOTE PICKER (全同步，不用异步)
  // ══════════════════════════════════════

  /** Open the note picker dropdown (synchronous, uses cache) */
  _openNotePicker(bubble, dark) {
    const area = bubble.querySelector('#ln-note-area');
    if (!area) return;

    const bg = dark ? '#1e1e2e' : '#fafafa';
    const borderColor = dark ? '#45475a' : '#ddd';
    const sessions = this.sessionsCache;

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
          <button class="bubble-btn ln-new-session" style="flex:1;">＋ 新建笔记</button>
          <button class="bubble-btn ln-cancel-pick" style="flex:1;">取消</button>
        </div>
      </div>`;

    const data = this.currentData;

    // Click session to select
    area.querySelectorAll('.picker-item').forEach(item => {
      item.addEventListener('click', () => {
        this.selectedSessionId = item.dataset.sid;
        this.selectedSessionTitle = item.textContent.replace(/^[🇯🇵🇰🇷🇬🇧]\s*/, '').replace(/\s*\(\d+条\)$/, '').trim();
        this._restoreNoteArea(area, bubble, dark);
      });
    });

    // New session
    area.querySelector('.ln-new-session').addEventListener('click', () => {
      const title = prompt('请输入新笔记名称:');
      if (!title || !title.trim()) return;
      const session = NoteEngine.createSession(title.trim(), (data && data.lang) || 'ja', '');
      chrome.storage.local.get('sessions', (result) => {
        const sessions = result.sessions || [];
        sessions.push(session);
        chrome.storage.local.set({ sessions }, () => {
          this.sessionsCache = sessions;
          this.selectedSessionId = session.id;
          this.selectedSessionTitle = session.title;
          this._restoreNoteArea(area, bubble, dark);
        });
      });
    });

    // Cancel
    area.querySelector('.ln-cancel-pick').addEventListener('click', () => {
      this._restoreNoteArea(area, bubble, dark);
    });
  },

  /** Restore the note area to its compact display */
  _restoreNoteArea(area, bubble, dark) {
    // 直接替换 HTML，事件委托会自动处理按钮点击
    area.innerHTML = this._renderNoteArea(dark);
  },

  // ══════════════════════════════════════
  //  EXPANDED DETAIL VIEW
  // ══════════════════════════════════════

  showDetail(data) {
    if (!this.shadow) return;
    this.currentData = data;

    const dark = true;
    const bubble = this.shadow.querySelector('.bubble');
    if (!bubble) return;

    // Reposition
    const hostLeft = parseInt(this.host.style.left) || 0;
    const hostTop = parseInt(this.host.style.top) || 0;
    if (hostLeft + 440 > window.innerWidth) this.host.style.left = Math.max(0, window.innerWidth - 440) + 'px';
    if (hostTop + 500 > window.innerHeight) this.host.style.top = Math.max(0, window.innerHeight - 520) + 'px';

    bubble.className = 'bubble expanded';
    bubble.innerHTML = `
      <div class="bubble-header">
        <span class="bubble-text">📖 详细分析</span>
        <div style="display:flex;gap:2px;">
          <span class="bubble-btn icon-only" data-action="speak" title="发音">🔊</span>
          <span class="bubble-btn icon-only" data-action="copy" title="复制">📋</span>
          <span class="bubble-btn icon-only" data-action="collapse" title="收起">🔼</span>
          <span class="bubble-btn icon-only" data-action="close" title="关闭" style="color:#f38ba8;">✕</span>
        </div>
      </div>
      <div class="detail-block">
        <div class="detail-label" style="color:#a6e3a1;">📝 翻译</div>
        <div style="font-size:14px;">${this.escapeHtml(data.translation || '')}</div>
      </div>
      ${this.renderDetailTokens(data.tokens || [], dark)}
      ${this.renderGrammarPoints(data.grammarPoints || [], dark)}
      ${this.renderStructure(data.structure, dark)}
      ${this.renderExamples(data.examples || [], dark)}
      ${this.renderSynonyms(data.synonyms || [], dark)}
      <div class="bubble-actions">
        <button class="bubble-btn primary" data-action="save">💾 加入笔记</button>
        <button class="bubble-btn" data-action="collapse">🔼 收起详情</button>
      </div>
      <div style="text-align:right;font-size:9px;opacity:0.22;margin-top:2px;">built by THATGUY</div>
    `;

    this.bindDetailEvents(bubble, data, dark);
  },

  bindDetailEvents(bubble, data, dark) {
    // 事件委托：统一处理详情视图的按钮点击
    bubble.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      switch (action) {
        case 'speak':
          chrome.runtime.sendMessage({ type: 'SPEAK', text: data.text, lang: data.lang });
          break;
        case 'copy':
          navigator.clipboard.writeText(`${data.text}\n${data.translation}`).then(() => {
            btn.textContent = '✅';
            setTimeout(() => { btn.textContent = '📋'; }, 1000);
          }).catch(() => {});
          break;
        case 'collapse':
          this.showResult(data);
          break;
        case 'close':
          this.hide();
          break;
        case 'save':
          if (!this.selectedSessionId) {
            this._flashWarning(bubble);
          } else {
            this._doSave(data, this.selectedSessionId);
          }
          break;
      }
    });
  },

  // ══════════════════════════════════════
  //  SAVE / UNSAVE
  // ══════════════════════════════════════

  _doSave(data, sessionId) {
    // 不自动标注，仅保存到笔记
    chrome.runtime.sendMessage({
      type: 'SAVE_MODULE',
      data,
      sessionId: sessionId || undefined
    });
    this.hide();
  },

  _doUnmark(data) {
    // ── 策略1：从 _hlSpan 逐层向上解包 ──
    if (data._hlSpan && data._hlSpan.parentNode) {
      let target = data._hlSpan;
      const selectionText = target.textContent;

      while (target && target.parentNode && target !== document.body) {
        const parent = target.parentNode;
        const parentIsHL = parent && parent.nodeType === Node.ELEMENT_NODE &&
          parent.classList && parent.classList.contains('lingnote-hl') &&
          parent !== document.body;
        const parentText = parentIsHL ? parent.textContent : '';
        const isExactMatch = parentIsHL && parentText === selectionText;

        if (isExactMatch) {
          // 父标注文本 == 选区文本 → 全标注，继续向上解包
          this._unwrapSpan(target);
          target = parent;
        } else if (parentIsHL && parentText !== selectionText) {
          // 父标注文本 ⊃ 选区文本 → 部分重叠，需精确切割
          this._unwrapSpan(target);
          this._splitHighlightSpan(parent, selectionText);
          this.hide();
          return;
        } else {
          // 父节点不是标注 → 解包当前层后停止
          this._unwrapSpan(target);
          break;
        }
      }
      this.hide();
      return;
    }

    // ── 策略2：_hlSpan 为 null → 从选区查找并处理 ──
    const selection = window.getSelection();
    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      if (!range.collapsed) {
        const selectionText = range.toString();

        // 2a. 向上查找 .lingnote-hl 祖先
        let container = range.commonAncestorContainer;
        if (container.nodeType === Node.TEXT_NODE) {
          container = container.parentElement;
        }
        let ancestor = container;
        while (ancestor && ancestor !== document.body) {
          if (ancestor.classList && ancestor.classList.contains('lingnote-hl')) {
            if (ancestor.textContent === selectionText) {
              this._unwrapSpan(ancestor);
            } else {
              this._splitHighlightSpan(ancestor, selectionText);
            }
            this.hide();
            return;
          }
          ancestor = ancestor.parentElement;
        }

        // 2b. 处理子孙层标注
        const spans = this._findMarkedSpansInRange(range);
        if (spans.length > 0) {
          try {
            const fragment = range.extractContents();
            const innerSpans = Array.from(fragment.querySelectorAll('.lingnote-hl'));
            innerSpans.forEach(s => this._unwrapSpan(s));
            range.insertNode(fragment);
          } catch (err) {
            spans.forEach(s => this._unwrapSpan(s));
          }
        }
      }
    }

    this.hide();
  },

  /**
   * 从外层标注 span 中精确移除指定文本的标注。
   * 将 outerSpan 替换为：[标注span: 前面部分] + [纯文本: selectedText] + [标注span: 后面部分]
   */
  _splitHighlightSpan(outerSpan, selectedText) {
    const parent = outerSpan.parentNode;
    const style = outerSpan.getAttribute('style') || '';
    const children = Array.from(outerSpan.childNodes);

    // 构建分段列表：{text, marked}
    const segments = [];
    let found = false;

    for (const node of children) {
      if (found) {
        // 已找到选中文本，后续节点全部保留标注
        segments.push({ text: node.textContent, marked: true });
      } else if (node.nodeType === Node.TEXT_NODE) {
        const idx = node.textContent.indexOf(selectedText);
        if (idx >= 0) {
          found = true;
          // 前面部分（保留标注）
          if (idx > 0) segments.push({ text: node.textContent.substring(0, idx), marked: true });
          // 选中部分（去标注）
          segments.push({ text: selectedText, marked: false });
          // 同节点中后面部分（保留标注）
          const after = node.textContent.substring(idx + selectedText.length);
          if (after) segments.push({ text: after, marked: true });
        } else {
          segments.push({ text: node.textContent, marked: true });
        }
      } else {
        // 元素节点（如嵌套的 .lingnote-hl）→ 取其文本保留标注
        segments.push({ text: node.textContent, marked: true });
      }
    }

    // 构建结果 fragment
    const result = document.createDocumentFragment();
    for (const seg of segments) {
      if (!seg.text) continue;
      if (seg.marked) {
        const span = document.createElement('span');
        span.className = 'lingnote-hl';
        span.setAttribute('style', style);
        span.textContent = seg.text;
        result.appendChild(span);
      } else {
        result.appendChild(document.createTextNode(seg.text));
      }
    }

    // 用重建的内容替换原 outerSpan
    parent.replaceChild(result, outerSpan);
  },

  /** 在 Range 范围内查找所有 .lingnote-hl span（去重：只保留最外层） */
  _findMarkedSpansInRange(range) {
    const spans = [];
    let root = range.commonAncestorContainer;
    if (root.nodeType === Node.TEXT_NODE) {
      root = root.parentElement;
    }
    if (!root) return spans;

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT,
      {
        acceptNode: function (node) {
          if (node.nodeType === Node.ELEMENT_NODE &&
              node.classList.contains('lingnote-hl')) {
            return range.intersectsNode(node)
              ? NodeFilter.FILTER_ACCEPT
              : NodeFilter.FILTER_SKIP;
          }
          return NodeFilter.FILTER_SKIP;
        }
      }
    );
    let node;
    while ((node = walker.nextNode())) {
      spans.push(node);
    }
    // 去重：只保留最外层 span，移除被其他 span 包含的
    return spans.filter(s => !spans.some(other => other !== s && other.contains(s)));
  },

  /** 解包一个 span：替换为其文本内容 */
  _unwrapSpan(span) {
    const parent = span.parentNode;
    if (!parent) return;
    const text = span.textContent;
    parent.replaceChild(document.createTextNode(text), span);
    parent.normalize();
  },

  // ══════════════════════════════════════
  //  MARK PICKER (color + opacity)
  // ══════════════════════════════════════

  _markZIndex: 1,   // 全局标记层级计数器，确保后标记覆盖先标记

  _showMarkPicker(data, bubble, dark) {
    const MARK_COLORS = [
      { name: '黄', r: 255, g: 235, b: 59 },
      { name: '绿', r: 76, g: 175, b: 80 },
      { name: '蓝', r: 33, g: 150, b: 243 },
      { name: '粉', r: 233, g: 30, b: 99 },
      { name: '橙', r: 255, g: 152, b: 0 },
      { name: '紫', r: 156, g: 39, b: 176 },
    ];
    // 默认参数：黄 25%
    let currentOpacity = 0.25;
    let activeColorIdx = 0;   // 当前选中的颜色索引

    // 如果 span 已有标记颜色，尝试还原上次设置
    if (data._hlSpan && data._hlSpan.style.backgroundColor) {
      const bg = data._hlSpan.style.backgroundColor;
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) {
        const r = m[1], g = m[2], b = m[3];
        const found = MARK_COLORS.findIndex(c =>
          String(c.r) === r && String(c.g) === g && String(c.b) === b);
        if (found >= 0) activeColorIdx = found;
        const om = bg.match(/[\d.]+\)$/);
        if (om) currentOpacity = parseFloat(om[0].replace(')', ''));
      }
    }

    // 以当前透明度渲染所有色块
    const swatches = MARK_COLORS.map((c, i) => {
      const cls = i === activeColorIdx ? 'mark-swatch active' : 'mark-swatch';
      return `<span class="${cls}" data-color="${c.r},${c.g},${c.b}" data-idx="${i}" style="background:rgba(${c.r},${c.g},${c.b},${currentOpacity});" title="${c.name}色"></span>`;
    }).join('');

    const text = dark ? '#cdd6f4' : '#333';

    bubble.querySelector('.bubble-actions').innerHTML = `
      <div style="width:100%;">
        <div style="font-size:12px;margin-bottom:6px;color:${text};">选择标记颜色:</div>
        <div class="mark-grid">${swatches}</div>
        <div class="opacity-row">
          <span style="font-size:11px;">透明度:</span>
          <input type="range" class="opacity-slider" id="ln-opacity" min="5" max="80" value="${Math.round(currentOpacity*100)}">
          <span class="opacity-val" id="ln-opacity-val">${Math.round(currentOpacity*100)}%</span>
        </div>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <button class="bubble-btn primary" id="ln-mark-apply" style="flex:1;">✓ 应用</button>
          <button class="bubble-btn" id="ln-mark-cancel" style="flex:1;">取消</button>
        </div>
      </div>
    `;

    // ── 颜色色块点击 ──
    bubble.querySelectorAll('.mark-swatch').forEach(sw => {
      sw.addEventListener('click', (e) => {
        e.stopPropagation();
        // 更新 active 样式
        bubble.querySelectorAll('.mark-swatch').forEach(s => s.classList.remove('active'));
        sw.classList.add('active');
        // 更新 active 索引
        const idx = parseInt(sw.dataset.idx);
        if (!isNaN(idx) && idx >= 0 && idx < MARK_COLORS.length) {
          activeColorIdx = idx;
        }
      });
    });

    // ── 透明度滑块 ──
    const opacityInput = bubble.querySelector('#ln-opacity');
    const opacityVal = bubble.querySelector('#ln-opacity-val');
    opacityInput.addEventListener('input', () => {
      const op = parseInt(opacityInput.value) / 100;
      opacityVal.textContent = Math.round(op * 100) + '%';
      bubble.querySelectorAll('.mark-swatch').forEach((sw, i) => {
        const c = MARK_COLORS[i];
        sw.style.background = `rgba(${c.r},${c.g},${c.b},${op})`;
      });
    });

    // ── 应用按钮 ──
    bubble.querySelector('#ln-mark-apply').addEventListener('click', (e) => {
      e.stopPropagation();
      const c = MARK_COLORS[activeColorIdx];
      const color = `${c.r},${c.g},${c.b}`;
      const opacity = parseInt(opacityInput.value) / 100;
      const zIdx = this._markZIndex++;

      if (data._hlSpan) {
        // 简单选区：直接给已有 span 上色
        data._hlSpan.style.backgroundColor = `rgba(${color},${opacity})`;
        data._hlSpan.style.borderRadius = '2px';
        data._hlSpan.style.position = 'relative';
        data._hlSpan.style.zIndex = zIdx;
      } else {
        // 复杂选区（跨越已标注/未标注区域）：用 extractContents 处理
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          if (!range.collapsed) {
            try {
              const fragment = range.extractContents();
              // 清除 fragment 内已有的标注，让新标注统一覆盖
              const oldSpans = Array.from(fragment.querySelectorAll('.lingnote-hl'));
              oldSpans.forEach(old => this._unwrapSpan(old));

              const span = document.createElement('span');
              span.className = 'lingnote-hl';
              span.style.backgroundColor = `rgba(${color},${opacity})`;
              span.style.borderRadius = '2px';
              span.style.position = 'relative';
              span.style.zIndex = zIdx;
              span.appendChild(fragment);
              range.insertNode(span);

              // 回写 data，让后续操作能找到这个 span
              data._hlSpan = span;
            } catch (err) {
              console.warn('[Bubble] extractContents 失败:', err.message);
            }
          }
        }
      }
      this.showResult(data);
    });

    // ── 取消按钮 ──
    bubble.querySelector('#ln-mark-cancel').addEventListener('click', (e) => {
      e.stopPropagation();
      this.showResult(data);
    });
  },

  // ══════════════════════════════════════
  //  RENDERERS
  // ══════════════════════════════════════

  renderTokens(tokens) {
    if (!tokens || tokens.length === 0) return '';
    const parts = tokens.map(t =>
      `${this.escapeHtml(t.text)}<span class="bubble-token-muted">(${this.escapeHtml(t.pos)})</span>`
    );
    return `<div class="bubble-tokens">${parts.join(' · ')}</div>`;
  },

  renderDetailTokens(tokens, dark) {
    if (!tokens || tokens.length === 0) return '';
    const rows = tokens.map(t => `
      <tr>
        <td style="font-weight:600;">${this.escapeHtml(t.text)}</td>
        <td style="color:${dark?'#6c7086':'#999'};">${this.escapeHtml(t.pos||'')}</td>
        <td style="color:#a6e3a1;">${this.escapeHtml(t.reading||'')}</td>
        <td style="color:${dark?'#bac2de':'#666'};">${this.escapeHtml(t.baseForm||t.lemma||'—')}</td>
      </tr>
    `).join('');
    return `
      <div class="detail-block">
        <div class="detail-label" style="color:#89b4fa;">🔍 语法分析</div>
        <table class="detail-table">
          <tr><th>原形</th><th>词性</th><th>读音</th><th>辞书形</th></tr>
          ${rows}
        </table>
      </div>`;
  },

  renderGrammarPoints(points, dark) {
    if (!points || points.length === 0) return '';
    const items = points.map(gp => `
      <div style="margin-bottom:8px;">
        <div>
          <span style="color:#f9e2af;font-weight:600;">${this.escapeHtml(gp.pattern)}</span>
          ${gp.level?`<span style="font-size:10px;color:#a6e3a1;margin-left:6px;">${this.escapeHtml(gp.level)}</span>`:''}
        </div>
        <div style="font-size:11px;color:${dark?'#bac2de':'#666'};margin-top:2px;">${this.escapeHtml(gp.explanation||'')}</div>
        ${gp.comparison?`<div style="font-size:10px;color:#6c7086;margin-top:2px;">🔄 对比: ${this.escapeHtml(gp.comparison)}</div>`:''}
        ${gp.example?`<div style="font-size:10px;color:#a6e3a1;margin-top:2px;">📎 例句: ${this.escapeHtml(gp.example)}</div>`:''}
      </div>
    `).join('');
    return `<div class="detail-block"><div class="detail-label" style="color:#f9e2af;">📚 语法点</div>${items}</div>`;
  },

  renderStructure(structure) {
    if (!structure) return '';
    return `
      <div class="detail-block">
        <div class="detail-label" style="color:#cba6f7;">🏗️ 句子结构</div>
        <div style="font-size:12px;">
          <div>📌 主语: ${this.escapeHtml(structure.subject||'省略')}</div>
          <div>📌 谓语: ${this.escapeHtml(structure.predicate||'')}</div>
          ${(structure.modifiers||[]).map((m,i)=>`<div>📌 修饰${i+1}: ${this.escapeHtml(m)}</div>`).join('')}
        </div>
      </div>`;
  },

  renderExamples(examples) {
    if (!examples || examples.length === 0) return '';
    const items = examples.map(e => {
      const txt = typeof e === 'string' ? e : (e.text||e.sentence||'');
      const trans = typeof e === 'object' ? (e.translation||e.meaning||'') : '';
      return `<div style="margin-bottom:4px;font-size:11px;">
        <div>📎 ${this.escapeHtml(txt)}</div>
        ${trans?`<div style="color:#a6e3a1;">${this.escapeHtml(trans)}</div>`:''}
      </div>`;
    }).join('');
    return `<div class="detail-block"><div class="detail-label" style="color:#89b4fa;">💬 例句</div>${items}</div>`;
  },

  renderSynonyms(synonyms) {
    if (!synonyms || synonyms.length === 0) return '';
    const items = synonyms.map(s => {
      if (typeof s === 'string') return `<span style="color:#f9e2af;">${this.escapeHtml(s)}</span>`;
      return `<span style="color:#f9e2af;">${this.escapeHtml(s.word||s.text||'')}</span>${s.explanation?`<span style="font-size:10px;color:#6c7086;"> (${this.escapeHtml(s.explanation)})</span>`:''}`;
    }).join('<span style="color:#6c7086;"> · </span>');
    return `<div class="detail-block"><div class="detail-label" style="color:#f9e2af;">🔗 同义/近义词</div><div style="font-size:12px;">${items}</div></div>`;
  },

  // ══════════════════════════════════════
  //  UTILITIES
  // ══════════════════════════════════════

  hide() {
    if (this.host) this.host.style.display = 'none';
    this.visible = false;
    this.currentData = null;
    // 注意：不重置 selectedSessionId，让用户的选择在页面生命周期内保持
  },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }
};
