import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, Container, Flex, HStack, Input, Text, VStack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import Comments from '../components/Comments'
import Footer from '../components/Footer'
import { hasWon, isGameOver } from '../lib/game2048'
import { NAME_MAX, fetchScores, postScore } from '../lib/scores'
import { HASH_HOME } from '../lib/route'
import { isSoundOn, setSoundOn, sfxBump, sfxMerge, sfxMove, sfxWin } from '../lib/sfx'
import { boardFromTiles, moveTiles, spawnTile, startTiles } from '../lib/tileBoard'
import '../play2048.css'

const BEST_KEY = 'liv2048.best'
const NAME_KEY = 'liv2048.name'
const SWIPE_THRESHOLD = 24
const TRANSITION_MS = 120

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

// ── 游戏窗口的固定配色：刻意不跟随站点明暗主题 ──────────────────
const G = {
  bar: 'linear-gradient(180deg, #1d1828 0%, #15111e 100%)',
  barBorder: 'rgba(255,255,255,0.10)',
  toolbar: '#100d17',
  stage: '#0a0910',
  shellBorder: 'rgba(255,255,255,0.14)',
  text: '#f3ece2',
  muted: 'rgba(243,236,226,0.52)',
  accent: '#e4744a',
  cellBg: 'rgba(255,255,255,0.045)',
  cellBorder: 'rgba(255,255,255,0.07)',
  panel: '#14111c',
}

// 抽象色板：数字越大越冷越深（固定值，不随主题变）
const TILE_COLORS = [
  '#f6ead2',
  '#f8dca8',
  '#f7c078',
  '#f2a05c',
  '#ec7f58',
  '#e05d68',
  '#c74a95',
  '#a04abf',
  '#7250d4',
  '#4278dc',
  '#1f9fb4',
  '#38b96c',
]

function tileColor(value) {
  if (!value) return null
  const step = Math.log2(value)
  const index = Math.min(Math.max(step - 1, 0), TILE_COLORS.length - 1)
  return { bg: TILE_COLORS[index], ink: index <= 4 ? '#241c14' : '#fdf8f0' }
}

// 字号自适应：按格子的宽度（cqw = 容器宽度的百分比）来定，
// 位数越少字越大，位数越多字越小，永远贴合方块。
function tileFontSize(value) {
  const len = String(value).length
  if (len <= 1) return '76cqw'
  if (len === 2) return '58cqw'
  if (len === 3) return '43cqw'
  if (len === 4) return '32cqw'
  if (len === 5) return '25cqw'
  return '21cqw'
}

function readLocal(key, fallback = '') {
  try {
    const value = window.localStorage.getItem(key)
    return value === null ? fallback : value
  } catch {
    return fallback
  }
}

function writeLocal(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* 隐私模式忽略 */
  }
}

const KEY_MAP = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
}

function ChromeButton({ children, onClick, disabled, tone = 'quiet', label }) {
  const isAccent = tone === 'accent'
  return (
    <Box
      as="button"
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      fontFamily="mono"
      fontSize="2xs"
      px={tone === 'icon' ? 1.5 : 2.5}
      py={1}
      borderRadius="5px"
      border="1px solid"
      borderColor={isAccent ? G.accent : 'rgba(255,255,255,0.16)'}
      bg={isAccent ? G.accent : 'rgba(255,255,255,0.04)'}
      color={isAccent ? '#1a1116' : G.text}
      cursor={disabled ? 'not-allowed' : 'pointer'}
      opacity={disabled ? 0.4 : 1}
      fontWeight={600}
      lineHeight="1.2"
      transition="background 0.18s ease, border-color 0.18s ease, color 0.18s ease"
      _hover={disabled ? undefined : { borderColor: 'rgba(255,255,255,0.42)', bg: isAccent ? '#f08a5e' : 'rgba(255,255,255,0.1)' }}
      _focusVisible={{ outline: `2px solid ${G.accent}`, outlineOffset: '2px' }}
    >
      {children}
    </Box>
  )
}

