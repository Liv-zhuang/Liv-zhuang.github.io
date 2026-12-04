// 三车道 3D 跑酷引擎（Three.js）
//
// 视觉：每道独立铁轨（双轨 + 枕木）、两侧墙体/立柱/拱顶灯架、渐变天空、远景楼群
// 玩法：跑 / 跳 / 滑铲 / 换道，速度随距离上升
// 追逐：身后有个追兵。第一次撞击他只是扑近（进入"危险窗口"），窗口内再撞一次就被抓
import * as THREE from 'three'

export const LANES = [-2.2, 0, 2.2]
const SPAWN_Z = -95
const DESPAWN_Z = 16
const PLAYER_Z = 0

const GRAVITY = -34
const JUMP_V = 10.2
const SLIDE_TIME = 0.62

const BASE_SPEED = 15
const MAX_SPEED = 46
const SPEED_RAMP = 0.0055

const MAGNET_TIME = 8
// 撞一次后进入"危险窗口"，窗口内再撞 = 被抓
const GRACE_TIME = 5

const GUARD_FAR = 3.0 // 平时追兵离你多远（镜头在 z≈9.6，他在画面下缘）
const GUARD_NEAR = 1.5 // 被追近时多近

function rand(a, b) {
  return a + Math.random() * (b - a)
}
function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

/** 造一个小人（玩家和追兵共用），返回可动部件 */
function buildRunner({ coat, pants, skin, helmet, trim }) {
  const g = new THREE.Group()
  const mat = (color) => new THREE.MeshLambertMaterial({ color })

  // 腿
  const legGeo = new THREE.BoxGeometry(0.19, 0.86, 0.22)
  const legL = new THREE.Mesh(legGeo, mat(pants))
  legL.position.set(-0.16, 0.43, 0)
  const legR = new THREE.Mesh(legGeo, mat(pants))
  legR.position.set(0.16, 0.43, 0)
  g.add(legL, legR)

  // 鞋
  const shoeGeo = new THREE.BoxGeometry(0.22, 0.12, 0.3)
  const shoeL = new THREE.Mesh(shoeGeo, mat('#232a36'))
  shoeL.position.set(-0.16, 0.06, 0.04)
  const shoeR = new THREE.Mesh(shoeGeo, mat('#232a36'))
  shoeR.position.set(0.16, 0.06, 0.04)
  g.add(shoeL, shoeR)

  // 躯干
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.42, 6, 12), mat(coat))
  torso.position.y = 1.15
  g.add(torso)

  // 肩带/反光条
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.28), mat(trim || '#f2c14e'))
  belt.position.y = 1.02
  g.add(belt)

  // 手臂
  const armGeo = new THREE.BoxGeometry(0.16, 0.56, 0.17)
  const armL = new THREE.Mesh(armGeo, mat(coat))
  armL.position.set(-0.34, 1.3, 0)
  const armR = new THREE.Mesh(armGeo, mat(coat))
  armR.position.set(0.34, 1.3, 0)
  g.add(armL, armR)

  // 头 + 头盔
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mat(skin))
  head.position.y = 1.66
  g.add(head)

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(helmet))
  cap.position.y = 1.7
  g.add(cap)

  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.24), mat(helmet))
  brim.position.set(0, 1.68, -0.2)
  g.add(brim)

  return { group: g, legL, legR, armL, armR, torso, head, shoeL, shoeR }
}

export class RunnerGame {
  constructor(canvas, opts = {}) {
    this.canvas = canvas
    this.opts = opts
    this.disposed = false
    this.paused = false
    this.running = false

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
    this.grace = 0 // 危险窗口剩余时间
    this.caught = false
    this.revived = false
    this.guardZ = GUARD_FAR
    this.guardLunge = 0

    this.hudAcc = 0
    this.spawnAcc = 0
    this.spawnGap = 26
    this.elapsed = 0

    this.obstacles = []
    this.coinItems = []
    this.powerItems = []
    this.sleepers = []
    this.pillars = []
    this.arches = []
    this.props = []

    this.initScene()
    this.initPlayer()
    this.initGuard()

    this._onResize = () => this.resize()
    window.addEventListener('resize', this._onResize)
    this.renderer.render(this.scene, this.camera)
  }

