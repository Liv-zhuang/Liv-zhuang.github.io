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
│   └── logos/{reolink.png, sf.ico, sgu.png}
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
| 公开读数接口 | `GET /api/visits` → `{ok, pv, uv, cached}`（**只返回两个整数**，不含 IP/UA/来源；结果缓存 60 秒）。页脚就用它显示真实 PV/UV |
| 查询接口 | `GET /api/stats?token=<ADMIN_TOKEN>` |
| 留言管理 | `POST /api/admin/comment`，body `{token, action:'rename'\|'delete', id, nickname?}`，用 `ADMIN_TOKEN` 鉴权 |
| KV namespace | 见 Cloudflare 控制台（**id 不写进仓库**，title: `liv-stats`） |
| 面板口令 | Worker secret `ADMIN_TOKEN`（**值不入库**；需要时从 Cloudflare Workers 设置里取，或本地私下记录） |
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
  $env:CLOUDFLARE_API_TOKEN = "<用你本机保存的，不要写进仓库>" ; $env:CLOUDFLARE_ACCOUNT_ID = "<从 Cloudflare 控制台复制，不入库>"
  & "$env:Path".Split(';')[0] # 确保 portable node 在 PATH
  npx wrangler deploy --config "$d\wrangler.toml"
  ```
- **Cloudflare Account ID**：从 Cloudflare 控制台复制，**不入库**；workers.dev 子域：`zhuang9729`
- ⚠️ **Cloudflare API Token 属敏感凭据，不要写进仓库/文档**，需要时向用户索取（前缀 `cfut_` 格式有效，`cfat_` 旧串已失效）。
- ⚠️ **轮换待办**：`analytics/stats-panel.html` 曾在公开仓库里预填过面板口令、`HANDOFF.md` 也曾写入口令与 Account ID / KV id。这些值已存在于 git 历史中，**删除文件内容并不能撤回已公开的值** → 请在 Cloudflare 把 `ADMIN_TOKEN` 换成新值（Workers → Settings → Variables），旧值即作废。
- 页脚另有一个**不蒜子**（第三方）计数器，和上面的自建统计是两套，别混。
- **页脚现在的取值顺序**：先请求自建 `/api/visits`（超时 6 秒）→ 成功就显示自己的真实 PV/UV 且**不加载不蒜子**；失败/超时/404 才退回不蒜子兜底。实现在 `src/components/Footer.jsx`。
- 自建口径：PV = KV 里 `log:*` 的条数（**近 90 天**，受日志 TTL 限制）；UV = 全部日志里去重后的 IP 哈希数。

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

- [ ] 用户上传简历：`public/cv/resume.pdf` **已于 2026-11-30 按用户要求删除**（只删文件，导航栏与 Hero 的 CV 按钮**保留**）。
      因此当前线上 `/cv/resume.pdf` 会 **404**。恢复方式：把新简历放回 `public/cv/resume.pdf` 即可，**不需要改任何代码**。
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

## 10.1 Worker 部署（不用再向用户要 token）

用户已授权一枚**永不过期**的 Cloudflare API Token（权限：Account / Workers Scripts / Edit），
存在 **`%USERPROFILE%\.liv-deploy\cf_token.txt`**（固定目录，不在任何仓库里，**不要删**）；
账号 id 在同目录 `cf_account_id.txt`。

部署 Worker 只需（PowerShell 5.1 需先放开执行策略）：

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
& "$env:USERPROFILE\.liv-deploy\deploy-worker.ps1"
```

