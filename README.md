# AI LingSnap

> 网页阅读 · AI 语言学习助手 — Chrome/Edge 浏览器扩展

## 功能特性

- 🔍 **划词翻译** — 选中即翻，日/韩/英 → 简体中文
- 🧠 **语法分析** — AI 深度解析词汇、语法、句子结构
- 🔊 **TTS 发音** — 原生语音朗读
- 📔 **智能笔记** — 一键保存，分类管理
- 🏷️ **荧光标注** — 6 色标记，重点一目了然
- 📥 **多格式导出** — Word · PDF · Markdown · TXT
- ⚡ **本地缓存** — 重复文本秒出，离线可用
- 🔌 **多 API 支持** — DeepSeek · 硅基流动 · Groq · OpenAI · 自定义

## 项目结构

```
extension/
├── manifest.json              # 扩展配置 (Manifest V3)
├── background/
│   └── service-worker.js      # 后台服务
├── content/
│   ├── content.js             # 内容脚本入口
│   ├── bubble.js              # 划词翻译气泡
│   └── sidebar.js             # 侧边栏面板
├── lib/
│   ├── ai-manager.js          # AI 分析引擎（多提供商）
│   ├── exporter.js            # 多格式导出
│   ├── lang-detect.js         # 语言检测
│   ├── note-engine.js         # 笔记管理
│   ├── storage.js             # Chrome 存储封装
│   └── tts.js                 # 语音朗读
├── options/
│   ├── options.html           # 设置页面
│   ├── options.js
│   └── options.css
├── popup/                     # 备用弹窗
└── assets/
    └── icons/                 # 扩展图标
docs/
├── store-listing.md           # 商店发布文案
├── privacy-policy.md          # 隐私政策
├── privacy-policy.html        # 隐私政策（GitHub Pages）
└── PUBLISHING.md              # 发布指南
tools/
├── icon-generator.html        # 图标生成器
└── promo-generator.html       # 宣传图生成器
```

## 安装使用

### 开发者模式加载

1. 克隆仓库或下载源码
2. 打开 Chrome，进入 `chrome://extensions/`
3. 开启「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择 `extension/` 目录

### 配置 API

1. 安装后点击扩展图标 → 设置（⚙️）
2. 在「API 配置」中选择提供商并填入 API Key
3. 推荐注册 [DeepSeek](https://platform.deepseek.com/api_keys)（免费 500 万 tokens）

## 技术栈

- Chrome Extension Manifest V3
- Shadow DOM（样式隔离）
- chrome.storage.local（本地数据）
- chrome.tts（语音朗读）
- OpenAI 兼容 API 格式

## License

MIT

---

Built by **THATGUY**
