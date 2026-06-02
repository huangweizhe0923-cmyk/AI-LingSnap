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