该脚本会自动：备份线上脚本（`.liv-deploy\backup\`）→ 读原绑定（KV + ADMIN_TOKEN）→ 带原绑定上传 →
校验 `/api/visits`、`/comments`、`/scores`、`/api/stats`。遇到 `secret_text` 绑定会主动中止。

**踩过的坑（别重犯）**：
- `GET /accounts/{acc}/workers/scripts/{name}` 返回的是**脚本正文**，不是元数据；绑定要读 `/bindings` 子端点。
- 账号 id 从 `/accounts` 接口取，**别从文档里正则抓 32 位十六进制**（会抓到 KV 命名空间 id）。
- PowerShell 5.1 **没有** `Invoke-WebRequest -Form`，multipart 要手工拼。
- 写 `.ps1` 必须用 **UTF-8 带 BOM**，否则 PS 5.1 按 ANSI 解码中文 → 语法错误。
- `Invoke-WebRequest` 读没有 charset 的 JSON 会按 Latin-1 解码 → 中文乱码；要 `RawContentStream` 自己喂 UTF-8。

---

## 11. v2 结构补充（粒子入口页 + 职位页 + 双评论区）

> 本节为新增内容，取代第 2 节里"单页 section 堆叠"的旧描述；其余章节仍然有效。

**路由**：hash 路由 `#/`（粒子首页）/ `#/about`（原首页内容）/ `#/jobs`（职位页），实现见 `src/lib/route.js`。
刻意不引 `react-router-dom`。页内锚点（`#focus` / `#contact` / `#top`）不会被当成页面切换，`parseRoute` 对它返回 `null` 即保持当前视图。直接以 `/#focus` 打开会落到「关于我」页。

```
src/
├── App.jsx                 # 按 route 切换三个视图
├── lib/
│   ├── route.js            # hash 路由（useRoute / parseRoute / initialRoute）
│   ├── workerApi.js        # Worker 根地址（统计 / 留言板 / 排行榜共用）
│   ├── forms.js            # 三个表单共用的第三方表单服务（FORM_ENDPOINT 在这里）
│   ├── comments.js         # 公开留言板接口
│   ├── scores.js           # 2048 联机排行榜接口
│   ├── game2048.js         # 2048 纯逻辑（滑动合并 / 计分 / 判负），无 React 依赖，可单独跑测试
│   └── jobs.js             # 职位数据读取、地区筛选、中英文案取值
├── data/jobs.json          # 12 条：11 条国内（Excel 原值）+ 1 条海外（北美 / 新加坡）
│                           # 字段 title / titleEn / searchFocus / searchFocusEn / location / region
├── pages/
│   ├── ParticleLanding.jsx # 首页：粒子场 + 自定义光标 + 两个入口 + 彩蛋小方块
│   ├── AboutPage.jsx       # 关于我 = Hero/Skills/Track/Contact 原样 + 人脉 + 留言板 + Footer
│   ├── JobsPage.jsx        # 职位页：地区筛选 + 卡片 + 申请面板 + 人脉 + 联系方式 + 留言板 + Footer
│   └── Play2048.jsx        # 彩蛋页 #/play：游戏窗口（标题栏/状态条/舞台）+ 规则 + 排行榜 + 留言板
└── components/
    ├── ParticleField.jsx   # 原生 canvas + rAF 粒子（参数集中在 PARTICLE_CONFIG）
    ├── CursorReticle.jsx   # 首页自定义光标（准星 + 十字刻度；触摸设备不启用）
    ├── FishTile.jsx        # 首页右下角的小方块：线描鱼 SVG → 跳 #/play
    ├── JobCard.jsx         # 职位卡片（点卡片或「我有兴趣」都出共享申请面板）
    ├── ApplyPanel.jsx      # 全页唯一的共享申请面板
    ├── NetworkChips.jsx    # 「需要人脉随时联系」31 个 chip
    └── Comments.jsx        # 公开留言板（昵称 + 留言，所有人可见；两页各一个）
```

**表单**：三个表单（`job_card` / `comment_about` / `comment_jobs`）统一走 `src/lib/forms.js` 的 `FORM_ENDPOINT`，当前是 Formsubmit。
`resolveSubmitUrl()` 会把 `formsubmit.co/<email>` 自动改写成它的 `/ajax/` 端点——普通端点会 302 到感谢页且无 CORS 头，fetch 读不到真实结果，会把失败误报成成功。
**首次需要激活**：提交一次后 Formsubmit 会往收件箱发激活邮件，点确认后才会真正投递。未激活时"成功返回但不投递"。

