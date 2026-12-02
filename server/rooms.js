// 房间管理：通用底座，和具体游戏解耦。
// 一个房间 = 房号 + 可选密码 + 玩家席 + 观战席 + 弹幕 + 游戏状态。
// 游戏逻辑由 games/<id>.js 提供（发牌、校验、结算、脱敏），这里只管"房间"这一层。

import { randomUUID } from 'node:crypto'

// 房间号字符集：去掉了 0/O/1/I 这些容易看错的
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_SPECTATORS = 20
const MAX_CHAT_LEN = 60
const MAX_CHAT_KEEP = 100
const IDLE_MS = 30 * 60 * 1000 // 30 分钟无活跃自动销毁
const DISCONNECT_GRACE_MS = 20 * 1000 // 掉线 20 秒后转 AI 托管

/** 生成房间号；长度 4~6 由调用方决定 */
function makeCode(length = 4) {
  let out = ''
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  }
  return out
}

/** 昵称清洗：去控制字符、限长、去首尾空白 */
export function cleanName(raw, max = 12) {
  return String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max)
}

/** 弹幕清洗：过滤空消息、限制长度 */
export function cleanChat(raw) {
  return String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_CHAT_LEN)
}

export class RoomManager {
  constructor(games) {
    this.games = games // { doudizhu: {...}, ... }
    this.rooms = new Map()
    this.socketRoom = new Map() // playerId -> roomCode
    this.timer = setInterval(() => this.sweep(), 60 * 1000)
  }

  /** 定时清理长时间没动静的房间 */
  sweep(now = Date.now()) {
    for (const [code, room] of this.rooms) {
      if (now - room.lastActive > IDLE_MS) {
        // 通知所有人房间已销毁
        if (this.io) this.io.to(`room:${code}`).emit('room:closed', { reason: 'idle' })
        this.destroy(code)
      }
    }
  }

  destroy(code) {
    const room = this.rooms.get(code)
    if (!room) return
    for (const seat of room.seats) {
      if (seat.playerId) this.socketRoom.delete(seat.playerId)
    }
    for (const watcher of room.spectators) {
      if (watcher.playerId) this.socketRoom.delete(watcher.playerId)
    }
    clearTimeout(room.disconnectTimer)
    this.rooms.delete(code)
  }

  create({ gameId, hostName, password = '', seatCount }) {
    const game = this.games[gameId]
    if (!game) return { ok: false, error: 'unknown-game' }

    let code = makeCode(game.codeLength || 4)
    let guard = 0
    while (this.rooms.has(code) && guard < 50) {
      code = makeCode(game.codeLength || 4)
      guard += 1
    }
    if (this.rooms.has(code)) return { ok: false, error: 'no-code' }

    const room = {
      code,
      gameId,
      password: String(password || '').slice(0, 12),
      hostId: null,
      seats: [],
      spectators: [],
      chat: [],
      state: null,
      phase: 'waiting', // waiting | playing | over
      createdAt: Date.now(),
      lastActive: Date.now(),
      disconnectTimer: null,
    }

    // 房主自动坐第一个位子
    const seat = { index: 0, playerId: randomUUID(), name: cleanName(hostName) || '房主', isBot: false, online: true }
    room.seats.push(seat)
    room.hostId = seat.playerId

    // 其余席位先占位（空位 = playerId 为 null）
    const total = seatCount || game.seats
    for (let i = 1; i < total; i += 1) {
      room.seats.push({ index: i, playerId: null, name: '', isBot: false, online: false })
    }

    this.rooms.set(code, room)
    this.socketRoom.set(seat.playerId, code)
    return { ok: true, room, playerId: seat.playerId, seatIndex: seat.index }
  }

  get(code) {
    return this.rooms.get(String(code || '').toUpperCase()) || null
  }

