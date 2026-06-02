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

  // ── API Settings Tab ──
  const providerSelect = document.getElementById('api-provider-select');
  const providerInfo = document.getElementById('api-provider-info');
  const customSection = document.getElementById('custom-section');
  const customEndpoint = document.getElementById('custom-endpoint');
  const customModel = document.getElementById('custom-model');
  const apiKeyInput = document.getElementById('api-key-input');
  const btnSaveKey = document.getElementById('btn-save-key');
  const apiStatus = document.getElementById('api-status');

  // Provider metadata (mirrors AIManager.PROVIDERS)
  var META = {
    deepseek:    { name:'DeepSeek',   models:['deepseek-chat','deepseek-reasoner'], free:'注册送 500 万 tokens',  url:'https://platform.deepseek.com/api_keys' },
    siliconflow: { name:'硅基流动',    models:['deepseek-ai/DeepSeek-V3','Qwen/Qwen2.5-7B-Instruct','meta-llama/Llama-3.3-70B-Instruct'], free:'注册送 2000 万 tokens', url:'https://cloud.siliconflow.cn/account/ak' },
    groq:        { name:'Groq',       models:['llama-3.3-70b-versatile','qwen-2.5-32b','deepseek-r1-distill-llama-70b'], free:'免费额度·极速', url:'https://console.groq.com/keys' },
    openai:      { name:'OpenAI',     models:['gpt-4o-mini','gpt-4o','gpt-3.5-turbo'], free:'付费使用',            url:'https://platform.openai.com/api-keys' },
    custom:      { name:'自定义',      models:[],                                    free:'自行配置',            url:'' }
  };

  // Populate provider dropdown
  function populateProviders() {
    providerSelect.innerHTML = Object.entries(META).map(function(e) {
      return '<option value="' + e[0] + '">' + e[1].name + '</option>';
    }).join('');
  }

  // Update UI when provider changes
  function updateProviderUI() {
    var p = META[providerSelect.value] || META.deepseek;
    providerInfo.innerHTML = p.free + (p.url ? ' · <a href="' + p.url + '" target="_blank">获取 Key →</a>' : '');
    if (p.url) {
      apiKeyHint.innerHTML = '获取 Key：<a href="' + p.url + '" target="_blank">' + p.url + '</a>';
    } else {
      apiKeyHint.innerHTML = '输入任意 OpenAI 兼容 API 的 Key';
    }

    if (providerSelect.value === 'custom') {
      customSection.style.display = 'block';
    } else {
      customSection.style.display = 'none';
    }
  }

  // Load saved settings
  function loadApiSettings() {
    chrome.storage.local.get('apiSettings', function(data) {
      var s = data.apiSettings || {};
      if (s.provider && META[s.provider]) providerSelect.value = s.provider;
      if (s.apiKey) apiKeyInput.value = s.apiKey;
      if (s.customEndpoint) customEndpoint.value = s.customEndpoint;
      if (s.customModel) customModel.value = s.customModel;
      updateProviderUI();
      updateApiStatus();
    });
  }

  function updateApiStatus() {
    var key = apiKeyInput.value.trim();
    if (key) {
      apiStatus.innerHTML = '✅ 已配置 API Key';
      apiStatus.style.color = '#2e7d32';
    } else {
      apiStatus.innerHTML = '⚠️ 请填入 API Key 后使用';
      apiStatus.style.color = '#e67e22';
    }
  }

  // Events
  populateProviders();
  providerSelect.addEventListener('change', updateProviderUI);

  // Save API settings
  btnSaveKey.addEventListener('click', function() {
    var settings = {
      provider: providerSelect.value,
      apiKey: apiKeyInput.value.trim(),
      customEndpoint: customEndpoint.value.trim(),
      customModel: customModel.value.trim()
    };
    chrome.storage.local.set({ apiSettings: settings }, function() {
      updateApiStatus();
      btnSaveKey.textContent = '✓ 已保存';
      btnSaveKey.style.background = '#2e7d32';
      setTimeout(function() { btnSaveKey.textContent = '保存'; btnSaveKey.style.background = ''; }, 1500);
    });
  });

  // ── Cache Management ──
  const cacheStats = document.getElementById('cache-stats');
  const btnClearCache = document.getElementById('btn-clear-cache');

  async function loadCacheStats() {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'CACHE_STATS' });
      const pct = res.maxSize ? Math.round(res.count / res.maxSize * 100) : 0;
      cacheStats.innerHTML = `已缓存 <strong>${res.count}</strong> 条分析结果（上限 ${res.maxSize} 条，${pct}%）`;
    } catch (e) {
      cacheStats.textContent = '无法获取缓存状态';
    }
  }

  btnClearCache.addEventListener('click', async () => {
    if (!confirm('确认清除所有缓存的分析结果？下次相同文本将重新调用 API。')) return;
    try {
      await chrome.runtime.sendMessage({ type: 'CACHE_CLEAR' });
      btnClearCache.textContent = '✓ 已清除';
      btnClearCache.disabled = true;
      setTimeout(() => { btnClearCache.textContent = '🗑️ 清除缓存'; btnClearCache.disabled = false; }, 1500);
      loadCacheStats();
    } catch (e) {
      alert('清除失败: ' + e.message);
    }
  });

  loadApiSettings();
  loadCacheStats();

  // ── Voice Tab ──
  const ttsRate = document.getElementById('tts-rate');
  const ttsRateVal = document.getElementById('tts-rate-value');
  const ttsPitch = document.getElementById('tts-pitch');
  const ttsPitchVal = document.getElementById('tts-pitch-value');
  const btnTestTts = document.getElementById('btn-test-tts');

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
    const theme = themeSelect.value;
    chrome.storage.local.set({ theme }, () => {
      // Broadcast to all tabs
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach(t => chrome.tabs.sendMessage(t.id, {
          type: 'THEME_CHANGED', theme
        }).catch(() => {}));
      });
    });
  });

});