  // ── 场景 ────────────────────────────────────────────
  initScene() {
    const w = this.canvas.clientWidth || 800
    const h = this.canvas.clientHeight || 480

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(w, h, false)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.Fog('#1b2740', 42, 108)

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 260)
    this.camera.position.set(0, 4.95, 9.9)
    this.camera.lookAt(0, 1.5, -7)

    // 渐变天空（一个大球，内表面）
    const skyGeo = new THREE.SphereGeometry(160, 24, 16)
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color('#0a1226') },
        bottom: { value: new THREE.Color('#2b3f63') },
      },
      vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'varying vec3 vPos; uniform vec3 top; uniform vec3 bottom;' +
        'void main(){ float h = clamp((normalize(vPos).y + 0.15) / 0.85, 0.0, 1.0);' +
        'gl_FragColor = vec4(mix(bottom, top, h), 1.0); }',
    })
    this.scene.add(new THREE.Mesh(skyGeo, skyMat))

    // 灯
    this.scene.add(new THREE.HemisphereLight('#dbe9ff', '#182236', 1.6))
    const dir = new THREE.DirectionalLight('#ffe9c2', 1.5)
    dir.position.set(8, 16, 6)
    this.scene.add(dir)
    const fill = new THREE.DirectionalLight('#93b7ff', 0.5)
    fill.position.set(-6, 6, -10)
    this.scene.add(fill)

    // 地面（沥青）
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 300),
      new THREE.MeshLambertMaterial({ color: '#161d2e' }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.set(0, 0, -70)
    this.scene.add(ground)

    // 每道：道砟 + 双轨 + 枕木
    const bedMat = new THREE.MeshLambertMaterial({ color: '#2b3346' })
    const railMat = new THREE.MeshLambertMaterial({ color: '#9fb0c9' })
    const sleeperMat = new THREE.MeshLambertMaterial({ color: '#4a3b30' })

    const bedGeo = new THREE.PlaneGeometry(2.05, 300)
    const railGeo = new THREE.BoxGeometry(0.12, 0.14, 300)
    const sleeperGeo = new THREE.BoxGeometry(2.0, 0.1, 0.34)

    LANES.forEach((x) => {
      const bed = new THREE.Mesh(bedGeo, bedMat)
      bed.rotation.x = -Math.PI / 2
      bed.position.set(x, 0.015, -70)
      this.scene.add(bed)

      ;[-0.62, 0.62].forEach((dx) => {
        const r = new THREE.Mesh(railGeo, railMat)
        r.position.set(x + dx, 0.09, -70)
        this.scene.add(r)
      })

      // 枕木：每道各滚各的
      for (let i = 0; i < 44; i += 1) {
        const s = new THREE.Mesh(sleeperGeo, sleeperMat)
        s.position.set(x, 0.045, 12 - i * 2.8)
        this.scene.add(s)
        this.sleepers.push({ mesh: s, span: 44 * 2.8 })
      }
    })

    // 两侧墙体
    const wallMat = new THREE.MeshLambertMaterial({ color: '#2a3550' })
    const capMat = new THREE.MeshLambertMaterial({ color: '#3d4d70' })
    ;[-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 300), wallMat)
      wall.position.set(side * 6.4, 1.7, -70)
      this.scene.add(wall)
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 300), capMat)
      cap.position.set(side * 6.4, 3.5, -70)
      this.scene.add(cap)
    })

    // 立柱（两侧，循环滚动）
    const pillarGeo = new THREE.BoxGeometry(0.55, 4.4, 0.55)
    const pillarMat = new THREE.MeshLambertMaterial({ color: '#35415f' })
    for (let i = 0; i < 10; i += 1) {
      ;[-1, 1].forEach((side) => {
        const p = new THREE.Mesh(pillarGeo, pillarMat)
        p.position.set(side * 6.1, 2.2, 8 - i * 11)
        this.scene.add(p)
        this.pillars.push(p)
      })
    }

    // 拱顶灯架（横跨跑道，循环滚动）
    const archGeo = new THREE.BoxGeometry(13, 0.32, 0.32)
    const archMat = new THREE.MeshLambertMaterial({ color: '#46557a' })
    const lampGeo = new THREE.BoxGeometry(1.1, 0.12, 0.5)
    const lampMat = new THREE.MeshBasicMaterial({ color: '#ffe6a8' })
    for (let i = 0; i < 5; i += 1) {
      const arch = new THREE.Mesh(archGeo, archMat)
      arch.position.set(0, 3.9, 4 - i * 22)
      this.scene.add(arch)
      const lamp = new THREE.Mesh(lampGeo, lampMat)
      lamp.position.set(0, 3.72, 4 - i * 22)
      this.scene.add(lamp)
      this.arches.push({ arch, lamp, span: 5 * 22 })
    }

    // 远景楼群
    const propMat = new THREE.MeshLambertMaterial({ color: '#1d2740' })
    for (let i = 0; i < 22; i += 1) {
      const hgt = rand(6, 22)
      const box = new THREE.Mesh(new THREE.BoxGeometry(rand(2, 4.5), hgt, rand(2, 4.5)), propMat)
      const side = i % 2 === 0 ? -1 : 1
      box.position.set(side * rand(11, 20), hgt / 2, rand(-140, 6))
      this.scene.add(box)
      this.props.push(box)
    }
  }

  // ── 玩家 ────────────────────────────────────────────
  initPlayer() {
    const runner = buildRunner({
      coat: '#e4744a',
      pants: '#2f4a6b',
      skin: '#f3d6b8',
      helmet: '#5fb3f2',
      trim: '#f2c14e',
    })
    this.human = runner
    this.player = new THREE.Group()
    this.player.add(runner.group)

    // 护盾光环
    const shieldMat = new THREE.MeshBasicMaterial({ color: '#5fb87a', transparent: true, opacity: 0.4 })
    const shield = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 12), shieldMat)
    shield.position.y = 1.05
    shield.visible = false
    this.player.add(shield)
    this.shieldMesh = shield

    this.player.position.set(LANES[1], 0, PLAYER_Z)
    this.scene.add(this.player)
  }

  // ── 追兵 ────────────────────────────────────────────
  initGuard() {
    const guard = buildRunner({
      coat: '#2f3d63',
      pants: '#232b3f',
      skin: '#e8c9a8',
      helmet: '#c0393f',
      trim: '#c0393f',
    })
    this.guard = guard
    this.guardGroup = new THREE.Group()
    this.guardGroup.add(guard.group)
    // 手里拿根棍
    const baton = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.62),
      new THREE.MeshLambertMaterial({ color: '#1f2430' }),
    )
    baton.position.set(0.36, 1.26, -0.3)
    this.guardGroup.add(baton)
    this.guardGroup.position.set(LANES[1], 0, GUARD_FAR + 1.2)
    this.guardGroup.scale.setScalar(0.94)
    this.scene.add(this.guardGroup)
  }

  // ── 障碍 / 金币 / 道具 ──────────────────────────────
  makeObstacle(type) {
    if (type === 'train') {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.95, 2.7, 7.5),
        new THREE.MeshLambertMaterial({ color: '#b2564e' }),
      )
      m.position.y = 1.35
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.97, 0.22, 7.52),
        new THREE.MeshBasicMaterial({ color: '#f0c07a' }),
      )
      stripe.position.y = 0.9
      m.add(stripe)
      return m
    }
    if (type === 'overhead') {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 1.0, 0.7),
        new THREE.MeshLambertMaterial({ color: '#d08a3c' }),
      )
      m.position.y = 1.62
      return m
    }
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.85, 0.6), new THREE.MeshLambertMaterial({ color: '#e8c96a' }))
    m.position.y = 0.45
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.07, 0.16, 0.62), new THREE.MeshBasicMaterial({ color: '#2b2f3a' }))
    bar.position.y = 0.12
    m.add(bar)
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
    const geo = kind === 'magnet' ? new THREE.TorusGeometry(0.3, 0.12, 8, 16) : new THREE.IcosahedronGeometry(0.32, 0)
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: kind === 'magnet' ? '#5fb3f2' : '#5fb87a' }))
    m.position.y = 1.1
    return m
  }

  // ── 生成关卡 ────────────────────────────────────────
  spawnPattern() {
    const difficulty = Math.min(1, this.distance / 2600)
    const laneIds = [0, 1, 2]
    const blockCount = Math.random() < 0.25 + difficulty * 0.5 ? 2 : 1
    const blocked = []
    while (blocked.length < blockCount) {
      const l = pick(laneIds)
      if (!blocked.includes(l)) blocked.push(l)
    }

    blocked.forEach((lane) => {
      let type = pick(['barrier', 'overhead', 'train'])
      if (blockCount === 2 && type === 'train' && Math.random() < 0.6) type = 'barrier'
      const mesh = this.makeObstacle(type)
      mesh.position.x = LANES[lane]
      mesh.position.z = SPAWN_Z
      this.scene.add(mesh)
      this.obstacles.push({ mesh, lane, type, z: SPAWN_Z })
    })

    const freeLanes = laneIds.filter((l) => !blocked.includes(l))
    if (freeLanes.length) {
      // 金币刷在"离玩家最近的空道"，保证够得着
      const lane = freeLanes.slice().sort((a, b) => Math.abs(a - this.lane) - Math.abs(b - this.lane))[0]
      for (let i = 0; i < 5; i += 1) {
        const m = this.makeCoin()
        m.position.x = LANES[lane]
        m.position.z = SPAWN_Z - i * 1.9
        this.scene.add(m)
        this.coinItems.push({ mesh: m, lane, z: m.position.z })
      }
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
    this.grace = 0
    this.caught = false
    this.revived = false
    this.guardZ = GUARD_FAR + 1.2
    this.guardLunge = 0
    this.hudAcc = 0
    this.spawnAcc = 0
    this.spawnGap = 26
    this.elapsed = 0
    this.running = false
    if (this.raf) cancelAnimationFrame(this.raf)
    this.player.position.set(LANES[1], 0, PLAYER_Z)
    this.player.rotation.set(0, 0, 0)
    this.player.visible = true
    this.guardGroup.position.set(LANES[1], 0, this.guardZ)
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
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * SPEED_RAMP)
    const move = this.speed * dt
    this.distance += move

    // 横向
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

    // 姿态
    this.player.position.x = this.laneX
    this.player.position.y = this.y
    this.player.rotation.z = (targetX - this.laneX) * -0.16
    this.player.rotation.x = this.sliding * -0.85
    if (this.y === 0) this.player.position.y = Math.abs(Math.sin(this.elapsed * 12)) * 0.05

    // 人物动画：手臂/腿摆动，滑铲时收腿
    const run = this.elapsed * 14
    const swing = Math.sin(run)
    const airborne = this.y > 0.05
    this.human.legL.rotation.x = airborne ? 0.9 : swing * 0.85
    this.human.legR.rotation.x = airborne ? -0.4 : -swing * 0.85
    this.human.armL.rotation.x = airborne ? -1.2 : -swing * 0.8
    this.human.armR.rotation.x = airborne ? -1.2 : swing * 0.8
    this.human.group.scale.y = 1 - this.sliding * 0.35
    this.human.group.rotation.x = this.sliding * -0.5

    // 护盾 / 无敌闪烁
    this.shieldMesh.visible = this.shield > 0
    if (this.shield > 0) {
      this.shield -= dt
      this.shieldMesh.rotation.y += dt * 2
    }
    if (this.invincible > 0) {
      this.invincible -= dt
      this.player.visible = Math.floor(this.elapsed * 14) % 2 === 0
    } else {
      this.player.visible = true
    }
    if (this.magnet > 0) this.magnet -= dt

    // 危险窗口倒计时 —— 追兵在这段时间里贴得很近
    let guardTarget = GUARD_FAR + 1.2
    if (this.grace > 0) {
      this.grace -= dt
      guardTarget = GUARD_NEAR + Math.sin(this.elapsed * 6) * 0.08
      if (this.grace <= 0) {
        this.grace = 0
        guardTarget = GUARD_FAR + 1.2
      }
    }
    // 一键扑近（撞击瞬间）
    if (this.guardLunge > 0) {
      this.guardLunge -= dt
      guardTarget = GUARD_NEAR - 0.1
    }
    this.guardZ += (guardTarget - this.guardZ) * Math.min(1, dt * 3.2)
    this.guardGroup.position.z = this.guardZ
    this.guardGroup.position.x += (this.laneX - this.guardGroup.position.x) * Math.min(1, dt * 5)
    // 追兵也在跑
    const gSwing = Math.sin(run + 1.4)
    this.guard.legL.rotation.x = gSwing * 0.85
    this.guard.legR.rotation.x = -gSwing * 0.85
    this.guard.armL.rotation.x = -gSwing * 0.8
    this.guard.armR.rotation.x = gSwing * 0.8

    // 枕木 / 立柱 / 拱顶 / 远景滚动
    for (const s of this.sleepers) {
      s.mesh.position.z += move
      if (s.mesh.position.z > DESPAWN_Z) s.mesh.position.z -= s.span
    }
    for (const p of this.pillars) {
      p.position.z += move
      if (p.position.z > 12) p.position.z -= 110
    }
    for (const a of this.arches) {
      a.arch.position.z += move
      a.lamp.position.z += move
      if (a.arch.position.z > 10) {
        a.arch.position.z -= 110
        a.lamp.position.z -= 110
      }
    }
    for (const b of this.props) {
      b.position.z += move * 0.4
      if (b.position.z > 10) b.position.z -= rand(130, 165)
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

    this.hudAcc += dt
    if (this.hudAcc > 0.1) {
      this.hudAcc = 0
      this.opts.onHud?.({
        distance: Math.floor(this.distance),
        coins: this.coins,
        speed: this.speed,
        magnet: Math.max(0, this.magnet),
        shield: Math.max(0, this.shield),
        grace: Math.max(0, this.grace),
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
      if (Math.abs(o.lane - this.lane) !== 0) continue
      const halfDepth = o.type === 'train' ? 3.75 : 0.35
      if (Math.abs(o.mesh.position.z - PLAYER_Z) > halfDepth + playerHalf) continue

      if (o.type === 'barrier' && this.y > 0.8) continue
      if (o.type === 'overhead' && this.sliding > 0.55) continue
      this.hit(o)
      return
    }
  }

  updateCoins(dt, move) {
    for (let i = this.coinItems.length - 1; i >= 0; i -= 1) {
      const c = this.coinItems[i]
      c.mesh.position.z += move
      c.mesh.rotation.z += dt * 4

      if (this.magnet > 0) {
        const target = new THREE.Vector3(this.laneX, 1.05, PLAYER_Z)
        c.mesh.position.lerp(target, Math.min(1, dt * 6))
      }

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
      const got = Math.abs(p.mesh.position.z - PLAYER_Z) < 1.2 && Math.abs(p.mesh.position.x - this.laneX) < 1.1
      if (got) {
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

  /** 撞上了：护盾挡 / 第一次只是被扑近 / 危险窗口内再撞就被抓 */
  hit() {
    if (this.shield > 0) {
      this.shield = 0
      this.invincible = 1.6
      this.opts.onSfx?.('shield')
      return
    }
    if (this.grace > 0) {
      this.caught = true
      this.opts.onSfx?.('hit')
      this.gameOver('caught')
      return
    }
    // 第一次：追兵扑近，进入危险窗口
    this.grace = GRACE_TIME
    this.guardLunge = 0.55
    this.invincible = 1.1
    this.speed = Math.max(BASE_SPEED, this.speed * 0.86)
    this.opts.onSfx?.('hit')
  }

  gameOver(reason = 'crash') {
    if (!this.running) return
    this.running = false
    cancelAnimationFrame(this.raf)
    if (reason !== 'caught') this.opts.onSfx?.('hit')
    this.opts.onGameOver?.({
      distance: Math.floor(this.distance),
      coins: this.coins,
      score: Math.floor(this.distance) + this.coins * 5,
      canRevive: !this.revived,
      reason,
    })
  }

  revive() {
    this.revived = true
    this.caught = false
    this.grace = 0
    for (const o of this.obstacles) {
      if (o.mesh.position.z > -45 && o.mesh.position.z < 14) this.scene.remove(o.mesh)
    }
    this.obstacles = this.obstacles.filter((o) => o.mesh.position.z <= -45 || o.mesh.position.z >= 14)
    this.invincible = 2.6
    this.guardZ = GUARD_FAR + 1.2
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
