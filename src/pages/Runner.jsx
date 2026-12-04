import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, Container, Flex, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import Comments from '../components/Comments'
import Footer from '../components/Footer'
import GameLeaderboard from '../components/GameLeaderboard'
import { GameButton, GameRulesDialog, GameShell, GameStat } from '../components/GameChrome'
import { G } from '../lib/gameTheme'
import { RunnerGame } from '../lib/runner/engine'
import { sfxCoin, sfxHit, sfxJump, sfxMove, sfxPower, sfxShield, sfxSlide } from '../lib/sfx'
import '../runner.css'

const BEST_KEY = 'livrunner.best'

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

export default function Runner() {
  const { t } = useTranslation()
  const shellRef = useRef(null)
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const gameRef = useRef(null)
  const touchRef = useRef(null)

  const [status, setStatus] = useState('ready') // ready | running | paused | over
  const [hud, setHud] = useState({ distance: 0, coins: 0, speed: 0, magnet: 0, shield: 0 })
  const [result, setResult] = useState(null)
  const [best, setBest] = useState(readBest)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [engineError, setEngineError] = useState(false)

  // 音效映射
  const playSfx = useCallback((name) => {
    const map = { move: sfxMove, jump: sfxJump, slide: sfxSlide, coin: sfxCoin, hit: sfxHit, power: sfxPower, shield: sfxShield }
    map[name]?.()
  }, [])

  // 创建引擎（只做一次）
  useEffect(() => {
    if (!canvasRef.current) return undefined
    let game = null
    try {
      game = new RunnerGame(canvasRef.current, {
        onHud: (h) => setHud(h),
        onSfx: playSfx,
        onGameOver: (r) => {
          setResult(r)
          setStatus('over')
          setBest((prev) => {
            if (r.score <= prev) return prev
            try {
              window.localStorage.setItem(BEST_KEY, String(r.score))
            } catch {
              /* 忽略 */
            }
            return r.score
          })
        },
      })
    } catch (e) {
      // 没有 WebGL（老浏览器 / 关掉了硬件加速）时给出明确提示，而不是白屏
      setEngineError(true)
      return undefined
    }
    gameRef.current = game
    // 调试用：控制台可以直接看引擎内部状态（生产环境也无害）
    if (typeof window !== 'undefined') window.__runner = game
    return () => {
      game.dispose()
      gameRef.current = null
      if (typeof window !== 'undefined') delete window.__runner
    }
  }, [playSfx])

  const start = useCallback(() => {
    const g = gameRef.current
    if (!g) return
    g.reset()
    g.setPaused(false)
    g.start()
    setResult(null)
    setHud({ distance: 0, coins: 0, speed: 0, magnet: 0, shield: 0 })
    setStatus('running')
  }, [])

  const revive = useCallback(() => {
    const g = gameRef.current
    if (!g) return
    g.revive()
    setStatus('running')
  }, [])

  const togglePause = useCallback(() => {
    const g = gameRef.current
    if (!g || status !== 'running') return
    g.setPaused(true)
    setStatus('paused')
  }, [status])

  const resume = useCallback(() => {
    const g = gameRef.current
    if (!g) return
    g.setPaused(false)
    setStatus('running')
  }, [])

  // 键盘
  useEffect(() => {
    const onKey = (e) => {
      const g = gameRef.current
      if (!g) return
      const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's', 'A', 'D', 'W', 'S']
      if (keys.includes(e.key)) e.preventDefault()

      if (status !== 'running') {
        if (e.key === ' ' || e.key === 'Enter') {
          if (status === 'paused') resume()
          else start()
        }
        if (e.key === 'Escape' && status === 'running') togglePause()
        return
      }
      if (e.key === 'Escape' || e.key === 'p') return togglePause()
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') g.moveLeft()
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') g.moveRight()
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') g.jump()
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') g.slide()
      return undefined
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [status, start, resume, togglePause])

  // 切到后台自动暂停，避免"回来就撞车"
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && status === 'running') togglePause()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [status, togglePause])

  // 触屏：滑动换道 / 上滑跳 / 下滑滑铲 / 点击跳
  const onTouchStart = (e) => {
    const touch = e.touches[0]
    touchRef.current = { x: touch.clientX, y: touch.clientY }
  }
  const onTouchEnd = (e) => {
    const start = touchRef.current
    if (!start || !gameRef.current) return
    const touch = e.changedTouches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    const g = gameRef.current
    if (status !== 'running') return
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 28) {
      if (dx > 0) g.moveRight()
      else g.moveLeft()
    } else if (dy < -28) {
      g.jump()
    } else if (dy > 28) {
      g.slide()
    } else {
      g.jump()
    }
    touchRef.current = null
  }

  const magnetLeft = Math.ceil(hud.magnet || 0)
  const shieldLeft = Math.ceil(hud.shield || 0)
  const dangerLeft = Math.ceil(hud.grace || 0)

  return (
    <Container maxW={['full', 'full', '3xl']} px={[3, 6]} pt={[4, 8]} pb={[8, 12]}>
      <GameShell
        shellRef={shellRef}
        title={t('runner.windowTitle')}
        stripLeft={
          <>
            {status === 'running' ? t('runner.running') : status === 'over' ? t('runner.over') : t('runner.ready')}
            {' · '}
            {t('runner.best')} {best > 0 ? best : '—'}
          </>
        }
        stripRight={t('runner.category')}
        toolbar={
          <>
            <GameStat label={t('runner.distance')} value={`${hud.distance}m`} />
            <GameStat label={t('runner.coins')} value={hud.coins} color={'#f2c14e'} />
            <GameStat label={t('runner.speed')} value={`${(hud.speed * 3.6).toFixed(0)} km/h`} color={G.text} />
            {status === 'running' && (
              <GameButton onClick={togglePause} tone="quiet">
                {t('runner.pause')}
              </GameButton>
            )}
            <GameButton onClick={start} tone="accent">
              {status === 'ready' ? t('runner.start') : t('runner.restart')}
            </GameButton>
            <GameButton onClick={() => setRulesOpen(true)} tone="icon" label={t('runner.rulesTitle')}>
              ?
            </GameButton>
          </>
        }
      >
        <Box
          ref={wrapRef}
          className="rn-wrap"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onMouseDown={() => {
            if (status === 'ready') start()
          }}
        >
          <canvas ref={canvasRef} className="rn-canvas" />

          {/* 顶部数据 */}
          <div className="rn-hud">
            <div className="rn-pill">
              <span className="cap">{t('runner.distanceCap')}</span>
              <span className="val">{hud.distance}m</span>
            </div>
            <div className="rn-pill gold">
              <span className="cap">{t('runner.coinsCap')}</span>
              <span className="val">{hud.coins}</span>
            </div>
            <div className="rn-pill speed">
              <span className="cap">{t('runner.speedCap')}</span>
              <span className="val">{(hud.speed * 3.6).toFixed(0)}</span>
            </div>
          </div>

          {/* 道具剩余时间 */}
          <div className="rn-tags">
            {magnetLeft > 0 && <span className="rn-tag">{t('runner.magnet')} {magnetLeft}s</span>}
            {shieldLeft > 0 && <span className="rn-tag shield">{t('runner.shield')} {shieldLeft}s</span>}
            {dangerLeft > 0 && <span className="rn-tag danger">{t('runner.danger')} {dangerLeft}s</span>}
          </div>

          {/* 开始 */}
          {engineError && (
            <div className="rn-veil">
              <h3>这台设备跑不了 3D</h3>
              <p>浏览器没有可用的 WebGL。试试关掉硬件加速限制，或换新版 Chrome / Edge / Safari 再打开。</p>
            </div>
          )}

          {!engineError && status === 'ready' && (
            <div className="rn-veil">
              <h3>{t('runner.title')}</h3>
              <p>{t('runner.intro')}</p>
              <GameButton onClick={start} tone="accent">
                {t('runner.start')}
              </GameButton>
              <div className="rn-keys">
                <kbd>←</kbd> <kbd>→</kbd> {t('runner.keyLane')}
                <kbd>↑</kbd> / <kbd>空格</kbd> {t('runner.keyJump')}
                <kbd>↓</kbd> {t('runner.keySlide')}
                <kbd>Esc</kbd> {t('runner.pause')}
              </div>
            </div>
          )}

          {/* 暂停 */}
          {status === 'paused' && (
            <div className="rn-veil">
              <h3>{t('runner.paused')}</h3>
              <GameButton onClick={resume} tone="accent">
                {t('runner.resume')}
              </GameButton>
            </div>
          )}

          {/* 结束 */}
          {status === 'over' && result && (
            <div className="rn-veil">
              <h3>{result.reason === 'caught' ? t('runner.caughtTitle') : t('runner.overTitle')}</h3>
              <div className="rn-score">
                <div>
                  <span className="cap">{t('runner.distanceCap')}</span>
                  <span className="val">{result.distance}m</span>
                </div>
                <div>
                  <span className="cap">{t('runner.coinsCap')}</span>
                  <span className="val gold">{result.coins}</span>
                </div>
                <div>
                  <span className="cap">{t('runner.scoreCap')}</span>
                  <span className="val">{result.score}</span>
                </div>
              </div>
              <Flex gap={2} wrap="wrap" justify="center">
                {result.canRevive && (
                  <GameButton onClick={revive} tone="accent">
                    {t('runner.revive')}
                  </GameButton>
                )}
                <GameButton onClick={start}>{t('runner.again')}</GameButton>
              </Flex>
              <p style={{ fontSize: 11.5 }}>{t('runner.scoringHint')}</p>
            </div>
          )}
        </Box>

        <Box mt={6}>
          <GameLeaderboard board="runner" pendingValue={status === 'over' && result ? result.score : null} />
        </Box>

        <Text mt={5} fontSize="xs" color={G.muted} textAlign="center" lineHeight="1.9">
          {t('runner.tip')}
        </Text>
      </GameShell>

      <GameRulesDialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title={t('runner.rulesTitle')}
        rulesTitle={t('runner.rulesTitle')}
        rules={t('runner.rules')}
        scoringTitle={t('runner.scoringTitle')}
        scoring={t('runner.scoring')}
      />

      <Box mt={8}>
        <Comments />
      </Box>
      <Footer />
    </Container>
  )
}
