import { useEffect, useRef, useState } from 'react'
import { Box } from '@chakra-ui/react'

const TICKS = [
  { transform: 'translate(-50%,-50%) translateY(-21px)', w: '1px', h: '5px' },
  { transform: 'translate(-50%,-50%) translateY(21px)', w: '1px', h: '5px' },
  { transform: 'translate(-50%,-50%) translateX(-21px)', w: '5px', h: '1px' },
  { transform: 'translate(-50%,-50%) translateX(21px)', w: '5px', h: '1px' },
]

/**
 * 自定义光标：一圈准星 + 十字刻度 + 中心点，跟随指针并带轻微缓动。
 * 只在「可精确悬停」的设备上启用；触摸设备完全不渲染，也不改原生光标。
 * 悬停到可点元素时准星放大。
 */
export default function CursorReticle({ containerRef }) {
  const wrapRef = useRef(null)
  const [supported, setSupported] = useState(false)
  const [hovering, setHovering] = useState(false)

  useEffect(() => {
    if (!window.matchMedia) return undefined
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined

    setSupported(true)

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const target = { x: -200, y: -200 }
    const cur = { x: -200, y: -200 }
    let visible = false
    let raf = 0

    const container = () => containerRef?.current

    const inside = (x, y) => {
      const c = container()
      if (!c) return false
      const r = c.getBoundingClientRect()
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    }

    const setVisible = (next) => {
      if (next === visible) return
      visible = next
      const wrap = wrapRef.current
      const c = container()
      if (wrap) wrap.style.opacity = next ? '1' : '0'
      if (c) c.style.cursor = next ? 'none' : ''
    }

    const loop = () => {
      const ease = reduced ? 1 : 0.28
      cur.x += (target.x - cur.x) * ease
      cur.y += (target.y - cur.y) * ease
      const wrap = wrapRef.current
      if (wrap) wrap.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`
      raf = requestAnimationFrame(loop)
    }

    const onPointerMove = (event) => {
      target.x = event.clientX
      target.y = event.clientY
      setVisible(inside(event.clientX, event.clientY))
    }

    const onPointerOver = (event) => {
      const el = event.target
      setHovering(Boolean(el && el.closest && el.closest('a,button,[role="button"],input,textarea,select')))
    }

    const onLeave = () => setVisible(false)

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('pointerover', onPointerOver, true)
    window.addEventListener('blur', onLeave)
    document.addEventListener('pointerleave', onLeave)
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerover', onPointerOver, true)
      window.removeEventListener('blur', onLeave)
      document.removeEventListener('pointerleave', onLeave)
      const c = container()
      if (c) c.style.cursor = ''
    }
  }, [containerRef])

  if (!supported) return null

  return (
    <Box
      ref={wrapRef}
      aria-hidden="true"
      data-cursor-reticle=""
      position="fixed"
      top={0}
      left={0}
      w={0}
      h={0}
      zIndex={2000}
      pointerEvents="none"
      opacity={0}
      transition="opacity 0.18s ease"
      sx={{ willChange: 'transform' }}
    >
      <Box
        position="absolute"
        top={0}
        left={0}
        w="34px"
        h="34px"
        border="1.5px solid var(--accent-color)"
        borderRadius="full"
        opacity={0.9}
        transform={`translate(-50%,-50%) scale(${hovering ? 1.5 : 1})`}
        transition="transform 0.18s ease, border-color 0.18s ease"
      />
      {TICKS.map((tick) => (
        <Box
          key={tick.transform}
          position="absolute"
          top={0}
          left={0}
          w={tick.w}
          h={tick.h}
          bg="var(--accent-color)"
          opacity={0.75}
          transform={tick.transform}
        />
      ))}
      <Box
        position="absolute"
        top={0}
        left={0}
        w="4px"
        h="4px"
        borderRadius="full"
        bg="var(--accent-color)"
        transform="translate(-50%,-50%)"
      />
    </Box>
  )
}
