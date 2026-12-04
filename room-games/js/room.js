// 房间页：把服务端下发的状态渲染成"牌桌"。
// 手牌可见性完全由服务端控制（别人的 hand 是 null），这里只负责显示。
(function () {
  const $ = (id) => document.getElementById(id)
  const params = new URLSearchParams(location.search)
  const code = (params.get('code') || '').toUpperCase()
  const joinInfo = (() => {
    try { return JSON.parse(sessionStorage.getItem('rg.join') || '{}') } catch (e) { return {} }
  })()

  const RANK_ORDER = { 3:3,4:4,5:5,6:6,7:7,8:8,9:9,10:10,J:11,Q:12,K:13,A:14,2:15,小王:16,大王:17 }

  let snap = null
  let picked = new Set()
  let sortDesc = false
  let chatOpen = true
  let myName = joinInfo.name || ''

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const isRed = (c) => c.suit === '♥' || c.suit === '♦'

  // ── 座位映射：我 / 左家 / 右家 ─────────────────────
  function seatMap() {
    const st = snap && snap.state
    const me = st ? st.mySeat : -1
    if (me >= 0) return { me, left: (me + 1) % 3, right: (me + 2) % 3 }
    return { me: -1, left: 1, right: 2 }
  }

  // ── 牌面 ────────────────────────────────────────────
  function cardEl(c, idx, cls) {
    if (!c) return '<div class="dz-card" style="opacity:.25"></div>'
    const cls2 = ['dz-card', isRed(c) ? 'red' : '', c.suit === 'joker' ? 'joker' : '', cls || ''].join(' ')
    return `<div class="${cls2}" data-id="${esc(c.id)}">
      <span class="r">${esc(c.label)}</span><span class="s">${c.suit === 'joker' ? '★' : esc(c.suit)}</span></div>`
  }

  // ── 弹幕 ────────────────────────────────────────────
  function flyDanmaku(m) {
    const el = document.createElement('div')
    el.className = 'fly'
    el.textContent = `${m.name}：${m.text}`
    el.style.top = 8 + Math.random() * 55 + 'vh'
    el.style.color = m.role === 'spectator' ? '#8fd3a6' : Math.random() < 0.5 ? '#f3ece2' : '#f0c07a'
    el.style.animationDuration = 7 + Math.random() * 4 + 's'
    $('danmaku').appendChild(el)
    setTimeout(() => el.remove(), 12000)
  }

  function renderChat() {
    const list = snap ? snap.chat : []
    $('chat-count').textContent = String(list.length)
    if (list.length === 0) { $('chat-body').innerHTML = '<div class="empty">还没有人说话</div>'; return }
    const roleLabel = (r) => (r === 'host' ? '房主' : r === 'player' ? '玩家' : '观战')
    $('chat-body').innerHTML = list.slice(-40).map((m) =>
      `<div class="msg"><span class="who ${m.role === 'spectator' ? 'spectator' : ''}">${esc(m.name)}<span style="opacity:.6">[${roleLabel(m.role)}]</span></span>${esc(m.text)}</div>`
    ).join('')
    $('chat-body').scrollTop = $('chat-body').scrollHeight
  }

  // ── 主渲染 ──────────────────────────────────────────
  function render() {
    if (!snap) return
    const st = snap.state
    const map = seatMap()
    const isSpectator = snap.viewer && snap.viewer.role === 'spectator'

    $('room-code').textContent = snap.code
    $('spec-count').textContent = String((snap.spectators || []).length)
    $('title').textContent = `${snap.gameName} · 房间 ${snap.code}`

    // 阶段
    const phaseText = {
      waiting: '等待开局',
      bidding: '叫地主阶段',
      robbing: '抢地主阶段',
      playing: '对局进行中',
      over: '本局结束',
    }[snap.phase === 'over' ? 'over' : st ? st.phase : 'waiting'] || '等待开局'
    $('phase-chip').textContent = phaseText

    // 倍数 + 构成
    if (st) {
      $('mult-val').textContent = st.multiplier
      $('base-score').textContent = st.baseScore || 1
      $('mult-detail').innerHTML = (st.parts || []).map((p) => `${esc(p.label)} <i>×${p.times}</i>`).join(' · ')
    }

    // 积分板（来自跨局的 match）
    const match = st && st.match
    const names = [0, 1, 2].map((i) => (snap.seats[i] ? snap.seats[i].name || `座位${i + 1}` : `座位${i + 1}`))
    if (match) {
      $('scoreboard').innerHTML = [0, 1, 2].map((i) => {
        const pts = match.points[i]
        const mine = i === map.me
        const lord = st.landlord === i
        return `<div class="dz-score ${mine ? 'me' : ''} ${lord ? 'landlord' : ''}">
          <span class="nm">${esc(names[i])}</span>
          <span class="wl">${match.wins[i]}胜${match.losses[i]}负</span>
          <span class="pt ${pts >= 0 ? 'up' : 'down'}">${pts >= 0 ? '+' : ''}${pts}</span></div>`
      }).join('')
    } else {
      $('scoreboard').innerHTML = ''
    }

    // 座位
    const drawSeat = (side, idx) => {
      const seat = snap.seats[idx] || {}
      const s = st && st.seats ? st.seats[idx] : null
      const canEdit = snap.viewer && snap.viewer.role === 'host' && (!st || st.phase === 'over' || snap.phase === 'waiting')
      $(`nm-${side}`).innerHTML = `<span class="txt">${esc(seat.name || (seat.occupied ? '玩家' : '空位'))}</span>` +
        (seat.isHost ? '<span class="dz-tag landlord">房主</span>' : '') +
        (seat.isBot ? '<span class="dz-tag bot">托管</span>' : '') +
        (st && st.landlord === idx ? '<span class="dz-tag landlord">地主</span>' : '') +
        (seat.isBot && canEdit ? `<button class="dz-kick" data-seat="${idx}" title="移除这个 AI">×</button>` : '')
      const av = $(`av-${side}`)
      av.textContent = (seat.name || '?').slice(0, 2)
      $(`seat-${side}`).classList.toggle('is-landlord', st && st.landlord === idx)
      $(`seat-${side}`).classList.toggle('is-active', st && st.activeSeat === idx)
      const count = s ? s.count : 0
      $(`ct-${side}`).textContent = seat.occupied ? `${count} 张` : '空位'
      const backs = Math.min(count, 6)
      $(`backs-${side}`).innerHTML = Array.from({ length: backs }, () => '<i class="bk"></i>').join('')
    }
    drawSeat('left', map.left)
    drawSeat('right', map.right)

    // 底牌：地主或结束后可见
    const revealBottom = st && (st.landlord === map.me || st.phase === 'over')
    if (st && revealBottom && st.bottom && st.bottom[0]) {
      $('bottom-cards').innerHTML = '<span class="lbl">底牌</span>' + st.bottom.map((c) => cardEl(c, 0, 'play')).join('')
    } else {
      $('bottom-cards').innerHTML = '<span class="lbl">底牌</span><i class="dz-back"></i><i class="dz-back"></i><i class="dz-back"></i>'
    }

    // 桌面中央：上一手出的牌（这些是已亮出的牌，观战者也能看）
    const last = st && st.lastPlay
    if (last) {
      $('center-who').textContent = `${names[last.seat] || '玩家'} 出：`
      $('play-cards').innerHTML = last.cards.map((c) => cardEl(c, 0, 'play')).join('')
    } else {
      $('center-who').textContent = st && st.phase === 'playing' ? '等待出牌' : '还没人出牌'
      $('play-cards').innerHTML = '<div class="empty">桌面中央</div>'
    }

    // 气泡：服务端下发的"最近动作"
    ;['left', 'right', 'me'].forEach((side) => { $(`bubble-${side}`).style.display = 'none' })
    const la = st && st.lastAction
    if (la) {
      const side = la.seat === map.me ? 'me' : la.seat === map.left ? 'left' : 'right'
      const el = $(`bubble-${side}`)
      el.textContent = la.text
      el.className = 'dz-bubble ' + side + (la.tone ? ' ' + la.tone : '')
      el.style.display = 'block'
    }

    // 轮到谁：自己的回合要非常显眼
    const activeSeatNum = st ? st.activeSeat : -1
    const hintEl = $('turn-hint')
    let hintText = '等待开局'
    let hintMine = false
    if (snap.phase === 'waiting') {
      hintText = isSpectator ? '等待房主开局' : (snap.viewer.role === 'host' ? '点「开始游戏」开局' : '等待房主开局')
    } else if (st) {
      const who = names[activeSeatNum] || '玩家'
      if (st.phase === 'bidding') { hintText = activeSeatNum === map.me ? '轮到你 · 叫地主' : `等待 ${who} 叫地主…`; hintMine = activeSeatNum === map.me }
      else if (st.phase === 'robbing') { hintText = activeSeatNum === map.me ? '轮到你 · 抢地主' : `等待 ${who} 抢地主…`; hintMine = activeSeatNum === map.me }
      else if (st.phase === 'playing') { hintText = activeSeatNum === map.me ? '轮到你 · 出牌' : `等待 ${who} 出牌…`; hintMine = activeSeatNum === map.me }
      else if (st.phase === 'over') { hintText = '本局结束' }
    }
    if (hintEl.textContent !== hintText) hintEl.textContent = hintText
    hintEl.className = 'dz-turn' + (hintMine ? ' mine' : '')
    // 标题也提示，切到别的标签页也能看到
    document.title = (hintMine ? '（轮到你）' : '') + `${snap.gameName} · 房间 ${snap.code}`

    // 我的手牌
    const meSeat = st && st.seats ? st.seats[map.me] : null
    const myHand = meSeat && meSeat.hand ? meSeat.hand : []
    const myRole = snap.viewer && snap.viewer.role
    $('me-name').textContent = (map.me >= 0 ? names[map.me] : '观战中') + (myRole === 'host' ? '  [房主]' : myRole === 'spectator' ? '  [观战]' : '')
    if (isSpectator || map.me < 0) {
      $('hand').innerHTML = '<span style="font-size:11.5px;color:var(--muted);padding:10px 0">观战视角：所有人的手牌都不可见，只能看到牌背和张数。</span>'
    } else {
      const dir = sortDesc ? -1 : 1
      const sorted = myHand.map((c, i) => ({ c, i })).filter((x) => x.c)
        .sort((a, b) => dir * ((RANK_ORDER[a.c.label] || 0) - (RANK_ORDER[b.c.label] || 0)))
      $('hand').innerHTML = sorted.map(({ c }) => cardEl(c, 0, picked.has(c.id) ? 'picked' : '')).join('')
      $('hand').querySelectorAll('.dz-card[data-id]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.dataset.id
          picked.has(id) ? picked.delete(id) : picked.add(id)
          render()
        })
      })
    }
    $('btn-sort').textContent = sortDesc ? '大 → 小' : '小 → 大'

    // 操作
    renderActions(st, map, isSpectator)

    // 结算按钮：显示已同意人数
    const settle = snap.settle || { votes: 0, needed: 1 }
    $('btn-settle').textContent = settle.votes > 0 ? `结算 ${settle.votes}/${settle.needed}` : '结算'
    $('btn-settle').disabled = Boolean(isSpectator)

    // AI 难度 / 加 AI（房主可用）
    const isHost2 = snap.viewer && snap.viewer.role === 'host'
    const editable = !st || st.phase === 'over' || snap.phase === 'waiting'
    $('difficulty').value = snap.difficulty || 'normal'
    $('difficulty').disabled = !isHost2
    $('btn-add-bot').style.display = isHost2 && editable ? '' : 'none'

    // 逐局战绩
    renderHistory(match, names, map)

    renderChat()
  }

  function renderActions(st, map, isSpectator) {
    const acts = $('actions')
    acts.innerHTML = ''
    if (isSpectator) {
      acts.innerHTML = '<span style="font-size:11.5px;color:var(--muted)">观战中，不能进行操作</span>'
      return
    }
    const isHost = snap.viewer && snap.viewer.role === 'host'
    const add = (text, cls, onClick, disabled) => {
      const b = document.createElement('button')
      b.textContent = text
      if (cls) b.className = cls
      b.disabled = Boolean(disabled)
      b.addEventListener('click', onClick)
      acts.appendChild(b)
    }
    const tip = (t) => { const s = document.createElement('span'); s.style.cssText = 'font-size:11.5px;color:var(--muted)'; s.textContent = t; acts.appendChild(s) }

    if (snap.phase === 'waiting') {
      if (isHost) add('开始游戏（空位补 AI）', 'gold', () => doAction({}, 'game:start'))
      else tip('等房主开局…')
      return
    }
    if (!st) return

    if (st.phase === 'bidding') {
      const mine = st.activeSeat === map.me
      add('叫地主', 'gold', () => doAction({ action: { call: true } }), !mine)
      add('不叫', '', () => doAction({ action: { call: false } }), !mine)
      if (!mine) tip('等待其他人叫地主…')
      return
    }
    if (st.phase === 'robbing') {
      const mine = st.activeSeat === map.me
      add('抢地主', 'gold', () => doAction({ action: { rob: true } }), !mine)
      add('不抢', '', () => doAction({ action: { rob: false } }), !mine)
      if (!mine) tip('等待其他人抢地主…')
      return
    }
    if (st.phase === 'playing') {
      const mine = st.activeSeat === map.me
      add('不出', '', () => doAction({ action: { pass: true } }), !mine || !st.canPass)
      add(picked.size ? `出牌（${picked.size}）` : '出牌', 'gold', () => doAction({ action: { cards: [...picked] } }), !mine || picked.size === 0)
      if (!mine) tip('等待其他人出牌…')
      return
    }
    if (st.phase === 'over') {
      if (isHost) add('开始下一局', 'gold', () => doAction({}, 'game:restart'))
      else tip('本局结束，等房主开下一局…')
    }
  }

  function renderHistory(match, names, map) {
    if (!match) { $('history-count').textContent = '0 局'; $('history-body').innerHTML = ''; return }
    $('history-count').textContent = match.rounds.length + ' 局'
    $('h-me').textContent = map.me >= 0 ? names[map.me] : '我'
    $('h-l').textContent = names[map.left]
    $('h-r').textContent = names[map.right]
    $('history-body').innerHTML = match.rounds.map((r) => {
      const cols = [map.me, map.left, map.right].map((seat) => {
        const d = r.deltas[seat]
        return `<td class="num ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${d}</td>`
      }).join('')
      return `<tr><td>第 ${r.n} 局</td><td>${esc(names[r.landlord])}</td>
        <td>${r.landlordWon ? '地主胜' : '农民胜'}${r.spring ? ' · ' + r.spring : ''}</td>
        <td class="num">x${r.multiplier}</td>${cols}</tr>`
    }).join('')
  }

  // ── 结算弹窗 ────────────────────────────────────────
  function openSettle() {
    const st = snap && snap.state
    const match = st && st.match
    const names = [0, 1, 2].map((i) => (snap.seats[i] ? snap.seats[i].name : `座位${i + 1}`))
    const map = seatMap()
    const rows = [0, 1, 2].map((i) => {
      const w = match ? match.wins[i] : 0
      const l = match ? match.losses[i] : 0
      const p = match ? match.points[i] : 0
      return `<tr class="${i === map.me ? 'me' : ''}">
        <td>${esc(names[i])}${i === map.me ? '（我）' : ''}</td>
        <td class="num">${w}</td><td class="num">${l}</td>
        <td class="num ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '+' : ''}${p}</td></tr>`
    }).join('')
    $('settle-body').innerHTML = `
      <h2 style="margin:0 0 4px;font-size:15px;color:var(--gold)">本场结算</h2>
      <p style="margin:0 0 10px;font-size:11.5px;color:var(--muted);line-height:1.7">
        共 ${match ? match.rounds.length : 0} 局 · 底分 ${st ? st.baseScore : 1}
      </p>
      <table class="dz-settle-table">
        <thead><tr><th>玩家</th><th class="num">胜</th><th class="num">负</th><th class="num">总积分</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin:10px 0 0;font-size:11px;color:var(--muted);line-height:1.7">
        三家合计 0，零和结算，不抽水。全部为虚拟娱乐积分，不可充值、不可提现、不可兑换。
      </p>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
        <button id="settle-close">再看看牌桌</button>
      </div>`
    $('settle').style.display = 'flex'
    $('settle-close').addEventListener('click', () => { $('settle').style.display = 'none' })
  }

  // ── 操作发送 ────────────────────────────────────────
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
          'not-bidding': '现在不是叫地主阶段',
          'not-robbing': '现在不是抢地主阶段',
        }
        banner(map[res.error] || '操作失败：' + res.error)
      } else {
        picked.clear()
        banner('')
      }
    } catch (e) {
      banner('网络异常：' + e.message)
    }
  }

  function banner(text) {
    const el = $('banner')
    if (!text) { el.style.display = 'none'; return }
    el.style.display = 'block'
    el.textContent = text
  }

  // ── 启动 ────────────────────────────────────────────
  async function joinRoom() {
    const res = await Net.emit('room:join', {
      code,
      password: sessionStorage.getItem('rg.pw') || '',
      name: myName || '玩家',
      // 优先用首页刚交接过来的身份（刚建的房必须有这个，否则房主会丢）
      playerId: joinInfo.playerId || sessionStorage.getItem('rg.pid') || undefined,
    })
    if (!res.ok) {
      banner(res.error === 'bad-password' ? '密码不对，请回游戏列表重新输入。' : res.error === 'no-room' ? '房间不存在或已关闭。' : '加入失败：' + res.error)
      return false
    }
    sessionStorage.setItem('rg.pid', res.playerId)
    return true
  }

  async function boot() {
    if (!code) { banner('缺少房间号，请回游戏列表重新加入。'); return }
    try {
      await Net.connect()
    } catch (e) {
      banner('连不上服务器：' + e.message)
      return
    }

    const socket = Net.socket
    socket.on('room:update', (data) => {
      snap = data
      // 只保留"还在自己手上"的选中牌，别因为别人出牌就把选择全清掉
      const st = data && data.state
      const seat = st ? st.seats[st.mySeat] : null
      const alive = new Set((seat && seat.hand ? seat.hand : []).filter(Boolean).map((c) => c.id))
      if (alive.size) picked = new Set([...picked].filter((id) => alive.has(id)))
      else picked.clear()
      render()
    })
    socket.on('chat:new', (m) => {
      if (snap) { snap.chat = snap.chat.concat([m]).slice(-40); renderChat() }
      flyDanmaku(m)
    })
    socket.on('match:settled', () => openSettle())
    socket.on('room:closed', () => banner('房间空闲太久已关闭，请回游戏列表重新建房。'))

    // 没有昵称先起名（每局开始前必须起名）
    if (!myName) {
      $('namegate').style.display = 'flex'
      $('name-input').focus()
      $('confirm-name').addEventListener('click', async () => {
        const v = $('name-input').value.trim()
        if (!v) { $('name-hint').textContent = '名字不能为空'; return }
        myName = v
        try { localStorage.setItem('rg.nick', v) } catch (e) {}
        sessionStorage.setItem('rg.join', JSON.stringify({ ...joinInfo, name: v }))
        $('namegate').style.display = 'none'
        await joinRoom()
      })
      $('name-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('confirm-name').click() })
      return
    }
    await joinRoom()
  }

  // 顶栏/工具条交互
  $('copy-code').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(code); banner('房间号已复制：' + code); setTimeout(() => banner(''), 1600) }
    catch (e) { banner('复制失败，请手动复制') }
  })
  $('leave').addEventListener('click', () => { Net.send('room:leave', {}); location.href = 'index.html' })
  $('btn-sort').addEventListener('click', () => { sortDesc = !sortDesc; render() })

  // 加 / 踢 AI、切换难度（服务端会校验只有房主能操作）
  $('btn-add-bot').addEventListener('click', async () => {
    const res = await Net.emit('room:add-bot', {})
    if (!res.ok) banner({ 'no-free-seat': '没有空位了', 'game-running': '对局中不能加 AI', 'not-host': '只有房主能加 AI' }[res.error] || '加 AI 失败：' + res.error)
    else banner('')
  })
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest && e.target.closest('.dz-kick')
    if (!btn) return
    const res = await Net.emit('room:remove-bot', { seat: Number(btn.dataset.seat) })
    if (!res.ok) banner('移除失败：' + res.error); else banner('')
  })
  $('difficulty').addEventListener('change', async (e) => {
    const res = await Net.emit('room:set-difficulty', { level: e.target.value })
    if (!res.ok) banner('只有房主能改难度')
  })
  $('btn-settle').addEventListener('click', async () => {
    try {
      const res = await Net.emit('match:vote-settle', {})
      if (res.ok) {
        if (!res.settled) banner(`已申请结算（${res.votes}/${res.needed}），等其他人同意`)
        else { banner(''); openSettle() }
      }
    } catch (e) { banner('网络异常：' + e.message) }
  })
  $('history-toggle').addEventListener('click', () => {
    const box = $('history')
    box.classList.toggle('open')
    $('history-arrow').textContent = box.classList.contains('open') ? '收起' : '点击查看'
  })
  $('chat-toggle').addEventListener('click', () => {
    chatOpen = !chatOpen
    $('chat').classList.toggle('collapsed', !chatOpen)
    $('chat-arrow').textContent = chatOpen ? '收起' : '展开'
  })
  $('chat-form').addEventListener('submit', (e) => {
    e.preventDefault()
    const input = $('chat-input')
    const text = input.value.trim()
    if (!text) return
    Net.send('chat:send', { text })
    input.value = ''
  })

  window.addEventListener('beforeunload', () => { Net.send('room:leave', {}) })

  boot()
})()
