import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, Container, Flex, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import Comments from '../components/Comments'
import Footer from '../components/Footer'
import GameLeaderboard from '../components/GameLeaderboard'
import { GameButton, GameRulesDialog, GameShell, GameStat } from '../components/GameChrome'
import { G } from '../lib/gameTheme'

// 游戏本体在 public/games/metro/；带版本号避免 iframe 缓存旧页面
const GAME_VER = '1'
const GAME_SRC = `games/metro/index.html?v=${GAME_VER}`
const BEST_KEY = 'livmetro.best'

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

/**
 * 霓虹地铁跑酷（Metro Rush）
 * 游戏本体是独立的 Three.js 页面（public/games/metro/），这里用 iframe 挂载，
 * 通过 postMessage 拿单局成绩，再用站点统一的排行榜 + 评论区包住它。
 */
export default function Runner() {
  const { t } = useTranslation()
  const shellRef = useRef(null)
  const frameRef = useRef(null)

  const [lastRun, setLastRun] = useState(null) // { score, coins, distance, maxSpeed }
  const [best, setBest] = useState(readBest)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [lbKey, setLbKey] = useState(0) // 提交成功后重挂排行榜，强制刷新

  // 接收游戏页 postMessage
  useEffect(() => {
    const onMessage = (event) => {
      const data = event.data
      if (!data || typeof data !== 'object') return
      if (data.type === 'metro:gameover') {
        const score = Math.floor(Number(data.score) || 0)
        setLastRun({
          score,
          coins: Number(data.coins) || 0,
          distance: Number(data.distance) || 0,
          maxSpeed: Number(data.maxSpeed) || 0,
        })
        setBest((prev) => {
          if (score <= prev) return prev
          try {
            window.localStorage.setItem(BEST_KEY, String(score))
          } catch {
            /* 忽略 */
          }
          return score
        })
      }
      if (data.type === 'metro:submitted') {
        setLbKey((k) => k + 1)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const restart = useCallback(() => {
    // 直接重载 iframe，最稳
    if (frameRef.current) frameRef.current.src = `${GAME_SRC}?r=${Date.now()}`
    setLastRun(null)
  }, [])

  const openStandalone = useCallback(() => {
    window.open(GAME_SRC, '_blank', 'noopener')
  }, [])

  return (
    <Container maxW={['full', 'full', '3xl']} px={[3, 6]} pt={[4, 8]} pb={[8, 12]}>
      <GameShell
        shellRef={shellRef}
        title={t('metro.windowTitle')}
        stripLeft={
          <>
            {lastRun ? t('metro.lastRun') : t('metro.ready')}
            {' · '}
            {t('metro.best')} {best > 0 ? best.toLocaleString() : '—'}
          </>
        }
        stripRight={t('metro.category')}
        toolbar={
          <>
            <GameStat label={t('metro.score')} value={lastRun ? lastRun.score.toLocaleString() : '—'} />
            <GameStat label={t('metro.coins')} value={lastRun ? lastRun.coins : '—'} color="#fbbf24" />
            <GameStat label={t('metro.speed')} value={lastRun ? `${lastRun.maxSpeed} km/h` : '—'} color={G.text} />
            <GameButton onClick={restart} tone="accent">
              {t('metro.restart')}
            </GameButton>
            <GameButton onClick={openStandalone} tone="quiet">
              {t('metro.openNew')}
            </GameButton>
            <GameButton onClick={() => setRulesOpen(true)} tone="icon" label={t('metro.rulesTitle')}>
              ?
            </GameButton>
          </>
        }
      >
        <Box
          position="relative"
          w="100%"
          aspectRatio="16 / 10"
          minH="340px"
          borderRadius="12px"
          overflow="hidden"
          border="1px solid"
          borderColor="var(--border-color)"
          bg="#131217"
        >
          <Box
            as="iframe"
            ref={frameRef}
            src={GAME_SRC}
            title={t('metro.windowTitle')}
            w="100%"
            h="100%"
            border="0"
            display="block"
            allow="autoplay; fullscreen"
          />
        </Box>

        <Flex mt={3} align="center" gap={2} wrap="wrap">
          <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
            {t('metro.hint')}
          </Text>
        </Flex>

        <GameLeaderboard key={lbKey} board="metro" pendingValue={lastRun ? lastRun.score : null} />
      </GameShell>

      <GameRulesDialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title={t('metro.rulesTitle')}
        rulesTitle={t('metro.rulesTitle')}
        rules={t('metro.rules')}
        scoringTitle={t('metro.scoringTitle')}
        scoring={t('metro.scoring')}
      />

      <Box mt={8}>
        <Comments id="comment-metro" page="metro" titleKey="comments.titleMetro" />
      </Box>
      <Footer />
    </Container>
  )
}
