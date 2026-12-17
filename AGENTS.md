# AGENTS.md

## 项目概览

`tools.` — 纯前端（vanilla HTML/CSS/JS）本地工具集合，共 5 个工具 + 首页。**全部处理均在浏览器端完成，无任何服务端上传**。

| 页面 | 依赖库（CDN） | 功能 |
| --- | --- | --- |
| `/index.html` | lucide | 首页：hero + 工具卡片 + 交替特性区块 + CTA |
| `/image-compressor.html` | browser-image-compression | 按目标 KB 迭代压缩 JPG/PNG/WebP |
| `/password-generator.html` | Web Crypto API + blueimp-md5 | Password（长度/字符集/批量 5 条/强度条）/ UUID v4（格式与批量 10）/ Hash（SHA-256/512、SHA-1、MD5）三标签页 |
| `/csv-cleaner.html` | PapaParse | 去重、去空行/空列、trim、编码修复、分隔符转换，前 10 行预览 |
| `/pdf-tools.html` | pdf-lib | Merge / Split（页面区间）/ Rotate / Watermark 四个标签页 |
| `/qr-generator.html` | qr-code-styling | 4 套模板、PNG/SVG 导出、实时预览 |

## 构建与运行

- 静态站点，无构建步骤。`.coze` 已配置 `python3 -m http.server ${DEPLOY_RUN_PORT}`。
- 开发：`coze dev`（HMR 由静态服务器直接生效，改文件即刷新）。
- 校验：`coze validate` 或 `test_run`（pipeline 默认静态检查 + 探活）。

## 结构

```
styles/main.css    # 设计系统（Design Tokens + 全部组件样式，单文件）
scripts/main.js    # 共享壳：header/footer 注入、toast、formatBytes、saveBlob、related-tools 渲染
scripts/<tool>.js  # 每个工具页的独立逻辑（压缩/密钥/CSV/PDF/QR）
*.html             # 6 个静态页面（页面自带步骤 1→3 工作区 + 右侧 sidebar）
```

## 约定与规范

- **图标**：Lucide UMD（`https://unpkg.com/lucide@latest/dist/umd/lucide.min.js`），注入 `<i data-lucide="name">` 后必须调用 `window.tools.renderIcons()`。
- **公共壳**：每个页面 `<header id="site-header">` / `<footer id="site-footer">` 由 main.js 自动填充，勿手工写 header DOM。
- **related tools**：页面底部 `.related-grid[data-related="xxx"]` 由各工具脚本自动渲染（main.js 提供数据）。
- **下载**：统一用 `window.tools.saveBlob(blob, filename)`（objectURL + a[download]，非跨域场景）。
- **样式**：改 UI 前先读 `DESIGN.md`；只用其中 tokens（`var(--accent)` 等），不新增游离色值/渐变/玻璃拟态。
- **新增工具页**：照抄任一现有页结构（page-head → workspace(panel+side) → related），脚本挂到 `scripts/<tool>.js`，并在 `main.js` 的 `TOOLS` 列表中登记（header/footer/related 自动生效）。
- 移动端：单列、触控目标 ≥ 44px（`min-height` 已内置到 .btn/.chip/.seg-btn 等），新增交互组件需保持。

## 安全注意

- 零上传红线：不允许任何工具将文件内容发送到网络；所有解析/处理仅用 Canvas / 原生 API / CDN 库在本地完成。
- 库均为 jsdelivr 官方源；字体走 `fonts.googleapis.cn`（CN 域），勿改回 googleapis.com。