  /** 加入房间：先判密码，再判是否还有玩家位，没位子就进观战 */
  join({ code, password = '', name, playerId }) {
    const room = this.get(code)
    if (!room) return { ok: false, error: 'no-room' }
    if (room.password && room.password !== String(password || '')) return { ok: false, error: 'bad-password' }

    const cleanNick = cleanName(name) || '玩家'

    // 断线重连：同一个人回来了
    const existingSeat = room.seats.find((s) => s.playerId === playerId)
    if (existingSeat) {
      if (!room.hostId) room.hostId = playerId
      existingSeat.online = true
      existingSeat.isBot = false
      existingSeat.name = cleanNick
      room.lastActive = Date.now()
      return { ok: true, room, playerId, seatIndex: existingSeat.index, role: 'player' }
    }
    const existingWatcher = room.spectators.find((s) => s.playerId === playerId)
    if (existingWatcher) {
      existingWatcher.name = cleanNick
      room.lastActive = Date.now()
      return { ok: true, room, playerId, seatIndex: null, role: 'spectator' }
    }

    // 还有空位、且对局没在打 → 坐玩家位
    const freeSeat = room.phase === 'waiting' ? room.seats.find((s) => !s.playerId) : null
    if (freeSeat) {
      // 房主跑了（hostId 被清空）→ 第一个回来的人接管房主
      if (!room.hostId) room.hostId = playerId
      freeSeat.playerId = playerId
      freeSeat.name = cleanNick
      freeSeat.online = true
      freeSeat.isBot = false
      room.lastActive = Date.now()
      this.socketRoom.set(playerId, room.code)
      return { ok: true, room, playerId, seatIndex: freeSeat.index, role: 'player' }
    }

    // 否则进观战席（满员后禁止以玩家身份进入）
    if (room.spectators.length >= MAX_SPECTATORS) return { ok: false, error: 'spectators-full' }
    room.spectators.push({ playerId, name: cleanNick, online: true })
    room.lastActive = Date.now()
    this.socketRoom.set(playerId, room.code)
    return { ok: true, room, playerId, seatIndex: null, role: 'spectator' }
  }

  /** 离开：玩家位可能转 AI 托管，观战直接移除 */
  leave(room, playerId) {
    const seat = room.seats.find((s) => s.playerId === playerId)
    if (seat) {
      if (room.phase === 'playing') {
        // 对局中退出：交给 AI 托管，避免逃跑刷分
        seat.playerId = null
        seat.isBot = true
        seat.online = false
        seat.name = `${seat.name || '玩家'}(托管)`
      } else {
        seat.playerId = null
        seat.isBot = false
        seat.online = false
        seat.name = ''
      }
    }
    const wi = room.spectators.findIndex((s) => s.playerId === playerId)
    if (wi >= 0) room.spectators.splice(wi, 1)
    this.socketRoom.delete(playerId)

    // 房主走了就顺延给下一个真人
    if (room.hostId === playerId) {
      const nextHost = room.seats.find((s) => s.playerId)
      room.hostId = nextHost ? nextHost.playerId : null
    }
    room.lastActive = Date.now()
  }

  /** 掉线：不立刻踢，给一段时间让他回来，超时转 AI */
  markOffline(room, playerId) {
    const seat = room.seats.find((s) => s.playerId === playerId)
    if (seat) seat.online = false
    const watcher = room.spectators.find((s) => s.playerId === playerId)
    if (watcher) watcher.online = false
    room.lastActive = Date.now()

    if (!seat || room.phase !== 'playing') return
    clearTimeout(room.disconnectTimer)
    room.disconnectTimer = setTimeout(() => {
      if (seat.online) return
      seat.playerId = null
      seat.isBot = true
      seat.name = `${seat.name || '玩家'}(托管)`
    }, DISCONNECT_GRACE_MS)
  }

  /** 房间弹幕：广播给房间内所有人（含观战者） */
  addChat(room, { playerId, name, role, text }) {
    const clean = cleanChat(text)
    if (!clean) return null
    const message = {
      id: randomUUID(),
      playerId,
      name: cleanName(name) || '玩家',
      role, // host | player | spectator
      text: clean,
      ts: Date.now(),
    }
    room.chat.push(message)
    if (room.chat.length > MAX_CHAT_KEEP) room.chat.shift()
    room.lastActive = Date.now()
    return message
  }
}

export { MAX_SPECTATORS, MAX_CHAT_LEN, IDLE_MS }
