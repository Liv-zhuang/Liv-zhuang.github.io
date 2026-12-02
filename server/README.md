# 房间游戏服务端（Node + Socket.IO）

> ⚠️ 全部是**虚拟娱乐积分**：不可充值、不可提现、不可兑换实物或现金、不可转让。
> 本项目不包含任何真实货币相关功能。

## 当前部署状态

- **已部署在 Render**：`https://room-games-server.onrender.com`
  （service id `srv-dc7uufk9v7es73fla1pg`，Root Directory `server`，Free 实例）
- 前端配置：`public/room-games/js/config.js` → `GAME_SERVER = 'https://room-games-server.onrender.com'`
- 环境变量：`CORS_ORIGIN=https://liv-zhuang.github.io`
- 健康检查：`GET /health` → `{"ok":true,"games":1}`

> 免费实例空闲 15 分钟会休眠，**首次连接要等 30 秒左右**；前端 `net.js` 会先打一次
> `/health` 预热再连 socket，并且给了 25 秒连接超时。

## 目录

```
server/
├── index.js            # HTTP + Socket.IO 入口（CORS、事件、快照下发、AI 托管调度）
├── rooms.js            # 通用房间层：房号/密码/玩家席/观战席/弹幕/空闲回收
├── games/
│   ├── index.js        # 游戏注册表（加游戏只改这里 + 新增一个模块）
│   └── doudizhu.js     # 斗地主：发牌、牌型、回合、胜负、积分（服务端权威）
├── test/smoke.mjs      # 自测：牌型 + 整局 + 房间/观战/弹幕
└── package.json
```

## 本地运行

```bash
cd server
npm install
npm start          # 默认 http://127.0.0.1:3000
# 自测（需要先启动服务端）
node test/smoke.mjs
```

健康检查：`GET /health` → `{"ok":true,"games":1}`
游戏目录：`GET /games`

## 环境变量

| 变量 | 说明 | 默认 |
|---|---|---|
| `PORT` | 监听端口 | `3000` |
| `CORS_ORIGIN` | 允许的前端来源，逗号分隔；`*` 表示放开 | `*` |

生产建议：`CORS_ORIGIN=https://liv-zhuang.github.io`

## 部署到 Render

1. 把仓库推到 GitHub
2. Render → **New → Web Service** → 选这个仓库
3. 设置：
   - **Root Directory**：`server`
   - **Build Command**：`npm install`
   - **Start Command**：`npm start`
   - **Environment**：`CORS_ORIGIN=https://liv-zhuang.github.io`
4. 部署完成后拿到形如 `https://room-games-xxxx.onrender.com` 的地址
   （免费实例会休眠，首次访问要等十几秒）

## 部署到 Railway

1. Railway → **New Project → Deploy from GitHub repo**
2. 该服务 **Settings → Root Directory** 填 `server`
3. **Variables** 里加 `CORS_ORIGIN=https://liv-zhuang.github.io`
4. 生成域名后同样拿到一个 `https://xxx.up.railway.app`

## 前端怎么接

前端在 `public/room-games/`（随 GitHub Pages 一起部署）。改一处即可：

```js
// public/room-games/js/config.js
window.GAME_SERVER = 'https://room-games-xxxx.onrender.com'
```

前端会从 `<GAME_SERVER>/socket.io/socket.io.js` 加载客户端，不依赖任何第三方 CDN。

## 已实现的规则

### 斗地主（3 人）

- 54 张牌，每人 17 张，3 张底牌；叫地主得底牌
- 牌型：单张、对子、三张、三带一、三带二、顺子（≥5，不含 2/王）、连对（≥3 对）、
  飞机（连续三张，可带单/对）、炸弹、王炸
- 比大小：同型同长比点数；炸弹压普通牌；王炸最大
- 结算：`底分 × 倍数`；炸弹/王炸每个 ×2；春天/反春天各 ×2；
  地主 ±2 份，农民各 ∓1 份（零和）
- 断线 20 秒后自动转 AI 托管；房间 30 分钟无活跃自动销毁

### 其余三款（待实现）

`掼蛋` / `德州扑克` / `红中麻将` 在 `games/index.js` 注册即可接入同一套房间、
观战、弹幕、积分底座。它们各自需要提供：

```js
export default {
  id, name, seats, codeLength,
  createState(room), start(room, state),
  action(room, state, seat, action),
  publicState(room, state, viewer),   // 脱敏：观战者拿不到未亮出的手牌
  isOver(state),
  activeSeat(state),                   // 可选：给 AI 托管用
  botAction(room, state, seat),        // 可选
}
```

## 安全设计

- **发牌、牌型判定、胜负、积分全部在服务端**，前端只做渲染
- `publicState()` 负责脱敏：非本人手牌一律下发 `null`，观战者全部为 `null`
- 观战者没有座位，`game:action` 会被 `not-a-player` 拒绝
- 弹幕限长 60 字、过滤空白、与对局逻辑完全解耦
- 房间满员后新玩家只能进观战席，观战上限 20 人
