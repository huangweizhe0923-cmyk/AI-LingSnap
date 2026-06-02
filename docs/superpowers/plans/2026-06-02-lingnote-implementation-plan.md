# LingNote Chrome Extension — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Chrome extension that provides Japanese/Korean word lookup (translation + grammar analysis + TTS) on web pages, with session-based note-taking and Obsidian export.

**Architecture:** Chrome Extension MV3 with Content Script (bubble UI + sidebar), Service Worker (API proxy + storage + TTS), Popup (note management), and Options page (settings + membership). Backend is Cloudflare Workers proxying Gemini API with Google OAuth and Stripe payments.

**Tech Stack:** Vanilla JavaScript (no framework), Chrome Extension MV3 APIs, Cloudflare Workers (TypeScript), Gemini API, Stripe API, Shadow DOM for style isolation.

**Spec:** `F:\chrome-lang-plugin\docs\superpowers\specs\2026-06-02-chrome-lang-plugin-design.md`

---

## File Structure (Final)

```
F:\chrome-lang-plugin\
├── extension\
│   ├── manifest.json
│   ├── content\
│   │   ├── content.js          # Entry: text selection + message handling
│   │   ├── bubble.js           # FloatingBubble + ExpandedPanel components
│   │   ├── sidebar.js          # Sidebar note editor component
│   │   └── content.css         # All content-script styles (injected via Shadow DOM)
│   ├── background\
│   │   └── service-worker.js   # Message router, API proxy, TTS, storage
│   ├── popup\
│   │   ├── popup.html
│   │   ├── popup.js
│   │   └── popup.css
│   ├── options\
│   │   ├── options.html
│   │   ├── options.js
│   │   └── options.css
│   ├── lib\
│   │   ├── storage.js          # chrome.storage wrapper
│   │   ├── api.js              # Cloudflare Worker API client
│   │   ├── tts.js              # chrome.tts wrapper
│   │   ├── note-engine.js      # Session + Module CRUD
│   │   ├── md-exporter.js      # Markdown generation
│   │   ├── theme.js            # Theme management (light/dark)
│   │   └── lang-detect.js      # Japanese/Korean text detection
│   └── assets\
│       └── icons\
│           ├── icon16.png
│           ├── icon48.png
│           └── icon128.png
├── worker\
│   ├── wrangler.toml
│   └── src\
│       ├── index.ts            # Hono router entry
│       ├── analyze.ts          # Gemini API handler
│       ├── auth.ts             # Google ID token verification
│       ├── payment.ts          # Stripe checkout + webhook
│       └── prompts.ts          # Free vs Pro prompt templates
└── docs\
    └── superpowers\
        ├── specs\
        └── plans\
```

---

## Phase 1: Project Scaffolding & Manifest

### Task 1: Create project skeleton and manifest.json

**Files:**
- Create: `F:\chrome-lang-plugin\extension\manifest.json`
- Create: `F:\chrome-lang-plugin\extension\content\content.js`
- Create: `F:\chrome-lang-plugin\extension\background\service-worker.js`
- Create: `F:\chrome-lang-plugin\extension\popup\popup.html`
- Create: `F:\chrome-lang-plugin\extension\options\options.html`

- [ ] **Step 1: Create manifest.json**

```json
{
  "manifest_version": 3,
  "name": "LingNote",
  "version": "0.1.0",
  "description": "日语/韩语网页划词翻译、语法分析、笔记整理",
  "permissions": [
    "storage",
    "activeTab",
    "identity",
    "tts",
    "downloads"
  ],
  "host_permissions": [
    "https://*.lingnote.workers.dev/*"
  ],
  "background": {
    "service_worker": "background/service-worker.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content/content.js"],
      "css": []
    }
  ],
  "action": {
    "default_popup": "popup/popup.html",
    "default_title": "LingNote",
    "default_icon": {
      "16": "assets/icons/icon16.png",
      "48": "assets/icons/icon48.png",
      "128": "assets/icons/icon128.png"
    }
  },
  "options_page": "options/options.html",
  "icons": {
    "16": "assets/icons/icon16.png",
    "48": "assets/icons/icon48.png",
    "128": "assets/icons/icon128.png"
  },
  "oauth2": {
    "client_id": "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
    "scopes": ["openid", "email", "profile"]
  }
}
```

- [ ] **Step 2: Create minimal Content Script skeleton**

```javascript
// content.js — Entry point for content script
(function () {
  'use strict';

  // Guard: don't inject multiple times
  if (window.__lingnote_loaded) return;
  window.__lingnote_loaded = true;

  console.log('[LingNote] Content script loaded');

  // Listen for text selection
  document.addEventListener('mouseup', () => {
    const selection = window.getSelection();
    const text = selection.toString().trim();
    if (!text) return;
    // Placeholder: will call bubble.js later
    console.log('[LingNote] Selected:', text);
  });
})();
```

- [ ] **Step 3: Create minimal Service Worker skeleton**

```javascript
// service-worker.js — Background service worker
'use strict';

chrome.runtime.onInstalled.addListener(() => {
  console.log('[LingNote] Extension installed');
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[LingNote] SW received:', message);

  // Return true to keep the message channel open for async response
  return true;
});
```

- [ ] **Step 4: Create minimal Popup HTML**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>LingNote</title>
</head>
<body>
  <div id="app">
    <h1>LingNote</h1>
    <p>你的学习笔记</p>
  </div>
  <script src="popup.js"></script>
</body>
</html>
```

- [ ] **Step 5: Create minimal Popup JS**

```javascript
// popup.js
document.addEventListener('DOMContentLoaded', () => {
  console.log('[LingNote] Popup loaded');
});
```

- [ ] **Step 6: Create minimal Options HTML**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>LingNote Settings</title>
</head>
<body>
  <h1>LingNote 设置</h1>
  <p>设置页面</p>
  <script src="options.js"></script>
</body>
</html>
```

- [ ] **Step 7: Create minimal Options JS**

```javascript
// options.js
document.addEventListener('DOMContentLoaded', () => {
  console.log('[LingNote] Options loaded');
});
```

- [ ] **Step 8: Load extension in Chrome and verify**

```
1. Open chrome://extensions/
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select `F:\chrome-lang-plugin\extension\`
5. Verify extension appears with LingNote name
6. Open any webpage, check console for "[LingNote] Content script loaded"
7. Select text, check console for "[LingNote] Selected: ..."
```

- [ ] **Step 9: Commit**

```bash
cd F:/chrome-lang-plugin
git init
git add extension/
git commit -m "feat: project scaffold with manifest, content script, service worker, popup, options"
```

---

## Phase 2: Core Library Modules

### Task 2: Language detection module (lang-detect.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\lib\lang-detect.js`

- [ ] **Step 1: Write the module**

```javascript
// lang-detect.js — Detects Japanese and Korean text
'use strict';

/**
 * Check if text contains Japanese characters (hiragana, katakana, kanji)
 */
function isJapanese(text) {
  return /[぀-ゟ゠-ヿ一-鿿]/.test(text);
}

/**
 * Check if text contains Korean characters (hangul)
 */
function isKorean(text) {
  return /[가-힯ᄀ-ᇿ]/.test(text);
}

/**
 * Detect the language of the given text
 * @param {string} text
 * @returns {'ja' | 'ko' | null}
 */
function detectLanguage(text) {
  if (isJapanese(text)) return 'ja';
  if (isKorean(text)) return 'ko';
  return null;
}

/**
 * Get human-readable language name
 * @param {'ja' | 'ko'} lang
 * @returns {string}
 */
function languageName(lang) {
  return { ja: '日语', ko: '韩语' }[lang] || '未知';
}

/**
 * Get TTS language code for chrome.tts
 * @param {'ja' | 'ko'} lang
 * @returns {string}
 */
function ttsLangCode(lang) {
  return { ja: 'ja-JP', ko: 'ko-KR' }[lang] || '';
}

// Export for use by other modules (loaded via import in modules or global)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { isJapanese, isKorean, detectLanguage, languageName, ttsLangCode };
}
```

