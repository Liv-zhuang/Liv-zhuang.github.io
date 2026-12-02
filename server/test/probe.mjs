import { io } from 'socket.io-client'
const s = io('https://room-games-server.onrender.com', { transports: ['websocket'], timeout: 30000 })
const emit = (ev,p)=>new Promise(r=>s.emit(ev,p,r))
s.on('connect', async () => {
  const c = await emit('room:create',{game:'doudizhu',name:'探针',password:''})
  console.log('create:', c.ok, c.code)
  const v = await emit('match:vote-settle',{})
  console.log('vote-settle:', JSON.stringify(v))
  console.log(v && v.ok ? 'NEW_CODE' : 'OLD_CODE')
  process.exit(0)
})
s.on('connect_error', e => { console.log('connect_error', e.message); process.exit(1) })
setTimeout(()=>{console.log('timeout-after-40s');process.exit(1)}, 40000)