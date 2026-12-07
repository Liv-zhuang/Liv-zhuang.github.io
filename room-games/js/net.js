// 联机封装：动态加载 socket.io 客户端（从自己的服务端取，不依赖第三方 CDN）
// 没配置服务器时直接返回错误，不假装能连上。
(function () {
  let socket = null
  let loading = null

  function serverBase() {
    return (window.GAME_SERVER || '').replace(/\/+$/, '')
  }

  function loadClient() {
    if (window.io) return Promise.resolve()
    if (loading) return loading
    const base = serverBase()
    loading = new Promise((resolve, reject) => {
      if (!base) {
        reject(new Error('no-server'))
        return
      }
      const script = document.createElement('script')
      script.src = base + '/socket.io/socket.io.js'
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('load-failed'))
      document.head.appendChild(script)
    })
    return loading
  }

  // Render / Railway 免费实例会休眠：先打一次 /health 把它叫醒，再连 socket
  function warmup() {
    const base = serverBase()
    if (!base) return Promise.resolve()
    return fetch(base + '/health', { cache: 'no-store' })
      .then((r) => r.ok)
      .catch(() => false)
  }

  window.Net = {
    configured: () => Boolean(serverBase()),

    async connect() {
      await loadClient()
      if (socket && socket.connected) return socket
      if (socket) {
        socket.connect()
        return socket
      }

      await warmup() // 冷启动时这一步会等十几秒，值得

      socket = window.io(serverBase(), {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 10,
      })
      await new Promise((resolve, reject) => {
        // 免费实例首次唤醒可能要 30 秒，给足时间
        const t = setTimeout(() => reject(new Error('connect-timeout')), 25000)
        socket.once('connect', () => {
          clearTimeout(t)
          resolve()
        })
        socket.once('connect_error', (err) => {
          clearTimeout(t)
          reject(err)
        })
      })
      return socket
    },

    get socket() {
      return socket
    },

    emit(event, payload) {
      return new Promise((resolve, reject) => {
        if (!socket) {
          reject(new Error('not-connected'))
          return
        }
        const timer = setTimeout(() => reject(new Error('ack-timeout')), 8000)
        socket.emit(event, payload, (res) => {
          clearTimeout(timer)
          resolve(res || { ok: false })
        })
      })
    },

    // 没有 ack 的发送（弹幕）
    send(event, payload) {
      if (socket) socket.emit(event, payload)
    },
  }
})()
