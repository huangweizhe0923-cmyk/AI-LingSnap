// tts.js — Chrome TTS API wrapper
'use strict';

const TTS = {
  /**
   * Speak text in the given language
   * @param {string} text - Text to speak
   * @param {'ja'|'ko'|'en'} lang - Language code
   * @param {object} [options] - Optional TTS settings
   */
  async speak(text, lang, options = {}) {
    // Stop any current speech
    chrome.tts.stop();

    const settings = await Storage.getSettings();
    const langMap = { ja: 'ja-JP', ko: 'ko-KR', en: 'en-US' };
    const langCode = langMap[lang] || 'ja-JP';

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
