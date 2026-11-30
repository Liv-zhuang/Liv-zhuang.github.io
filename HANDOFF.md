# 项目交接文档 — Liv Zhuang 个人主页

> 给接手的 AI/开发者：读完本文件你就能无损接手本项目。**改完必须构建验证再上线**，用户风格是"直接动手 + 结果要确认"。

---

## 1. 项目概览

| 项 | 值 |
|---|---|
| 线上地址 | https://liv-zhuang.github.io/ |
| 仓库 | https://github.com/Liv-zhuang/Liv-zhuang.github.io |
| 本地路径（Windows） | `C:\Users\Lenovo\Documents\Default Project\Liv-zhuang.github.io` |
| 用途 | 猎头 Liv Zhuang 的个人主页（大模型 / 具身智能方向） |
| 语言 | 中文为主 + 英文切换（i18next） |

### 技术栈
- Vite 5 + React 18（**JS，非 TS**）
- Chakra UI 2.8（主题在 `src/theme.js`，样式口味参考 siriyep.github.io：Nord 色板 + 终端风 + 明暗双主题）
- i18next / react-i18next
- framer-motion、react-icons
- 字体：`@fontsource-variable/inter`、`@fontsource-variable/jetbrains-mono`、`@fontsource/noto-sans-sc`

### 分支模型（重要）
- `main` = 源码
- `gh-pages` = **构建产物**，也是仓库**默认分支**（GitHub Pages 从它发布）
- 因此仓库首页显示的 README 来自 `gh-pages` 根目录 → 构建时会把根目录 `README.md` 复制进 `dist/`（见 `deploy.yml`）

---

## 2. 文件结构

```
├── .github/workflows/deploy.yml   # push main → npm ci → build → cp README.md dist/ → 部署 gh-pages
├── index.html                     # ★SEO 元数据、OG、JSON-LD(Person)、noscript 文案
├── README.md                      # 极简版：主页链接 + 微信 + 二维码图（会被带进站点）
├── analytics/
│   ├── worker.js                  # Cloudflare Worker 源码（访问统计后端）
│   └── stats-panel.html           # 私密统计面板（本地双击打开；桌面也有一份）
├── public/                        # 静态资源，原样发布到站点根目录
│   ├── avatar.jpg                 # 头像（已压缩 47KB，600px 宽）
│   ├── favicon.svg / icons.svg
│   ├── wechat-qrcode.png          # 微信二维码（导航栏 & 头像下的弹窗用）
│   ├── robots.txt / sitemap.xml   # SEO
│   ├── googleff592dbb612746c2.html# Google Search Console 验证文件（勿删）
│   ├── logos/{reolink.png, sf.ico, sgu.png}
│   └── cv/README.txt              # 简历目录；用户需上传 resume.pdf（按钮已指向 /cv/resume.pdf）
└── src/
    ├── main.jsx                   # 入口：字体、index.css、i18n、analytics
    ├── App.jsx                    # Navbar / Hero / Skills / Track / Contact / Footer
    ├── theme.js                   # Chakra 主题（Nord 色板 + 语义 token + 组件样式）
    ├── index.css                  # CSS 变量（明暗）+ 平滑滚动 + scroll-margin
    ├── analytics.js               # 埋点：sendBeacon POST 到统计 Worker
    ├── i18n.js                    # ★★全部文案（zh/en 两段，改内容只改这里）
    └── components/
        ├── Navbar.jsx             # 吸顶毛玻璃；左渐变 logo，右 nav + 社交 + WeChat + EN + 明暗
        ├── Hero.jsx               # 终端风主打区：问候/名字/经历教育两栏/风格引文/复制胶囊/头像卡
        ├── Skills.jsx             # 专注领域（大模型/具身智能卡片 + 企业 chips）
        ├── Track.jsx              # 成功案例（当前全部 hidden → 整节 + 导航自动隐藏）
        ├── Contact.jsx            # 联系方式行卡片（邮箱/微信/GitHub/LinkedIn，前两个点击复制）
        ├── Footer.jsx             # © + 不蒜子访问量/访客数
        ├── SectionHeading.jsx     # "$ 标题 ——渐变线" 版式
        ├── SocialButton.jsx       # 圆形图标按钮
        └── WechatQRButton.jsx     # ★共享：hover 弹微信二维码（Hero 头像下 + Navbar 各一处）
```

---

## 3. 内容维护（用户自己也会改这个文件）

**所有文案都在 `src/i18n.js`，`zh` 与 `en` 两段必须同时改**：

