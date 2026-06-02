// popup.js — Session list and management
'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  const sessionList = document.getElementById('session-list');
  const searchInput = document.getElementById('search-input');
  const langFilter = document.getElementById('lang-filter');
  const btnNew = document.getElementById('btn-new-session');
  const btnSettings = document.getElementById('btn-settings');
  const btnExport = document.getElementById('btn-export-selected');
  const btnDelete = document.getElementById('btn-delete-selected');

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
              <div class="meta">${s.lang === 'ja' ? '🇯🇵' : '🇰🇷'} · ${summary.total}条 · ${date}</div>
            </div>
            <span class="lang-badge">${s.lang === 'ja' ? '🇯🇵' : '🇰🇷'}</span>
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

  // Event: Export
  btnExport.addEventListener('click', async () => {
    if (!selectedId) return;
    const response = await chrome.runtime.sendMessage({ type: 'EXPORT_MD', sessionId: selectedId });
    if (response.error) {
      alert(response.error);
    } else {
      alert('Markdown 文件已下载！');
    }
  });

  // Initial load
  await loadSessions();
});