**职位中英文**：`jobs.json` 里 `title` / `searchFocus` 是 Excel 原值（中文），`titleEn` / `searchFocusEn` 是用户提供的英文文案。
取值统一走 `jobTitle(job, language)` / `jobSearchFocus(job, language)`，英文缺失时回落中文原值（不机翻）。
**已无搜索框、无方向/类型筛选**；只剩「工作地点 = 全部 / 国内 / 海外」，按 `region` 字段（`domestic` / `overseas`）匹配。
⚠️ `job-12`（具身-世界模型/vla/agent，北美/新加坡）是**用户口述补充**的海外职位，不是 Excel 里的数据，不要当成编造内容删掉。

**公开留言板**：前端 `src/lib/comments.js`（`COMMENTS_API` 填 Worker 根地址），后端是 `analytics/worker.js` 新增的 `GET/POST /comments`。
- `POST /comments`：`{page, nickname, body}` → 存 KV `comment:<page>:<ts>:<rand>`（metadata 里存昵称/正文/时间），有效期 1 年，同 IP 20 秒限一条。
- `GET /comments?page=about|jobs`：按时间倒序返回最近 50 条。
- **不需要填邮箱**，昵称与留言本身就是公开内容；`/hit` 与 `/api/stats` 未改动。
- **楼层回复**：`POST /comments` 支持 `parentId`（会校验父评论必须同页存在），`GET /comments` 返回里带 `id` 与 `parentId`。前端把任意深度压平成「顶层 + 回复」两层显示（`rootOf()`），每行有「回复」按钮，点后输入框上方出现「回复 @昵称」，可取消。
- **旧版 Worker 不返回 id**，前端检测到 `id` 以 `local-` 开头时会**隐藏「回复」**，避免点了报错 —— 所以 Worker 必须先部署再上回复功能。
- ⚠️ **KV 最终一致性**：发帖后马上 `GET` 可能读不到（通常几秒，最长约 60 秒）。前端发帖时做本地插入，所以发帖者自己立刻可见，其他人要等 KV 同步。
- Worker 未部署时页面显示「评论区待部署」，不会假装有数据。

**彩蛋页 2048（`#/play`）**：首页右下角的小方块（`FishTile`，线描鱼 SVG）点进来。
- 界面按用户指定参考（chongjiesi.site/games「游戏大厅」）做成**游戏窗口**：标题栏（红黄绿灯 + 标题 + 得分 + 暂停 / 重开 / `?` / `×` 关闭）→ 状态条（进行中 / 最高 / 分类）→ 舞台（棋盘 + 按键提示）→ 玩法弹窗（`?`）→ 暂停遮罩 → 「本局结束」结算弹窗。
- **游戏配色写死在 `Play2048.jsx` 的 `G` 常量里，刻意不跟随站点明暗主题**：浅色主题下窗口依然是深色。改配色只改 `G` 与 `TILE_COLORS`。
- ~~格子刻意大小不一~~ → **已改为全部等大、占满格子**（用户要求；`tileRatio` / `tileAngle` 已删除，方块 100% 填充并取消旋转）。
- 字号**按格子宽度自适应**（`cqw` 容器查询单位）：1 位数字 76%、2 位 58%、3 位 43%、4 位 32%，位数越多越小，永不溢出。
- 游戏逻辑：纯函数在 `src/lib/game2048.js`（网格版，仍被单测覆盖、作为对拍基准）；
  **实际渲染用的是 `src/lib/tileBoard.js` 的带身份方块模型**（`{id, value, r, c}`），这是滑动动画的前提。
