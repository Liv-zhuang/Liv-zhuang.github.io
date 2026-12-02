// 造一个已经在打的对局，供前端联调：把房间号写到临时文件，然后挂住
import { io } from 'socket.io-client'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3999'
const socket = io(BASE, { transports: ['websocket'] })

socket.on('connect', async () => {
  const created = await new Promise((r) => socket.emit('room:create', { game: 'doudizhu', name: '房主', password: '' }, r))
  if (!created.ok) {
    console.log('create failed', created)
    process.exit(1)
  }
  await new Promise((r) => socket.emit('game:start', {}, r))
  writeFileSync(join(tmpdir(), 'rg-code.txt'), created.code, 'utf8')
  console.log('CODE=' + created.code)
  // 发一条弹幕，方便验证弹幕层
  setTimeout(() => socket.emit('chat:send', { text: '欢迎来看牌' }), 800)
})

setTimeout(() => process.exit(0), 120000)