- [ ] **Step 2: Commit**

```bash
git add extension/lib/lang-detect.js
git commit -m "feat: add language detection module (JP/KR)"
```

### Task 3: Chrome Storage wrapper (storage.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\lib\storage.js`

- [ ] **Step 1: Write storage.js**

```javascript
// storage.js — Chrome Storage API wrapper
'use strict';

const Storage = {
  /**
   * Get a value from local storage
   * @param {string|string[]} keys
   * @returns {Promise<object>}
   */
  async get(keys) {
    return chrome.storage.local.get(keys);
  },

  /**
   * Set a value in local storage
   * @param {object} items
   * @returns {Promise<void>}
   */
  async set(items) {
    return chrome.storage.local.set(items);
  },

  /**
   * Remove keys from local storage
   * @param {string|string[]} keys
   * @returns {Promise<void>}
   */
  async remove(keys) {
    return chrome.storage.local.remove(keys);
  },

  /**
   * Get sync storage (cross-device settings)
   * @param {string|string[]} keys
   * @returns {Promise<object>}
   */
  async getSync(keys) {
    return chrome.storage.sync.get(keys);
  },

  /**
   * Set sync storage
   * @param {object} items
   * @returns {Promise<void>}
   */
  async setSync(items) {
    return chrome.storage.sync.set(items);
  },

  // ── Typed helpers ──

  /** Get all sessions */
  async getSessions() {
    const data = await this.get('sessions');
    return data.sessions || [];
  },

  /** Save sessions array */
  async saveSessions(sessions) {
    return this.set({ sessions });
  },

  /** Get current active session ID */
  async getCurrentSessionId() {
    const data = await this.get('currentSessionId');
    return data.currentSessionId || null;
  },

  /** Set current active session ID */
  async setCurrentSessionId(sessionId) {
    return this.set({ currentSessionId: sessionId });
  },

  /** Get theme preference */
  async getTheme() {
    const data = await this.get('theme');
    return data.theme || 'system'; // 'system' | 'light' | 'dark'
  },

  /** Set theme preference */
  async setTheme(theme) {
    return this.set({ theme });
  },

  /** Get user settings */
  async getSettings() {
    const data = await this.getSync('settings');
    return data.settings || { ttsRate: 1.0, ttsPitch: 1.0 };
  },

  /** Save user settings */
  async saveSettings(settings) {
    return this.setSync({ settings });
  },

  /** Get API key */
  async getApiKey() {
    const data = await this.get('geminiApiKey');
    return data.geminiApiKey || '';
  },

  /** Save API key */
  async setApiKey(key) {
    return this.set({ geminiApiKey: key });
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add extension/lib/storage.js
git commit -m "feat: add Chrome Storage wrapper module"
```

### Task 4: Note engine (note-engine.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\lib\note-engine.js`

- [ ] **Step 1: Write note-engine.js**

```javascript
// note-engine.js — Session and Module CRUD
'use strict';

/**
 * @typedef {Object} VocabModule
 * @property {string} id - Unique ID
 * @property {'vocab'} type
 * @property {string} text - Original word/phrase
 * @property {string} translation - Chinese translation
 * @property {string} reading - Pronunciation
 * @property {string} pos - Part of speech
 * @property {string} lang - 'ja' | 'ko'
 * @property {string} sourceUrl - URL where it was found
 * @property {number} createdAt - Timestamp
 * @property {number} order - Display order
 */

/**
 * @typedef {Object} SentenceModule
 * @property {string} id
 * @property {'sentence'} type
 * @property {string} text - Original sentence
 * @property {string} translation
 * @property {Array<{text:string, pos:string, reading:string}>} tokens
 * @property {Array<{pattern:string, level:string, explanation:string}>} grammarPoints
 * @property {string} lang
 * @property {string} sourceUrl
 * @property {number} createdAt
 * @property {number} order
 */

/**
 * @typedef {Object} Session
 * @property {string} id
 * @property {string} title
 * @property {'ja'|'ko'} lang
 * @property {Array<VocabModule|SentenceModule>} modules
 * @property {string} note - User's custom note
 * @property {string} sourceUrl
 * @property {number} createdAt
 * @property {number} updatedAt
 */

const NoteEngine = {
  /** Generate unique ID */
  uid() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  },

  /** Create a new session */
  createSession(title, lang, sourceUrl) {
    return {
      id: this.uid(),
      title: title || '未命名笔记',
      lang: lang || 'ja',
      modules: [],
      note: '',
      sourceUrl: sourceUrl || '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  },

  /** Add a vocab module to a session */
  addVocabModule(session, { text, translation, reading, pos, lang, sourceUrl }) {
    const module = {
      id: this.uid(),
      type: 'vocab',
      text,
      translation,
      reading: reading || '',
      pos: pos || '',
      lang: lang || 'ja',
      sourceUrl: sourceUrl || '',
      createdAt: Date.now(),
      order: session.modules.length
    };
    session.modules.push(module);
    session.updatedAt = Date.now();
    return module;
  },

  /** Add a sentence module to a session */
  addSentenceModule(session, { text, translation, tokens, grammarPoints, lang, sourceUrl }) {
    const module = {
      id: this.uid(),
      type: 'sentence',
      text,
      translation,
      tokens: tokens || [],
      grammarPoints: grammarPoints || [],
      lang: lang || 'ja',
      sourceUrl: sourceUrl || '',
      createdAt: Date.now(),
      order: session.modules.length
    };
    session.modules.push(module);
    session.updatedAt = Date.now();
    return module;
  },

  /** Remove a module by ID */
  removeModule(session, moduleId) {
    session.modules = session.modules.filter(m => m.id !== moduleId);
    // Re-index order
    session.modules.forEach((m, i) => { m.order = i; });
    session.updatedAt = Date.now();
  },

  /** Move a module up or down */
  moveModule(session, moduleId, direction) {
    const idx = session.modules.findIndex(m => m.id === moduleId);
    if (idx === -1) return;
    const newIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (newIdx < 0 || newIdx >= session.modules.length) return;
    [session.modules[idx], session.modules[newIdx]] = [session.modules[newIdx], session.modules[idx]];
    session.modules.forEach((m, i) => { m.order = i; });
    session.updatedAt = Date.now();
  },

  /** Update session note */
  setNote(session, note) {
    session.note = note;
    session.updatedAt = Date.now();
  },

  /** Rename session */
  rename(session, newTitle) {
    session.title = newTitle;
    session.updatedAt = Date.now();
  },

  /** Get module count summary */
  getSummary(session) {
    const vocabCount = session.modules.filter(m => m.type === 'vocab').length;
    const sentenceCount = session.modules.filter(m => m.type === 'sentence').length;
    return { total: session.modules.length, vocabCount, sentenceCount };
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add extension/lib/note-engine.js
git commit -m "feat: add note engine (session + module CRUD)"
```

### Task 5: Theme manager (theme.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\lib\theme.js`

- [ ] **Step 1: Write theme.js**

