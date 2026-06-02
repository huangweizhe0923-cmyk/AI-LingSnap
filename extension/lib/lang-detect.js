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
