// 房间服务端：HTTP + Socket.IO
// 原则：发牌 / 牌型 / 胜负 / 积分全部在这里算，前端只负责展示。
// 观战视角会走 publicState 脱敏，未亮的手牌一律不下发。

import http from 'node:http'
import { Server } from 'socket.io'
// AI 思考延迟：默认 800ms，测试时可用环境变量调快
const BOT_DELAY_MS = Number(process.env.BOT_DELAY_MS || 800)

import { RoomManager } from './rooms.js'
import games, { GAME_CATALOG } from './games/index.js'

const PORT = Number(process.env.PORT || 3000)
// CORS：默认放开（GitHub Pages 是不同源）；生产可用 CORS_ORIGIN 收窄成逗号分隔的列表
const ORIGINS = (process.env.CORS_ORIGIN || '*').split(',').map((s) => s.trim())

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, games: GAME_CATALOG.length }))
    return
  }
  if (req.url === '/games') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ ok: true, games: GAME_CATALOG }))
    return
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end('room-games server')
})

const io = new Server(server, {
  cors: { origin: ORIGINS, methods: ['GET', 'POST'] },
  pingTimeout: 20000,
})

const manager = new RoomManager(games)
manager.io = io

// ── 快照：每个人的视角不同（手牌可见性）────────────────────
function viewerOf(room, playerId) {
  const seat = room.seats.find((s) => s.playerId === playerId)
  if (seat) {
    return {
      playerId,
      role: seat.playerId === room.hostId ? 'host' : 'player',
      seatIndex: seat.index,
    }
  }
  const watcher = room.spectators.find((s) => s.playerId === playerId)
  if (watcher) return { playerId, role: 'spectator', seatIndex: null }
  return null
}

function snapshot(room, viewer) {
  const game = games[room.gameId]
  return {
    code: room.code,
    gameId: room.gameId,
    gameName: game.name,
    phase: room.phase,
    hostId: room.hostId,
    hasPassword: Boolean(room.password),
    seats: room.seats.map((s) => ({
      index: s.index,
      name: s.name,
      occupied: Boolean(s.playerId) || s.isBot,
      isBot: s.isBot,
      online: s.online,
      isHost: s.playerId && s.playerId === room.hostId,
    })),
    // AI 难度（简单 / 普通 / 困难），房主可改
    difficulty: room.difficulty || 'normal',
    spectators: room.spectators.map((s) => ({ name: s.name, online: s.online })),
    chat: room.chat.slice(-40),
    state: room.state ? game.publicState(room, room.state, viewer) : null,
    // 结算投票进度（游戏里每人同意一次）
    settle: {
      votes: room.settleVotes ? room.settleVotes.size : 0,
      needed: room.seats.filter((s) => s.playerId && !s.isBot).length || 1,
      agreed: room.settleVotes ? [...room.settleVotes] : [],
    },
    viewer,
  }
}

/** 每个人的快照都不一样，所以逐个 emit，而不是广播同一份 */
function pushRoom(room) {
  const channel = `room:${room.code}`
  const sockets = io.sockets.adapter.rooms.get(channel)
  if (!sockets) return
  for (const id of sockets) {
    const socket = io.sockets.sockets.get(id)
    if (!socket) continue
    const viewer = viewerOf(room, socket.data.playerId)
    if (!viewer) continue
    socket.emit('room:update', snapshot(room, viewer))
  }
}

// ── 托管 AI：轮到一个 bot 就自动走一手 ─────────────────────
function maybeRunBot(room) {
  const game = games[room.gameId]
  const state = room.state
  if (!state || room.phase !== 'playing') return
  if (typeof game.activeSeat !== 'function' || typeof game.botAction !== 'function') return

  const seat = game.activeSeat(state)
  if (seat == null || seat < 0) return
  const player = room.seats[seat]
  if (!player || !player.isBot) return

  clearTimeout(room.botTimer)
  room.botTimer = setTimeout(() => {
    const stateNow = room.state
    if (!stateNow || room.phase !== 'playing') return
    const seatNow = game.activeSeat(stateNow)
    if (seatNow !== seat) return
    const action = game.botAction(room, stateNow, seat)
    if (action) game.action(room, stateNow, seat, action)
    afterChange(room)
  }, BOT_DELAY_MS)
}