```javascript
// theme.js — Theme management (light/dark/system)
'use strict';

const Theme = {
  /** CSS variables for each theme */
  THEMES: {
    dark: {
      '--ln-bg': '#1e1e2e',
      '--ln-surface': '#313244',
      '--ln-text': '#cdd6f4',
      '--ln-text-secondary': '#bac2de',
      '--ln-text-muted': '#6c7086',
      '--ln-accent': '#89b4fa',
      '--ln-green': '#a6e3a1',
      '--ln-yellow': '#f9e2af',
      '--ln-red': '#f38ba8',
      '--ln-border': '#45475a',
      '--ln-shadow': 'rgba(0,0,0,0.3)'
    },
    light: {
      '--ln-bg': '#ffffff',
      '--ln-surface': '#f5f5f5',
      '--ln-text': '#1a1a1a',
      '--ln-text-secondary': '#555555',
      '--ln-text-muted': '#999999',
      '--ln-accent': '#1a73e8',
      '--ln-green': '#2e7d32',
      '--ln-yellow': '#e65100',
      '--ln-red': '#e53935',
      '--ln-border': '#e0e0e0',
      '--ln-shadow': 'rgba(0,0,0,0.1)'
    }
  },

  /** Get the effective theme (resolving 'system') */
  async getEffectiveTheme() {
    const preference = await Storage.getTheme();
    if (preference === 'light') return 'light';
    if (preference === 'dark') return 'dark';
    // 'system': check OS preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  },

  /** Apply theme CSS variables to a DOM element (Shadow DOM host or body) */
  async applyTo(element) {
    const theme = await this.getEffectiveTheme();
    const vars = this.THEMES[theme];
    for (const [key, value] of Object.entries(vars)) {
      element.style.setProperty(key, value);
    }
    element.setAttribute('data-theme', theme);
  },

  /** Toggle between light and dark (saves preference, overrides system) */
  async toggle() {
    const current = await this.getEffectiveTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    await Storage.setTheme(next);
    return next;
  },

  /** Listen for system theme changes */
  onSystemChange(callback) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      callback();
    });
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add extension/lib/theme.js
git commit -m "feat: add theme manager (light/dark/system)"
```

### Task 6: TTS wrapper (tts.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\lib\tts.js`

- [ ] **Step 1: Write tts.js**

```javascript
// tts.js — Chrome TTS API wrapper
'use strict';

const TTS = {
  /**
   * Speak text in the given language
   * @param {string} text - Text to speak
   * @param {'ja'|'ko'} lang - Language code
   * @param {object} [options] - Optional TTS settings
   */
  async speak(text, lang, options = {}) {
    // Stop any current speech
    chrome.tts.stop();

    const settings = await Storage.getSettings();
    const langCode = lang === 'ja' ? 'ja-JP' : 'ko-KR';

    return new Promise((resolve, reject) => {
      chrome.tts.speak(text, {
        lang: langCode,
        rate: options.rate || settings.ttsRate || 1.0,
        pitch: options.pitch || settings.ttsPitch || 1.0,
        onEvent: (event) => {
          if (event.type === 'end') resolve();
          if (event.type === 'error') reject(new Error(event.errorMessage));
        }
      }, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        }
      });
    });
  },

  /** Stop speaking */
  stop() {
    chrome.tts.stop();
  },

  /** Check if currently speaking */
  isSpeaking() {
    return chrome.tts.isSpeaking();
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add extension/lib/tts.js
git commit -m "feat: add Chrome TTS wrapper"
```

### Task 7: API client (api.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\lib\api.js`

- [ ] **Step 1: Write api.js**

```javascript
// api.js — Cloudflare Worker API client
'use strict';

const API = {
  /** Base URL — set via storage or default */
  BASE_URL: '',

  /** Initialize base URL from storage */
  async init() {
    const data = await Storage.get('workerUrl');
    this.BASE_URL = data.workerUrl || 'https://lingnote.workers.dev';
  },

  /**
   * Get Google ID token via Chrome Identity API
   * @returns {Promise<string|null>}
   */
  async getIdToken() {
    try {
      const token = await chrome.identity.getAuthToken({ interactive: true });
      return token.token;
    } catch (err) {
      console.error('[LingNote] Auth failed:', err);
      return null;
    }
  },

  /**
   * Analyze text (translate + grammar)
   * @param {object} params
   * @returns {Promise<object>}
   */
  async analyze({ text, lang, isPro }) {
    await this.init();

    const token = await this.getIdToken();
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };

    const body = JSON.stringify({
      text,
      lang,
      isPro: !!isPro
    });

    const response = await fetch(`${this.BASE_URL}/api/analyze`, {
      method: 'POST',
      headers,
      body
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `API error: ${response.status}`);
    }

    return response.json();
  },

  /**
   * Get user status (Pro or Free, usage)
   * @returns {Promise<object>}
   */
  async getUserStatus() {
    await this.init();
    const token = await this.getIdToken();
    const response = await fetch(`${this.BASE_URL}/api/user`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('Failed to get user status');
    return response.json();
  },

  /**
   * Create Stripe checkout session
   * @returns {Promise<object>}
   */
  async createCheckout() {
    await this.init();
    const token = await this.getIdToken();
    const response = await fetch(`${this.BASE_URL}/api/payment/create-checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });
    if (!response.ok) throw new Error('Failed to create checkout');
    return response.json();
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add extension/lib/api.js
git commit -m "feat: add Cloudflare Worker API client"
```

### Task 8: Markdown exporter (md-exporter.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\lib\md-exporter.js`

- [ ] **Step 1: Write md-exporter.js**