- **动效架构（两段式）**：一次移动分 `阶段 A`（存活方块滑到新位置 + 被合并的来源作为残影一起滑过去）和 `阶段 B`（120ms 后：残影消失、合并结果弹出、新方块冒出、飘 `+N`、加分）。实现在 `Play2048.jsx` 的 `play()`，动画期间 `animRef` 锁输入。
- 关键 CSS：位移写在外层 `.p2048-tile`（`transform: translate(--r/--c)`），缩放动画写在内层 `.p2048-tile-inner`。**不能写在同一层**——animation 的 transform 会覆盖位移，方块会瞬间跳回左上角。样式在 `src/play2048.css`。
- 其他动效：得分滚动（rAF，240ms，**必须把 p 夹在 [0,1]**，否则某些环境 `now < start` 会算出天文数字，得分显示成巨大负数——踩过）、无效移动抖动、合成 ≥128 时外圈闪光、新块过冲登场。
- **尊重 `prefers-reduced-motion`**：开了就取消补间、弹跳、抖动，直接瞬时变化。
- 音效在 `src/lib/sfx.js`：WebAudio 现场合成（移动"哒"、合并音高随数值升高、胜利和弦、无效移动低音），**默认关闭**，开关存 localStorage，无任何音频文件。
- **撤销一步**：移动前存快照（方块 + 得分），只保留最近一步；按钮 `↶` 或 `Ctrl+Z`；重开/结束时清空。
- 操作：方向键 / WASD / 触屏滑动；暂停、重开；一次移动内每个数字只合并一次；达到 2048 弹提示但可继续。
- 单测：`test_2048.mjs`（网格版 27 项）+ `test_tiles.mjs`（方块版 21 项，含**与网格版随机对拍 1600 次**）。改逻辑两边都要过。
- 结束态是**弹窗**：最终得分 + 昵称 + 「提交成绩」+「暂不提交，再玩一局」；昵称与最高分存 localStorage。
- 排行榜走后端 `GET/POST /scores`：存 KV `score:<ts>:<rand>`，按分数倒序取前 20（前端显示前 10），同 IP 5 秒限一条，昵称截断到 16 字、分数限制在 1..1000000。
- 排行榜下面还有一块**互动交流区**，复用 `Comments`，`page="play"`（Worker 的 `COMMENT_PAGES` 已加入 `play`）。
- 未部署时排行榜显示「排行榜待部署」，提交会明确提示未送达，**不会假装上榜**。
- ⚠️ `/comments` 与 `/scores` 是**同一次部署**上线的，部署后两者一起生效。

### 游戏广场（`#/games`）

首页右下角那个线描鱼小方块（`FishTile`）原来直接进 2048，现在改成进**游戏广场**；2048 只是广场里的一个游戏。

- 路由：`route.js` 加了 `HASH_GAMES = '#/games'`、`parseRoute` 加了 `games` 分支，`App.jsx` 渲染 `GamesPage`。
- 页面：`src/pages/GamesPage.jsx` + `src/components/GameCard.jsx` + `src/games.css`（类名统一 `gp-` 前缀，避免和 Chakra 冲突）。
- **游戏清单只改 `src/lib/games.js`**：加一条 `{ id, name, desc, status }`；做完把 `status: 'soon'` 改成 `'live'` 并补 `href`。广场布局会自适应，不用改页面。
- 当前清单：**2048 / 扫雷 / 数独（站内可玩） + 斗地主（房间联机可玩） + 掼蛋 / 德州扑克 / 红中麻将（即将上线）**，外加一张「想玩别的？」邀请卡。
  ⚠️ **用户明确不要五子棋**，别再加回来。
- 两类入口：站内小游戏 `href` 是 hash 路由；牌类 `href` 指向 **`/room-games/index.html?game=<id>`**，
  卡片右下显示「房间联机」。牌类游戏的服务端在仓库 `server/`（Node + Socket.IO），见 `server/README.md`。
- 路由：`#/games` 广场、`#/mines` 扫雷、`#/sudoku` 数独、`#/play` 2048（都在 `route.js` 的 `parseRoute` 里）。
- **扫雷**：`src/lib/minesweeper.js`（纯逻辑）+ `src/pages/Minesweeper.jsx`。9×9/10 雷，首点及周围安全，左键翻格、右键插旗，手机先点「标记」再点格子；有计时与最快纪录（`livmines.best`）。
- **数独**：`src/lib/sudoku.js`（纯逻辑）+ `src/pages/Sudoku.jsx`。题库只存一份**已验证的基准题**，运行时做等价变换（数字重映射 + 宫带内行列互换），所以每盘不同且解一定正确；带冲突高亮、「检查」「提示一格」、键盘 1-9/方向键/退格、计时与最快纪录（`livsudoku.best`）。
- 界面壳在 `src/components/GameChrome.jsx`（`GameShell` / `WindowLights` / `GameButton` / `GameStat`），全屏能力在 `src/lib/fullscreen.js`。
- 广场最下方有**留言板**（`Comments`，`page="games"`）；Worker 的 `COMMENT_PAGES` 已加 `games` / `mines` / `sudoku`，需要部署后才生效。
- **每个游戏页都有排行榜 + 交流区**：2048 用自己的那块，扫雷/数独用 `src/components/GameLeaderboard.jsx`。
- **排行榜分榜**：`/scores?board=2048|mines|sudoku`。2048 比分数（降序，1..1000000），扫雷/数独比用秒数（升序，1..86400）。
  榜单条目 metadata 带 `board` 字段；**老数据没有 board，一律按 2048 处理**。列表返回里带 `id`（KV key），便于管理端删除。
