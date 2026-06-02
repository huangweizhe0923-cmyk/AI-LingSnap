# AI LingSnap — 发布指南

## 第一步：生成图标

1. 用浏览器打开 `tools/icon-generator.html`
2. 点击「一键下载全部图标」
3. 将下载的 3 个 PNG 放到 `extension/assets/icons/`：
   - `icon-16.png`
   - `icon-48.png`
   - `icon-128.png`

## 第二步：准备截图

Chrome 商店需要至少 1 张 1280×800 或 640×400 的截图。

建议截取实际使用场景：
- 选中日语/韩语/英语文本后弹出翻译气泡
- 侧边栏笔记列表
- 语法分析详情视图

（可以用 `icon-generator.html` 中的「商店展示图」作为临时占位）

## 第三步：注册开发者账号

1. 打开 [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. 支付一次性注册费 $5（约 35 元）
3. 填写开发者信息

## 第四步：提交扩展

1. 进入开发者控制台 → 「新增项」
2. 上传 `AI-LingSnap-v0.1.0.zip`
3. 填写商店信息：

### 名称
```
AI LingSnap
```

### 简短说明（132 字符）
```
浏览网页时划词翻译日/韩/英语，AI 语法分析，TTS 发音，标注重点，笔记管理，导出 Word/PDF/MD。
```

### 详细说明
复制 `docs/store-listing.md` 中「详细描述」部分

### 分类
教育

### 语言
中文（简体）

### 隐私政策
复制 `docs/privacy-policy.md` 内容

### 权限说明
| 权限 | 用途 |
|------|------|
| storage | 本地保存笔记和设置 |
| activeTab | 获取当前网页 URL |
| scripting | 注入侧边栏 |
| tts | 朗读文本 |
| downloads | 导出文件 |
| contextMenus | 右键菜单 |

## 第五步：等待审核

- 通常 1-3 个工作日
- 审核通过后自动上架
- 之后每次更新需重新提交审核