```javascript
// md-exporter.js — Generate Markdown from session modules
'use strict';

const MDExporter = {
  /**
   * Generate Markdown string from a session
   * @param {Session} session
   * @returns {string}
   */
  generate(session) {
    const lines = [];
    const date = new Date(session.updatedAt).toISOString().split('T')[0];

    // Title
    lines.push(`# ${session.title}`);
    lines.push('');
    lines.push(`${date} | 来源: ${session.sourceUrl || '未知'}`);
    lines.push('');

    // Vocab section
    const vocabModules = session.modules.filter(m => m.type === 'vocab');
    if (vocabModules.length > 0) {
      lines.push('## 词汇');
      lines.push('');
      for (const m of vocabModules) {
        lines.push(`### ${m.text}`);
        lines.push(`- **翻译**: ${m.translation}`);
        if (m.reading) lines.push(`- **读音**: ${m.reading}`);
        if (m.pos) lines.push(`- **词性**: ${m.pos}`);
        lines.push(`- **来源**: ${m.sourceUrl}`);
        lines.push('');
      }
    }

    // Sentence section
    const sentenceModules = session.modules.filter(m => m.type === 'sentence');
    if (sentenceModules.length > 0) {
      lines.push('## 句子分析');
      lines.push('');
      for (const m of sentenceModules) {
        lines.push(`### ${m.text}`);
        lines.push(`- **翻译**: ${m.translation}`);
        if (m.tokens.length > 0) {
          lines.push('- **词汇分解**:');
          for (const t of m.tokens) {
            lines.push(`  - ${t.text} (${t.pos}${t.reading ? ', ' + t.reading : ''})`);
          }
        }
        if (m.grammarPoints.length > 0) {
          lines.push('- **语法点**:');
          for (const gp of m.grammarPoints) {
            lines.push(`  - ${gp.pattern}${gp.level ? ' (' + gp.level + ')' : ''}: ${gp.explanation}`);
          }
        }
        lines.push(`- **来源**: ${m.sourceUrl}`);
        lines.push('');
      }
    }

    // User note
    if (session.note) {
      lines.push('## 备注');
      lines.push('');
      lines.push(session.note);
      lines.push('');
    }

    return lines.join('\n');
  },

  /**
   * Download as .md file
   * @param {Session} session
   * @returns {Promise<void>}
   */
  async download(session) {
    const markdown = this.generate(session);
    const filename = `${session.title.replace(/[\\/:*?"<>|]/g, '_')}.md`;

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    return chrome.downloads.download({
      url,
      filename,
      saveAs: true
    });
  },

  /**
   * Open in Obsidian via URI protocol
   * @param {Session} session
   * @param {string} vaultName - Obsidian vault name
   */
  openInObsidian(session, vaultName) {
    const markdown = this.generate(session);
    const filename = encodeURIComponent(session.title);
    const content = encodeURIComponent(markdown);
    const uri = `obsidian://new?vault=${encodeURIComponent(vaultName)}&name=${filename}&content=${content}`;
    window.open(uri, '_blank');
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add extension/lib/md-exporter.js
git commit -m "feat: add Markdown exporter with download and Obsidian URI"
```

---

## Phase 3: Content Script UI

### Task 9: Bubble component (bubble.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\content\bubble.js`

- [ ] **Step 1: Write bubble.js — Shadow DOM container, compact + expanded views**

```javascript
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

    const darkMode = true; // Will be replaced by Theme.applyTo in final integration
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
      chrome.runtime.sendMessage({ type: 'SAVE_MODULE', data });
      this.hide();
    });
    bubble.querySelector('#ln-expand').addEventListener('click', () => {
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
```

- [ ] **Step 2: Commit**

```bash
git add extension/content/bubble.js
git commit -m "feat: add floating bubble component (compact + expanded)"
```

### Task 10: Sidebar component (sidebar.js)

**Files:**
- Create: `F:\chrome-lang-plugin\extension\content\sidebar.js`

- [ ] **Step 1: Write sidebar.js**

```javascript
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
  show(session) {
    this.ensureHost();
    this.session = session;
    this.shadow.innerHTML = '';
    this.shadow.appendChild(this.injectStyles(true));

    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = this.renderSidebar(session);

    this.shadow.appendChild(sidebar);
    this.host.style.display = 'block';
    this.open = true;

    // Adjust page margin
    document.body.style.marginRight = '340px';

    this.bindEvents(sidebar, session);
  },

  /** Render full sidebar HTML */
  renderSidebar(session) {
    const summary = NoteEngine.getSummary(session);
    const cards = session.modules.map(m => this.renderCard(m)).join('');

    return `
      <div class="sidebar-header">
        <div>
          <div class="sidebar-title">📄 ${this.escapeHtml(session.title)}</div>
          <div class="sidebar-subtitle">${summary.total}个模块 · ${new Date(session.updatedAt).toLocaleTimeString()}</div>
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
        <div style="display:flex;gap:6px;">
          <button class="btn" id="ln-clear-selected" style="flex:1;background:transparent;border:1px solid ${this.isDark()?'#45475a':'#ddd'};color:inherit;">🗑️ 清空选中</button>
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

    // Speak buttons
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

    // Delete
    container.querySelectorAll('.ln-delete-module').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.card');
        const moduleId = card.dataset.moduleId;
        chrome.runtime.sendMessage({ type: 'DELETE_MODULE', sessionId: session.id, moduleId });
      });
    });

    // Note input
    container.querySelector('#ln-note-input').addEventListener('input', (e) => {
      chrome.runtime.sendMessage({ type: 'UPDATE_NOTE', sessionId: session.id, note: e.target.value });
    });

    // Export MD
    container.querySelector('#ln-export-md').addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'EXPORT_MD', sessionId: session.id });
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

  isDark() { return true; }, // Will integrate with Theme

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add extension/content/sidebar.js
git commit -m "feat: add sidebar note editor component"
```

### Task 11: Wire Content Script entry (content.js)

**Files:**
- Modify: `F:\chrome-lang-plugin\extension\content\content.js`

- [ ] **Step 1: Rewrite content.js with full selection handling**

```javascript
// content.js — Content Script entry: text selection + message routing
(function () {
  'use strict';

  if (window.__lingnote_loaded) return;
  window.__lingnote_loaded = true;

  console.log('[LingNote] Content script ready');

  // ── Text Selection Handler ──
  document.addEventListener('mouseup', () => {
    const selection = window.getSelection();
    const text = selection.toString().trim();
    if (!text || text.length < 1) {
      // Don't hide if clicking inside bubble/sidebar
      return;
    }

    // Detect language
    const lang = detectLanguage(text);
    if (!lang) return; // Not Japanese or Korean

    // Get position
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // Show bubble at selection position
    Bubble.showCompact(
      rect.left + window.scrollX,
      rect.bottom + window.scrollY,
      text
    );

    // Request analysis from Service Worker
    chrome.runtime.sendMessage({
      type: 'ANALYZE',
      text,
      lang
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('[LingNote] Analyze error:', chrome.runtime.lastError);
        return;
      }
      if (response && response.error) {
        Bubble.showError(response.error);
        return;
      }
      if (response) {
        response.text = text;
        response.lang = lang;
        Bubble.showResult(response);
      }
    });
  });

  // ── Message Listener (from Service Worker) ──
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case 'SHOW_SIDEBAR':
        Sidebar.show(message.session);
        break;
      case 'REFRESH_SIDEBAR':
        Sidebar.refresh(message.session);
        break;
      case 'HIDE_SIDEBAR':
        Sidebar.hide();
        break;
    }
  });
})();
```

- [ ] **Step 2: Update manifest.json to include all content script files**

Edit `manifest.json`, change the content_scripts section:
```json
"content_scripts": [
  {
    "matches": ["<all_urls>"],
    "js": [
      "lib/lang-detect.js",
      "lib/theme.js",
      "lib/note-engine.js",
      "content/bubble.js",
      "content/sidebar.js",
      "content/content.js"
    ]
  }
]
```

Note: The lib files listed above need to be loaded before content scripts. Since we're using no bundler, we list them in dependency order in the manifest.

- [ ] **Step 3: Commit**

```bash
git add extension/content/content.js extension/manifest.json
git commit -m "feat: wire content script with text selection and sidebar"
```

---

## Phase 4: Service Worker Implementation

### Task 12: Full Service Worker (service-worker.js)

**Files:**
- Modify: `F:\chrome-lang-plugin\extension\background\service-worker.js`

- [ ] **Step 1: Rewrite service-worker.js with message routing**

```javascript
// service-worker.js — Background Service Worker
'use strict';

// Import lib modules (ES modules in MV3)
try { importScripts(
  '../lib/storage.js',
  '../lib/note-engine.js',
  '../lib/api.js',
  '../lib/tts.js',
  '../lib/md-exporter.js',
  '../lib/theme.js'
); } catch(e) { console.error('[LingNote] Failed to load libs:', e); }

// ── Constants ──
const MESSAGE_HANDLERS = {};