- 每个游戏的窗口里都有 `?` 按钮，弹出**玩法 + 计分规则**（说明清楚"什么才算成绩、怎么排序"），实现在 `GameChrome.jsx` 的 `GameRulesDialog`。
- 管理接口现在也能删排行榜成绩：`POST /api/admin/comment`，`{token, action:'delete', id:'score:...'}`（`rename`/`edit` 只对 `comment:` 生效）。
- **诚实原则（硬约束）**：`status !== 'live'` 的卡片一律不可点，渲染成 `<button>` 并弹「还在做」提示；只有 live 卡是 `<a>` 真链接。不要给未完成的游戏造入口或假成绩。
- 2048 卡片的「最高分」来自已有的 `fetchScores()`（取全部里最大值），**取不到显示 `—`**，不写死。
- 配色复用 2048 那一套：已抽到 **`src/lib/gameTheme.js`**（`G` / `TILE_COLORS` / `tileColor`），2048 和广场都从这里取，改色只改这一个文件。广场窗口在明暗主题下**都保持深色**（和 2048 一致）。
- 导航层级：首页（鱼块）→ 广场 → 各自游戏。**首页鱼块永远进"第一个界面"（广场），并且进入时会把窗口还原成普通大小。**
- **窗口三个灯是桌面窗口语义**（实现在 `GameChrome.jsx` 的 `WindowLights` + `gameViewport.jsx` 的 `useWindowActions`）：

  | 灯 | 行为 |
  |---|---|
  | 🔴 红 | **关闭**：放大状态 → 先还原窗口并**留在本页**；普通状态 → 回上一级（游戏 → 广场，广场 → 首页） |
  | 🟡 黄 | **最小化到后台**：回上一级，但**保留窗口形态**（放大就还放大，下次进来一样）。<br>**例外**：广场上放大时，黄点只是**缩回「游戏大厅」窗口**、不跳页（广场没有更上一级的游戏） |
  | 🟢 绿 | **页面全屏 ⇄ 还原** |

- ⚠️ **「页面全屏」不是浏览器/系统全屏**（用户明确要求）：不用 `requestFullscreen`，而是把窗口变成
  `position: fixed; inset: 0; z-index: 1150` 铺满浏览器可视区，导航被盖住，地址栏保留，Esc 可退出。
  状态存在 `localStorage('livgame.maximized')`，**游戏之间切换不会掉**；实现在 **`src/lib/gameViewport.jsx`**
  （`GameViewportProvider` / `useGameViewport` / `useWindowActions` / `useBodyScrollLock` / `MAXIMIZED_SX`），
  Provider 在 `App.jsx` 顶层。原来的 `src/lib/fullscreen.js` 已删除。
- 标题栏右侧原来的 `×` 已删除（用户要求，避免和红点重复）。
- 2048 页面里**「玩法 / 计分」两张常驻卡片已删除**（用户要求：内容和右上角 `?` 弹窗重复，只保留弹窗）。
- 未部署 Worker 时最高分显示 `—`，广场留言板显示「评论区待部署」，都不假装有数据。

**构建环境变化**：文档第 4 节的便携 Node 目录已被清空（只剩 `node_modules`，没有 `node.exe`）。现在用 DSH 自带 Node 直接跑 vite：

