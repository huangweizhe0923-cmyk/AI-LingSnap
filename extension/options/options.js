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

  try {
    const token = await chrome.identity.getAuthToken({ interactive: false });
    if (token && token.token) {
      authStatus.innerHTML = '<p>✅ 已登录</p>';
    }
  } catch (e) { /* Not logged in */ }

  // API Key
  const apiKeyInput = document.getElementById('api-key-input');
  const btnSaveKey = document.getElementById('btn-save-key');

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
      const checkout = await chrome.runtime.sendMessage({ type: 'CREATE_CHECKOUT' });
      if (checkout && checkout.url) {
        window.open(checkout.url, '_blank');
      }
    } catch (err) {
      alert('获取付费信息失败: ' + err.message);
    }
  });
});
