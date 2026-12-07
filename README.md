# CouponShare

基于 Next.js 15、React 19、TypeScript 和 Tailwind CSS 的优惠券网站，使用静态导出（SSG）生成页面。

## 环境要求

- Node.js 18.18 或更高版本（推荐使用 LTS 版本）
- npm

## 1. 安装依赖

项目包含 `package-lock.json`，推荐使用以下命令安装锁定版本的依赖：

```bash
npm ci
```

也可以执行：

```bash
npm install
```

## 2. 启动本地开发环境

```bash
npm run dev
```

启动后访问：<http://localhost:3000>

如需修改端口，例如使用 3001：

```bash
npm run dev -- -p 3001
```

开发服务器支持热更新，修改页面、组件或样式后会自动刷新。

## 3. 类型检查

```bash
npm run typecheck
```

该命令只执行 TypeScript 检查，不生成构建产物。

## 4. 生产构建（静态导出）

### 配置站点域名

`NEXT_PUBLIC_SITE_URL` 用于生成 canonical、Open Graph URL、JSON-LD、`sitemap.xml` 和 `robots.txt`。不配置时默认使用 `https://www.couponshare.com`。

PowerShell：

```powershell
$env:NEXT_PUBLIC_SITE_URL="https://www.example.com"
npm run build
```

macOS / Linux：

```bash
NEXT_PUBLIC_SITE_URL="https://www.example.com" npm run build
```

如果使用默认域名，直接执行：

```bash
npm run build
```

### 数据索引与构建

`npm run build` 会先执行 `scripts/build-catalog.mjs`，读取 `data/merchants/*.json` 并生成：

- `data/generated/catalog.json`：商户摘要、分类、精选优惠等构建期数据
- `public/data/stores.json`：供浏览器按需加载的商户列表
- `public/data/offers/*.json`：按首字母分片的优惠索引，供搜索/联想按需加载

这些文件属于构建产物，已在 `.gitignore` 中忽略。`scripts/build-next.mjs` 会为 Next.js 构建设置 4GB 堆内存，避免大量商户页面构建时内存不足。

### 构建产物

构建完成后，静态文件输出到 `out/` 目录，主要包括：

- `out/index.html`：首页
- `out/coupons/index.html`：全部商店页
- `out/coupons/<slug>/index.html`：各商户独立页面
- `out/search/index.html`：搜索页
- `out/saved/index.html`：收藏页
- `out/sitemap.xml`：站点地图
- `out/robots.txt`：爬虫规则

商户数据在构建时从 `data/merchants/<slug>.json` 读取；没有对应 JSON 文件或文件无效时，会使用 `lib/data.ts` 中的备用数据。爬虫更新 JSON 后，需要重新执行 `npm run build` 才能更新静态页面。

## 5. 本地预览构建产物

由于项目使用 `output: "export"`，不使用 `next start`。可以用任意静态文件服务器预览，例如：

```bash
npx serve out
```

首次执行时，`npx` 可能会提示安装 `serve`，确认即可。随后按终端输出的地址访问预览站点。

## 6. 部署

将 `out/` 目录完整部署到静态网站托管服务即可，无需运行 Node.js 服务。托管服务应支持目录默认文档（`index.html`）和带尾部斜杠的路径，例如 `/coupons/jeulia/`。

## 常用命令汇总

| 命令 | 用途 |
| --- | --- |
| `npm ci` | 按锁文件安装依赖 |
| `npm run dev` | 启动开发服务器 |
| `npm run typecheck` | 执行 TypeScript 类型检查 |
| `npm run build` | 构建并静态导出到 `out/` |
| `npx serve out` | 本地预览静态构建产物 |
