// service-worker.js — Background Service Worker
'use strict';

console.log('[LingNote] SW starting...');

// ── Context Menu (re-create on every SW start, remove dupes first) ──
chrome.contextMenus.removeAll(() => {
  chrome.contextMenus.create({
    id: 'open-sidebar',
    title: '📄 打开 LingNote 笔记侧边栏',
    contexts: ['page']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'open-sidebar') {
    chrome.tabs.sendMessage(tab.id, { type: 'OPEN_SIDEBAR_FROM_CONTEXT' }).catch(() => {});
  }
});

// Import lib modules
try {
  importScripts(
    '../lib/storage.js',
    '../lib/note-engine.js',
    '../lib/api.js',
    '../lib/tts.js',
    '../lib/md-exporter.js',
    '../lib/theme.js'
  );
  console.log('[LingNote] SW libs loaded OK');
} catch(e) {
  console.error('[LingNote] SW libs FAILED:', e.message, e.stack);
}

// ── Message Router ──
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[LingNote] SW received:', message.type);

  handleMessage(message, sender).then(sendResponse).catch(err => {
    console.error('[LingNote] Handler error:', err);
    sendResponse({ error: err.message });
  });
  return true;
});

async function handleMessage(message, sender) {
  switch (message.type) {

    // ── ANALYZE: Translate + grammar analysis ──
    case 'ANALYZE': {
      const { text, lang } = message;
      // TODO: Switch to real API when Worker is deployed:
      // let isPro = false;
      // try { const status = await API.getUserStatus(); isPro = status.isPro; } catch (e) {}
      // return await API.analyze({ text, lang, isPro });
      return mockAnalyze(text, lang);
    }

    // ── SPEAK: TTS ──
    case 'SPEAK': {
      const { text, lang } = message;
      await TTS.speak(text, lang);
      return { ok: true };
    }

    // ── SAVE_MODULE: Add to specified or current session ──
    case 'SAVE_MODULE': {
      const { data, sessionId: targetId } = message;
      let sessions = await Storage.getSessions();

      // Use specified sessionId, or current session, or create new
      let sessionId = targetId || await Storage.getCurrentSessionId();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) {
        session = NoteEngine.createSession(
          sender.tab ? sender.tab.title : '未命名笔记',
          data.lang || 'ja',
          sender.url || ''
        );
        sessions.push(session);
      }
      await Storage.setCurrentSessionId(session.id);

      // Add module based on type
      if (data.tokens && data.tokens.length > 3) {
        NoteEngine.addSentenceModule(session, {
          text: data.text,
          translation: data.translation,
          tokens: data.tokens,
          grammarPoints: data.grammarPoints || [],
          lang: data.lang,
          sourceUrl: sender.url || ''
        });
      } else {
        const firstToken = data.tokens && data.tokens[0];
        NoteEngine.addVocabModule(session, {
          text: data.text,
          translation: data.translation,
          reading: firstToken ? firstToken.reading : '',
          pos: firstToken ? firstToken.pos : '',
          lang: data.lang,
          sourceUrl: sender.url || ''
        });
      }

      await Storage.saveSessions(sessions);

      chrome.tabs.sendMessage(sender.tab.id, {
        type: 'SHOW_SIDEBAR',
        session
      }).catch(() => {});

      return { ok: true, session };
    }

    // ── MOVE_MODULE: Reorder module ──
    case 'MOVE_MODULE': {
      const { sessionId, moduleId, direction } = message;
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) return { error: 'Session not found' };

      NoteEngine.moveModule(session, moduleId, direction);
      await Storage.saveSessions(sessions);

      chrome.tabs.sendMessage(sender.tab.id, {
        type: 'REFRESH_SIDEBAR',
        session
      }).catch(() => {});

      return { ok: true };
    }

    // ── DELETE_MODULE: Remove module ──
    case 'DELETE_MODULE': {
      const { sessionId, moduleId } = message;
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) return { error: 'Session not found' };

      NoteEngine.removeModule(session, moduleId);
      await Storage.saveSessions(sessions);

      chrome.tabs.sendMessage(sender.tab.id, {
        type: 'REFRESH_SIDEBAR',
        session
      }).catch(() => {});

      return { ok: true };
    }

    // ── UPDATE_NOTE: Update session note ──
    case 'UPDATE_NOTE': {
      const { sessionId, note } = message;
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) return { error: 'Session not found' };

      NoteEngine.setNote(session, note);
      await Storage.saveSessions(sessions);
      return { ok: true };
    }

    // ── EXPORT_MD: Export session as Markdown ──
    case 'EXPORT_MD': {
      const { sessionId } = message;
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) return { error: 'Session not found' };

      let isPro = false;
      try {
        const status = await API.getUserStatus();
        isPro = status.isPro;
      } catch (e) { /* offline */ }

      if (!isPro) {
        return { error: 'Markdown 导出是 Pro 功能，请升级。' };
      }

      await MDExporter.download(session);
      return { ok: true };
    }

    // ── TOGGLE_THEME ──
    case 'TOGGLE_THEME': {
      const newTheme = await Theme.toggle();
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, {
          type: 'THEME_CHANGED',
          theme: newTheme
        }).catch(() => {});
      }
      return { theme: newTheme };
    }

    // ── GET_SESSIONS: Return all sessions ──
    case 'GET_SESSIONS': {
      const sessions = await Storage.getSessions();
      return { sessions };
    }

    // ── CREATE_SESSION: New empty session ──
    case 'CREATE_SESSION': {
      const { title, lang } = message;
      let sessions = await Storage.getSessions();
      const session = NoteEngine.createSession(title, lang, '');
      sessions.push(session);
      await Storage.saveSessions(sessions);
      await Storage.setCurrentSessionId(session.id);
      return { session };
    }

    // ── DELETE_SESSION ──
    case 'DELETE_SESSION': {
      const { sessionId } = message;
      let sessions = await Storage.getSessions();
      sessions = sessions.filter(s => s.id !== sessionId);
      await Storage.saveSessions(sessions);

      const currentId = await Storage.getCurrentSessionId();
      if (currentId === sessionId) {
        await Storage.setCurrentSessionId(null);
      }

      return { ok: true };
    }

    // ── OPEN_SIDEBAR: Open sidebar for current session ──
    case 'OPEN_SIDEBAR': {
      let sessionId = await Storage.getCurrentSessionId();
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (session) {
        chrome.tabs.sendMessage(sender.tab.id, {
          type: 'SHOW_SIDEBAR',
          session
        }).catch(() => {});
      }
      return { ok: true };
    }

    // ── RENAME_SESSION ──
    case 'RENAME_SESSION': {
      const { sessionId, title } = message;
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) return { error: 'Session not found' };
      NoteEngine.rename(session, title);
      await Storage.saveSessions(sessions);
      return { ok: true, session };
    }

    // ── CLEAR_HIGHLIGHTS: Remove all page highlights ──
    case 'CLEAR_HIGHLIGHTS': {
      chrome.tabs.sendMessage(sender.tab.id, {
        type: 'CLEAR_HIGHLIGHTS'
      }).catch(() => {});
      return { ok: true };
    }

    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}

// ── Development Mock (remove before production) ──
/*
 * When the Cloudflare Worker is not deployed yet, uncomment this block
 * and replace the ANALYZE case with: return mockAnalyze(text, lang);
 */
async function mockAnalyze(text, lang) {
  // Simulate API delay
  await new Promise(r => setTimeout(r, 500));
  return {
    translation: `[Mock翻译] ${text}`,
    tokens: text.split('').length > 3
      ? [{ text, pos: '名詞', reading: '' }]
      : [{ text, pos: '未知', reading: '' }],
    grammarPoints: [],
    isPro: false,
    usage: { current: 0, limit: 1500 }
  };
}
