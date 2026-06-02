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
