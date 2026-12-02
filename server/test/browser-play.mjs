// CDP：建房 → 加 2 个 AI → 开局 → 叫地主 → 轮到我时选一张牌打出去
import http from 'node:http'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const targets = () =>
  new Promise((res, rej) => {
    http.get('http://127.0.0.1:9229/json', (r) => {
      let b = ''
      r.on('data', (c) => (b += c))
      r.on('end', () => res(JSON.parse(b)))
    }).on('error', rej)
  })

async function main() {
  const base = process.env.BASE || 'http://127.0.0.1:8955'
  let page = null
  for (let i = 0; i < 40; i += 1) {
    const list = await targets()
    page = list.find((t) => t.type === 'page' && t.url.includes('8955'))
    if (page) break
    await sleep(300)
  }
  if (!page) throw new Error('找不到页面')

  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
  })
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true })
    ws.addEventListener('error', rej, { once: true })
  })
  const send = (m, p = {}) => new Promise((r) => { id += 1; pending.set(id, r); ws.send(JSON.stringify({ id, method: m, params: p })) })
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
    return r.result?.result?.value
  }
  await send('Runtime.enable')
  await send('Page.enable')
  await sleep(2500)

  // 建房
  await ev(`(()=>{document.getElementById('nick').value='出牌测试';document.getElementById('btn-create').click()})()`)
  for (let i = 0; i < 40; i += 1) { await sleep(400); const u = await ev('location.href'); if (u && u.includes('room.html')) break }
  await sleep(2200)

  // 加两个 AI
  await ev(`document.getElementById('btn-add-bot').click()`); await sleep(800)
  await ev(`document.getElementById('btn-add-bot').click()`); await sleep(800)

  // 开局
  await ev(`(()=>{const b=[...document.querySelectorAll('#actions button')].find(x=>x.textContent.includes('开始游戏')); if(b) b.click()})()`)
  await sleep(2500)

  // 叫地主 / 抢地主：按钮出现就点
  for (let i = 0; i < 40; i += 1) {
    const r = await ev(`(()=>{
      const pick = (t) => [...document.querySelectorAll('#actions button')].find(b => b.textContent.trim() === t && !b.disabled);
      let b = pick('叫地主'); if (b) { b.click(); return 'called' }
      b = pick('抢地主'); if (b) { b.click(); return 'robbed' }
      return 'phase=' + (document.getElementById('phase-chip')?.textContent || '')
    })()`)
    if (r === 'called' || r === 'robbed') console.log('  动作:', r)
    if (r.startsWith('phase=对局进行中')) break
    await sleep(600)
  }
  console.log('阶段:', await ev(`document.getElementById('phase-chip')?.textContent`))

  // 等到我能出牌：出牌按钮可用（且我领先出牌时选择一张最小牌）
  let played = null
  for (let i = 0; i < 60; i += 1) {
    played = await ev(`(()=>{
      const btn = [...document.querySelectorAll('#actions button')].find(b => b.textContent.startsWith('出牌'));
      if (!btn) return 'no-play-button';
      const cards = document.querySelectorAll('#hand .dz-card[data-id]');
      if (!cards.length) return 'no-cards';
      // 先取消所有选择，再选最后一张（升序时是最小）
      cards.forEach(c => { if (c.classList.contains('picked')) c.click() });
      const target = cards[cards.length - 1];
      target.click();
      const after = [...document.querySelectorAll('#actions button')].find(b => b.textContent.startsWith('出牌'));
      if (!after || after.disabled) return 'button-still-disabled';
      after.click();
      return 'clicked-play|hand=' + cards.length;
    })()`)
    if (played && played.startsWith('clicked-play')) break
    await sleep(700)
  }
  console.log('出牌尝试:', played)
  await sleep(2200)

  const result = await ev(`JSON.stringify({
    banner: document.getElementById('banner')?.textContent || '',
    bannerShown: document.getElementById('banner')?.style.display,
    centerWho: document.getElementById('center-who')?.textContent,
    centerCards: [...document.querySelectorAll('#play-cards .dz-card .r')].map(x=>x.textContent).join(' '),
    myHand: document.querySelectorAll('#hand .dz-card[data-id]').length,
    picked: document.querySelectorAll('#hand .dz-card.picked').length,
    phase: document.getElementById('phase-chip')?.textContent
  })`)
  console.log('结果:', result)

  const shot = await send('Page.captureScreenshot', { format: 'png' })
  if (shot.result?.data) {
    writeFileSync(join(process.env.TEMP, 'rg-play.png'), Buffer.from(shot.result.data, 'base64'))
    console.log('截图已保存')
  }
  ws.close()
}

main().catch((e) => { console.log('失败:', e.message); process.exit(1) })
