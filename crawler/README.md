# Groupon 优惠券爬虫

抓取 `https://www.groupon.com/coupons/<slug>` 的商户信息与优惠券列表，每个商户输出一个 JSON 文件：

```
data/merchants/<slug>.json
```

字段结构对齐前端 `lib/data.ts` 中的 `Store` / `Offer`，前端直接读取即可，无需额外转换。

## 环境要求

- Go 1.27
- 本机安装 Chrome（或 Edge），默认以**有头模式**启动真实浏览器
- 可正常访问 groupon.com

## 快速开始

```bash
cd crawler
go run .
```

默认消费 `brands.txt` 队列，输出到 `../data/merchants/`，并在 `../data/crawl-progress.json` 记录进度。

首次使用或需要刷新队列时，先从保存的 all-brands 页面生成队列：

```bash
go run . -discover-html groupon.all-brands.html
```

分批抓取（每次抓 10 个，已完成的自动跳过）：

```bash
go run . -limit 10
# 再次执行同一命令接着抓下一批
go run . -limit 10
```

指定商户（slug 或完整 URL 均可，英文逗号分隔，`-brand` 优先于队列）：

```bash
go run . -brand jeulia,jared
go run . -brand https://www.groupon.com/coupons/jeulia
```

## 启动参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `-brand` | 空 | 本次抓取的单个或多个商户，英文逗号分隔；支持 slug 或优惠页 URL。设置后不再读取队列 |
| `-queue` | `brands.txt`（在 crawler 目录运行时） | 商户队列文件，每行一个 slug，`#` 开头的行会被忽略 |
| `-limit` | `0` | 本次最多抓取多少个待抓商户；`0` 表示抓完所有待抓商户 |
| `-progress` | `crawl-progress.json`（输出目录的上一级） | 断点续抓的进度文件 |
| `-force` | `false` | 忽略进度和已存在的输出文件，强制重新抓取 |
| `-out` | `../data/merchants`（在 crawler 目录运行时） | 输出目录，每个商户写一个 `<slug>.json` |
| `-logo-dir` | `../public/logos`（在 crawler 目录运行时） | 真实商户 logo 的下载目录；JSON 中记录为 `/logos/<slug>.<ext>` |
| `-timeout` | `45s` | 单个页面（浏览器或 HTTP 请求）的超时时间 |
| `-delay` | `1.5s` | 两次实际抓取之间的间隔，用于限速 |
| `-headless` | `false` | 无头模式运行 Chrome。默认有头更稳定，无头更容易被 Cloudflare 拦截 |
| `-chrome` | 空 | 指定 Chrome/Edge 可执行文件路径；未指定时读 `CHROME_PATH` 或自动探测系统安装位置 |
| `-no-browser` | `false` | 不启动浏览器，退回 Go 原生 HTTP 请求（Groupon 通常返回 403，会直接中断运行） |
| `-discover-html` | 空 | 解析保存下来的 Groupon all-brands HTML，写入队列后退出，不抓取商户 |

商户启动时会自动探测 Chrome：`-chrome` → `CHROME_PATH` → Windows 的 Chrome/Edge 安装目录 → macOS/Linux 常见路径。探测失败时自动降级为 HTTP 抓取。

## 商户发现、队列与断点续抓

- **队列来源**：`brands.txt` 由 `-discover-html` 从保存的 `https://www.groupon.com/coupons/all-brands` 页面解析生成，只保留单段路径 `/coupons/<slug>`，自动去重、排序，并排除 `all-brands`、`categories`、`seasonal` 等导航页。原 `seeds.txt` 已移除；临时指定商户请用 `-brand`。
- **分批抓取**：`-limit N` 只抓取当前待抓队列中的前 N 个商户。已经完成或知道没有优惠的商户不会重复抓取，因此重复执行同一条命令即可逐批推进。
- **进度记录**：默认写入 `../data/crawl-progress.json`，每个商户抓取完成后立即原子落盘。记录三种状态：
  - `done`：已成功输出 JSON；
  - `empty`：页面可访问但没有优惠（不是商户页或暂无活动），后续跳过；
  - `failed`：抓取失败，下次运行会自动重试。

  此外，即使进度文件丢失，只要 `data/merchants/<slug>.json` 已存在，也会跳过该商户。
- **限速**：`-delay` 只作用于真正发起的抓取请求，跳过已完成的商户不会等待。
- **强制刷新**：需要更新已有商户数据时加 `-force`，会忽略进度与已有 JSON 重新抓取。
- 每次运行结束会打印 `done / empty / failed / skipped / pending` 汇总；有失败商户时进程以非零状态退出。

## 抓取流程

