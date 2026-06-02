// popup.js — Session list and management
'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  const sessionList = document.getElementById('session-list');
  const searchInput = document.getElementById('search-input');
  const langFilter = document.getElementById('lang-filter');
  const btnNew = document.getElementById('btn-new-session');
  const btnSettings = document.getElementById('btn-settings');
  const btnExport = document.getElementById('btn-export-selected');
  const exportPicker = document.getElementById('export-picker');
  const btnDelete = document.getElementById('btn-delete-selected');
  let exportOpen = false;

  let sessions = [];
  let selectedId = null;

  async function loadSessions() {
    const response = await chrome.runtime.sendMessage({ type: 'GET_SESSIONS' });
    sessions = response.sessions || [];
    render();
  }

  function render() {
    const search = searchInput.value.toLowerCase();
    const lang = langFilter.value;

    let filtered = sessions;
    if (search) {
      filtered = filtered.filter(s => s.title.toLowerCase().includes(search));
    }
    if (lang !== 'all') {
      filtered = filtered.filter(s => s.lang === lang);
    }

    if (filtered.length === 0) {
      sessionList.innerHTML = '<div class="empty-state">暂无笔记</div>';
    } else {
      sessionList.innerHTML = filtered.map(s => {
        const isActive = s.id === selectedId;
        const summary = { total: s.modules.length };
        const date = new Date(s.updatedAt).toLocaleDateString();
        return `
          <div class="session-item ${isActive ? 'active' : ''}" data-id="${s.id}">
            <span class="status-dot ${isActive ? 'active' : ''}"></span>
            <div class="info">
              <div class="title">${escapeHtml(s.title)}</div>
              <div class="meta">${{ja:'🇯🇵',ko:'🇰🇷',en:'🇬🇧'}[s.lang]||'📄'} · ${summary.total}条 · ${date}</div>
            </div>
            <span class="lang-badge">${{ja:'🇯🇵',ko:'🇰🇷',en:'🇬🇧'}[s.lang]||'📄'}</span>
          </div>
        `;
      }).join('');
    }

    updateButtons();
  }

  function updateButtons() {
    btnDelete.disabled = !selectedId;
    btnExport.disabled = !selectedId;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  // Event: Select session
  sessionList.addEventListener('click', (e) => {
    const item = e.target.closest('.session-item');
    if (!item) return;
    selectedId = item.dataset.id;
    render();
    const session = sessions.find(s => s.id === selectedId);
    if (session && session.sourceUrl) {
      chrome.tabs.create({ url: session.sourceUrl, active: false });
    }
  });

  // Event: Search
  searchInput.addEventListener('input', render);

  // Event: Language filter
  langFilter.addEventListener('change', render);

  // Event: New session
  btnNew.addEventListener('click', async () => {
    const title = prompt('笔记标题:', '新笔记');
    if (!title) return;
    await chrome.runtime.sendMessage({ type: 'CREATE_SESSION', title, lang: 'ja' });
    await loadSessions();
  });

  // Event: Settings
  btnSettings.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // Event: Delete
  btnDelete.addEventListener('click', async () => {
    if (!selectedId) return;
    if (!confirm('确认删除这条笔记？')) return;
    await chrome.runtime.sendMessage({ type: 'DELETE_SESSION', sessionId: selectedId });
    selectedId = null;
    await loadSessions();
  });

  // Event: Export — format picker
  btnExport.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!selectedId) return;

    if (exportOpen) {
      exportPicker.style.display = 'none';
      exportOpen = false;
      return;
    }

    const formats = [
      { fmt: 'doc', icon: '📝', label: 'Word 文档', ext: '.doc' },
      { fmt: 'pdf', icon: '📄', label: 'PDF 文件', ext: '.pdf' },
      { fmt: 'md',  icon: '📕', label: 'Markdown',  ext: '.md' },
      { fmt: 'txt', icon: '📃', label: '纯文本',     ext: '.txt' }
    ];

    exportPicker.innerHTML = formats.map(f => `
      <div class="picker-item" data-format="${f.fmt}" style="display:flex;align-items:center;gap:8px;padding:10px 14px;cursor:pointer;font-size:13px;border-bottom:1px solid #eee;">
        <span style="font-size:16px;">${f.icon}</span>
        <span>${f.label}</span>
        <span style="color:#999;font-size:11px;margin-left:auto;">${f.ext}</span>
      </div>
    `).join('');

    exportPicker.style.display = 'block';
    exportOpen = true;

    exportPicker.querySelectorAll('.picker-item').forEach(item => {
      item.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const fmt = item.dataset.format;
        const response = await chrome.runtime.sendMessage({ type: 'EXPORT_SESSION', sessionId: selectedId, format: fmt });
        if (response && response.error) {
          alert('导出失败: ' + response.error);
        }
        exportPicker.style.display = 'none';
        exportOpen = false;
      });
    });
  });

  // Close picker on outside click
  document.addEventListener('click', () => {
    if (exportOpen) {
      exportPicker.style.display = 'none';
      exportOpen = false;
    }
  });

  // Initial load
  await loadSessions();
});
