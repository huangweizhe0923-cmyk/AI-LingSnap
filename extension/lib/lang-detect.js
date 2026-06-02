// lang-detect.js — Detects Japanese, Korean and English text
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
 * Check if text is primarily English (Latin alphabet based)
 * Returns true only if text is mostly ASCII letters (not mixed with CJK)
 */
function isEnglish(text) {
  // Must contain at least one letter, and no CJK characters
  return /[a-zA-Z]/.test(text) && !isJapanese(text) && !isKorean(text);
}

/**
 * Detect the language of the given text
 * @param {string} text
 * @returns {'ja' | 'ko' | 'en' | null}
 */
function detectLanguage(text) {
  if (isJapanese(text)) return 'ja';
  if (isKorean(text)) return 'ko';
  if (isEnglish(text)) return 'en';
  return null;
}

/**
 * Get human-readable language name (简体中文)
 * @param {'ja' | 'ko' | 'en'} lang
 * @returns {string}
 */
function languageName(lang) {
  return { ja: '日语', ko: '韩语', en: '英语' }[lang] || '未知';
}

/**
 * Get language flag emoji
 * @param {'ja' | 'ko' | 'en'} lang
 * @returns {string}
 */
function languageFlag(lang) {
  return { ja: '🇯🇵', ko: '🇰🇷', en: '🇬🇧' }[lang] || '📄';
}

/**
 * Get TTS language code for chrome.tts
 * @param {'ja' | 'ko' | 'en'} lang
 * @returns {string}
 */
function ttsLangCode(lang) {
  return { ja: 'ja-JP', ko: 'ko-KR', en: 'en-US' }[lang] || '';
}

// Export for use by other modules (loaded via import in modules or global)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { isJapanese, isKorean, detectLanguage, languageName, ttsLangCode };
}