// ── Message Router ──
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[LingNote] SW message:', message.type);

  // Handle async, return true to keep channel open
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
      // Check if user is Pro
      let isPro = false;
      try {
        const status = await API.getUserStatus();
        isPro = status.isPro;
      } catch (e) { /* offline or not logged in, use free tier */ }

      const result = await API.analyze({ text, lang, isPro });
      return result;
    }

    // ── SPEAK: TTS ──
    case 'SPEAK': {
      const { text, lang } = message;
      await TTS.speak(text, lang);
      return { ok: true };
    }

    // ── SAVE_MODULE: Add to current session ──
    case 'SAVE_MODULE': {
      const { data } = message;
      let sessionId = await Storage.getCurrentSessionId();
      let sessions = await Storage.getSessions();

      // Create session if none active
      let session = sessions.find(s => s.id === sessionId);
      if (!session) {
        session = NoteEngine.createSession(
          sender.tab ? sender.tab.title : '未命名笔记',
          data.lang || 'ja',
          sender.url || ''
        );
        sessions.push(session);
        await Storage.setCurrentSessionId(session.id);
      }

      // Add module based on type
      if (data.tokens && data.tokens.length > 3) {
        // Likely a sentence
        NoteEngine.addSentenceModule(session, {
          text: data.text,
          translation: data.translation,
          tokens: data.tokens,
          grammarPoints: data.grammarPoints || [],
          lang: data.lang,
          sourceUrl: sender.url || ''
        });
      } else {
        // Likely a word/phrase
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

      // Notify content script to refresh sidebar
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

      // Refresh sidebar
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

      // Check Pro status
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
      // Notify all tabs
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

      // Clear current session if it was deleted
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

    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add extension/background/service-worker.js
git commit -m "feat: implement full service worker with message routing"
```

---

## Phase 5: Popup & Options Pages

### Task 13: Popup page (session list)

**Files:**
- Modify: `F:\chrome-lang-plugin\extension\popup\popup.html`
- Modify: `F:\chrome-lang-plugin\extension\popup\popup.js`
- Create: `F:\chrome-lang-plugin\extension\popup\popup.css`

- [ ] **Step 1: Write popup.html**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>LingNote</title>
  <link rel="stylesheet" href="popup.css">
</head>
<body>
  <div id="app">
    <header>
      <h1>📄 LingNote</h1>
      <div class="header-actions">
        <button id="btn-new-session" title="新建笔记">＋</button>
        <button id="btn-settings" title="设置">⚙️</button>
      </div>
    </header>

    <div class="filter-bar">
      <input type="text" id="search-input" placeholder="搜索笔记...">
      <select id="lang-filter">
        <option value="all">全部</option>
        <option value="ja">🇯🇵 日语</option>
        <option value="ko">🇰🇷 韩语</option>
      </select>
    </div>

    <div id="session-list">
      <div class="empty-state">暂无笔记，开始浏览日语/韩语网页吧</div>
    </div>

    <footer>
      <button id="btn-delete-selected" disabled>🗑️ 删除</button>
      <button id="btn-export-selected" class="primary" disabled>📥 导出MD (Pro)</button>
    </footer>
  </div>
  <script src="popup.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write popup.css**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  width: 380px;
  max-height: 520px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: 13px;
  background: #fff;
  color: #1a1a1a;
}

#app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  max-height: 520px;
}

header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  background: #1a73e8;
  color: #fff;
}

header h1 { font-size: 15px; font-weight: 700; }

.header-actions {
  display: flex;
  gap: 6px;
}

.header-actions button {
  background: rgba(255,255,255,0.2);
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 14px;
  cursor: pointer;
}

.filter-bar {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  background: #f8f9fa;
  border-bottom: 1px solid #eee;
}

.filter-bar input {
  flex: 1;
  padding: 6px 10px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 12px;
}

.filter-bar select {
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 12px;
  background: #fff;
}

#session-list {
  flex: 1;
  overflow-y: auto;
  max-height: 340px;
}

.session-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid #f0f0f0;
  cursor: pointer;
}

.session-item:hover { background: #f8f9fa; }
.session-item.active { background: #e8f0fe; }

.session-item .status-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.session-item .status-dot.active { background: #34a853; }

.session-item .info { flex: 1; min-width: 0; }

.session-item .title {
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-item .meta {
  font-size: 11px;
  color: #888;
  margin-top: 2px;
}

.session-item .lang-badge {
  font-size: 16px;
  flex-shrink: 0;
}

.empty-state {
  text-align: center;
  color: #999;
  padding: 40px 20px;
}

footer {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  background: #f8f9fa;
  border-top: 1px solid #eee;
}

footer button {
  flex: 1;
  padding: 7px 0;
  border-radius: 6px;
  font-size: 11px;
  cursor: pointer;
  background: #fff;
  border: 1px solid #ddd;
  color: #333;
}

footer button.primary {
  background: #1a73e8;
  color: #fff;
  border: none;
  font-weight: 600;
}

footer button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

- [ ] **Step 3: Write popup.js**

```javascript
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

  // Load sessions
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
    // Open current tab to this session's source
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
```

- [ ] **Step 4: Commit**

```bash
git add extension/popup/
git commit -m "feat: implement popup page with session list management"
```

### Task 14: Options page (settings + membership)

**Files:**
- Modify: `F:\chrome-lang-plugin\extension\options\options.html`
- Modify: `F:\chrome-lang-plugin\extension\options\options.js`
- Create: `F:\chrome-lang-plugin\extension\options\options.css`

- [ ] **Step 1: Write options.html**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>LingNote 设置</title>
  <link rel="stylesheet" href="options.css">
</head>
<body>
  <div id="app">
    <header>
      <h1>⚙️ LingNote 设置</h1>
    </header>

    <nav class="tabs">
      <button class="tab active" data-tab="account">🔑 账号</button>
      <button class="tab" data-tab="voice">🎤 语音</button>
      <button class="tab" data-tab="appearance">🎨 外观</button>
      <button class="tab" data-tab="member">💎 会员</button>
    </nav>

    <div class="tab-content">
      <!-- Account Tab -->
      <div id="tab-account" class="tab-panel active">
        <section>
          <h2>Google 账号</h2>
          <div id="auth-status">
            <button id="btn-login" class="btn">使用 Google 账号登录</button>
          </div>
        </section>
        <section>
          <h2>Gemini API Key</h2>
          <p class="hint">免费获取：<a href="https://aistudio.google.com" target="_blank">aistudio.google.com</a></p>
          <div class="input-group">
            <input type="password" id="api-key-input" placeholder="输入你的 Gemini API Key...">
            <button id="btn-save-key" class="btn primary">保存</button>
          </div>
        </section>
        <section>
          <h2>今日用量</h2>
          <div id="usage-bar">
            <div class="usage-fill"></div>
          </div>
          <p id="usage-text" class="hint">加载中...</p>
        </section>
      </div>

      <!-- Voice Tab -->
      <div id="tab-voice" class="tab-panel">
        <section>
          <h2>语速</h2>
          <input type="range" id="tts-rate" min="0.5" max="2.0" step="0.1" value="1.0">
          <span id="tts-rate-value">1.0x</span>
        </section>
        <section>
          <h2>音调</h2>
          <input type="range" id="tts-pitch" min="0.5" max="2.0" step="0.1" value="1.0">
          <span id="tts-pitch-value">1.0</span>
        </section>
        <button id="btn-test-tts" class="btn">🔊 测试发音</button>
      </div>

      <!-- Appearance Tab -->
      <div id="tab-appearance" class="tab-panel">
        <section>
          <h2>主题</h2>
          <select id="theme-select">
            <option value="system">跟随系统</option>
            <option value="light">亮色</option>
            <option value="dark">暗色</option>
          </select>
        </section>
      </div>

      <!-- Member Tab -->
      <div id="tab-member" class="tab-panel">
        <div id="member-status">
          <div class="plan-card current">
            <h3>🆓 免费版</h3>
            <p>正在使用</p>
          </div>
        </div>
        <section>
          <h2>功能对比</h2>
          <table class="feature-table">
            <tr><td>划词翻译</td><td>✅</td><td>✅</td></tr>
            <tr><td>基础词性标注</td><td>✅</td><td>✅</td></tr>
            <tr><td>TTS发音</td><td>✅</td><td>✅</td></tr>
            <tr><td>笔记管理</td><td>✅</td><td>✅</td></tr>
            <tr><td>深度语法分析</td><td>❌</td><td>✅</td></tr>
            <tr><td>语法点详解(JLPT)</td><td>❌</td><td>✅</td></tr>
            <tr><td>句子结构树</td><td>❌</td><td>✅</td></tr>
            <tr><td>相似语法对比</td><td>❌</td><td>✅</td></tr>
            <tr><td>Markdown导出</td><td>❌</td><td>✅</td></tr>
          </table>
        </section>
        <button id="btn-upgrade" class="btn primary" style="width:100%;">💎 升级 Pro — ¥19/月</button>
      </div>
    </div>
  </div>
  <script src="options.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write options.css**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: 14px;
  background: #f5f5f5;
  color: #1a1a1a;
  max-width: 600px;
  margin: 0 auto;
  padding: 20px;
}

header { margin-bottom: 20px; }
header h1 { font-size: 20px; }

.tabs {
  display: flex;
  border-bottom: 2px solid #e0e0e0;
  margin-bottom: 20px;
}

.tab {
  flex: 1;
  padding: 12px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  color: #888;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
}

.tab.active {
  color: #1a73e8;
  border-bottom-color: #1a73e8;
  font-weight: 600;
}

.tab-panel { display: none; }
.tab-panel.active { display: block; }

section {
  background: #fff;
  padding: 16px;
  border-radius: 8px;
  margin-bottom: 12px;
  border: 1px solid #e0e0e0;
}

section h2 { font-size: 14px; margin-bottom: 10px; }

.hint { font-size: 11px; color: #999; margin: 6px 0; }

.input-group { display: flex; gap: 8px; }

.input-group input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 13px;
}

.btn {
  padding: 8px 16px;
  border: 1px solid #ddd;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
}

.btn.primary {
  background: #1a73e8;
  color: #fff;
  border: none;
  font-weight: 600;
}

#usage-bar {
  height: 8px;
  background: #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 4px;
}

.usage-fill {
  height: 100%;
  width: 0%;
  background: #1a73e8;
  border-radius: 4px;
  transition: width 0.3s;
}

.plan-card {
  padding: 16px;
  border-radius: 8px;
  border: 2px solid #e0e0e0;
  text-align: center;
}

.plan-card.current { background: #f0f7ff; border-color: #1a73e8; }

.feature-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.feature-table td {
  padding: 6px 12px;
  border-bottom: 1px solid #f0f0f0;
  text-align: center;
}

.feature-table td:first-child { text-align: left; }

input[type="range"] {
  width: 200px;
  vertical-align: middle;
  margin-right: 10px;
}
```

- [ ] **Step 3: Write options.js**

```javascript
// options.js — Settings page
'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  // ── Tab switching ──
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    });
  });

  // ── Account Tab ──
  const btnLogin = document.getElementById('btn-login');
  const authStatus = document.getElementById('auth-status');

  btnLogin.addEventListener('click', async () => {
    try {
      const token = await chrome.identity.getAuthToken({ interactive: true });
      authStatus.innerHTML = `<p>✅ 已登录 (${token.token ? 'Google账号' : '未知'})</p>`;
    } catch (err) {
      authStatus.innerHTML = `<p style="color:red;">登录失败: ${err.message}</p>`;
    }
  });

  // Check login status
  try {
    const token = await chrome.identity.getAuthToken({ interactive: false });
    if (token && token.token) {
      authStatus.innerHTML = '<p>✅ 已登录</p>';
    }
  } catch (e) { /* Not logged in */ }

  // API Key
  const apiKeyInput = document.getElementById('api-key-input');
  const btnSaveKey = document.getElementById('btn-save-key');

  // Load stored key if any
  chrome.storage.local.get('geminiApiKey', (data) => {
    if (data.geminiApiKey) apiKeyInput.value = data.geminiApiKey;
  });

  btnSaveKey.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    chrome.storage.local.set({ geminiApiKey: key }, () => {
      alert('API Key 已保存');
    });
  });

  // ── Voice Tab ──
  const ttsRate = document.getElementById('tts-rate');
  const ttsRateVal = document.getElementById('tts-rate-value');
  const ttsPitch = document.getElementById('tts-pitch');
  const ttsPitchVal = document.getElementById('tts-pitch-value');
  const btnTestTts = document.getElementById('btn-test-tts');

  // Load settings
  chrome.storage.sync.get('settings', (data) => {
    const s = data.settings || {};
    if (s.ttsRate) { ttsRate.value = s.ttsRate; ttsRateVal.textContent = s.ttsRate + 'x'; }
    if (s.ttsPitch) { ttsPitch.value = s.ttsPitch; ttsPitchVal.textContent = s.ttsPitch; }
  });

  ttsRate.addEventListener('input', () => {
    ttsRateVal.textContent = ttsRate.value + 'x';
    saveVoiceSettings();
  });

  ttsPitch.addEventListener('input', () => {
    ttsPitchVal.textContent = ttsPitch.value;
    saveVoiceSettings();
  });

  function saveVoiceSettings() {
    chrome.storage.sync.get('settings', (data) => {
      const s = data.settings || {};
      s.ttsRate = parseFloat(ttsRate.value);
      s.ttsPitch = parseFloat(ttsPitch.value);
      chrome.storage.sync.set({ settings: s });
    });
  }

  btnTestTts.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'SPEAK', text: 'こんにちは', lang: 'ja' });
  });

  // ── Appearance Tab ──
  const themeSelect = document.getElementById('theme-select');
  chrome.storage.local.get('theme', (data) => {
    if (data.theme) themeSelect.value = data.theme;
  });
  themeSelect.addEventListener('change', () => {
    chrome.storage.local.set({ theme: themeSelect.value });
    chrome.runtime.sendMessage({ type: 'TOGGLE_THEME' });
  });

  // ── Member Tab ──
  const btnUpgrade = document.getElementById('btn-upgrade');
  btnUpgrade.addEventListener('click', async () => {
    try {
      const result = await chrome.runtime.sendMessage({ type: 'GET_USER_STATUS' });
      if (result && result.isPro) {
        alert('你已经是 Pro 会员！');
        return;
      }
      // Open Stripe checkout
      const checkout = await chrome.runtime.sendMessage({ type: 'CREATE_CHECKOUT' });
      if (checkout && checkout.url) {
        window.open(checkout.url, '_blank');
      }
    } catch (err) {
      alert('获取付费信息失败: ' + err.message);
    }
  });
});
```

- [ ] **Step 4: Commit**

```bash
git add extension/options/
git commit -m "feat: implement options page with 4 tabs (account, voice, appearance, member)"
```

---

## Phase 6: Cloudflare Worker

### Task 15: Worker scaffold + wrangler.toml

**Files:**
- Create: `F:\chrome-lang-plugin\worker\wrangler.toml`
- Create: `F:\chrome-lang-plugin\worker\src\index.ts`
- Create: `F:\chrome-lang-plugin\worker\package.json`
- Create: `F:\chrome-lang-plugin\worker\tsconfig.json`

- [ ] **Step 1: Write package.json**

```json
{
  "name": "lingnote-worker",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy"
  },
  "dependencies": {
    "hono": "^4.0.0",
    "@google/genai": "^1.0.0"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^4.0.0",
    "wrangler": "^3.0.0",
    "typescript": "^5.0.0"
  }
}
```

- [ ] **Step 2: Write tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "./dist",
    "types": ["@cloudflare/workers-types"]
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 3: Write wrangler.toml**

```toml
name = "lingnote"
main = "src/index.ts"
compatibility_date = "2025-01-01"

[[kv_namespaces]]
binding = "LINGNOTE_KV"
id = "YOUR_KV_NAMESPACE_ID"

[vars]
GEMINI_API_KEY = ""
GOOGLE_CLIENT_ID = ""
STRIPE_SECRET_KEY = ""
STRIPE_WEBHOOK_SECRET = ""
STRIPE_PRICE_ID = ""
```

- [ ] **Step 4: Write index.ts (worker entry)**

```typescript
// index.ts — Cloudflare Worker entry (Hono router)
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { analyze } from './analyze';
import { getUserStatus } from './auth';
import { createCheckout, handleWebhook } from './payment';

const app = new Hono();

// CORS for Chrome Extension
app.use('*', cors({
  origin: ['chrome-extension://*'],
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

// Health check
app.get('/', (c) => c.json({ status: 'ok', name: 'LingNote API' }));

// Analyze endpoint
app.post('/api/analyze', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const body = await c.req.json<{
    text: string;
    lang: 'ja' | 'ko';
    isPro: boolean;
  }>();

  if (!body.text || !body.lang) {
    return c.json({ error: 'Missing text or lang' }, 400);
  }

  try {
    const token = authHeader.slice(7);
    const result = await analyze(c.env, token, body);
    return c.json(result);
  } catch (err: any) {
    console.error('Analyze error:', err);
    return c.json({ error: err.message || 'Analysis failed' }, 500);
  }
});

// User status endpoint
app.get('/api/user', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  try {
    const token = authHeader.slice(7);
    const status = await getUserStatus(c.env, token);
    return c.json(status);
  } catch (err: any) {
    return c.json({ error: err.message }, 401);
  }
});

// Stripe checkout endpoint
app.post('/api/payment/create-checkout', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  try {
    const token = authHeader.slice(7);
    const result = await createCheckout(c.env, token);
    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Stripe webhook endpoint
app.post('/api/payment/webhook', async (c) => {
  try {
    await handleWebhook(c.env, c.req.raw);
    return c.json({ received: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

export default app;
```

- [ ] **Step 5: Install dependencies and verify**

```bash
cd F:/chrome-lang-plugin/worker
npm install
npx wrangler dev  # Should start local dev server
```

- [ ] **Step 6: Commit**

```bash
git add worker/
git commit -m "feat: scaffold Cloudflare Worker with Hono router"
```

### Task 16: Analyze handler (analyze.ts)

**Files:**
- Create: `F:\chrome-lang-plugin\worker\src\analyze.ts`
- Create: `F:\chrome-lang-plugin\worker\src\prompts.ts`

- [ ] **Step 1: Write prompts.ts**

```typescript
// prompts.ts — Gemini prompt templates for free vs Pro

export function freePrompt(text: string, lang: 'ja' | 'ko'): string {
  const language = lang === 'ja' ? 'Japanese' : 'Korean';
  return `Analyze the following ${language} text: "${text}"

Return a JSON object with this exact structure (no markdown, no extra text):
{
  "translation": "Chinese translation",
  "tokens": [
    {"text": "original word", "pos": "part of speech", "reading": "pronunciation"}
  ]
}

For Japanese, use hiragana for reading. For Korean, use hangul for reading.
Part of speech should be in Chinese (名詞, 動詞, 助詞, etc for Japanese; 명사, 동사, 조사 etc for Korean).`;
}

export function proPrompt(text: string, lang: 'ja' | 'ko'): string {
  const language = lang === 'ja' ? 'Japanese' : 'Korean';
  return `Analyze the following ${language} text in depth: "${text}"

Return a JSON object with this exact structure (no markdown, no extra text):
{
  "translation": "Chinese translation with detailed explanation",
  "tokens": [
    {"text": "original word", "pos": "part of speech in Chinese", "reading": "pronunciation"}
  ],
  "structure": {
    "subject": "subject of the sentence (or '省略' if omitted)",
    "predicate": "predicate",
    "modifiers": ["modifier1", "modifier2"]
  },
  "grammarPoints": [
    {
      "pattern": "grammar pattern",
      "level": "JLPT level (N1-N5) or TOPIK level",
      "explanation": "detailed explanation in Chinese",
      "comparison": "similar grammar comparison in Chinese",
      "example": "another example sentence"
    }
  ]
}

For Japanese, use JLPT levels (N1-N5). For Korean, use TOPIK levels.
Be thorough with grammar points — explain the nuance and usage.`;
}
```

- [ ] **Step 2: Write analyze.ts**

```typescript
// analyze.ts — Gemini API handler
import { GoogleGenAI } from '@google/genai';
import { freePrompt, proPrompt } from './prompts';

interface AnalyzeRequest {
  text: string;
  lang: 'ja' | 'ko';
  isPro: boolean;
}

export async function analyze(
  env: any,
  token: string,
  req: AnalyzeRequest
): Promise<any> {
  // 1. Verify Google ID token
  const userId = await verifyToken(token, env.GOOGLE_CLIENT_ID);

  // 2. Check rate limit
  const today = new Date().toISOString().split('T')[0];
  const usageKey = `usage:${userId}:${today}`;
  const currentUsage = parseInt(await env.LINGNOTE_KV.get(usageKey) || '0', 10);

  const quotaLimit = req.isPro ? 3000 : 1500;
  if (currentUsage >= quotaLimit) {
    throw new Error(`Daily quota exceeded (${currentUsage}/${quotaLimit}). Upgrade to Pro for more.`);
  }

  // 3. Verify Pro status from KV (server-side authority)
  let isPro = req.isPro;
  if (isPro) {
    const proStatus = await env.LINGNOTE_KV.get(`pro:${userId}`);
    isPro = proStatus === 'true';
  }

  // 4. Select prompt
  const prompt = isPro
    ? proPrompt(req.text, req.lang)
    : freePrompt(req.text, req.lang);

  // 5. Call Gemini API
  const genAI = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const result = await genAI.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: 0.3,
      maxOutputTokens: 1000,
    },
  });

  const responseText = result.text || '';

  // 6. Parse JSON from Gemini response
  let parsed: any;
  try {
    // Strip potential markdown code fences
    const jsonStr = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    // Fallback: return raw text as translation
    parsed = {
      translation: responseText,
      tokens: [],
    };
  }

  // 7. Increment usage count (async, don't block)
  env.LINGNOTE_KV.put(usageKey, String(currentUsage + 1), {
    expirationTtl: 86400, // 24 hours
  });

  return {
    ...parsed,
    isPro,
    usage: { current: currentUsage + 1, limit: quotaLimit },
  };
}

/** Verify Google ID token and return user ID */
async function verifyToken(token: string, clientId: string): Promise<string> {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${token}`
  );
  if (!response.ok) {
    throw new Error('Invalid Google token');
  }
  const payload: any = await response.json();

  // Verify audience matches our client ID
  if (payload.aud !== clientId) {
    throw new Error('Token audience mismatch');
  }

  return payload.sub; // Google user ID
}
```

- [ ] **Step 3: Commit**

```bash
git add worker/src/analyze.ts worker/src/prompts.ts
git commit -m "feat: implement Gemini analyze handler with free/pro prompts and rate limiting"
```

### Task 17: Auth handler (auth.ts)

**Files:**
- Create: `F:\chrome-lang-plugin\worker\src\auth.ts`

- [ ] **Step 1: Write auth.ts**

```typescript
// auth.ts — User authorization and status
export async function getUserStatus(env: any, token: string) {
  // Verify Google token
  const payload = await verifyGoogleToken(token, env.GOOGLE_CLIENT_ID);
  const userId = payload.sub;

  // Check Pro status
  const isPro = await env.LINGNOTE_KV.get(`pro:${userId}`) === 'true';

  // Get today's usage
  const today = new Date().toISOString().split('T')[0];
  const usageKey = `usage:${userId}:${today}`;
  const dailyUsage = parseInt(await env.LINGNOTE_KV.get(usageKey) || '0', 10);
  const quotaLimit = isPro ? 3000 : 1500;

  // Get Pro expiry
  const expiresAt = await env.LINGNOTE_KV.get(`pro-expiry:${userId}`);

  return {
    userId,
    email: payload.email,
    isPro,
    expiresAt: expiresAt || null,
    dailyUsage,
    quotaLimit,
  };
}

