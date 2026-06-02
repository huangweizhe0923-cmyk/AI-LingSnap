# LingNote Integration Test Checklist

## Prerequisites
- [ ] Chrome extension loaded from `F:/chrome-lang-plugin/extension/` at `chrome://extensions/`
- [ ] Gemini API Key entered in Options page (or use mock)
- [ ] Cloudflare Worker deployed (for full functionality)

## Content Script
- [ ] Open any webpage → console shows `[LingNote] Content script ready`
- [ ] Open a Japanese webpage (e.g., nhk.or.jp)
- [ ] Select Japanese text → bubble appears with loading spinner
- [ ] After response → bubble shows translation and tokens
- [ ] Click 🔊 → TTS speaks the text
- [ ] Click ✕ → bubble dismisses
- [ ] Click ☀️/🌙 → theme toggles

## Sidebar
- [ ] Click 💾 "加入笔记" → sidebar appears with module card
- [ ] Click 📌 "展开" → sidebar appears
- [ ] Module card shows correct type (vocab=green, sentence=blue)
- [ ] Click ⬆/⬇ → card reorders
- [ ] Click ✕ on card → card deleted
- [ ] Type in note input → note updates
- [ ] Click ◀ → sidebar hides, page margin resets

## Popup
- [ ] Click extension icon → popup shows session list
- [ ] Session appears in list after saving a module
- [ ] Click session → opens source URL in new tab
- [ ] Click ＋ → creates new session
- [ ] Search filters sessions by title
- [ ] Language filter works (ja/ko/all)
- [ ] Click ⚙️ → opens options page

## Options
- [ ] Account tab: Google login works
- [ ] Account tab: API Key saves
- [ ] Voice tab: TTS rate/pitch sliders work
- [ ] Voice tab: Test pronunciation works
- [ ] Appearance tab: Theme select changes theme
- [ ] Member tab: Feature comparison table displays
- [ ] Member tab: Upgrade button redirects to checkout

## Export (Pro)
- [ ] Free user gets "Pro功能" error on export
- [ ] Pro user can download .md file
- [ ] Downloaded .md file has correct structure

## Edge Cases
- [ ] Selecting non-JP/KR text does nothing
- [ ] Empty selection does nothing
- [ ] Double-injection guard works (no duplicate listeners)
- [ ] Service worker survives browser restart
