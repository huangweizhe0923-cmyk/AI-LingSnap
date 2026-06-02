# Chrome 语言学习插件 — 设计规格文档

> **项目代号**: LingNote  
> **日期**: 2026-06-02  
> **状态**: 设计完成，待审核

---

## 1. 产品概述

### 1.1 一句话描述
在浏览日语/韩语网页时，划词即可翻译、听发音、分析语法，所有查询自动汇整为结构化学习笔记，支持导出到 Obsidian。

### 1.2 目标用户
日语/韩语学习者，通过阅读真实网页内容积累词汇和语法知识。

### 1.3 核心竞争力
- 一个 API（Gemini）同时处理翻译 + 语法分析，减少调用次数
- 会话制笔记：不是零散的单词卡，而是一篇完整的阅读笔记
- Freemium 模型：基础功能免费，深度分析付费

---

## 2. 功能规格

### 2.1 划词翻译与气泡（免费）

**触发**: 用户在网页上选中日语或韩语文本

**浮动气泡内容**（轻量模式）:
- 原文显示 + 发音按钮🔊
- 翻译结果（目标语言：中文）
- 基础词性标注（名詞・動詞・助詞等）
- 两个操作按钮：「💾 加入笔记」「📌 展开」

**展开面板内容**（点击📌后）:
- 完整翻译
- 语法分析表（原形・词性・读音）
- 语法点讲解（仅 Pro 用户可见完整内容）
- 操作按钮：「💾 保存笔记」「📋 复制」「🔊 发音」
- 面板角落：主题切换 ☀️/🌙、固定📌、关闭✕

### 2.2 侧边栏实时笔记编辑器（免费）

**激活**: 点击气泡中的📌，或从 Popup 打开

**内容**:
- 当前会话标题 + 模块计数 + 更新时间
- 模块卡片列表（可滚动）:
  - **词汇模块**（绿色左边框）: 原文 + 翻译 + 读音 + 词性
  - **句子模块**（蓝色左边框）: 原文 + 翻译 + 语法分析 + 语法点
  - Pro 锁定模块（黄色左边框 + 🔒 标识）
- 每张卡片操作：🔊发音 / ⬆上移 / ⬇下移 / ✕删除
- 底部备注输入框
- 底部操作：清空选中 / 导出MD（Pro）

### 2.3 TTS 发音（免费）

- 使用 `chrome.tts.speak()` API
- 自动检测语言（日语 `lang='ja'` / 韩语 `lang='ko'`）
- 设置中可调节语速（0.5x ~ 2.0x）和音调

### 2.4 笔记系统（免费 — MD导出为Pro）

**会话制模型**:
- 每次浏览创建/继续一个「学习会话」
- 一个会话 = 一篇完整笔记
- 会话可手动命名，默认以来源网页标题命名

**Popup 笔记管理**:
- 会话列表（显示标题、语言、模块数、来源、时间）
- 进行中的会话有绿色标记点
- 支持：新建会话、删除会话、进入会话详情
- 点击会话 → 展示完整笔记预览

**导出**（Pro）:
- 生成 Markdown 文件并下载
- 支持 Obsidian URI Protocol 直接追加到指定 Vault

### 2.5 主题切换（免费）

- 默认跟随系统（`prefers-color-scheme`）
- 手动设置优先级高于系统偏好
- 暗色主题：深色背景 + Catppuccin Mocha 色系
- 亮色主题：白色背景 + Material Design 浅色系
- 设置在 Options 页面「外观」Tab

### 2.6 付费功能（Freemium）

| 功能 | 免费版 | Pro (¥19/月) |
|------|:---:|:---:|
| 划词翻译 | ✅ | ✅ |
| 基础词性标注 + 读音 | ✅ | ✅ |
| TTS 发音 | ✅ | ✅ |
| 笔记会话管理 | ✅ | ✅ |
| 暗色/亮色主题 | ✅ | ✅ |
| 深度语法分析 | ❌ | ✅ |
| 语法点详解（JLPT等级） | ❌ | ✅ |
| 句子成分结构树 | ❌ | ✅ |
| 相似语法对比辨析 | ❌ | ✅ |
| Markdown 导出 | ❌ | ✅ |
| API 请求配额 | 基础 | 2倍 |

---

## 3. 技术架构

### 3.1 整体架构图