async function verifyGoogleToken(token: string, clientId: string): Promise<any> {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${token}`
  );
  if (!response.ok) throw new Error('Invalid Google token');
  const payload = await response.json();
  if (payload.aud !== clientId) throw new Error('Token audience mismatch');
  return payload;
}
```

- [ ] **Step 2: Commit**

```bash
git add worker/src/auth.ts
git commit -m "feat: implement Google auth verification and user status"
```

### Task 18: Payment handler (payment.ts)

**Files:**
- Create: `F:\chrome-lang-plugin\worker\src\payment.ts`

- [ ] **Step 1: Write payment.ts**

```typescript
// payment.ts — Stripe checkout and webhook handling
import Stripe from 'stripe';

export async function createCheckout(env: any, token: string) {
  // Verify user
  const payload = await verifyGoogleToken(token, env.GOOGLE_CLIENT_ID);
  const userId = payload.sub;

  const stripe = new Stripe(env.STRIPE_SECRET_KEY);

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'subscription',
    line_items: [{
      price: env.STRIPE_PRICE_ID,
      quantity: 1,
    }],
    success_url: 'https://lingnote.workers.dev/payment/success',
    cancel_url: 'https://lingnote.workers.dev/payment/cancel',
    client_reference_id: userId,
    customer_email: payload.email,
    metadata: { userId },
  });

  return { url: session.url };
}

export async function handleWebhook(env: any, request: Request) {
  const stripe = new Stripe(env.STRIPE_SECRET_KEY);
  const signature = request.headers.get('stripe-signature');

  if (!signature) throw new Error('Missing Stripe signature');

  const body = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err: any) {
    throw new Error(`Webhook signature verification failed: ${err.message}`);
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId || session.client_reference_id;
      if (userId) {
        // Activate Pro
        await env.LINGNOTE_KV.put(`pro:${userId}`, 'true');

        // Set expiry (30 days from now for monthly)
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        await env.LINGNOTE_KV.put(`pro-expiry:${userId}`, expiresAt);
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const userId = subscription.metadata?.userId;
      if (userId) {
        // Deactivate Pro
        await env.LINGNOTE_KV.put(`pro:${userId}`, 'false');
        await env.LINGNOTE_KV.delete(`pro-expiry:${userId}`);
      }
      break;
    }
  }
}

async function verifyGoogleToken(token: string, clientId: string): Promise<any> {
  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${token}`
  );
  if (!response.ok) throw new Error('Invalid Google token');
  const payload = await response.json();
  if (payload.aud !== clientId) throw new Error('Token audience mismatch');
  return payload;
}
```

- [ ] **Step 2: Commit**

```bash
git add worker/src/payment.ts
git commit -m "feat: implement Stripe checkout and webhook handling"
```

---

## Phase 7: Assets & Final Integration

### Task 19: Create extension icons

**Files:**
- Create: `F:\chrome-lang-plugin\extension\assets\icons\` (SVG placeholder icons)

- [ ] **Step 1: Generate simple PNG icons using a canvas script or placeholder**

For now, create simple colored squares as placeholders. The user can replace with real icons later.

Note: Since we can't generate binary PNGs from code easily, create an SVG that can be used:

```svg
<!-- icon.svg — Placeholder LingNote icon, save as SVG and convert to PNG -->
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="20" fill="#1a73e8"/>
  <text x="64" y="80" text-anchor="middle" fill="white" font-size="64" font-family="sans-serif">文</text>
