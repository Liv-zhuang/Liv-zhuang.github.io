import { useEffect, useRef } from 'react'
import { Box, useColorMode } from '@chakra-ui/react'

// ── 粒子手感参数：全部集中在这里，方便后续调 ────────────────────────────
export const PARTICLE_CONFIG = {
  // 密度：每百万像素的粒子数
  countPerMegapixel: 520,
  maxCount: 820,
  mobileMaxCount: 300,
  minCount: 150,
  reducedMotionCount: 200,

  dotRadius: 1.5,
  dotOpacity: 0.55,

  // 低速漂移（缓慢呼吸感）
  driftAmplitude: 16, // px
  driftSpeed: 0.22, // rad/s

  // 光标引力吸附
  attractRadius: 300, // px
  attractStrength: 2400, // px/s²

  // 阻尼与回位
  damping: 0.93, // 每帧保留比例（按 60fps 归一化）
  springStrength: 7, // 回归原位的弹簧刚度

  // 点击 360° 径向发散
  burstSpeed: 700, // px/s
  burstRadius: 420, // px 影响半径
  burstMinFalloff: 0.18,

  // 防切回页面大跳
  maxDeltaTime: 0.05, // s
}

const EPS = 1

function hexToRgb(value) {
  const hex = (value || '').trim().replace(/^#/, '')
  if (hex.length === 3) {
    return {
      r: parseInt(hex[0] + hex[0], 16),
      g: parseInt(hex[1] + hex[1], 16),
      b: parseInt(hex[2] + hex[2], 16),
    }
  }
  if (hex.length === 6) {
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    }
  }
  return { r: 138, g: 162, b: 242 }
}

function readAccentRgb() {
  try {
    const cs = getComputedStyle(document.documentElement)
    const accent = cs.getPropertyValue('--accent-color')
    if (accent && accent.trim()) return hexToRgb(accent)
  } catch {
    /* ignore */
  }
  return { r: 138, g: 162, b: 242 }
}

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

function particleCountFor(width, height) {
  const isMobile = width < 768
  const area = width * height
  let count = Math.round((area / 1e6) * PARTICLE_CONFIG.countPerMegapixel)
  count = Math.min(count, isMobile ? PARTICLE_CONFIG.mobileMaxCount : PARTICLE_CONFIG.maxCount)
  return Math.max(count, PARTICLE_CONFIG.minCount)
}

export default function ParticleField() {
  const canvasRef = useRef(null)
  const colorRef = useRef(readAccentRgb())
  const redrawRef = useRef(() => {})
  const { colorMode } = useColorMode()

  // 主题切换后重取色；静态（reduced motion）模式下同步重绘
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      colorRef.current = readAccentRgb()
      redrawRef.current()
    })
    return () => cancelAnimationFrame(id)
  }, [colorMode])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const cfg = PARTICLE_CONFIG
    const reduced = prefersReducedMotion()

    let width = 0
    let height = 0
    let dpr = 1
    let particles = []
    let rafId = 0
    let running = true
    let clock = 0

    const pointer = { x: 0, y: 0, active: false }

    const seed = () => {
      const base = particleCountFor(width, height)
      const count = reduced ? Math.min(base, cfg.reducedMotionCount) : base
      particles = new Array(count)
      for (let i = 0; i < count; i += 1) {
        const hx = Math.random() * width
        const hy = Math.random() * height
        particles[i] = {
          hx,
          hy,
          x: hx,
          y: hy,
          vx: 0,
          vy: 0,
          phase: Math.random() * Math.PI * 2,
          speedScale: 0.6 + Math.random() * 0.8,
          radiusScale: 0.7 + Math.random() * 0.7,
        }
      }
    }

    const drawStatic = () => {
      const { r, g, b } = colorRef.current
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        ctx.beginPath()
        ctx.arc(p.hx, p.hy, cfg.dotRadius * p.radiusScale, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${r},${g},${b},${(cfg.dotOpacity * 0.8).toFixed(3)})`
        ctx.fill()
      }
    }

    const resize = () => {
      width = canvas.clientWidth || window.innerWidth
      height = canvas.clientHeight || window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      seed()
      if (reduced) drawStatic()
    }

    const drawFrame = () => {
      const { r, g, b } = colorRef.current
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        const breathe = 0.78 + 0.22 * Math.sin(p.phase)
        const alpha = cfg.dotOpacity * breathe
        ctx.beginPath()
        ctx.arc(p.x, p.y, cfg.dotRadius * p.radiusScale, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`
        ctx.fill()
      }
    }

    const step = (dt) => {
      const damp = Math.pow(cfg.damping, dt * 60)

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        const t = clock * cfg.driftSpeed * p.speedScale + p.phase

        // 漂移目标：围绕原位轻微呼吸
        const tx = p.hx + Math.cos(t) * cfg.driftAmplitude
        const ty = p.hy + Math.sin(t * 1.27) * cfg.driftAmplitude

        // 弹簧回位
        p.vx += (tx - p.x) * cfg.springStrength * dt
        p.vy += (ty - p.y) * cfg.springStrength * dt

        // 光标引力吸附
        if (pointer.active) {
          const dx = pointer.x - p.x
          const dy = pointer.y - p.y
          const dist = Math.hypot(dx, dy)
          if (dist < cfg.attractRadius && dist > EPS) {
            const falloff = 1 - dist / cfg.attractRadius
            const force = falloff * cfg.attractStrength * dt
            p.vx += (dx / dist) * force
            p.vy += (dy / dist) * force
          }
        }

        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vx *= damp
        p.vy *= damp
      }
    }

    let lastTs = 0

    const loop = (ts) => {
      if (!running) return
      const elapsed = lastTs ? Math.min((ts - lastTs) / 1000, cfg.maxDeltaTime) : 0
      lastTs = ts
      clock += elapsed
      step(elapsed)
      drawFrame()
      rafId = requestAnimationFrame(loop)
    }

    // 点击：以点击点为圆心，沿各粒子与圆心的连线方向（即 360° 均匀）给初速度
    const burstAt = (x, y) => {
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        let dx = p.x - x
        let dy = p.y - y
        let dist = Math.hypot(dx, dy)
        if (dist < EPS) {
          const angle = Math.random() * Math.PI * 2
          dx = Math.cos(angle)
          dy = Math.sin(angle)
          dist = 1
        }
        const falloff = Math.max(cfg.burstMinFalloff, 1 - dist / cfg.burstRadius)
        const speed = cfg.burstSpeed * falloff
        p.vx += (dx / dist) * speed
        p.vy += (dy / dist) * speed
      }
    }

    const onPointerMove = (event) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = true
    }

    const onPointerLeave = () => {
      pointer.active = false
    }

    const onPointerDown = (event) => {
      burstAt(event.clientX, event.clientY)
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(rafId)
        rafId = 0
      } else if (!rafId) {
        running = true
        lastTs = 0
        rafId = requestAnimationFrame(loop)
      }
    }

    resize()

    if (reduced) {
      redrawRef.current = drawStatic
    } else {
      redrawRef.current = () => {}
      rafId = requestAnimationFrame(loop)
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('pointerdown', onPointerDown, { passive: true })
      document.addEventListener('pointerleave', onPointerLeave)
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
    window.addEventListener('resize', resize)

    return () => {
      running = false
      cancelAnimationFrame(rafId)
      redrawRef.current = () => {}
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return (
    <Box
      ref={canvasRef}
      as="canvas"
      aria-hidden="true"
      position="fixed"
      inset={0}
      w="100vw"
      h="100vh"
      zIndex={0}
      pointerEvents="none"
    />
  )
}