```
┌─────────────────────────────────────────────────────┐
│                    Chrome 浏览器                      │
│  ┌──────────────┐ ┌──────────────┐ ┌─────────────┐ │
│  │Content Script│ │Service Worker│ │Popup/Options│ │
│  │ 划词检测     │ │ API调用      │ │ 笔记管理    │ │
│  │ 气泡UI      │ │ Chrome TTS   │ │ 设置页面    │ │
│  │ 侧边栏      │ │ 存储管理     │ │ 会员中心    │ │
│  │ 主题切换    │ │ 消息中转     │ │             │ │
│  └──────┬───────┘ └──────┬───────┘ └─────────────┘ │
│         │                │                          │
│         └──── Chrome Message Passing ───┘           │
│                      │                              │
│              Chrome Identity API                    │
│              (Google 账号登录)                       │
└──────────────────────┼──────────────────────────────┘
                       │ HTTPS
┌──────────────────────┼──────────────────────────────┐
│              Cloudflare Workers                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │/analyze  │  │/user     │  │/payment          │  │
│  │翻译+语法 │  │验证+状态 │  │Stripe Checkout    │  │
│  └────┬─────┘  └────┬─────┘  └────────┬─────────┘  │
│       │              │                │              │
│  ┌────┴──────┐  ┌───┴────────┐  ┌───┴───────────┐  │
│  │Gemini API │  │Cloudflare KV│  │Stripe API     │  │
│  │(免费层)   │  │用户状态/计数│  │               │  │
│  └───────────┘  └────────────┘  └───────────────┘  │
└─────────────────────────────────────────────────────┘
```

### 3.2 Chrome Extension 组件

#### Content Script
- 注入到所有网页
- 监听 `mouseup` 事件，检测选中文本语言（日/韩）
- 渲染气泡 UI（Shadow DOM 隔离样式）
- 渲染侧边栏面板
- 通过 `chrome.runtime.sendMessage` 与 Service Worker 通信

#### Service Worker (Background)
- 代理 Gemini API 请求（通过 Cloudflare Worker）
- 调用 `chrome.tts` API 发音
- 管理 Chrome Storage（`chrome.storage.local`）
- 处理笔记的 CRUD 操作
- Google 登录 token 管理
- 付费状态缓存

#### Popup Page
- 显示会话笔记列表
- 搜索、过滤（语言）、删除
- 打开/继续学习会话
- 导出按钮（Pro）

#### Options Page
- 四个 Tab：账号、语音、外观、会员
- Gemini API Key 配置
- TTS 参数调节
- 主题设置
- 会员状态展示 + 升级入口

### 3.3 Cloudflare Workers 端点

#### `POST /api/analyze`
```
请求: { text, lang, userId, isPro, analysisDepth }
处理:
  - 校验 Google ID Token
  - 检查付费状态 (KV)
  - 根据 isPro 选择 prompt 模板
  - 调用 Gemini API
  - 记录使用量 (KV)
返回: { translation, tokens, grammar, grammarPoints }
```

#### `GET /api/user/:userId`
```
返回: { isPro, expiresAt, dailyUsage, quotaLimit }
```

#### `POST /api/payment/create-checkout`
```
请求: { userId, email }
处理: 创建 Stripe Checkout Session
返回: { checkoutUrl }
```

#### `POST /api/payment/webhook`
```
处理: Stripe webhook 事件
  - checkout.session.completed → 更新 KV 中的 isPro 状态
  - customer.subscription.deleted → 取消 Pro
```

### 3.4 数据存储

| 数据 | 存储位置 | 说明 |
|------|---------|------|
| 笔记会话 + 模块 | `chrome.storage.local` | 本地，离线可用 |
| 用户设置 | `chrome.storage.sync` | 跨设备同步 |
| 主题偏好 | `chrome.storage.local` | 快速读取 |
| 用户付费状态 | Cloudflare KV | 服务端权威 |
| 每日 API 计数 | Cloudflare KV | 限流控制 |
| Google refresh token | Chrome Identity | 由浏览器管理 |

### 3.5 安全设计

- Gemini API Key 仅存在 Workers 环境变量中，永远不会暴露到客户端
- 所有 `/api/*` 请求需携带 Google ID Token，Worker 端校验
- Stripe webhook 签名校验
- 免费用户每日请求限额在服务端执行（防客户端篡改）

---

## 4. 数据流

### 4.1 划词 → 翻译 → 保存笔记

```
1. 用户选中文本
   → Content Script 捕获 selectedText + context

2. 气泡显示（加载动画）
   → Content Script 发送 {type:'ANALYZE', text, lang} 到 Service Worker

3. Service Worker 获取 Google ID Token
   → 调用 POST /api/analyze {text, lang, userId, isPro}

4. Worker 调用 Gemini API（选择免费/Pro prompt 模板）
   → 返回 {translation, tokens, grammar, grammarPoints}

5. Service Worker 将结果返回 Content Script
   → 气泡/面板更新显示

6. 用户点击「💾 加入笔记」
   → Content Script 发送 {type:'SAVE_NOTE', entry} 到 Service Worker

7. Service Worker 将 entry 追加到当前会话
   → chrome.storage.local.set({currentSession: [...]})

8. 侧边栏实时更新
   → Service Worker 发送 {type:'NOTE_UPDATED'} → Content Script 刷新侧边栏
```

### 4.2 导出 Markdown