| 内容 | 字段 |
|---|---|
| 问候 / 名字 | `hero.greeting` / `hero.name` |
| 实习与工作经历 | `hero.research[]` → `title / sub / years / href / logo / linkText` |
| 教育经历 | `hero.education[]` → `course / institution / year / logo` |
| 风格自述 | `hero.taglineLabel`（渲染为彩色渐变）+ `hero.tagline` |
| 专注领域 | `skills.llm` / `skills.embodied` / `skills.companies.items[]`（`{label,value}`） |
| 成功案例 | `track.cases[]`（`hidden: true` 隐藏单条；全隐藏则整节消失且导航去除「成功案例」） |
| 联系方式 | `contact.email / wechat / *_Label / copyHint / copied` |
| 页脚统计文案 | `footer.visits / footer.visitors` |

### 当前内容状态（交接时）
- `track.cases`：**Case A、Case B 都 `hidden: true`**（用户要求先隐藏，后续要恢复→删掉该行的 `hidden: true`，中英各一处）
- 猎头条目：`title: '猎头'`，`sub: '大模型 & 具身智能'`，`years: '2026.02 — 至今'`
- 睿联 Reolink 条目：带 `href: 'https://reolink.com/'` + `linkText: 'Reolink'` → **仅 "Reolink" 这个词是彩色渐变超链接**（实现见 Hero.jsx 里 `hasLink` 分支：`item.title.split(item.linkText)`）

### 换图片
同名覆盖 `public/` 下文件即可（不需改代码）；换文件名则要同步改 `i18n.js` 里的 `logo` 路径。

---

## 4. 构建与验证（本机现成环境）

本机**未安装全局 Node**，使用便携版：

```powershell
$nodeDir = "C:\Users\Lenovo\AppData\Local\Temp\opencode\node-portable\node-v20.18.1-win-x64"
$env:Path = "$nodeDir;$env:Path"
cd "C:\Users\Lenovo\Documents\Default Project\Liv-zhuang.github.io"
& "$nodeDir\npm.cmd" run build     # 成功标志：dist/assets/index-<hash>.js
```

**改动上线前必做**：本地 build 成功 → 提交 → 推送 → 等部署 → **实测渲染**（不能只看构建成功）：

```powershell
# 无头浏览器抓真实 DOM（本机有 Edge）
$exe = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
Start-Process -FilePath $exe -ArgumentList "--headless=new","--disable-gpu","--virtual-time-budget=12000",
  "--user-data-dir=$env:TEMP\edge_prof","--dump-dom","https://liv-zhuang.github.io/" `
  -Wait -RedirectStandardOutput "$env:TEMP\dom.html" -WindowStyle Hidden
$t = Get-Content "$env:TEMP\dom.html" -Raw -Encoding UTF8
$t.Contains("要验证的文字")
```

---

## 5. 部署

### 正常流程
push 到 `main` → GitHub Actions（`.github/workflows/deploy.yml`）自动构建并推 `gh-pages` → GitHub Pages 重建（**1~5 分钟**）。

### 验证是否真的上线
用 `index.html` 里引用的 JS 指纹判断新版本：

```powershell
$html = (Invoke-WebRequest "https://liv-zhuang.github.io/" -UseBasicParsing).Content
[regex]::Match($html, 'assets/(index-[^"]+\.js)').Groups[1].Value   # 应等于最新本地构建 hash
```
拿不到新 hash 就**继续轮询**（Pages 重建慢，别急着判断失败）。

### 兜底手动部署（Actions 故障时实测有效）
```powershell
$wt = "$env:TEMP\gh-pages-wt"
git fetch origin
git worktree add --detach $wt origin/gh-pages
npm run build
Copy-Item dist\* $wt -Recurse -Force
Copy-Item dist\.nojekyll $wt -Force -ErrorAction SilentlyContinue
git -C $wt add -A
git -C $wt commit -m "deploy: manual"
git -C $wt push origin HEAD:gh-pages --force
git worktree remove $wt --force
```

---

## 6. 已踩过的坑（务必遵守）

1. **文件名大小写**：曾出现 `NavBar.jsx`（大写 B）在 Windows 能构建、Linux CI 报 `Could not resolve "./components/Navbar"`。**组件文件名必须与 import 完全一致**。Windows 下改大小写要 `git rm --cached` 旧名 + `git add` 新名才生效。
2. **git push 偶发 `Connection was reset`**：用 `git -c http.version=HTTP/1.1 push <url> main` 可稳定通过（已验证）。
3. **GitHub Actions 曾整体故障**（运行中的 run 卡 queued、`startup_failure`）→ 用手动部署兜底；故障期间 push 甚至不触发 workflow。
4. **GitHub Pages 传播慢**：更新后 1~5 分钟才生效（期间 CDN 仍返回旧 index.html）。用户报"没生效"先查线上 JS 指纹，再让用户 Ctrl+F5。
5. **Cloudflare KV 最终一致**：写入后立即读可能看不到最新记录（等 5~10 秒再查）。
6. **浏览器缓存**：用户常以为没部署成功，实际是缓存 → 强刷 / 无痕窗口。

---

## 7. 访问统计系统（用户自建，私有）

| 项 | 值 |
|---|---|
| Worker 地址 | `https://liv-stats.zhuang9729.workers.dev` |
| 采集接口 | `POST /hit`（JSON：`{referrer, page}`，CORS 全开） |
| 查询接口 | `GET /api/stats?token=<ADMIN_TOKEN>` |
| KV namespace | `ad38f782689243f8888ab814b511be37`（title: `liv-stats`） |
| 面板口令 | `ADMIN_TOKEN = liv848stats` ⚠️**私密，别写进任何公开文件** |
| 面板文件 | `analytics/stats-panel.html`（桌面也有一份「访问统计面板.html」，双击即用，已预填地址+口令） |
| 数据保留 | 90 天（日志）；UV 按天去重 |

