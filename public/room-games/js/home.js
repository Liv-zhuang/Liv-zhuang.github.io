// 首页：选游戏 + 创建/加入房间
(function () {
  // 游戏目录：和「即将上线」的区分开，不给假入口
  const GAMES = [
    { id: 'doudizhu', name: '斗地主', desc: '3 人 · 叫地主 · 炸弹翻倍 · 积分制', ready: true },
    { id: 'guandan', name: '掼蛋', desc: '4 人两副牌 · 进贡还贡 · 升级制', ready: false },
    { id: 'holdem', name: '德州扑克', desc: '2~10 人 · 虚拟筹码 · 纯娱乐', ready: false },
    { id: 'mahjong', name: '红中麻将', desc: '4 人 · 红中癞子 · 番型计分', ready: false },
  ]

  let currentGame = 'doudizhu'

  // 从游戏广场点进来时带 ?game=xxx，可以直接选好
  try {
    const wanted = new URLSearchParams(location.search).get('game')
    if (wanted && GAMES.some((g) => g.id === wanted && g.ready)) currentGame = wanted
  } catch (e) {}

  const $ = (id) => document.getElementById(id)
  const nickEl = $('nick')
  const passEl = $('pass')
  const codeEl = $('code')
  const joinPassEl = $('joinpass')

  // 昵称记在本地，下次进来不用重填
  try {
    nickEl.value = localStorage.getItem('rg.nick') || ''
  } catch (e) {}

  function renderGames() {
    $('games').innerHTML = GAMES.map(
      (g) => `
      <button class="game ${g.ready ? '' : 'soon'}" data-id="${g.id}" ${g.ready ? '' : 'disabled'}>
        <strong>${g.name} ${g.ready ? '' : '· 即将上线'}</strong>
        <span>${g.desc}</span>
      </button>`,
    ).join('')
    document.querySelectorAll('.game').forEach((el) => {
      el.addEventListener('click', () => {
        if (el.disabled) return
        currentGame = el.dataset.id
        document.querySelectorAll('.game').forEach((x) => x.style.borderColor = '')
        el.style.borderColor = 'var(--accent)'
      })
    })
    // 高亮当前选中的游戏
    document.querySelectorAll('.game').forEach((x) => {
      if (x.dataset.id === currentGame) x.style.borderColor = 'var(--accent)'
    })
  }

  function saveNick() {
    try {
      localStorage.setItem('rg.nick', nickEl.value.trim())
    } catch (e) {}
  }

  function goRoom(code, role, playerId) {
    // 交接信息写在 sessionStorage，room.html 读它来加入房间
    // ⚠️ 必须同时写 rg.pid：房间页优先用它，否则第二次建房会带着上一间的旧身份进去（房主丢）
    if (playerId) {
      try {
        sessionStorage.setItem('rg.pid', playerId)
      } catch (e) {}
    }
    sessionStorage.setItem('rg.join', JSON.stringify({ code, role, playerId, game: currentGame, name: nickEl.value.trim() }))
    location.href = 'room.html?code=' + encodeURIComponent(code)
  }

  $('btn-create').addEventListener('click', async () => {
    const hint = $('create-hint')
    hint.textContent = ''
    if (!Net.configured()) {
      hint.textContent = '未配置服务器'
      return
    }
    const name = nickEl.value.trim() || '房主'
    saveNick()
    hint.textContent = '连接中…'
    try {
      await Net.connect()
      const res = await Net.emit('room:create', { game: currentGame, name, password: passEl.value.trim() })
      if (!res.ok) {
        hint.textContent = '创建失败：' + (res.error || 'unknown')
        return
      }
      goRoom(res.code, 'host', res.playerId)
    } catch (e) {
      hint.textContent = '连不上服务器：' + e.message
    }
  })

  $('btn-join').addEventListener('click', async () => {
    const hint = $('join-hint')
    hint.textContent = ''
    const code = codeEl.value.trim().toUpperCase()
    if (!code) {
      hint.textContent = '请填房间号'
      return
    }
    if (!Net.configured()) {
      hint.textContent = '未配置服务器'
      return
    }
    saveNick()
    hint.textContent = '连接中…'
    try {
      await Net.connect()
      const playerId = sessionStorage.getItem('rg.pid') || undefined
      const res = await Net.emit('room:join', { code, password: joinPassEl.value.trim(), name: nickEl.value.trim() || '玩家', playerId })
      if (!res.ok) {
        hint.textContent =
          res.error === 'bad-password' ? '密码不对' : res.error === 'no-room' ? '房间不存在' : res.error === 'spectators-full' ? '观战席满了' : '加入失败：' + res.error
        return
      }
      sessionStorage.setItem('rg.pid', res.playerId)
      goRoom(code, res.role, res.playerId)
    } catch (e) {
      hint.textContent = '连不上服务器：' + e.message
    }
  })

  renderGames()
  if (!Net.configured()) $('server-warning').style.display = 'block'
})()