1. **启动浏览器**：`chromedp` 驱动本机真实 Chrome，使用独立的临时 profile（`%TEMP%\coupon-crawler-chrome-profile`），刻意不使用 chromedp 默认参数（`--enable-automation`、`--disable-gpu` 等会暴露自动化特征），并注入 `navigator.webdriver = undefined`。这样 TLS 指纹与请求头都和普通 Chrome 一致，才能通过 Groupon 前置的 Cloudflare 风控。
2. **打开页面**：新开标签页访问 `https://www.groupon.com/coupons/<slug>`，等待 `body` 就绪。
3. **等待渲染完成**：轮询页面状态，直到同时满足以下条件：
   - 不再是 `Just a moment...` / `Access Restricted` 拦截页；
   - 出现 `astro-island[component-url*="CouponActionButton"]`（优惠数据）；
   - 出现商户侧栏链接 `a[href*="/coupons/redirect/merchant/"]`。

   条件满足后再等待 1.5s 让侧栏（about / website / rating）完成 hydration；若页面未被拦截但 10s 内没等到优惠，或总等待超过 25s，则带着当前 HTML 继续走解析。
4. **解析 HTML**：见下一节。只使用实时页面，不做任何归档回退。
5. **拦截即中断**：页面出现 `Access Restricted`、`Error 403`、`Just a moment` 等 Cloudflare 标记，或 HTTP 返回 403 时，立即终止本次运行，日志会输出当前商户和拦截原因；已完成的进度和 JSON 输出保持不变。
6. **写文件**：以缩进 2 空格的 JSON 输出，先写 `<slug>.json.tmp` 再原子重命名，避免前端读到半截文件。

## 解析逻辑

- **Astro islands（实时页面主路径）**：Groupon 当前的优惠页由 Astro 渲染，每个优惠对应两个 island：
  - `CouponActionButton`：offer id、类型、terms、是否需要 code；
  - `CouponTileFooter`：标题、过期时间、使用量等信号。

  两者按 `offerPosition` 合并，按 offer id 去重，再用 `props` 中的 `MerchantSlug` 丢弃插入的跨品牌广告。
- **商户元信息**：从商户侧栏链接的 `aria-label` 提取商户名与官网域名，从侧栏 `aside` 的段落提取 `about`；`rating` / `reviews` 优先取页面标注，缺失时从 `(461 reviews)` 之类文本兜底；`category` 优先取面包屑里的 `/coupons/categories/` 分类，没有分类面包屑时不再把商户名当分类，改为按商户名关键词映射（如 vpn/software → Electronics），最后兜底 `Other`。
- **字段派生**：
  - `id`：`<slug>-<offerId>`；
  - `badge` / `badgeSub`：从“20% Off”“$15 Off”“Free Shipping”等标题或 callout 提取；
  - `expires`：解析 ISO 时间或 `M/D/YYYY` 等格式，统一为 `YYYY-MM-DD`；
  - `shipping` / `returns` / `founded`：优先从以 “Free Shipping” 开头的优惠标题和页面/FAQ 文本中提取，`returns` 形如 `30-day returns`；
  - `logo`：从商户页解析真实 logo 图片并下载到 `public/logos/<slug>.<ext>`，写入 `logo.imageUrl` / `logo.alt`；原有 `logo.text` / `logo.bg` 保留作为下载失败或无 logo 时的兜底；
  - `title` / `description` / `terms`：清洗多余空白、去掉句尾追踪编号。
- **旧结构兜底（仅解析层面）**：Astro 解析不到优惠时，回退到旧版 `coupon-offer-tile` / 内嵌 coupons 的解析逻辑，用于兼容旧版页面结构；这不涉及网络回退，也不会掩盖 Cloudflare 拦截。
- **优惠码策略**：Groupon 的 code 由浏览器内的 redemption API 动态返回，调用一次就会产生一条真实 redemption 记录。因此爬虫默认**不批量取码**：需要 code 的优惠输出 `type: "deal"`，描述提示用户到 Groupon 页面揭示。

## 输出示例

```json
{
  "slug": "jeulia",
  "name": "Jeulia Jewelry",
  "category": "Jewelry",
  "tagline": "...",
  "rating": 4.5,
  "reviews": 461,
  "about": "...",
  "website": "jeulia.com",
  "websiteUrl": "https://www.jeulia.com",
  "founded": 0,
  "shipping": "Free shipping on orders over $119",
  "returns": "30-day returns",
  "logo": {
    "text": "JJ",
    "bg": "linear-gradient(135deg,#b91c1c,#ef4444)",
    "imageUrl": "/logos/jeulia.webp",
    "alt": "Jeulia Jewelry logo"
  },
  "offers": [
    {
      "id": "jeulia-8897266",
      "type": "deal",
      "badge": "20%",
      "badgeSub": "OFF",
      "title": "20% Off Storewide at Jeulia",
      "description": "This offer requires a code. Open it on Groupon to reveal the code for Jeulia Jewelry.",
      "expires": "2027-01-02",
      "verified": false,
      "uses": 1,
      "terms": "...",
      "featured": true
    }
  ]
}
```

## 注意事项

- 首次运行可能需要在弹出的 Chrome 窗口中等待 Cloudflare 验证通过；有头模式成功率明显高于 `-headless`。
- Chrome profile 保存在系统临时目录，删除该目录等价于重置浏览器状态，Cloudflare 可能需要重新验证。
- 抓取结果是某一时刻的快照，优惠的可用性、过期时间以 Groupon 页面为准。
- 遇到 Cloudflare 拦截或 HTTP 403 时程序会立即停止，不会回退到 Wayback 或其他缓存；已完成的商户进度和输出文件会保留，处理完拦截后重新执行同一命令即可从断点继续。
