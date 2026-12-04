// 三车道 3D 跑酷引擎（Three.js）
// 设计要点：
//  - 玩家固定在 z=0，世界向 +z 移动；速度随时间/距离越来越快
//  - 三种障碍：栏杆（要跳）、横杆（要滑铲）、列车（只能换道）
//  - 金币、磁铁（吸金币）、护盾（挡一次撞击）
//  - 引擎只负责画面与判定，HUD/结算交给 React
import * as THREE from 'three'

export const LANES = [-2.2, 0, 2.2]
const LANE_W = 2.2
const SPAWN_Z = -95
const DESPAWN_Z = 14
const PLAYER_Z = 0

const GRAVITY = -34
const JUMP_V = 10.2
const SLIDE_TIME = 0.62

const BASE_SPEED = 15
const MAX_SPEED = 46
const SPEED_RAMP = 0.0055 // 每米增加的速度

const MAGNET_TIME = 8
const SHIELD_TIME = 0

function rand(a, b) {
  return a + Math.random() * (b - a)
}
function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

export class RunnerGame {
  constructor(canvas, opts = {}) {
    this.canvas = canvas
    this.opts = opts
    this.disposed = false
    this.paused = false
    this.running = false

    this.lane = 1 // 0 左 1 中 2 右
    this.laneX = LANES[1]
    this.y = 0
    this.vy = 0
    this.sliding = 0
    this.slideTimer = 0

    this.speed = BASE_SPEED
    this.distance = 0
    this.coins = 0
    this.magnet = 0
    this.shield = 0
    this.invincible = 0
    this.revived = false

    this.hudAcc = 0
    this.spawnAcc = 0
    this.spawnGap = 26
    this.elapsed = 0

    this.obstacles = []
    this.coinItems = []
    this.powerItems = []
    this.ties = []
    this.props = []

    this.initScene()
    this.initPlayer()

    this._onResize = () => this.resize()
    window.addEventListener('resize', this._onResize)

    // 先渲染一帧静态画面（进页面就能看到跑道）
    this.renderer.render(this.scene, this.camera)
  }

  // ── 场景 ────────────────────────────────────────────
  initScene() {
    const w = this.canvas.clientWidth || 800
    const h = this.canvas.clientHeight || 480

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(w, h, false)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#0b1220')
    this.scene.fog = new THREE.Fog('#0b1220', 34, 96)

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 220)
    this.camera.position.set(0, 4.2, 8.6)
    this.camera.lookAt(0, 1.0, -7)

    // 灯
    this.scene.add(new THREE.HemisphereLight('#d8ecff', '#101a2e', 1.5))
    const dir = new THREE.DirectionalLight('#fff2d6', 1.45)
    dir.position.set(6, 12, 4)
    this.scene.add(dir)