```
1. 用户在 Popup 或侧边栏点击「📥 导出MD」
   → 检查 isPro 状态

2. Service Worker 读取当前会话所有模块
   → 按模块顺序生成 Markdown 字符串

3. Markdown 模板:
   # 笔记标题
   日期 | 来源URL
   ## 词汇
   ### 単語
   - 翻译: xxx
   - 语法: ...
   ## 句子
   ### 原文
   ...
   ## 备注
   ...

4. 两种导出方式:
   a) chrome.downloads.download() — 下载 .md 文件
   b) obsidian://new?vault=VaultName&file=... — 直接写入 Obsidian
```

---

## 5. UI 组件树

```
Chrome Extension
├── Content Script（注入每个网页）
│   ├── FloatingBubble（浮动气泡）
│   │   ├── CompactView（轻量模式）
│   │   └── ExpandedView（展开面板）
│   └── Sidebar（侧边栏编辑器）
│       ├── SessionHeader（标题 + 统计）
│       ├── ModuleCard[]（模块卡片列表）
│       │   ├── VocabCard（词汇卡片 - 绿色边框）
│       │   └── SentenceCard（句子卡片 - 蓝色边框）
│       ├── NoteInput（备注输入框）
│       └── ActionBar（清空/导出按钮）
│
├── Service Worker（后台）
│
├── Popup Page
│   ├── SessionList（会话列表）
│   └── SessionDetail（会话详情/笔记预览）
│
└── Options Page
    ├── AccountTab（Google登录 + API Key + 用量）
    ├── VoiceTab（TTS 参数调节）
    ├── AppearanceTab（主题设置）
    └── MemberTab（会员对比 + 升级按钮）
```

---

## 6. 非功能需求

### 6.1 性能
- 气泡出现延迟 < 200ms（从选中文本到气泡显示）
- API 响应时间依赖于 Gemini API（通常 1-2 秒）
- 侧边栏模块列表支持虚拟滚动（50+ 模块时不卡）

### 6.2 兼容性
- Chrome 浏览器 ≥ 110（支持 Manifest V3）
- 日语网页检测准确率 ≥ 95%
- 韩语网页检测准确率 ≥ 95%

### 6.3 离线支持
- 已保存的笔记、设置、主题可离线查看
- TTS 发音离线可用（系统自带语音包）
- 翻译和语法分析需要网络（Gemini API）

---

## 7. 项目结构（预期）

```
chrome-lang-plugin/
├── extension/
│   ├── manifest.json
│   ├── content/
│   │   ├── content.js          # Content Script 入口
│   │   ├── bubble.js           # 浮动气泡组件
│   │   └── sidebar.js          # 侧边栏组件
│   ├── background/
│   │   └── service-worker.js   # Service Worker
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.js
│   │   └── popup.css
│   ├── options/
│   │   ├── options.html
│   │   ├── options.js
│   │   └── options.css
│   ├── lib/
│   │   ├── storage.js          # Chrome Storage 封装
│   │   ├── api.js              # Worker API 调用
│   │   ├── tts.js              # Chrome TTS 封装
│   │   ├── note-engine.js      # 笔记引擎（会话/模块 CRUD）
│   │   ├── md-exporter.js      # Markdown 生成器
│   │   └── theme.js            # 主题管理
│   └── assets/
│       └── icons/
├── worker/
│   ├── wrangler.toml
│   ├── src/
│   │   ├── index.ts            # Worker 路由入口
│   │   ├── analyze.ts          # Gemini API 调用逻辑
│   │   ├── auth.ts             # Google Token 校验
│   │   ├── payment.ts          # Stripe 集成
│   │   └── prompts.ts          # Gemini prompt 模板（免费/Pro）
│   └── kv/
└── docs/
    └── superpowers/
        └── specs/
            └── 2026-06-02-chrome-lang-plugin-design.md
```

---

## 8. Gemini Prompt 模板（预期）

### 免费版（基础分析）
```
Analyze the following {japanese|korean} text:
"{text}"

Return JSON:
{
  "translation": "Chinese translation",
  "tokens": [{"text": "原形", "pos": "词性", "reading": "读音"}],
  "isGrammar": false
}
```

### Pro 版（深度分析）
```
Analyze the following {japanese|korean} text in depth:
"{text}"

Return JSON:
{
  "translation": "Chinese translation",
  "tokens": [{"text": "原形", "pos": "词性", "reading": "读音"}],
  "structure": {"subject": "", "predicate": "", "modifiers": []},
  "grammarPoints": [
    {"pattern": "〜に行く", "level": "N3", "explanation": "表示目的地", "comparison": "〜へ行く(更书面)", "example": "例句"}
  ]
}
```

---

## 9. 未决策项（后续讨论）

- 笔记标签/分类系统
- 批量导出其他格式（Anki CSV）
- 学习统计（每日查询数、词汇量增长曲线）
- 快捷键支持（如 Alt+T 翻译选中文本）
- 多语言目标语言支持（目前仅中文）
- 网页文本语言自动检测逻辑的准确度

---

## 10. 变更记录

| 日期 | 变更 | 版本 |
|------|------|------|
| 2026-06-02 | 初始设计文档 | v0.1 |
