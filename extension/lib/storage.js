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
