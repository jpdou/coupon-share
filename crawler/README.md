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

默认读取 `seeds.txt` 中的商户 slug，输出到 `../data/merchants/`。

指定商户（slug 或完整 URL 均可，逗号分隔）：

```bash
go run . -merchants jeulia,jared
go run . -merchants https://www.groupon.com/coupons/jeulia
```

## 启动参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `-merchants` | 空（读取 `seeds.txt`） | 逗号分隔的商户 slug 或 Groupon 优惠页 URL |
| `-out` | `../data/merchants`（在 crawler 目录运行时） | 输出目录，每个商户写一个 `<slug>.json` |
| `-live-only` | `false` | 只接受实时页面；实时抓取失败时直接报错，不回退 Wayback |
| `-timeout` | `45s` | 单个页面（浏览器或 HTTP 请求）的超时时间 |
| `-delay` | `1.5s` | 商户之间的停顿，避免连续请求触发风控 |
| `-headless` | `false` | 无头模式运行 Chrome。默认有头更稳定，无头更容易被 Cloudflare 拦截 |
| `-chrome` | 空 | 指定 Chrome/Edge 可执行文件路径；未指定时读 `CHROME_PATH` 或自动探测系统安装位置 |
| `-no-browser` | `false` | 不启动浏览器，退回 Go 原生 HTTP 请求（几乎必然被 403 拦截，仅用于调试解析逻辑） |

商户启动时会自动探测 Chrome：`-chrome` → `CHROME_PATH` → Windows 的 Chrome/Edge 安装目录 → macOS/Linux 常见路径。探测失败时自动降级为 HTTP 抓取。

## 抓取流程

1. **启动浏览器**：`chromedp` 驱动本机真实 Chrome，使用独立的临时 profile（`%TEMP%\coupon-crawler-chrome-profile`），刻意不使用 chromedp 默认参数（`--enable-automation`、`--disable-gpu` 等会暴露自动化特征），并注入 `navigator.webdriver = undefined`。这样 TLS 指纹与请求头都和普通 Chrome 一致，才能通过 Groupon 前置的 Cloudflare 风控。
2. **打开页面**：新开标签页访问 `https://www.groupon.com/coupons/<slug>`，等待 `body` 就绪。
3. **等待渲染完成**：轮询页面状态，直到同时满足以下条件：
   - 不再是 `Just a moment...` / `Access Restricted` 拦截页；
   - 出现 `astro-island[component-url*="CouponActionButton"]`（优惠数据）；
   - 出现商户侧栏链接 `a[href*="/coupons/redirect/merchant/"]`。

   条件满足后再等待 1.5s 让侧栏（about / website / rating）完成 hydration；若页面未被拦截但 10s 内没等到优惠，或总等待超过 25s，则带着当前 HTML 继续走解析。
4. **解析 HTML**：见下一节。判断实时页面是否可用：没有被拦截，且包含优惠数据标记。
5. **Wayback 兜底**：实时抓取失败（被拦截、无优惠数据、请求异常）时，查询 Wayback CDX 找出最新快照，抓取 `https://web.archive.org/web/<timestamp>id_/<url>` 再解析；此时输出日志中的来源为 `archive <timestamp>`。
6. **写文件**：以缩进 2 空格的 JSON 输出，先写 `<slug>.json.tmp` 再原子重命名，避免前端读到半截文件。

## 解析逻辑

- **Astro islands（实时页面主路径）**：Groupon 当前的优惠页由 Astro 渲染，每个优惠对应两个 island：
  - `CouponActionButton`：offer id、类型、terms、是否需要 code；
  - `CouponTileFooter`：标题、过期时间、使用量等信号。

  两者按 `offerPosition` 合并，按 offer id 去重，再用 `props` 中的 `MerchantSlug` 丢弃插入的跨品牌广告。
- **商户元信息**：从商户侧栏链接的 `aria-label` 提取商户名与官网域名，从侧栏 `aside` 的段落提取 `about`；`rating` / `reviews` 优先取页面标注，缺失时从 `(461 reviews)` 之类文本兜底；分类由面包屑映射到前端使用的枚举（Jewelry / Fashion / Beauty / …）。
- **字段派生**：
  - `id`：`<slug>-<offerId>`；
  - `badge` / `badgeSub`：从“20% Off”“$15 Off”“Free Shipping”等标题或 callout 提取；
  - `expires`：解析 ISO 时间或 `M/D/YYYY` 等格式，统一为 `YYYY-MM-DD`；
  - `shipping` / `returns` / `founded`：优先从以 “Free Shipping” 开头的优惠标题和页面/FAQ 文本中提取，`returns` 形如 `30-day returns`；
  - `logo`：按 slug 稳定生成首字母与渐变色；
  - `title` / `description` / `terms`：清洗多余空白、去掉句尾追踪编号。
- **旧结构兜底**：Astro 解析不到优惠时，回退到旧版 `coupon-offer-tile` / 内嵌 coupons 的解析逻辑，用于兼容 Wayback 快照。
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
  "logo": { "text": "JJ", "bg": "linear-gradient(135deg,#b91c1c,#ef4444)" },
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
- 实时抓取被拦截时日志会打印页面 `title` / `h1` 便于排查；加上 `-live-only` 可以避免在不知情的情况下写入归档数据。
