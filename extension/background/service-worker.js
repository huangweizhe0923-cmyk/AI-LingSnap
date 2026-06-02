// service-worker.js — Background Service Worker
// AI LingSnap — built by THATGUY
'use strict';

console.log('[LingNote] SW starting...');

// ── Toolbar Icon Click → Open Sidebar ──
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { type: 'SHOW_SESSION_LIST' }).catch(() => {
    // Content script not injected yet — inject it
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [
      'lib/lang-detect.js', 'lib/note-engine.js',
      'content/bubble.js', 'content/sidebar.js', 'content/content.js'
    ] }).then(() => {
      chrome.tabs.sendMessage(tab.id, { type: 'SHOW_SESSION_LIST' }).catch(() => {});
    }).catch(() => {});
  });
});

// ── Context Menu (re-create on every SW start, remove dupes first) ──
chrome.contextMenus.removeAll(() => {
  chrome.contextMenus.create({
    id: 'open-sidebar',
    title: '📄 打开 AI LingSnap 笔记侧边栏',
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
    '../lib/tts.js',
    '../lib/ai-manager.js',
    '../lib/exporter.js'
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
      try {
        return await AIManager.analyze({ text, lang });
      } catch (err) {
        console.error('[LingNote] AI analyze failed:', err.message);
        return { error: err.message };
      }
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

    // ── EXPORT_SESSION: Export session in specified format (md/txt/doc/pdf) ──
    case 'EXPORT_SESSION': {
      const { sessionId, format } = message;
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) return { error: 'Session not found' };

      return await Exporter.download(session, format || 'md');
    }

    // ── EXPORT_MD: Legacy alias ──
    case 'EXPORT_MD': {
      const { sessionId } = message;
      let sessions = await Storage.getSessions();
      let session = sessions.find(s => s.id === sessionId);
      if (!session) return { error: 'Session not found' };

      return await Exporter.download(session, 'md');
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

    // ── OPEN_OPTIONS: Open settings page ──
    case 'OPEN_OPTIONS': {
      chrome.runtime.openOptionsPage();
      return { ok: true };
    }

    // ── OPEN_SIDEBAR: Open sidebar session list ──
    case 'OPEN_SIDEBAR': {
      chrome.tabs.sendMessage(sender.tab.id, {
        type: 'SHOW_SESSION_LIST'
      }).catch(() => {});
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

    // ── CACHE_STATS: Return cache count ──
    case 'CACHE_STATS': {
      return await AIManager.getCacheStats();
    }

    // ── CACHE_CLEAR: Clear all cached analysis ──
    case 'CACHE_CLEAR': {
      await AIManager.clearCache();
      return { ok: true };
    }

    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}

