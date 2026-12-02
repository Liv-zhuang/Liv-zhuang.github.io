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

  window.Net = {
    configured: () => Boolean(serverBase()),

    async connect() {
      await loadClient()
      if (socket && socket.connected) return socket
      if (socket) {
        socket.connect()
        return socket
      }
      socket = window.io(serverBase(), { transports: ['websocket', 'polling'] })
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('connect-timeout')), 8000)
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