```powershell
$node = "C:\Users\Lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
& $node "node_modules\vite\bin\vite.js" build
```

**工程侧现状**：
- 字体只 import `noto-sans-sc` 的 **400 / 700**（500 已移除）；产物从 602 文件 / 16.95MB 降到 412 文件 / 11.63MB
- `vite.config.js` 用 `manualChunks` 拆成 6 个包（react / ui / icons / i18n / vendor / app），不再是单个 600KB 大包
- **简历文件已删除**：2026-11-30 按用户要求删掉 `public/cv/`，但导航栏 / Hero 的 CV 按钮**保留**。
      所以 `force_orphan` 部署后 `gh-pages` 上也没有 `cv/resume.pdf`，点按钮会 **404**，直到重新上传该文件（恢复无需改代码）。
- `src/index.css` 新增 `--prompt-color` 变量（theme.js 里有 `prompt` token，但 CSS 变量此前缺失）

## 房间联机斗地主（已上线）

- 前端：`https://liv-zhuang.github.io/room-games/`（原生 HTML/CSS/JS，非 React）
- 后端：`https://room-games-server.onrender.com`（Render 免费实例，仓库 `server/`）
- 入口：游戏广场 `#/games` → 斗地主卡片

### 规则（全部服务端计算）
- 发牌 → **叫地主 → 抢地主（每个抢 ×2）** → 出牌 → 结算
- 倍数构成 `state.parts`：`[底分, 抢地主×N, 炸弹/王炸×N, 春天|反春天]`，倍数 = 各因子相乘
- 三家零和：地主 ±2 份，农民各 ∓1 份
- 断线 20 秒转 AI 托管；房间 30 分钟空闲销毁；观战上限 20 人

### 界面（v3，参考在线斗地主）
- 绿绒椭圆牌桌 + 底牌 + 左右两家牌背/张数 + 中央出牌区 + **动作气泡**（叫地主/抢地主/炸弹/不出）
- 手牌**从左到右排序**，可切换 `小→大 / 大→小`；选中抬起（`z-index:5`）
  ⚠️ 手牌容器 `overflow-x:auto` 会同时裁垂直方向，抬牌必须落在 `padding` 里，否则牌顶被切
- 顶栏：房间号/复制/底分/**倍数+明细**/观战人数/阶段/积分板/结算按钮
- 逐局战绩可折叠；结算需**房间内全部真人同意**（`match:vote-settle` → `match:settled`）
- 进桌前必填昵称（`#namegate`）

### 部署注意
- ⚠️ **Render 不会自动跟随 push 部署**：改完 `server/` 要手动 Redeploy
  （或用 API：`POST /v1/services/<id>/deploys`，id=`srv-dc7uufk9v7es73fla1pg`）
- 前端改完照常 push 即可，GitHub Actions 自动发 Pages
- 免费实例冷启动 ~30 秒，`net.js` 会先打 `/health` 预热

### 自测
- `server/test/smoke.mjs` 48 项（牌型/整局/观战脱敏/房间/弹幕）
- `server/test/match.mjs` 26 项（倍数构成/逐局战绩/结算投票）
- `server/test/drive-host.mjs` + CDP 脚本可做浏览器端联调

## 极速跑酷（3D，Three.js）

- 入口：游戏广场 `#/games` → 极速跑酷；页面 `#/runner`
- 代码：`src/lib/runner/engine.js`（引擎）+ `src/pages/Runner.jsx`（页面）+ `src/runner.css`
- 依赖：`three`（0.187）。⚠️ 本地用 pnpm 装，但 **CI 用 `npm ci`**，
  所以 `package-lock.json` 必须同步（已用 `pnpm dlx npm install --package-lock-only` 生成过）。
  再装新依赖后记得同样处理，否则 Actions 会失败、线上不更新。
- 分包：`vite.config.js` 把 three 单独成 chunk（约 516KB），页面用 `lazy()` 按需加载，
  不进跑酷页就不会下载。

