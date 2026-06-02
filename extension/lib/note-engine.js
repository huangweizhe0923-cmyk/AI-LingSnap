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