- 返回字段：`pv / pvToday / uvToday / byDay / byChannel / byCountry / recent[]`
- 渠道识别规则在 `worker.js` 的 `channelOf()`（google/baidu/bing/linkedin/wechat/douyin/xiaohongshu/zhihu/juejin/github/direct/external）
- **Worker 是 service-worker 语法**（不是 ESM），用 wrangler 部署：
  ```powershell
  # 临时部署目录（本机已装好 wrangler）
  $d = "C:\Users\Lenovo\AppData\Local\Temp\opencode\cf-deploy"   # 内含 wrangler.toml + worker.js 副本
  # 改完 analytics/worker.js 后：
  Copy-Item ".\analytics\worker.js" "$d\worker.js" -Force
  $env:CLOUDFLARE_API_TOKEN = "<用户提供，见下>" ; $env:CLOUDFLARE_ACCOUNT_ID = "05bdf8a0c45d218855d963538eba00f4"
  & "$env:Path".Split(';')[0] # 确保 portable node 在 PATH
  npx wrangler deploy --config "$d\wrangler.toml"
  ```
- **Cloudflare Account ID**：`05bdf8a0c45d218855d963538eba00f4`；workers.dev 子域：`zhuang9729`
- ⚠️ **Cloudflare API Token 属敏感凭据，不要写进仓库/文档**，需要时向用户索取（前缀 `cfut_` 格式有效，`cfat_` 旧串已失效）。
- 页脚另有一个**不蒜子**（第三方）计数器，和上面的自建统计是两套，别混。

---

## 8. SEO 现状（已做）

- `index.html`：关键词标题/描述、canonical、OG/Twitter 卡片、`Person` JSON-LD、`<noscript>` 纯文本摘要
- `public/robots.txt` + `public/sitemap.xml`
- Google Search Console：**HTML 文件验证**（`public/googleff592dbb612746c2.html`，勿删）
- 头像已压缩（2.7MB → 47KB，利于 LCP）
- 局限：单页 SPA，正文在 JS 里，百度等弱 JS 引擎依赖 `<noscript>`；若要做强 SEO 需引入预渲染（prerender）或把关键文案静态化

**待用户完成**：GSC 里提交 `sitemap.xml`；百度站长平台提交收录。

---

## 9. 待办 / 可选增强

- [ ] 用户上传简历：`public/cv/resume.pdf`（当前 CV 按钮 404）
- [ ] 恢复成功案例：删掉 `i18n.js` 中 Case A/B 的 `hidden: true`
- [ ] 「行业观察 / 人才市场手记」版块（提案中：新增一个 section，内容走 i18n，用户贴短文 → 兼具 SEO 与引流）
- [ ] 统计面板增强：按日趋势曲线、城市级定位（需 Cloudflare IP 地理库）
- [ ] hreflang / 英文独立 URL（当前语言切换不改 URL，对 SEO 无区分）
- [ ] 可选：prerender 静态化核心文案

---

## 10. 协作约定

- 用户：中文沟通，**要结果不要过程**；常自己在 GitHub 网页编辑 `i18n.js` → **push 前先 `git pull`，避免覆盖**（曾发生过，已合并解决）
- 每次改动后：本地 build ✔ → 推送 → 线上 JS 指纹确认 ✔ → 无头浏览器 DOM 抽检关键文字 ✔ → 再向用户回报
- 权限：GitHub 推送用用户授权 token（**localStorage 之外的临时文件** `%TEMP%\gh_token.txt`，含 repo+workflow scope）；不要提交任何 token
- 不要 fork 别人的仓库；视觉参考 siriyep.github.io 但代码自研