    // 地面
    const groundGeo = new THREE.PlaneGeometry(40, 260)
    const groundMat = new THREE.MeshLambertMaterial({ color: '#22314b' })
    const ground = new THREE.Mesh(groundGeo, groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.position.set(0, 0, -60)
    this.scene.add(ground)
    this.ground = ground

    // 跑道（三车道底色）
    const laneMat = new THREE.MeshLambertMaterial({ color: '#2b3f5e' })
    const laneGeo = new THREE.PlaneGeometry(2.0, 260)
    LANES.forEach((x) => {
      const m = new THREE.Mesh(laneGeo, laneMat)
      m.rotation.x = -Math.PI / 2
      m.position.set(x, 0.01, -60)
      this.scene.add(m)
    })

    // 铁轨（每道两条，静态长条）
    const railMat = new THREE.MeshLambertMaterial({ color: '#7d92b5' })
    const railGeo = new THREE.BoxGeometry(0.1, 0.1, 260)
    LANES.forEach((x) => {
      ;[-0.62, 0.62].forEach((dx) => {
        const r = new THREE.Mesh(railGeo, railMat)
        r.position.set(x + dx, 0.06, -60)
        this.scene.add(r)
      })
    })

    // 枕木：循环移动，制造速度感
    const tieGeo = new THREE.BoxGeometry(2.5, 0.08, 0.42)
    const tieMat = new THREE.MeshLambertMaterial({ color: '#3d5372' })
    for (let i = 0; i < 64; i += 1) {
      const t = new THREE.Mesh(tieGeo, tieMat)
      const z = 10 - i * 2.6
      t.position.set(0, 0.04, z)
      this.scene.add(t)
      this.ties.push({ mesh: t, span: 64 * 2.6 })
    }

    // 两侧护栏 + 远处楼体（视差）
    const wallMat = new THREE.MeshLambertMaterial({ color: '#2c415f' })
    ;[-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 260), wallMat)
      wall.position.set(side * 7.2, 2.1, -60)
      this.scene.add(wall)
    })

    const propMat = new THREE.MeshLambertMaterial({ color: '#1b2a42' })
    for (let i = 0; i < 18; i += 1) {
      const hgt = rand(4, 14)
      const box = new THREE.Mesh(new THREE.BoxGeometry(rand(1.6, 3.2), hgt, rand(1.6, 3.2)), propMat)
      const side = i % 2 === 0 ? -1 : 1
      box.position.set(side * rand(10, 17), hgt / 2, rand(-120, 6))
      this.scene.add(box)
      this.props.push(box)
    }
  }

  // ── 玩家 ────────────────────────────────────────────
  initPlayer() {
    const g = new THREE.Group()

    const bodyMat = new THREE.MeshLambertMaterial({ color: '#e4744a' })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.52, 6, 12), bodyMat)
    body.position.y = 0.92
    g.add(body)
    this.bodyMesh = body

    const headMat = new THREE.MeshLambertMaterial({ color: '#f3d6b8' })
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), headMat)
    head.position.y = 1.5
    g.add(head)
    this.headMesh = head

    const packMat = new THREE.MeshLambertMaterial({ color: '#3f8fb0' })
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.22), packMat)
    pack.position.set(0, 1.02, 0.28)
    g.add(pack)
    this.packMesh = pack

    // 两条腿：跑动时摆动，滑铲时收起
    const legMat = new THREE.MeshLambertMaterial({ color: '#2f4a6b' })
    const legGeo = new THREE.BoxGeometry(0.16, 0.5, 0.16)
    const leg1 = new THREE.Mesh(legGeo, legMat)
    leg1.position.set(-0.15, 0.26, 0)
    const leg2 = new THREE.Mesh(legGeo, legMat)
    leg2.position.set(0.15, 0.26, 0)
    g.add(leg1)
    g.add(leg2)
    this.leg1 = leg1
    this.leg2 = leg2

    // 护盾光环
    const shieldMat = new THREE.MeshBasicMaterial({ color: '#5fb87a', transparent: true, opacity: 0.55 })
    const shield = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), shieldMat)
    shield.position.y = 1.1
    shield.visible = false
    g.add(shield)
    this.shieldMesh = shield

    g.position.set(LANES[1], 0, PLAYER_Z)
    this.scene.add(g)
    this.player = g
  }

  // ── 对象池 ──────────────────────────────────────────
  makeObstacle(type) {
    if (type === 'train') {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 2.6, 7.5),
        new THREE.MeshLambertMaterial({ color: '#b2564e' }),
      )
      m.position.y = 1.3
      return m
    }
    if (type === 'overhead') {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.05, 0.7),
        new THREE.MeshLambertMaterial({ color: '#d08a3c' }),
      )
      m.position.y = 1.62
      return m
    }
    // barrier
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.85, 0.6),
      new THREE.MeshLambertMaterial({ color: '#e8c96a' }),
    )
    m.position.y = 0.45
    return m
  }

  makeCoin() {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.1, 14),
      new THREE.MeshBasicMaterial({ color: '#f2c14e' }),
    )
    m.rotation.x = Math.PI / 2
    m.position.y = 1.05
    return m
  }

  makePower(kind) {
    const geo =
      kind === 'magnet' ? new THREE.TorusGeometry(0.3, 0.12, 8, 16) : new THREE.IcosahedronGeometry(0.32, 0)
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: kind === 'magnet' ? '#5fb3f2' : '#5fb87a' }),
    )
    m.position.y = 1.1
    return m
  }

  // ── 生成关卡 ────────────────────────────────────────
  spawnPattern() {
    const difficulty = Math.min(1, this.distance / 2600)
    const laneIds = [0, 1, 2]
    // 越到后面越容易一次堵两条道
    const blockCount = Math.random() < 0.25 + difficulty * 0.5 ? 2 : 1
    const blocked = []
    while (blocked.length < blockCount) {
      const l = pick(laneIds)
      if (!blocked.includes(l)) blocked.push(l)
    }

    blocked.forEach((lane) => {
      // 双堵时避免两条都是列车（太难受）
      let type = pick(['barrier', 'overhead', 'train'])
      if (blockCount === 2 && type === 'train' && Math.random() < 0.6) type = 'barrier'
      const mesh = this.makeObstacle(type)
      mesh.position.x = LANES[lane]
      mesh.position.z = SPAWN_Z
      this.scene.add(mesh)
      this.obstacles.push({ mesh, lane, type, z: SPAWN_Z })
    })

    // 空着的道上放金币：选"离玩家最近的那条空道"，保证一定够得着
    const freeLanes = laneIds.filter((l) => !blocked.includes(l))
    if (freeLanes.length) {
      const lane = freeLanes.slice().sort((a, b) => Math.abs(a - this.lane) - Math.abs(b - this.lane))[0]
      const n = 5
      for (let i = 0; i < n; i += 1) {
        const m = this.makeCoin()
        m.position.x = LANES[lane]
        m.position.z = SPAWN_Z - i * 1.9
        this.scene.add(m)
        this.coinItems.push({ mesh: m, lane, z: m.position.z })
      }
      // 另一条空道也来一小串，鼓励换道
      const other = freeLanes.find((l) => l !== lane)
      if (other !== undefined && Math.random() < 0.55) {
        for (let i = 0; i < 3; i += 1) {
          const m = this.makeCoin()
          m.position.x = LANES[other]
          m.position.z = SPAWN_Z - 6 - i * 1.9
          this.scene.add(m)
          this.coinItems.push({ mesh: m, lane: other, z: m.position.z })
        }
      }
    }

    // 偶尔来个道具
    if (Math.random() < 0.16 && freeLanes.length) {
      const kind = Math.random() < 0.5 ? 'magnet' : 'shield'
      const lane = pick(freeLanes)
      const m = this.makePower(kind)
      m.position.x = LANES[lane]
      m.position.z = SPAWN_Z + rand(4, 9)
      this.scene.add(m)
      this.powerItems.push({ mesh: m, lane, kind, z: m.position.z })
    }

    this.spawnGap = rand(20, 30) - difficulty * 6
  }

  // ── 控制 ────────────────────────────────────────────
  moveLeft() {
    if (this.lane > 0) {
      this.lane -= 1
      this.opts.onSfx?.('move')
    }
  }
  moveRight() {
    if (this.lane < 2) {
      this.lane += 1
      this.opts.onSfx?.('move')
    }
  }
  jump() {
    if (this.y > 0.02) return
    this.vy = JUMP_V
    this.slideTimer = 0
    this.opts.onSfx?.('jump')
  }
  slide() {
    if (this.slideTimer > 0) return
    this.slideTimer = SLIDE_TIME
    this.opts.onSfx?.('slide')
  }

  // ── 重新开始 ────────────────────────────────────────
  reset() {
    const dropAll = (list) => {
      for (const item of list) {
        const m = item.mesh
        this.scene.remove(m)
        if (m.geometry) m.geometry.dispose()
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose())
          else m.material.dispose()
        }
      }
      list.length = 0
    }
    dropAll(this.obstacles)
    dropAll(this.coinItems)
    dropAll(this.powerItems)

    this.lane = 1
    this.laneX = LANES[1]
    this.y = 0
    this.vy = 0
    this.sliding = 0
    this.slideTimer = 0
    this.speed = BASE_SPEED
    this.distance = 0
    this.coins = 0
    this.magnet = 0
    this.shield = 0
    this.invincible = 0
    this.revived = false
    this.hudAcc = 0
    this.spawnAcc = 0
    this.spawnGap = 26
    this.elapsed = 0
    this.running = false
    if (this.raf) cancelAnimationFrame(this.raf)
    this.player.position.set(LANES[1], 0, PLAYER_Z)
    this.player.rotation.set(0, 0, 0)
    this.player.visible = true
    this.shieldMesh.visible = false
    this.renderer.render(this.scene, this.camera)
  }

  // ── 主循环 ──────────────────────────────────────────
  start() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.loop = this.loop.bind(this)
    this.raf = requestAnimationFrame(this.loop)
  }

  setPaused(v) {
    this.paused = v
    if (!v) this.last = performance.now()
  }

  loop(now) {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    if (this.paused || !this.running) {
      this.last = now
      return
    }
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.update(dt)
    this.renderer.render(this.scene, this.camera)
  }

  update(dt) {
    this.elapsed += dt

    // 速度：随距离提升
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * SPEED_RAMP)
    const move = this.speed * dt
    this.distance += move

    // 玩家横向插值
    const targetX = LANES[this.lane]
    this.laneX += (targetX - this.laneX) * Math.min(1, dt * 14)

    // 跳跃
    if (this.y > 0 || this.vy > 0) {
      this.vy += GRAVITY * dt
      this.y += this.vy * dt
      if (this.y <= 0) {
        this.y = 0
        this.vy = 0
      }
    }

    // 滑铲
    if (this.slideTimer > 0) {
      this.slideTimer -= dt
      this.sliding = Math.min(1, this.sliding + dt * 8)
    } else {
      this.sliding = Math.max(0, this.sliding - dt * 8)
    }

    // 玩家姿态
    this.player.position.x = this.laneX
    this.player.position.y = this.y
    const squash = 1 - this.sliding * 0.45
    this.bodyMesh.scale.set(1 + this.sliding * 0.15, squash, 1)
    this.bodyMesh.position.y = 0.92 * squash
    this.headMesh.position.y = 1.5 * squash - this.sliding * 0.1
    this.packMesh.position.y = 1.02 * squash
    this.player.rotation.z = (targetX - this.laneX) * -0.18
    this.player.rotation.x = this.sliding * -0.5
    // 跑动上下颠簸 + 双腿摆动
    if (this.y === 0) this.player.position.y = Math.abs(Math.sin(this.elapsed * 11)) * 0.05
    const swing = this.sliding > 0.3 || this.y > 0.05 ? 0 : Math.sin(this.elapsed * 13) * 0.55
    if (this.leg1) {
      this.leg1.rotation.x = swing
      this.leg2.rotation.x = -swing
      this.leg1.visible = this.sliding < 0.5
      this.leg2.visible = this.sliding < 0.5
    }

    // 护盾 / 无敌
    this.shieldMesh.visible = this.shield > 0
    if (this.shield > 0) {
      this.shield -= dt
      this.shieldMesh.rotation.y += dt * 2
    }
    if (this.invincible > 0) {
      this.invincible -= dt
      this.player.visible = Math.floor(this.elapsed * 12) % 2 === 0
    } else {
      this.player.visible = true
    }
    if (this.magnet > 0) this.magnet -= dt

    // 枕木滚动
    for (const t of this.ties) {
      t.mesh.position.z += move
      if (t.mesh.position.z > DESPAWN_Z) t.mesh.position.z -= t.span
    }
    // 远处楼体回收
    for (const b of this.props) {
      b.position.z += move * 0.35
      if (b.position.z > 10) b.position.z -= rand(120, 150)
    }

    // 生成
    this.spawnAcc += move
    if (this.spawnAcc >= this.spawnGap) {
      this.spawnAcc = 0
      this.spawnPattern()
    }

    this.updateObstacles(dt, move)
    this.updateCoins(dt, move)
    this.updatePowerups(dt, move)

    // HUD
    this.hudAcc += dt
    if (this.hudAcc > 0.1) {
      this.hudAcc = 0
      this.opts.onHud?.({
        distance: Math.floor(this.distance),
        coins: this.coins,
        speed: this.speed,
        magnet: Math.max(0, this.magnet),
        shield: Math.max(0, this.shield),
      })
    }
  }

  updateObstacles(dt, move) {
    const playerHalf = 0.42
    for (let i = this.obstacles.length - 1; i >= 0; i -= 1) {
      const o = this.obstacles[i]
      o.mesh.position.z += move
      o.z = o.mesh.position.z

      if (o.mesh.position.z > DESPAWN_Z) {
        this.scene.remove(o.mesh)
        o.mesh.geometry.dispose()
        o.mesh.material.dispose()
        this.obstacles.splice(i, 1)
        continue
      }

      if (this.invincible > 0) continue
      // 碰撞：只有同车道、且 z 重叠才算
      if (Math.abs(o.lane - this.lane) !== 0) continue
      const halfDepth = o.type === 'train' ? 3.75 : 0.35
      if (Math.abs(o.mesh.position.z - PLAYER_Z) > halfDepth + playerHalf) continue

      if (o.type === 'barrier' && this.y > 0.8) continue // 跳过去了
      if (o.type === 'overhead' && this.sliding > 0.55) continue // 滑过去了
      this.hit(o)
      return
    }
  }

  updateCoins(dt, move) {
    for (let i = this.coinItems.length - 1; i >= 0; i -= 1) {
      const c = this.coinItems[i]
      c.mesh.position.z += move
      c.mesh.rotation.z += dt * 4

      // 磁铁：吸过来
      if (this.magnet > 0) {
        const target = new THREE.Vector3(this.laneX, 1.05, PLAYER_Z)
        c.mesh.position.lerp(target, Math.min(1, dt * 6))
      }

      // 速度越快，判定窗口越大，避免高速时"穿过"金币
      const zWin = Math.max(1.2, move * 0.9)
      const near = Math.abs(c.mesh.position.z - PLAYER_Z) < zWin
      const sameLane = Math.abs(c.mesh.position.x - this.laneX) < 1.15
      if (near && (sameLane || this.magnet > 0)) {
        this.scene.remove(c.mesh)
        c.mesh.geometry.dispose()
        c.mesh.material.dispose()
        this.coinItems.splice(i, 1)
        this.coins += 1
        this.opts.onSfx?.('coin')
        continue
      }
      if (c.mesh.position.z > DESPAWN_Z) {
        this.scene.remove(c.mesh)
        c.mesh.geometry.dispose()
        c.mesh.material.dispose()
        this.coinItems.splice(i, 1)
      }
    }
  }

  updatePowerups(dt, move) {
    for (let i = this.powerItems.length - 1; i >= 0; i -= 1) {
      const p = this.powerItems[i]
      p.mesh.position.z += move
      p.mesh.rotation.y += dt * 3
      const hit =
        Math.abs(p.mesh.position.z - PLAYER_Z) < 1.2 && Math.abs(p.mesh.position.x - this.laneX) < 1.1
      if (hit) {
        if (p.kind === 'magnet') this.magnet = MAGNET_TIME
        else this.shield = 6
        this.scene.remove(p.mesh)
        p.mesh.geometry.dispose()
        p.mesh.material.dispose()
        this.powerItems.splice(i, 1)
        this.opts.onSfx?.('power')
        continue
      }
      if (p.mesh.position.z > DESPAWN_Z) {
        this.scene.remove(p.mesh)
        p.mesh.geometry.dispose()
        p.mesh.material.dispose()
        this.powerItems.splice(i, 1)
      }
    }
  }

  hit() {
    // 护盾挡一次
    if (this.shield > 0) {
      this.shield = 0
      this.invincible = 1.6
      this.opts.onSfx?.('shield')
      this.opts.onHud?.({ distance: Math.floor(this.distance), coins: this.coins, speed: this.speed, magnet: this.magnet, shield: 0 })
      return
    }
    this.gameOver()
  }

  gameOver() {
    if (!this.running) return
    this.running = false
    cancelAnimationFrame(this.raf)
    this.opts.onSfx?.('hit')
    this.opts.onGameOver?.({
      distance: Math.floor(this.distance),
      coins: this.coins,
      score: Math.floor(this.distance) + this.coins * 5,
      canRevive: !this.revived,
    })
  }

  revive() {
    this.revived = true
    // 清掉前方障碍，给一点缓冲
    for (const o of this.obstacles) {
      if (o.mesh.position.z > -45 && o.mesh.position.z < 12) {
        this.scene.remove(o.mesh)
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.mesh.position.z <= -45 || o.mesh.position.z >= 12)
    this.invincible = 2.6
    this.y = 0
    this.vy = 0
    this.slideTimer = 0
    this.running = true
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  resize() {
    const w = this.canvas.clientWidth || 800
    const h = this.canvas.clientHeight || 480
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this._onResize)
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose())
        else o.material.dispose()
      }
    })
    this.renderer.dispose()
  }
}
