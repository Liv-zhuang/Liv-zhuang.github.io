import { io } from 'socket.io-client'
const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3999'
const mk = () => io(BASE, { transports: ['websocket'], forceNew: true })
const emit = (s, ev, p) => new Promise(r => s.emit(ev, p, r))
const wait = (ms) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const check = (n, ok, extra='') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n, ok ? '' : extra) }

const a = mk(); await new Promise(r => a.on('connect', r))
const c = await emit(a, 'room:create', { game: 'doudizhu', name: '房主甲', password: '' })
check('建房返回 host', c.role === 'host', c.role)

const j1 = await emit(a, 'room:join', { code: c.code, name: '房主甲', playerId: c.playerId })
check('建房后 join 仍是 host', j1.role === 'host', JSON.stringify(j1))

a.emit('room:leave', {})
await wait(700)

const j2 = await emit(a, 'room:join', { code: c.code, name: '房主甲', playerId: c.playerId })
check('离开后原房间号还能进', j2.ok === true, JSON.stringify(j2))
check('离开后重新进入仍是房主', j2.role === 'host', JSON.stringify(j2))

// 另建一间，房主离开且没人回来 → 新人进来自动接管房主
const r2 = await emit(a, 'room:create', { game: 'doudizhu', name: '临时房主', password: '' })
a.emit('room:leave', {})
await wait(700)
const b = mk(); await new Promise(r => b.on('connect', r))
const j3 = await emit(b, 'room:join', { code: r2.code, name: '新房主', playerId: 'brand-new-id' })
check('房主离开后新人自动接管房主', j3.ok && j3.role === 'host', JSON.stringify(j3))

const c2 = await emit(b, 'room:create', { game: 'doudizhu', name: '房主乙', password: '' })
check('再建新房是新房主', c2.ok && c2.role === 'host', JSON.stringify(c2))

console.log(`\n${pass}/${pass+fail} passed`)
process.exit(fail ? 1 : 0)