### 玩法
- 三车道，速度随距离上升（15 → 46 单位/秒）；障碍密度也随距离提高
- 障碍：矮栏杆（跳）、横杆（滑铲）、列车（只能换道）
- 金币：刷在"离玩家最近的空道"，另外空道偶尔补一串；磁铁自动吸
- 道具：磁铁 8 秒、护盾挡一次；每局可复活一次
- 得分 = 距离 + 金币 × 5，进 `runner` 榜（分数越高越靠前）

### 接口
- 排行榜：Worker 的 `SCORE_BOARDS.runner = { order: 'desc', min: 1, max: 1000000 }`
- 前端 `src/lib/scores.js` 的 `BOARDS.runner = { metric: 'score' }`
- 排行榜标题会按 metric 自动切换（分数榜 / 用时榜）

### 注意
- ⚠️ **不能改 `.github/workflows/`**：当前 PAT 没有 `workflow` 权限，push 会被拒。
  要改 CI 必须先在 GitHub 上给 token 加 `workflow` scope。
- 无 WebGL 时页面会显示"这台设备跑不了 3D"，不会白屏。
- 自测：`server/test/browser-play.mjs` 那套 CDP 思路同样适用（见 `%TEMP%\harness`）。

## 霓虹地铁跑酷 Metro Rush（站主自己写的 3D 跑酷）

- 入口：游戏广场 `#/games` → 霓虹地铁跑酷；页面路由仍是 `#/runner`
- 游戏本体：`public/games/metro/index.html`（站主提供，Three.js r128 三车道 + 弯道着色器）
  - 依赖已从 CDN 抓到本地 `public/games/metro/vendor/`（three / GLTFLoader / tailwind / lucide），不依赖外网
  - 素材：`public/games/metro/assets/skyline_panorama.jpg`
- 外层页面：`src/pages/Runner.jsx` —— iframe 挂载游戏 + 站点统一排行榜 + 留言板
  - iframe 用 `?v=<GAME_VER>` 防缓存；「重开一局」用 `?r=时间戳` 重载
  - 游戏通过 `postMessage` 回传 `{type:'metro:gameover', score, coins, distance, maxSpeed}`，
    `{type:'metro:submitted'}` 用于刷新页面下方榜单
- 排行榜：Worker 新增 `metro` 榜（`order: desc`），前端 `BOARDS.metro`
  - 游戏内 `submitLeaderboardScore()` 直接 POST `/scores`（board=metro）；
    `loadLeaderboard()` 改成读缓存 + `refreshLeaderboard()` 异步拉取
- 留言板：Worker 的 `COMMENT_PAGES` 新增 `metro`
- ⚠️ 旧的 `three` npm 依赖现在没人用了（游戏用 vendor 里的 r128），可择日 `pnpm remove three`
  并重新生成 package-lock，嫌麻烦就留着（不参与打包）

## 存储改造：不再依赖 KV.list（防配额打满）

### 背景
2026-12-04 出了事故：Cloudflare KV 免费额度每天只有 **1000 次 list**，被访问统计的全量扫描
和反复拉榜打满，导致 `KV.list` 全部报错 → 评论/榜单/访问统计一起显示为空（数据没丢，只是读不出来）。
当时代码把异常吞成了空数组，看起来像"数据被删了"。

### 现在
- **评论**：每页一个索引文档 `list:comment:<page>`，值 `{seeded, items}`。
  读 = 1 次 `get`；写 = `get` + `put`。只有索引缺失/未播种时才 `list` 一次并合并。
- **榜单**：每个榜一个索引文档 `list:score:<board>`，结构同上。读 = 1 次 `get`。
- **删除**：admin 删除会同步从索引里摘掉。
- **访问统计**：`VISITS_CACHE_TTL` 从 60 秒调到 600 秒（全量扫 `log:` 太贵）。
- **降级可见**：`degraded: true` 会透传到前端，页面显示"暂时读不到"而不是"还没有数据"。

### 注意
- 旧的逐条 key（`comment:*` / `score:*`）仍然保留，是数据源；
  索引 `seeded:false` 表示"还没和旧数据合并"，等 `KV.list` 恢复后第一次读会自动合并。
- ⚠️ 不要再在循环里调 `KV.list`，也不要在高频接口里扫全表。
