import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, Container, Flex, HStack, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import Comments from '../components/Comments'
import Footer from '../components/Footer'
import GameLeaderboard from '../components/GameLeaderboard'
import { GameButton, GameRulesDialog, GameShell, GameStat } from '../components/GameChrome'
import { useFullscreen } from '../lib/fullscreen'
import { G } from '../lib/gameTheme'
import {
  COLS,
  MINES,
  ROWS,
  createEmptyBoard,
  flagCount,
  isWon,
  plantMines,
  revealCell,
  toggleFlag,
} from '../lib/minesweeper'

const BEST_KEY = 'livmines.best'
const NUM_COLORS = ['', '#8aa2f2', '#5fb87a', '#e35d6a', '#c74a95', '#e8b45a', '#1f9fb4', '#f3ece2', '#a04abf']

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

export default function Minesweeper() {
  const { t } = useTranslation()
  const shellRef = useRef(null)
  const { isFull, toggle: toggleFullscreen } = useFullscreen(shellRef)

  const [board, setBoard] = useState(() => createEmptyBoard())
  const [status, setStatus] = useState('ready')
  const [startedAt, setStartedAt] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [flagMode, setFlagMode] = useState(false)
  const [best, setBest] = useState(readBest)
  const [rulesOpen, setRulesOpen] = useState(false)

  // 计时：只有进行中才走
  useEffect(() => {
    if (status !== 'playing' || !startedAt) return undefined
    const tick = () => setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [status, startedAt])

  const restart = useCallback(() => {
    setBoard(createEmptyBoard())
    setStatus('ready')
    setStartedAt(0)
    setElapsed(0)
  }, [])

  const finishWin = useCallback(
    (finalBoard) => {
      setStatus('won')
      const seconds = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0
      setElapsed(seconds)
      setBest((prev) => {
        const next = prev === 0 || seconds < prev ? seconds : prev
        try {
          window.localStorage.setItem(BEST_KEY, String(next))
        } catch {
          /* 忽略 */
        }
        return next
      })
      setBoard(finalBoard)
    },
    [startedAt],
  )

  const handleReveal = (index) => {
    if (status === 'won' || status === 'lost') return
    const cell = board[index]
    if (!cell || cell.revealed) return

    // 标记模式（触屏友好）：点了就是插旗
    if (flagMode && status !== 'ready') {
      setBoard(toggleFlag(board, index))
      return
    }

    let work = board
    if (status === 'ready') {
      work = plantMines(board, MINES, index)
      setStartedAt(Date.now())
      setStatus('playing')
    }

    if (work[index].flagged) return
    const res = revealCell(work, index)
    if (res.hitMine) {
      setBoard(res.board)
      setStatus('lost')
      return
    }
    if (isWon(res.board)) {
      finishWin(res.board)
      return
    }
    setBoard(res.board)
  }

  const handleFlag = (index) => {
    if (status === 'won' || status === 'lost') return
    if (status === 'ready') return // 还没布雷，插旗没意义
    const cell = board[index]
    if (!cell || cell.revealed) return
    setBoard(toggleFlag(board, index))
  }

  const flags = flagCount(board)
  const remaining = Math.max(MINES - flags, 0)
  const statusText =
    status === 'won'
      ? t('mines.won')
      : status === 'lost'
        ? t('mines.lost')
        : status === 'playing'
          ? t('mines.playing')
          : t('mines.ready')

  return (
    <Box w="full" py={[5, 9]}>
      <Container maxW={['full', 'full', '3xl']} px={[3, 6]}>
        <GameShell
          shellRef={shellRef}
          isFull={isFull}
          onFullscreen={toggleFullscreen}
          closeLabel={t('games.close')}
          fullscreenLabel={isFull ? t('common.exitFullscreen') : t('common.fullscreen')}
          title={t('mines.windowTitle')}
          stripLeft={
            <>
              {statusText}
              {' · '}
              {t('mines.best')} {best > 0 ? `${best}s` : '—'}
            </>
          }
          stripRight={t('mines.category')}
          toolbar={
            <>
              <GameStat label={t('mines.minesLeft')} value={remaining} />
              <GameStat label={t('mines.time')} value={`${elapsed}s`} color={G.text} />
              <GameButton onClick={() => setFlagMode((v) => !v)} tone={flagMode ? 'accent' : 'quiet'}>
                {t('mines.flag')}
              </GameButton>
              <GameButton onClick={restart} tone="accent">
                {t('mines.restart')}
              </GameButton>
              <GameButton onClick={() => setRulesOpen(true)} tone="icon" label={t('mines.rulesTitle')}>
                ?
              </GameButton>
            </>
          }
        >
          <Box maxW="420px" mx="auto">
            <Box
              role="grid"
              aria-label={t('mines.boardLabel')}
              display="grid"
              gridTemplateColumns={`repeat(${COLS}, 1fr)`}
              gap="3px"
              p="6px"
              bg="rgba(255,255,255,0.02)"
              border="1px solid"
              borderColor={G.cellBorder}
              borderRadius="10px"
              onContextMenu={(e) => e.preventDefault()}
            >
              {board.map((cell, i) => {
                const row = Math.floor(i / COLS)
                const col = i % COLS
                const shown = cell.revealed
                const mineShown = shown && cell.mine
                const numberColor = NUM_COLORS[cell.adjacent] || G.text

                return (
                  <Box
                    key={i}
                    as="button"
                    type="button"
                    role="gridcell"
                    aria-label={`${row + 1}-${col + 1}`}
                    onClick={() => handleReveal(i)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      handleFlag(i)
                    }}
                    aspectRatio="1 / 1"
                    borderRadius="4px"
                    border="1px solid"
                    borderColor={shown ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.14)'}
                    bg={mineShown ? 'rgba(227,93,106,0.26)' : shown ? '#141019' : '#2f2940'}
                    color={mineShown ? G.err : numberColor}
                    fontFamily="mono"
                    fontSize={['sm', 'md']}
                    fontWeight={700}
                    lineHeight="1"
                    cursor={status === 'won' || status === 'lost' ? 'default' : 'pointer'}
                    transition="background 0.12s ease"
                    _hover={
                      shown || status === 'won' || status === 'lost'
                        ? undefined
                        : { bg: '#3d3454', borderColor: 'rgba(255,255,255,0.28)' }
                    }
                    _focusVisible={{ outline: `2px solid ${G.accent}`, outlineOffset: '1px' }}
                  >
                    {cell.flagged && !shown ? '▲' : null}
                    {mineShown ? '✸' : null}
                    {shown && !cell.mine && cell.adjacent > 0 ? cell.adjacent : null}
                  </Box>
                )
              })}
            </Box>

            <Flex align="center" justify="space-between" gap={2} mt={3} flexWrap="wrap">
              <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
                {t('mines.hint')}
              </Text>
            </Flex>

            {(status === 'won' || status === 'lost') && (
              <Flex
                align="center"
                justify="space-between"
                gap={2}
                flexWrap="wrap"
                mt={3}
                px={3}
                py={2}
                border="1px dashed"
                borderColor={status === 'won' ? G.accent : G.err}
                borderRadius="7px"
                bg={status === 'won' ? 'rgba(228,116,74,0.10)' : 'rgba(227,93,106,0.10)'}
              >
                <Text fontFamily="mono" fontSize="2xs" color={status === 'won' ? G.accent : G.err} fontWeight={600}>
                  {status === 'won' ? t('mines.wonBanner', { s: elapsed }) : t('mines.lostBanner')}
                </Text>
                <GameButton onClick={restart}>{t('mines.restart')}</GameButton>
              </Flex>
            )}
          </Box>
        </GameShell>

        <GameLeaderboard board="mines" pendingValue={status === 'won' ? elapsed : null} />
        <Comments id="comment-mines" page="mines" titleKey="comments.titleMines" />
      </Container>

      <GameRulesDialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title={t('mines.rulesTitle')}
        rulesTitle={t('mines.rulesTitle')}
        rules={t('mines.rules')}
        scoringTitle={t('mines.scoringTitle')}
        scoring={t('mines.scoring')}
      />
      <Footer />
    </Box>
  )
}
