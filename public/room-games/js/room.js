// 房间页：只负责渲染服务端下发的状态 + 把操作发回去。
// 手牌可见性完全由服务端控制：观战者拿到的 hand 全是 null，这里据此显示牌背。
(function () {
  const $ = (id) => document.getElementById(id)
  const params = new URLSearchParams(location.search)
  const code = (params.get('code') || '').toUpperCase()
  const joinInfo = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('rg.join') || '{}')
    } catch (e) {
      return {}
    }
  })()

  let snap = null // 最近一次房间快照
  let picked = new Set() // 已选中的牌 id
  let chatOpen = true

  const SUIT_RED = ['♥', '♦']

  // ── 弹幕：飞到屏幕上 + 侧栏记录 ─────────────────────
  function flyDanmaku(message) {
    const layer = $('danmaku')
    const el = document.createElement('div')
    el.className = 'fly'
    el.textContent = `${message.name}：${message.text}`
    el.style.top = 8 + Math.random() * 60 + 'vh'
    el.style.color = message.role === 'spectator' ? '#8fd3a6' : Math.random() < 0.5 ? '#f3ece2' : '#f0c07a'
    el.style.animationDuration = 7 + Math.random() * 4 + 's'
    layer.appendChild(el)
    setTimeout(() => el.remove(), 12000)
  }

  function roleLabel(role) {
    return role === 'host' ? '房主' : role === 'player' ? '玩家' : '观战'
  }

  function renderChat() {
    const list = snap ? snap.chat : []
    $('chat-count').textContent = String(list.length)
    const body = $('chat-body')
    if (list.length === 0) {
      body.innerHTML = '<div class="empty">还没有人说话</div>'
      return
    }
    body.innerHTML = list
      .slice(-40)
      .map(
        (m) =>
          `<div class="msg"><span class="who ${m.role === 'spectator' ? 'spectator' : ''}">${esc(m.name)}<span style="opacity:.6">[${roleLabel(m.role)}]</span></span>${esc(m.text)}</div>`,
      )
      .join('')
    body.scrollTop = body.scrollHeight
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  }

  // ── 渲染房间 ────────────────────────────────────────
  function render() {
    if (!snap) return
    const st = snap.state
    const me = snap.viewer || {}
    const isSpectator = me.role === 'spectator'

    $('title').textContent = `${snap.gameName} · 房间 ${snap.code}`
    $('room-code').textContent = snap.code
    $('room-pw').textContent = snap.hasPassword ? '密码已设置' : '公开房间'
    $('copy-pw').style.display = snap.hasPassword ? '' : 'none'

    // 座位
    $('seats').innerHTML = snap.seats
      .map((s, i) => {
        const land = st && st.landlord === i
        const mine = me.seatIndex === i
        const tags = [
          s.isHost ? '<span class="badge host">房主</span>' : '',
          s.isBot ? '<span class="badge bot">托管</span>' : '',
          mine ? '<span class="badge guest">我</span>' : '',
          land ? '<span class="badge host">地主</span>' : '',
        ].join('')
        const who = s.name || (s.occupied ? '玩家' : '空位')
        const count = st && st.seats[i] ? st.seats[i].count : 0
        const active = st && st.activeSeat === i
        return `<div class="seat ${mine ? 'me' : ''} ${land ? 'landlord' : ''}" ${active ? 'style="border-color:var(--ok)"' : ''}>
          <div class="who">${esc(who)}${tags}</div>
          <div class="meta">${s.occupied ? (snap.phase === 'playing' || snap.phase === 'over' ? count + ' 张' : '已就座') : '空位'}</div>
        </div>`
      })
      .join('')

    // 观战列表
    const specs = snap.spectators || []
    $('spec-count').textContent = String(specs.length)
    $('spectators').innerHTML = specs.length
      ? specs.map((s) => `${esc(s.name)}${s.online ? '' : '（离线）'}`).join(' · ')
      : '还没有观战者'

    // 阶段
    $('phase-title').textContent =
      snap.phase === 'waiting' ? '等待开局' : snap.phase === 'over' ? '本局结束' : st && st.phase === 'bidding' ? '叫地主阶段' : '对局进行中'

    // 桌面中央：上一手出的牌（这些牌已经亮出来了，观战者也能看）
    const last = st && st.lastPlay
    $('center').innerHTML = last
      ? `<span class="hint">${esc(snap.seats[last.seat]?.name || '')} 出：</span>` + last.cards.map(cardHtml).join('')
      : '<span class="hint">还没有出牌</span>'

    // 我的手牌（观战者/非本回合：只会拿到 null，渲染成牌背）
    const mySeat = st ? st.mySeat : -1
    const myCards = st && mySeat >= 0 ? st.seats[mySeat].hand : []
    $('hand-title').textContent = isSpectator
      ? '观战视角：所有人手牌不可见'
      : mySeat >= 0
        ? '我的手牌（点击选中）'
        : '你正在观战'

    if (isSpectator) {
      $('hand').innerHTML = mySeat >= 0 ? '' : '<span class="hint">观战者看不到任何未亮出的手牌，只能牌背示意。</span>' +
        (st ? st.seats.map((s) => `<span class="cardback" title="${esc(s.name)}"></span>`).join('') : '')
    } else {
      $('hand').innerHTML = myCards
        .map((c) =>
          c
            ? `<div class="cardface ${SUIT_RED.includes(c.suit) ? 'red' : ''} ${picked.has(c.id) ? 'picked' : ''}" data-id="${c.id}">
                 <span class="rank">${esc(c.label)}</span><span class="suit">${esc(c.suit)}</span>
               </div>`
            : '<div class="cardback"></div>',
        )
        .join('')
      document.querySelectorAll('#hand .cardface').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.dataset.id
          if (picked.has(id)) picked.delete(id)
          else picked.add(id)
          render()
        })
      })
    }

    // 操作区
    const actions = $('actions')
    actions.innerHTML = ''
    if (snap.phase === 'waiting') {
      if (me.role === 'host') actions.appendChild(btn('开始游戏（空位自动补 AI）', 'primary', () => doAction({}, 'game:start')))
      else actions.appendChild(hint('等房主开局…'))
    } else if (st && st.phase === 'bidding' && mySeat >= 0) {
      const myTurn = st.activeSeat === mySeat
      actions.appendChild(btn('叫地主', 'primary', () => doAction({ action: { call: true } }), !myTurn))
      actions.appendChild(btn('不叫', '', () => doAction({ action: { call: false } }), !myTurn))
      if (!myTurn) actions.appendChild(hint('等待其他人叫地主…'))
    } else if (st && st.phase === 'playing' && mySeat >= 0) {
      const myTurn = st.activeSeat === mySeat
      actions.appendChild(btn('出牌', 'primary', () => doAction({ action: { cards: [...picked] } }), !myTurn || picked.size === 0))
      actions.appendChild(btn('不出', '', () => doAction({ action: { pass: true } }), !myTurn || !st.canPass))
      if (!myTurn) actions.appendChild(hint('等待其他人出牌…'))
    } else if (snap.phase === 'over') {
      if (me.role === 'host') actions.appendChild(btn('再来一局', 'primary', () => doAction({}, 'game:restart')))
      else actions.appendChild(hint('等房主开下一局…'))
    }
    if (isSpectator) actions.appendChild(hint('观战中，不能进行操作'))

    // 结算
    const result = st && st.result
    if (result) {
      const names = snap.seats.map((s) => s.name || '空位')
      $('result').style.display = ''
      $('result').innerHTML =
        `<div style="color:var(--accent);font-weight:700;margin-bottom:6px">${esc(result.summary)}</div>` +
        [0, 1, 2]
          .map((i) => {
            const d = result.deltas[i]
            return `<div class="delta">${esc(names[i])}：<span class="${d >= 0 ? 'plus' : 'minus'}">${d >= 0 ? '+' : ''}${d}</span>　累计 ${result.scores[i]}</div>`
          })
          .join('')
    } else {
      $('result').style.display = 'none'
    }

    // 日志
    $('log').innerHTML = st && st.log ? st.log.slice(-8).map((l) => `<div>${esc(l)}</div>`).join('') : ''

    renderChat()
  }

  function cardHtml(c) {
    return `<div class="cardface small ${SUIT_RED.includes(c.suit) ? 'red' : ''}"><span class="rank">${esc(c.label)}</span><span class="suit">${esc(c.suit)}</span></div>`
  }
  function btn(text, cls, onClick, disabled) {
    const b = document.createElement('button')
    b.textContent = text
    if (cls) b.className = cls
    b.disabled = Boolean(disabled)
    b.addEventListener('click', onClick)
    return b
  }
  function hint(text) {
    const s = document.createElement('span')
    s.className = 'hint'
    s.textContent = text
    return s
  }

  async function doAction(payload, event) {
    try {
      const res = await Net.emit(event || 'game:action', payload)
      if (!res.ok) {
        const map = {
          'not-your-turn': '还没轮到你',
          'too-small': '出的牌压不过上家',
          'bad-combo': '不是合法牌型',
          'cannot-pass': '你是本轮领出，不能不出',
          'card-not-in-hand': '手牌已变化，请刷新',
          'not-host': '只有房主能操作',
        }
        showBanner(map[res.error] || '操作失败：' + res.error)
      } else {
        picked.clear()
        showBanner('')
      }
    } catch (e) {
      showBanner('网络异常：' + e.message)
    }
  }

  function showBanner(text) {
    const el = $('banner')
    if (!text) {
      el.style.display = 'none'
      return
    }
    el.style.display = 'block'
    el.textContent = text
  }

  // ── 启动 ────────────────────────────────────────────
  async function boot() {
    if (!code) {
      $('banner').style.display = 'block'
      $('banner').textContent = '缺少房间号，请回游戏列表重新加入。'
      return
    }
    try {
      await Net.connect()
    } catch (e) {
      $('banner').style.display = 'block'
      $('banner').textContent = '连不上服务器：' + e.message
      return
    }

    const socket = Net.socket
    socket.on('room:update', (data) => {
      snap = data
      picked.clear()
      render()
    })
    socket.on('chat:new', (message) => {
      if (snap) {
        snap.chat = snap.chat.concat([message]).slice(-40)
        renderChat()
      }
      flyDanmaku(message)
    })
    socket.on('room:closed', () => {
      $('banner').style.display = 'block'
      $('banner').textContent = '房间空闲太久已关闭，请回游戏列表重新建房。'
    })

    // 用首页交接过来的身份加入
    const playerId = sessionStorage.getItem('rg.pid') || joinInfo.playerId || undefined
    const res = await Net.emit('room:join', {
      code,
      password: sessionStorage.getItem('rg.pw') || '',
      name: joinInfo.name || '玩家',
      playerId,
    })
    if (!res.ok) {
      $('banner').style.display = 'block'
      $('banner').textContent =
        res.error === 'bad-password' ? '密码不对，请回游戏列表重新输入。' : res.error === 'no-room' ? '房间不存在或已关闭。' : '加入失败：' + res.error
      return
    }
    sessionStorage.setItem('rg.pid', res.playerId)

    window.addEventListener('beforeunload', () => {
      Net.send('room:leave', {})
    })
  }

  // 复制房间号 / 密码
  $('copy-code').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(snap ? snap.code : code)
      showBanner('房间号已复制：' + (snap ? snap.code : code))
      setTimeout(() => showBanner(''), 1800)
    } catch (e) {
      showBanner('复制失败，请手动选中复制')
    }
  })
  $('copy-pw').addEventListener('click', async () => {
    const pw = prompt('房间密码（手动复制）：', sessionStorage.getItem('rg.pw') || '')
    if (pw) {
      try {
        await navigator.clipboard.writeText(pw)
        showBanner('密码已复制')
        setTimeout(() => showBanner(''), 1800)
      } catch (e) {}
    }
  })
  $('leave').addEventListener('click', () => {
    Net.send('room:leave', {})
    location.href = 'index.html'
  })

  // 弹幕面板收起/展开
  $('chat-toggle').addEventListener('click', () => {
    chatOpen = !chatOpen
    $('chat').classList.toggle('collapsed', !chatOpen)
    $('chat-arrow').textContent = chatOpen ? '收起' : '展开'
  })

  $('chat-form').addEventListener('submit', (e) => {
    e.preventDefault()
    const input = $('chat-input')
    const text = input.value.trim()
    if (!text) return // 空消息直接不发
    Net.send('chat:send', { text })
    input.value = ''
  })

  boot()
})()