</svg>
```

For the MVP, temporarily remove icon references from manifest.json or use emoji-based approach. Update the manifest to not require icon files for development:

In `manifest.json`, temporarily comment out icon paths:
```json
"action": {
  "default_popup": "popup/popup.html",
  "default_title": "LingNote"
}
```

- [ ] **Step 2: Commit**

```bash
git add extension/assets/
git commit -m "feat: add placeholder extension icons"
```

### Task 20: End-to-end integration test checklist

- [ ] **Step 1: Load extension and verify all components**

```
1. Open chrome://extensions/
2. Reload the LingNote extension
3. Open a Japanese webpage (e.g., nhk.or.jp)
4. Verify console shows "[LingNote] Content script loaded"

5. Select a Japanese word → bubble should appear with loading spinner
6. Verify Service Worker received ANALYZE message (check SW console)
7. Click 🔊 → verify TTS speaks

8. Click 💾 "加入笔记" → verify module saved to storage
9. Open Sidebar (📌) → verify cards appear

10. Click extension icon → verify Popup shows session list
11. Click ⚙️ in Popup → verify Options page opens
12. In Options → test each tab, TTS test, theme change

13. Test dark/light theme toggle
14. Test module reorder (⬆⬇)
15. Test module delete (✕)
```

- [ ] **Step 2: Document known issues**

No backend (Cloudflare Worker) deployed yet — translation will fail with network error until Worker is deployed and `workerUrl` is set in storage.

For local development without the Worker, add a mock response in service-worker.js:

```javascript
// Temporary: mock analyze response for development
async function mockAnalyze(text, lang) {
  return {
    translation: `[Mock翻译] ${text}`,
    tokens: [{ text, pos: '未知', reading: '' }],
    grammarPoints: [],
  };
}
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "docs: add integration test checklist and development notes"
```

---

## Summary

| Phase | Tasks | Files |
|-------|-------|-------|
| 1. Scaffolding | Task 1 | 6 files |
| 2. Core Library | Tasks 2-8 | 7 files |
| 3. Content UI | Tasks 9-11 | 3 files |
| 4. Service Worker | Task 12 | 1 file |
| 5. Popup & Options | Tasks 13-14 | 4 files |
| 6. Cloudflare Worker | Tasks 15-18 | 7 files |
| 7. Assets & Integration | Tasks 19-20 | 3 files |
| **Total** | **20 tasks** | **~31 files** |

## Prerequisites for Full Functionality

Before the extension can translate real text, you'll need:

1. **Google Cloud Project** — with OAuth 2.0 Client ID for `chrome.identity`
2. **Gemini API Key** — from [aistudio.google.com](https://aistudio.google.com)
3. **Cloudflare Account** — for Workers + KV namespace
4. **Stripe Account** — for payment processing (optional for MVP)