function afterChange(room) {
  const game = games[room.gameId]
  if (room.state && game.isOver && game.isOver(room.state)) {
    room.phase = 'over'
  }
  room.lastActive = Date.now()
  pushRoom(room)
  maybeRunBot(room)
}

// ── Socket 事件 ──────────────────────────────────────────
io.on('connection', (socket) => {
  socket.data.roomCode = null
  socket.data.playerId = null

  const attach = (room, playerId) => {
    socket.data.roomCode = room.code
    socket.data.playerId = playerId
    socket.join(`room:${room.code}`)
  }

  socket.on('catalog', (_, ack) => {
    if (typeof ack === 'function') ack({ ok: true, games: GAME_CATALOG })
  })

  socket.on('room:create', (payload = {}, ack) => {
    const res = manager.create({
      gameId: payload.game,
      hostName: payload.name,
      password: payload.password,
      seatCount: payload.seatCount,
    })
    if (!res.ok) return ack && ack(res)
    attach(res.room, res.playerId)
    ack && ack({ ok: true, code: res.room.code, playerId: res.playerId, seatIndex: res.seatIndex, role: 'host' })
    pushRoom(res.room)
  })

  socket.on('room:join', (payload = {}, ack) => {
    const playerId = payload.playerId || socket.data.playerId || cryptoRandom()
    const res = manager.join({
      code: payload.code,
      password: payload.password,
      name: payload.name,
      playerId,
    })
    if (!res.ok) return ack && ack(res)
    attach(res.room, playerId)
    ack && ack({
      ok: true,
      code: res.room.code,
      playerId,
      seatIndex: res.seatIndex,
      role: res.room.hostId === playerId ? 'host' : res.role,
      playerName: payload.name,
    })
    pushRoom(res.room)
  })

  // ── 房主手动加 / 踢 AI，以及切换 AI 难度 ──────────────
  const canEditSeats = (room) => !room.state || room.state.phase === 'over' || room.phase === 'waiting'

  socket.on('room:add-bot', (_, ack) => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return ack && ack({ ok: false, error: 'no-room' })
    if (socket.data.playerId !== room.hostId) return ack && ack({ ok: false, error: 'not-host' })
    if (!canEditSeats(room)) return ack && ack({ ok: false, error: 'game-running' })
    const seat = room.seats.find((s) => !s.playerId && !s.isBot)
    if (!seat) return ack && ack({ ok: false, error: 'no-free-seat' })
    seat.isBot = true
    seat.online = true
    seat.name = seat.name || `AI-${seat.index + 1}`
    ack && ack({ ok: true, seat: seat.index })
    afterChange(room)
  })

  socket.on('room:remove-bot', (payload, ack) => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return ack && ack({ ok: false, error: 'no-room' })
    if (socket.data.playerId !== room.hostId) return ack && ack({ ok: false, error: 'not-host' })
    if (!canEditSeats(room)) return ack && ack({ ok: false, error: 'game-running' })
    const seat = room.seats[payload && payload.seat]
    if (!seat || !seat.isBot) return ack && ack({ ok: false, error: 'not-a-bot' })
    seat.isBot = false
    seat.name = null
    seat.online = false
    ack && ack({ ok: true })
    afterChange(room)
  })

  socket.on('room:set-difficulty', (payload, ack) => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return ack && ack({ ok: false, error: 'no-room' })
    if (socket.data.playerId !== room.hostId) return ack && ack({ ok: false, error: 'not-host' })
    const level = payload && payload.level
    if (!['easy', 'normal', 'hard'].includes(level)) return ack && ack({ ok: false, error: 'bad-level' })
    room.difficulty = level
    ack && ack({ ok: true, level })
    afterChange(room)
  })
  socket.on('game:start', (_, ack) => {    const room = manager.get(socket.data.roomCode)
    if (!room) return ack && ack({ ok: false, error: 'no-room' })
    if (socket.data.playerId !== room.hostId) return ack && ack({ ok: false, error: 'not-host' })
    if (room.phase === 'playing') return ack && ack({ ok: false, error: 'already-playing' })

    const game = games[room.gameId]
    // 空位补 AI，方便一个人也能开
    for (const seat of room.seats) {
      if (!seat.playerId) {
        seat.isBot = true
        seat.name = seat.name || `AI-${seat.index + 1}`
      }
    }
    room.state = game.createState(room)
    game.start(room, room.state)
    room.phase = 'playing'
    ack && ack({ ok: true })
    afterChange(room)
  })

  socket.on('game:action', (payload = {}, ack) => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return ack && ack({ ok: false, error: 'no-room' })
    const seat = room.seats.find((s) => s.playerId === socket.data.playerId)
    if (!seat) return ack && ack({ ok: false, error: 'not-a-player' })
    const game = games[room.gameId]
    const res = game.action(room, room.state, seat.index, payload.action || {})
    ack && ack(res)
    if (res.ok) afterChange(room)
  })

  socket.on('game:restart', (_, ack) => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return ack && ack({ ok: false, error: 'no-room' })
    if (socket.data.playerId !== room.hostId) return ack && ack({ ok: false, error: 'not-host' })
    const game = games[room.gameId]
    room.state = game.createState(room)
    game.start(room, room.state)
    room.phase = 'playing'
    room.settleVotes = new Set() // 新一局，投票清零
    ack && ack({ ok: true })
    afterChange(room)
  })

  // 结算投票：房间内每位真人玩家各同意一次，集齐就立刻结算
  socket.on('match:vote-settle', (_, ack) => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return ack && ack({ ok: false, error: 'no-room' })
    const seat = room.seats.find((s) => s.playerId === socket.data.playerId)
    if (!seat) return ack && ack({ ok: false, error: 'not-a-player' })

    if (!room.settleVotes) room.settleVotes = new Set()
    room.settleVotes.add(seat.index)

    const needed = room.seats.filter((s) => s.playerId && !s.isBot).length || 1
    const agreedAll = room.settleVotes.size >= needed
    if (agreedAll) {
      room.phase = 'over'
      room.lastActive = Date.now()
      io.to(`room:${room.code}`).emit('match:settled', {
        votes: room.settleVotes.size,
        needed,
      })
    }
    ack && ack({ ok: true, votes: room.settleVotes.size, needed, settled: agreedAll })
    pushRoom(room)
  })

  socket.on('chat:send', (payload = {}) => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return
    const viewer = viewerOf(room, socket.data.playerId)
    if (!viewer) return
    const seat = room.seats.find((s) => s.playerId === socket.data.playerId)
    const message = manager.addChat(room, {
      playerId: socket.data.playerId,
      name: seat ? seat.name : room.spectators.find((s) => s.playerId === socket.data.playerId)?.name,
      role: viewer.role,
      text: payload.text,
    })
    if (!message) return
    // 弹幕广播给房间内所有人（含观战者），和对局逻辑完全解耦
    io.to(`room:${room.code}`).emit('chat:new', message)
  })

  socket.on('room:leave', () => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return
    manager.leave(room, socket.data.playerId)
    socket.leave(`room:${room.code}`)
    socket.data.roomCode = null
    // 不立刻销毁：最后一个离开也保留房间，方便用原房间号回来（30 分钟空闲才回收）
    pushRoom(room)
  })

  socket.on('disconnect', () => {
    const room = manager.get(socket.data.roomCode)
    if (!room) return
    manager.markOffline(room, socket.data.playerId)
    pushRoom(room)
  })
})

function cryptoRandom() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

server.listen(PORT, () => {
  console.log(`[room-games] listening on :${PORT}`)
  console.log(`[room-games] CORS: ${ORIGINS.join(', ')}`)
  console.log(`[room-games] games: ${GAME_CATALOG.map((g) => g.name).join(' / ')}`)
})
