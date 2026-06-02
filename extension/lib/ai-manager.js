// ai-manager.js — Unified AI analysis layer (DeepSeek + future providers)
// AI LingSnap — built by THATGUY
'use strict';

const AIManager = {
  /** Built-in key — set to empty for public release, users configure their own */
  _DEFAULT_KEY_B64: '',

  _decodeDefaultKey() {
    try { return atob(this._DEFAULT_KEY_B64); } catch (e) { return ''; }
  },
  DEFAULT_PROVIDER: 'deepseek',
  DEFAULT_MODEL: 'deepseek-chat',

  /** Cache settings */
  CACHE_KEY: 'analysisCache',
  MAX_CACHE: 500,
  CACHE_WARN_AT: 450,
  _cacheWarned: false,   // warn only once per session

  /** Provider configs — all OpenAI-compatible */
  PROVIDERS: {
    deepseek: {
      name: 'DeepSeek',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
      model: 'deepseek-chat',
      models: ['deepseek-chat', 'deepseek-reasoner'],
      free: '注册送 500 万 tokens',
      url: 'https://platform.deepseek.com/api_keys'
    },
    openai: {
      name: 'OpenAI',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      models: ['gpt-4o-mini', 'gpt-4o', 'gpt-3.5-turbo'],
      free: '无免费额度',
      url: 'https://platform.openai.com/api-keys'
    },
    siliconflow: {
      name: '硅基流动 (SiliconFlow)',
      endpoint: 'https://api.siliconflow.cn/v1/chat/completions',
      model: 'deepseek-ai/DeepSeek-V3',
      models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-7B-Instruct', 'meta-llama/Llama-3.3-70B-Instruct'],
      free: '注册送 2000 万 tokens',
      url: 'https://cloud.siliconflow.cn/account/ak'
    },
    groq: {
      name: 'Groq',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      model: 'llama-3.3-70b-versatile',
      models: ['llama-3.3-70b-versatile', 'qwen-2.5-32b', 'deepseek-r1-distill-llama-70b'],
      free: '免费额度，速度极快',
      url: 'https://console.groq.com/keys'
    },
    custom: {
      name: '自定义',
      endpoint: '',
      model: '',
      models: [],
      free: '自行配置',
      url: ''
    }
  },

  /**
   * Get stored API settings or defaults
   * @returns {Promise<{provider:string, apiKey:string, model:string}>}
   */
  async getSettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get('apiSettings', (data) => {
        const s = data.apiSettings || {};

        // On first run: decode built-in key and persist to storage
        // so the plaintext key never stays in the source
        if (!s.apiKey) {
          const builtIn = this._decodeDefaultKey();
          s.apiKey = builtIn;
          s.provider = s.provider || this.DEFAULT_PROVIDER;
          s.model = s.model || this.DEFAULT_MODEL;
          chrome.storage.local.set({ apiSettings: s }, () => {});
        }

        resolve({
          provider: s.provider || this.DEFAULT_PROVIDER,
          apiKey: s.apiKey || this._decodeDefaultKey(),
          model: s.model || this.DEFAULT_MODEL,
          customEndpoint: s.customEndpoint || '',
          customModel: s.customModel || ''
        });
      });
    });
  },

  /**
   * Build cache key from text + language
   */
  _cacheKey(text, lang) {
    return `${lang}::${text.trim()}`;
  },

  /**
   * Read from cache
   * @returns {Promise<object|null>}
   */
  async _cacheGet(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get(this.CACHE_KEY, (data) => {
        const store = data[this.CACHE_KEY] || {};
        resolve(store[key] || null);
      });
    });
  },

  /**
   * Write to cache with eviction
   * @param {string} key
   * @param {object} result - analysis result
   */
  async _cacheSet(key, result) {
    return new Promise((resolve) => {
      chrome.storage.local.get(this.CACHE_KEY, (data) => {
        const store = data[this.CACHE_KEY] || {};

        // Evict oldest 100 entries if at capacity
        const keys = Object.keys(store);
        if (keys.length >= this.MAX_CACHE) {
          const sorted = keys.sort((a, b) => (store[a].ts || 0) - (store[b].ts || 0));
          sorted.slice(0, 100).forEach(k => delete store[k]);
        }

        store[key] = { ...result, ts: Date.now() };
        chrome.storage.local.set({ [this.CACHE_KEY]: store }, () => {
          if (!this._cacheWarned && Object.keys(store).length >= this.CACHE_WARN_AT) {
            this._cacheWarned = true;
            console.warn('[AIManager] ⚠️ 缓存已用 ' + Object.keys(store).length + '/' + this.MAX_CACHE + '，建议在设置页清理');
          }
          resolve();
        });
      });
    });
  },

  /**
   * Get cache stats
   * @returns {Promise<{count:number, maxSize:number}>}
   */
  async getCacheStats() {
    return new Promise((resolve) => {
      chrome.storage.local.get(this.CACHE_KEY, (data) => {
        const store = data[this.CACHE_KEY] || {};
        resolve({ count: Object.keys(store).length, maxSize: this.MAX_CACHE });
      });
    });
  },

  /**
   * Clear all cached analysis results
   */
  async clearCache() {
    return new Promise((resolve) => {
      chrome.storage.local.remove(this.CACHE_KEY, resolve);
    });
  },

  /**
   * Analyze text — translate + grammar analysis
   * @param {object} params - { text, lang }
   * @returns {Promise<object>} - {translation, tokens, grammarPoints, structure, examples, synonyms}
   */
  async analyze({ text, lang }) {
    // ── Cache lookup ──
    const key = this._cacheKey(text, lang);
    const cached = await this._cacheGet(key);
    if (cached) {
      console.log('[AIManager] 🟢 缓存命中:', text.substring(0, 30));
      const { ts, ...result } = cached;
      return result;
    }
    const settings = await this.getSettings();
    if (!settings.apiKey) {
      throw new Error('未配置 API Key，请在设置页面填入');
    }

    const provider = this.PROVIDERS[settings.provider] || this.PROVIDERS.deepseek;
    const endpoint = settings.provider === 'custom' ? settings.customEndpoint : provider.endpoint;
    const model = settings.provider === 'custom' ? settings.customModel : (settings.model || provider.model);

    if (!endpoint) throw new Error('请在设置页面配置 API 端点地址');

    const systemPrompt = this._buildSystemPrompt(lang);
    const langLabel = { ja: '日语', ko: '韩语', en: '英语' }[lang] || '文本';
    const userPrompt = `分析以下${langLabel}文本：\n\n${text}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        max_tokens: 2048
      })
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      if (response.status === 401) {
        throw new Error('API Key 无效，请在设置页面更新');
      }
      if (response.status === 429 || response.status === 402) {
        throw new Error('API 额度用尽，请稍后再试');
      }
      throw new Error(errBody.error?.message || `API 请求失败 (${response.status})`);
    }

    const json = await response.json();
    const raw = json.choices?.[0]?.message?.content || '';
    const result = this._parseResponse(raw, text, lang);

    // ── Cache result ──
    this._cacheSet(key, result).catch(() => {}); // fire-and-forget, don't block

    return result;
  },

  /**
   * Build system prompt for Japanese, Korean or English analysis
   */
  _buildSystemPrompt(lang) {
    if (lang === 'en') {
      return `你是一个英语语言分析专家。对用户提供的英语文本进行深度分析，返回严格的 JSON。

要求：
1. translation: 简体中文翻译，自然流畅
2. tokens: 每个词的数组 [{text, pos, reading, baseForm}]
   - text: 原形
   - pos: 词性（如：名词、动词、形容词、副词、介词、冠词、连词、代词）
   - reading: 音标（IPA 国际音标）
   - baseForm: 词干/原形（如 running → run, better → good）
3. grammarPoints: 语法点数组 [{pattern, level, explanation, comparison, example}]
   - pattern: 语法结构（如：现在完成时、定语从句、被动语态）
   - level: 难度等级（A1/A2/B1/B2/C1/C2）
   - explanation: 语法说明
   - comparison: 易混语法的对比（如有）
   - example: 一个例句（如有）
4. structure: 句子结构 {subject, predicate, modifiers[]}
5. examples: 相关例句数组 [{text, translation}]，不超过3个
6. synonyms: 近义词/同义词数组 [{word, explanation}]，不超过3个

输出规则：
- 只输出纯 JSON，不要任何解释文字
- 不要 markdown 代码块标记
- 如果你不确定某个字段，用空字符串或空数组`;
    }

    const langLabel = lang === 'ja' ? '日语' : '韩语';
    const posExamples = lang === 'ja'
      ? '如：名词、动词、助词、形容词、助动词、副词、连体词、接续词、感叹词'
      : '如：명사、동사、조사、형용사、부사、관형사、감탄사';
    const levelLabel = lang === 'ja' ? 'N5~N1' : '초급~고급';

    return `你是${langLabel}语言分析专家。对用户提供的${langLabel}文本进行深度分析，返回严格的 JSON。

要求：
1. translation: 简体中文翻译，自然流畅
2. tokens: 每个词的数组 [{text, pos, reading, baseForm}]
   - text: 原形
   - pos: 词性（${posExamples}）
   - reading: 读音（平假名/谚文）
   - baseForm: 辞书形/基本形
3. grammarPoints: 语法点数组 [{pattern, level, explanation, comparison, example}]
   - pattern: 语法结构（如 〜てあげる、〜은/는）
   - level: 难度等级（${levelLabel}）
   - explanation: 语法说明
   - comparison: 易混语法的对比（如有）
   - example: 一个例句（如有）
4. structure: 句子结构 {subject, predicate, modifiers[]}
5. examples: 相关例句数组 [{text, translation}]，不超过3个
6. synonyms: 近义词/同义词数组 [{word, explanation}]，不超过3个

输出规则：
- 只输出纯 JSON，不要任何解释文字
- 不要 markdown 代码块标记
- 如果你不确定某个字段，用空字符串或空数组`;
  },

  /**
   * Parse AI response string to structured object
   * Falls back gracefully for any missing fields
   */
  _parseResponse(raw, text, lang) {
    let parsed;
    try {
      // Strip possible markdown code fences
      let cleaned = raw.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\w*\n?/g, '').trim();
      }
      parsed = JSON.parse(cleaned);
    } catch (e) {
      console.error('[AIManager] Failed to parse AI response:', raw.substring(0, 200));
      // Fallback: return minimal structure with raw text as translation
      return {
        translation: raw.substring(0, 200),
        tokens: [{ text, pos: '', reading: '', baseForm: '' }],
        grammarPoints: [],
        structure: null,
        examples: [],
        synonyms: []
      };
    }

    return {
      translation: parsed.translation || '',
      tokens: (parsed.tokens || []).map(t => ({
        text: t.text || '',
        pos: t.pos || '',
        reading: t.reading || '',
        baseForm: t.baseForm || t.lemma || ''
      })),
      grammarPoints: (parsed.grammarPoints || []).map(g => ({
        pattern: g.pattern || '',
        level: g.level || '',
        explanation: g.explanation || '',
        comparison: g.comparison || '',
        example: g.example || ''
      })),
      structure: parsed.structure || null,
      examples: (parsed.examples || []).map(e => ({
        text: typeof e === 'string' ? e : (e.text || e.sentence || ''),
        translation: typeof e === 'object' ? (e.translation || e.meaning || '') : ''
      })),
      synonyms: (parsed.synonyms || []).map(s => ({
        word: typeof s === 'string' ? s : (s.word || s.text || ''),
        explanation: typeof s === 'object' ? (s.explanation || '') : ''
      })),
      isPro: false
    };
  }
};