export default function Play2048() {
  const { t } = useTranslation()

  const [tiles, setTiles] = useState(() => startTiles())
  const [ghosts, setGhosts] = useState([])
  const [popIds, setPopIds] = useState([])
  const [spawnId, setSpawnId] = useState(null)
  const [floats, setFloats] = useState([])
  const [shake, setShake] = useState(false)
  const [soundOn, setSoundOnState] = useState(() => isSoundOn())
  const [canUndo, setCanUndo] = useState(false)
  const [shownScore, setShownScore] = useState(0)
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(() => Number(readLocal(BEST_KEY, '0')) || 0)
  const [status, setStatus] = useState('playing')
  const [winShown, setWinShown] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [name, setName] = useState(() => readLocal(NAME_KEY, ''))
  const [submitState, setSubmitState] = useState('idle')
  const [scores, setScores] = useState([])
  const [scoresState, setScoresState] = useState('loading')

  const tilesRef = useRef(tiles)
  const scoreRef = useRef(0)
  const shownScoreRef = useRef(0)
  const undoRef = useRef(null)
  const animRef = useRef(false)
  const settleSeq = useRef(0)
  const timersRef = useRef([])
  const statusRef = useRef(status)
  const winRef = useRef(winShown)
  const helpRef = useRef(helpOpen)
  const touchStartRef = useRef(null)

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }, [])

  const later = useCallback((fn, ms) => {
    const id = window.setTimeout(fn, ms)
    timersRef.current.push(id)
    return id
  }, [])

  useEffect(() => () => clearTimers(), [clearTimers])

  useEffect(() => {
    tilesRef.current = tiles
  }, [tiles])

  // 得分滚动：数字从旧值滚到新值，不是瞬间跳
  useEffect(() => {
    const from = shownScoreRef.current
    if (from === score) return undefined
    if (prefersReducedMotion()) {
      shownScoreRef.current = score
      setShownScore(score)
      return undefined
    }
    const start = performance.now()
    let raf = 0
    const step = () => {
      // 夹住上下界：某些环境（含无头浏览器的虚拟时间）会出现 now < start，
      // 不夹下界的话 (1 - p)³ 会算出天文数字，得分变成巨大的负数。
      const p = Math.min(1, Math.max(0, (performance.now() - start) / 240))
      const value = Math.round(from + (score - from) * (1 - Math.pow(1 - p, 3)))
      shownScoreRef.current = value
      setShownScore(value)
      if (p < 1) raf = window.requestAnimationFrame(step)
    }
    raf = window.requestAnimationFrame(step)
    // 兜底：万一 rAF 被节流/虚拟时间打乱，400ms 后强制对齐到真实得分
    const safety = window.setTimeout(() => {
      shownScoreRef.current = score
      setShownScore(score)
    }, 400)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(safety)
    }
  }, [score])

  useEffect(() => {
    statusRef.current = status
  }, [status])
  useEffect(() => {
    winRef.current = winShown
  }, [winShown])
  useEffect(() => {
    helpRef.current = helpOpen
  }, [helpOpen])

  useEffect(() => {
    if (score > best) {
      setBest(score)
      writeLocal(BEST_KEY, String(score))
    }
  }, [score, best])

  const loadScores = useCallback(async () => {
    setScoresState('loading')
    const res = await fetchScores()
    if (res.ok) {
      setScores(res.scores)
      setScoresState('ready')
    } else if (res.code === 'not-deployed' || res.code === 'not-configured' || res.code === 'network') {
      setScoresState('pending')
    } else {
      setScoresState('failed')
    }
  }, [])

  useEffect(() => {
    loadScores()
  }, [loadScores])

  // 一次移动分两段：
  //   ① 阶段 A：存活方块滑到新位置，被吃掉的合并来源作为"残影"一起滑过去
  //   ② 阶段 B（120ms 后）：残影消失、合并结果弹出、新方块冒出
  const play = useCallback(
    (dir) => {
      if (statusRef.current !== 'playing' || helpRef.current) return
      if (animRef.current) return

      const current = tilesRef.current
      const res = moveTiles(current, dir)

      if (!res.moved) {
        sfxBump()
        if (!prefersReducedMotion()) {
          setShake(true)
          later(() => setShake(false), 280)
        }
        return
      }

      const reduce = prefersReducedMotion()
      undoRef.current = { tiles: current.map((x) => ({ ...x })), score: scoreRef.current }
      setCanUndo(true)
      sfxMove()

      animRef.current = true
      setGhosts(res.ghosts)
      setTiles(res.survivors)
      tilesRef.current = res.survivors

      const seq = settleSeq.current + 1
      settleSeq.current = seq

      const settle = () => {
        if (settleSeq.current !== seq) return
        const mergedTiles = [...res.survivors, ...res.merged]
        const withSpawn = spawnTile(mergedTiles)
        setGhosts([])
        setTiles(withSpawn.tiles)
        tilesRef.current = withSpawn.tiles
        animRef.current = false

        if (res.merged.length > 0) {
          setPopIds(res.merged.map((x) => x.id))
          later(() => setPopIds([]), 420)
          const fx = res.merges.map((m, i) => ({
            id: `${m.r}-${m.c}-${seq}-${i}`,
            r: m.r,
            c: m.c,
            text: `+${m.value}`,
          }))
          setFloats(fx)
          later(() => setFloats([]), 470)
          sfxMerge(Math.max(...res.merges.map((m) => m.value)))
        }

        if (withSpawn.spawned) {
          const id = withSpawn.spawned.id
          setSpawnId(id)
          later(() => setSpawnId(null), 420)
        }

        if (res.gained) {
          scoreRef.current += res.gained
          setScore(scoreRef.current)
        }

        const grid = boardFromTiles(withSpawn.tiles)
        if (!winRef.current && hasWon(grid)) {
          winRef.current = true
          setWinShown(true)
          sfxWin()
        }
        if (isGameOver(grid)) {
          statusRef.current = 'over'
          setStatus('over')
        }
      }

      if (reduce) settle()
      else later(settle, TRANSITION_MS)
    },
    [later],
  )

  // 撤销一步（只保留最近一步，回合结束/重开后失效）
  const undo = useCallback(() => {
    const snap = undoRef.current
    if (!snap || animRef.current) return
    clearTimers()
    settleSeq.current += 1
    animRef.current = false
    setGhosts([])
    setFloats([])
    setPopIds([])
    setSpawnId(null)
    setShake(false)
    setTiles(snap.tiles)
    tilesRef.current = snap.tiles
    scoreRef.current = snap.score
    setScore(snap.score)
    statusRef.current = 'playing'
    setStatus('playing')
    undoRef.current = null
    setCanUndo(false)
  }, [clearTimers])

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundOnState(next)
  }

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setHelpOpen(false)
        return
      }
      const el = event.target
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        undo()
        return
      }
      const dir = KEY_MAP[event.key]
      if (!dir) return
      event.preventDefault()
      play(dir)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [play, undo])

  const restart = useCallback(() => {
    clearTimers()
    settleSeq.current += 1
    animRef.current = false
    const next = startTiles()
    tilesRef.current = next
    statusRef.current = 'playing'
    winRef.current = false
    undoRef.current = null
    scoreRef.current = 0
    shownScoreRef.current = 0
    setTiles(next)
    setGhosts([])
    setFloats([])
    setPopIds([])
    setSpawnId(null)
    setShake(false)
    setCanUndo(false)
    setScore(0)
    setShownScore(0)
    setStatus('playing')
    setWinShown(false)
    setSubmitState('idle')
  }, [clearTimers])

  const togglePause = () => {
    if (statusRef.current === 'playing') {
      statusRef.current = 'paused'
      setStatus('paused')
    } else if (statusRef.current === 'paused') {
      statusRef.current = 'playing'
      setStatus('playing')
    }
  }

  const handleSubmit = async () => {
    if (!name.trim() || score <= 0 || submitState === 'submitting') return
    setSubmitState('submitting')
    const res = await postScore({ name, score })
    if (res.ok) {
      writeLocal(NAME_KEY, name.trim())
      setSubmitState('done')
      loadScores()
    } else if (res.code === 'not-deployed' || res.code === 'not-configured' || res.code === 'network') {
      setSubmitState('pending')
    } else {
      setSubmitState('failed')
    }
  }

  const onTouchStart = (event) => {
    const touch = event.touches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const onTouchEnd = (event) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return
    if (Math.abs(dx) > Math.abs(dy)) play(dx > 0 ? 'right' : 'left')
    else play(dy > 0 ? 'down' : 'up')
  }

  const statusText =
    status === 'paused' ? t('play.statusPaused') : status === 'over' ? t('play.statusOver') : t('play.statusPlaying')

  return (
    <Box w="full" py={[5, 9]}>
      <Container maxW={['full', 'full', '3xl']} px={[3, 6]}>
        {/* ── 游戏窗口 ────────────────────────────────── */}
        <Box
          border="1px solid"
          borderColor={G.shellBorder}
          borderRadius="14px"
          overflow="hidden"
          bg={G.stage}
          boxShadow="0 28px 64px -24px rgba(0,0,0,0.85)"
        >
          {/* 标题栏 */}
          <Flex align="center" gap={2.5} px={[3, 4]} py={2.5} bg={G.bar} borderBottom="1px solid" borderColor={G.barBorder}>
            <HStack spacing={1.5} display={['none', 'flex']} aria-hidden="true">
              <Box w="9px" h="9px" borderRadius="full" bg="#e35d6a" />
              <Box w="9px" h="9px" borderRadius="full" bg="#e8b45a" />
              <Box w="9px" h="9px" borderRadius="full" bg="#5fb87a" />
            </HStack>

            <Text fontFamily="mono" fontSize="xs" fontWeight={600} color={G.text} noOfLines={1}>
              {t('play.windowTitle')}
            </Text>

            <Box flex="1" />

            <HStack spacing={2} flexShrink={0}>
              <Flex align="baseline" gap={1.5}>
                <Text fontFamily="mono" fontSize="2xs" color={G.muted} textTransform="uppercase" letterSpacing="0.08em">
                  {t('play.score')}
                </Text>
                <Text fontFamily="mono" fontSize="sm" fontWeight={700} color={G.accent} lineHeight="1">
                  {shownScore}
                </Text>
              </Flex>
              <ChromeButton onClick={toggleSound} tone="icon" label={soundOn ? t('play.soundOff') : t('play.soundOn')}>
                <Box as="span" opacity={soundOn ? 1 : 0.35} color={soundOn ? G.accent : G.text}>
                  ♪
                </Box>
              </ChromeButton>
              <ChromeButton onClick={undo} disabled={!canUndo} label={t('play.undo')}>
                ↶
              </ChromeButton>
              <ChromeButton onClick={togglePause} disabled={status === 'over'}>
                {status === 'paused' ? t('play.resume') : t('play.pause')}
              </ChromeButton>
              <ChromeButton onClick={restart} tone="accent">
                {t('play.newGame')}
              </ChromeButton>
              <ChromeButton onClick={() => setHelpOpen(true)} tone="icon" label={t('play.helpOpen')}>
                ?
              </ChromeButton>
              <Box
                as="a"
                href={HASH_HOME}
                aria-label={t('play.closeWindow')}
                title={t('play.closeWindow')}
                fontFamily="mono"
                fontSize="sm"
                lineHeight="1"
                px={2}
                py={1}
                borderRadius="5px"
                color={G.muted}
                transition="color 0.18s ease, background 0.18s ease"
                _hover={{ color: G.text, bg: 'rgba(255,255,255,0.1)', textDecoration: 'none' }}
                _focusVisible={{ outline: `2px solid ${G.accent}`, outlineOffset: '2px' }}
              >
                ×
              </Box>
            </HStack>
          </Flex>

          {/* 状态条 */}
          <Flex align="center" justify="space-between" px={[3, 4]} py={1.5} bg={G.toolbar} borderBottom="1px solid" borderColor={G.barBorder}>
            <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
              {statusText}
              {' · '}
              {t('play.best')} {best}
            </Text>
            <Text fontFamily="mono" fontSize="2xs" color={G.muted} display={['none', 'block']}>
              {t('play.category')}
            </Text>
          </Flex>

          {/* 舞台 */}
          <Box position="relative" px={[3, 5]} py={[4, 5]} bg={G.stage}>
            <Box w="full" maxW="460px" mx="auto">
              <Box
                role="group"
                aria-label={t('play.boardLabel')}
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
                position="relative"
                p="8px"
                bg="rgba(255,255,255,0.02)"
                border="1px solid"
                borderColor={G.cellBorder}
                borderRadius="12px"
                className={shake ? 'p2048-board-shake' : undefined}
                sx={{ touchAction: 'pan-y' }}
              >
                {/* 背景格子 */}
                <Box display="grid" gridTemplateColumns="repeat(4, 1fr)" gap="8px" aspectRatio="1 / 1" aria-hidden="true">
                  {Array.from({ length: 16 }, (_, i) => (
                    <Box key={i} bg={G.cellBg} border="1px solid" borderColor={G.cellBorder} borderRadius="9px" />
                  ))}
                </Box>

                {/* 方块层：绝对定位 + transform 位移，滑动才有补间 */}
                <Box className="p2048-layer">
                  {[...tiles, ...ghosts].map((tile) => {
                    const color = tileColor(tile.value)
                    const isGhost = tile.id.endsWith('-g')
                    const popping = popIds.includes(tile.id)
                    const classes = [
                      'p2048-tile-inner',
                      popping ? 'p2048-tile-inner--pop' : '',
                      tile.id === spawnId ? 'p2048-tile-inner--spawn' : '',
                      popping && tile.value >= 128 ? 'p2048-tile-inner--flash' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                    return (
                      <div
                        key={tile.id}
                        className={`p2048-tile${isGhost ? ' p2048-tile--ghost' : ''}`}
                        style={{ '--r': tile.r, '--c': tile.c }}
                      >
                        <div
                          className={classes}
                          style={{ background: color.bg, color: color.ink, fontSize: tileFontSize(tile.value) }}
                        >
                          {tile.value}
                        </div>
                      </div>
                    )
                  })}

                  {floats.map((f) => (
                    <div key={f.id} className="p2048-float" style={{ '--r': f.r, '--c': f.c }} aria-hidden="true">
                      <div className="p2048-float-inner">{f.text}</div>
                    </div>
                  ))}
                </Box>
              </Box>

              <Flex align="center" justify="center" gap={2} mt={3} flexWrap="wrap">
                <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
                  {t('play.keys')}
                </Text>
                <Box flex="1" />
                <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
                  {score > 0 ? `${t('play.finalScore')} ${score}` : ''}
                </Text>
              </Flex>
            </Box>

            {/* 暂停遮罩（参考站的做法：盖在舞台上） */}
            {status === 'paused' && (
              <Flex position="absolute" inset={0} bg="rgba(8,7,12,0.86)" align="center" justify="center" p={4}>
                <VStack spacing={2.5} textAlign="center">
                  <Text fontFamily="mono" fontSize="lg" color={G.accent} lineHeight="1">
                    II
                  </Text>
                  <Text fontFamily="mono" fontSize="md" fontWeight={700} color={G.text}>
                    {t('play.pauseTitle')}
                  </Text>
                  <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
                    {t('play.pauseBody')}
                  </Text>
                  <ChromeButton onClick={togglePause} tone="accent">
                    {t('play.resume')}
                  </ChromeButton>
                </VStack>
              </Flex>
            )}
          </Box>
        </Box>

        {winShown && (
          <Flex
            align="center"
            justify="space-between"
            gap={2}
            flexWrap="wrap"
            mt={3}
            px={3}
            py={2}
            border="1px dashed"
            borderColor="var(--accent-color)"
            borderRadius="7px"
            bg="var(--accent-light)"
          >
            <Text fontFamily="mono" fontSize="2xs" color="var(--accent-color)" fontWeight={600}>
              {t('play.won')}
            </Text>
            <Box
              as="button"
              type="button"
              onClick={() => setWinShown(false)}
              fontFamily="mono"
              fontSize="2xs"
              px={2.5}
              py={1}
              borderRadius="6px"
              border="1px solid"
              borderColor="var(--accent-color)"
              bg="transparent"
              color="var(--accent-color)"
              cursor="pointer"
              _hover={{ bg: 'var(--accent-color)', color: 'var(--card-bg)' }}
            >
              {t('play.keepGoing')}
            </Box>
          </Flex>
        )}

        {/* 规则（常驻） */}
        <Flex gap={2.5} mt={4} align="stretch" direction={['column', 'row']} flexWrap="wrap">
          <Box flex="1" minW={['100%', '240px']} border="1px solid" borderColor="var(--border-color)" borderRadius="10px" bg="var(--card-bg)" p={4}>
            <Text fontFamily="mono" fontSize="2xs" fontWeight={700} color="var(--accent-color)" mb={2} letterSpacing="0.04em">
              {t('play.rulesTitle')}
            </Text>
            <Text fontFamily="mono" fontSize="2xs" color="var(--secondary-text)" lineHeight="1.9">
              {t('play.rules')}
            </Text>
          </Box>
          <Box flex="1" minW={['100%', '240px']} border="1px solid" borderColor="var(--border-color)" borderRadius="10px" bg="var(--card-bg)" p={4}>
            <Text fontFamily="mono" fontSize="2xs" fontWeight={700} color="var(--accent-color)" mb={2} letterSpacing="0.04em">
              {t('play.scoringTitle')}
            </Text>
            <Text fontFamily="mono" fontSize="2xs" color="var(--secondary-text)" lineHeight="1.9">
              {t('play.scoring')}
            </Text>
          </Box>
        </Flex>

        <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" mt={3} lineHeight="1.8">
          {t('play.submitNote')}
        </Text>

        {/* 联机排行榜 */}
        <Box mt={[6, 8]}>
          <Flex align="center" gap={2} mb={3}>
            <Box w="3px" h="12px" bg="accent" borderRadius="full" flexShrink={0} />
            <Text as="h3" fontFamily="mono" fontSize="xs" fontWeight={600} letterSpacing="wider" textTransform="uppercase" color="var(--secondary-text)">
              {t('play.leaderboard')}
            </Text>
          </Flex>

          <Box border="1px solid" borderColor="var(--border-color)" borderRadius="10px" bg="var(--card-bg)" overflow="hidden">
            {scoresState === 'pending' ? (
              <Box px={3} py={3}>
                <Box border="1px dashed" borderColor="var(--accent-color)" borderRadius="7px" bg="var(--accent-light)" px={3} py={2.5}>
                  <Text fontFamily="mono" fontSize="2xs" color="var(--accent-color)" fontWeight={600} mb={1}>
                    {t('play.leaderboardPending')}
                  </Text>
                  <Text fontFamily="mono" fontSize="2xs" color="var(--secondary-text)" lineHeight="1.7">
                    {t('play.leaderboardPendingBody')}
                  </Text>
                </Box>
              </Box>
            ) : scoresState === 'loading' ? (
              <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" px={3} py={3}>
                {t('play.loading')}
              </Text>
            ) : scores.length === 0 ? (
              <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" px={3} py={3}>
                {t('play.leaderboardEmpty')}
              </Text>
            ) : (
              <VStack align="stretch" spacing={0}>
                {scores.slice(0, 10).map((item, index) => {
                  const mine = item.name === name.trim() && item.score === score
                  return (
                    <Flex
                      key={`${item.ts}-${index}`}
                      align="center"
                      gap={3}
                      px={3}
                      py={2}
                      borderTop={index === 0 ? 'none' : '1px solid'}
                      borderColor="var(--border-color)"
                      bg={mine ? 'var(--accent-light)' : 'transparent'}
                    >
                      <Text fontFamily="mono" fontSize="2xs" color={index === 0 ? 'var(--accent-color)' : 'var(--muted-text)'} fontWeight={700} minW="22px">
                        {index + 1}
                      </Text>
                      <Text fontFamily="mono" fontSize="xs" color={index === 0 ? 'var(--accent-color)' : 'var(--text-color)'} fontWeight={index === 0 ? 700 : 500} flex="1" noOfLines={1}>
                        {item.name}
                      </Text>
                      <Text fontFamily="mono" fontSize="xs" color={index === 0 ? 'var(--accent-color)' : 'var(--secondary-text)'} fontWeight={700} flexShrink={0}>
                        {item.score}
                      </Text>
                    </Flex>
                  )
                })}
              </VStack>
            )}
          </Box>
        </Box>

        {/* 互动交流区 */}
        <Comments id="comment-play" page="play" titleKey="comments.titlePlay" />
      </Container>

      {/* ── 玩法弹窗 ────────────────────────────────── */}
      {helpOpen && (
        <Box position="fixed" inset={0} zIndex={1300} display="flex" alignItems="center" justifyContent="center" p={4}>
          <Box position="absolute" inset={0} bg="rgba(6,5,10,0.72)" onClick={() => setHelpOpen(false)} />
          <Box
            role="dialog"
            aria-modal="true"
            aria-label={t('play.rulesTitle')}
            position="relative"
            w="full"
            maxW="520px"
            maxH="84vh"
            overflowY="auto"
            bg={G.panel}
            border="1px solid"
            borderColor={G.shellBorder}
            borderRadius="12px"
            boxShadow="0 30px 70px -24px rgba(0,0,0,0.9)"
          >
            <Flex align="center" px={4} py={3} borderBottom="1px solid" borderColor={G.barBorder}>
              <Text fontFamily="mono" fontSize="xs" fontWeight={700} color={G.text}>
                {t('play.rulesTitle')}
              </Text>
              <Box flex="1" />
              <Box
                as="button"
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label={t('play.closeWindow')}
                fontFamily="mono"
                fontSize="sm"
                lineHeight="1"
                px={2}
                py={0.5}
                borderRadius="5px"
                color={G.muted}
                cursor="pointer"
                _hover={{ color: G.text, bg: 'rgba(255,255,255,0.1)' }}
                _focusVisible={{ outline: `2px solid ${G.accent}`, outlineOffset: '2px' }}
              >
                ×
              </Box>
            </Flex>
            <VStack align="stretch" spacing={3} px={4} py={4}>
              <Box>
                <Text fontFamily="mono" fontSize="2xs" fontWeight={700} color={G.accent} mb={1.5} letterSpacing="0.04em">
                  {t('play.rulesTitle')}
                </Text>
                <Text fontFamily="mono" fontSize="2xs" color={G.text} lineHeight="1.9" opacity={0.85}>
                  {t('play.rules')}
                </Text>
              </Box>
              <Box>
                <Text fontFamily="mono" fontSize="2xs" fontWeight={700} color={G.accent} mb={1.5} letterSpacing="0.04em">
                  {t('play.scoringTitle')}
                </Text>
                <Text fontFamily="mono" fontSize="2xs" color={G.text} lineHeight="1.9" opacity={0.85}>
                  {t('play.scoring')}
                </Text>
              </Box>
              <Text fontFamily="mono" fontSize="2xs" color={G.muted} lineHeight="1.8">
                {t('play.submitNote')}
              </Text>
            </VStack>
          </Box>
        </Box>
      )}

      {/* ── 本局结束弹窗 ─────────────────────────────── */}
      {status === 'over' && (
        <Box position="fixed" inset={0} zIndex={1300} display="flex" alignItems="center" justifyContent="center" p={4}>
          <Box position="absolute" inset={0} bg="rgba(6,5,10,0.78)" />
          <VStack
            spacing={3}
            textAlign="center"
            w="full"
            maxW="360px"
            position="relative"
            bg={G.panel}
            border="1px solid"
            borderColor={G.shellBorder}
            borderRadius="12px"
            boxShadow="0 30px 70px -24px rgba(0,0,0,0.9)"
            px={5}
            py={6}
          >
            <Text fontFamily="mono" fontSize="2xs" color={G.muted} letterSpacing="0.12em" textTransform="uppercase">
              {t('play.statusOver')}
            </Text>
            <Text fontFamily="mono" fontSize="md" fontWeight={700} color={G.text}>
              {t('play.gameOver')}
            </Text>
            <Text fontFamily="mono" fontSize="2xs" color={G.muted} letterSpacing="0.08em" textTransform="uppercase">
              {t('play.finalScore')}
            </Text>
            <Text fontFamily="mono" fontSize="3xl" fontWeight={800} color={G.accent} lineHeight="1">
              {score}
            </Text>

            {submitState === 'done' ? (
              <Text fontFamily="mono" fontSize="2xs" color={G.accent} fontWeight={600}>
                {t('play.submitted')}
              </Text>
            ) : (
              <>
                <Input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value.slice(0, NAME_MAX))
                    if (submitState !== 'submitting') setSubmitState('idle')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit()
                  }}
                  placeholder={t('play.namePh')}
                  aria-label={t('play.yourName')}
                  maxLength={NAME_MAX}
                  size="sm"
                  bg="rgba(255,255,255,0.05)"
                  border="1px solid"
                  borderColor="rgba(255,255,255,0.16)"
                  borderRadius="7px"
                  fontSize="xs"
                  h="34px"
                  px={2.5}
                  color={G.text}
                  _placeholder={{ color: G.muted }}
                  _focus={{ borderColor: G.accent, boxShadow: `0 0 0 1px ${G.accent}` }}
                />
                <ChromeButton
                  onClick={handleSubmit}
                  disabled={!name.trim() || score <= 0 || submitState === 'submitting'}
                  tone="accent"
                >
                  {submitState === 'submitting' ? t('play.submitting') : t('play.submit')}
                </ChromeButton>
              </>
            )}

            {(submitState === 'failed' || submitState === 'pending') && (
              <Text fontFamily="mono" fontSize="2xs" color="#f0a17a" lineHeight="1.7">
                {submitState === 'pending' ? t('play.leaderboardPendingBody') : t('play.submitFailed')}
              </Text>
            )}

            <Text fontFamily="mono" fontSize="2xs" color={G.muted} lineHeight="1.7">
              {t('play.submitNote')}
            </Text>

            <ChromeButton onClick={restart}>{t('play.skip')}</ChromeButton>
          </VStack>
        </Box>
      )}

      <Footer />
    </Box>
  )
}
