import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Container, Flex, HStack, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import Comments from '../components/Comments'
import Footer from '../components/Footer'
import GameLeaderboard from '../components/GameLeaderboard'
import { GameButton, GameRulesDialog, GameShell, GameStat } from '../components/GameChrome'
import { useFullscreen } from '../lib/fullscreen'
import { G } from '../lib/gameTheme'
import { CELLS, SIZE, findConflicts, isComplete, makePuzzle, solve } from '../lib/sudoku'

const BEST_KEY = 'livsudoku.best'

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

export default function Sudoku() {
  const { t } = useTranslation()
  const shellRef = useRef(null)
  const { isFull, toggle: toggleFullscreen } = useFullscreen(shellRef)

  const [round, setRound] = useState(() => makePuzzle())
  const [grid, setGrid] = useState(() => round.puzzle.slice())
  const [selected, setSelected] = useState(null)
  const [status, setStatus] = useState('playing')
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [elapsed, setElapsed] = useState(0)
  const [best, setBest] = useState(readBest)
  const [checked, setChecked] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)

  const given = useMemo(() => round.puzzle.map((v) => v !== 0), [round])
  const conflicts = useMemo(() => findConflicts(grid), [grid])
  const wrong = useMemo(() => {
    if (!checked) return new Set()
    const bad = new Set()
    grid.forEach((v, i) => {
      if (v !== 0 && v !== round.solution[i]) bad.add(i)
    })
    return bad
  }, [checked, grid, round])

  // 计时
  useEffect(() => {
    if (status !== 'playing') return undefined
    const tick = () => setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [status, startedAt])

  // 完成判定
  useEffect(() => {
    if (status === 'playing' && isComplete(grid)) {
      setStatus('won')
      const seconds = Math.floor((Date.now() - startedAt) / 1000)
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
    }
  }, [grid, status, startedAt])

  const setValue = useCallback(
    (index, value) => {
      if (index === null || given[index] || status !== 'playing') return
      setGrid((prev) => {
        if (prev[index] === value) return prev
        const next = prev.slice()
        next[index] = value
        return next
      })
      setChecked(false)
    },
    [given, status],
  )

  const restart = useCallback(() => {
    const nextRound = makePuzzle()
    setRound(nextRound)
    setGrid(nextRound.puzzle.slice())
    setSelected(null)
    setStatus('playing')
    setStartedAt(Date.now())
    setElapsed(0)
    setChecked(false)
  }, [])

  const solveOne = useCallback(() => {
    if (selected === null || status !== 'playing') return
    setValue(selected, round.solution[selected])
  }, [selected, setValue, round, status])

  // 键盘：1-9 填入、退格清除、方向键移动
  useEffect(() => {
    const onKey = (event) => {
      const el = event.target
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (selected === null) return

      if (/^[1-9]$/.test(event.key)) {
        event.preventDefault()
        setValue(selected, Number(event.key))
        return
      }
      if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
        event.preventDefault()
        setValue(selected, 0)
        return
      }
      const moves = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 }
      if (moves[event.key]) {
        event.preventDefault()
        const row = Math.floor(selected / SIZE)
        const col = selected % SIZE
        let nr = row
        let nc = col
        if (event.key === 'ArrowUp') nr = Math.max(0, row - 1)
        if (event.key === 'ArrowDown') nr = Math.min(SIZE - 1, row + 1)
        if (event.key === 'ArrowLeft') nc = Math.max(0, col - 1)
        if (event.key === 'ArrowRight') nc = Math.min(SIZE - 1, col + 1)
        setSelected(nr * SIZE + nc)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, setValue])

  const statusText =
    status === 'won' ? t('sudoku.won') : t('sudoku.playing')

  return (
    <Box w="full" py={[5, 9]}>
      <Container maxW={['full', 'full', '3xl']} px={[3, 6]}>
        <GameShell
          shellRef={shellRef}
          isFull={isFull}
          onFullscreen={toggleFullscreen}
          closeLabel={t('games.close')}
          fullscreenLabel={isFull ? t('common.exitFullscreen') : t('common.fullscreen')}
          title={t('sudoku.windowTitle')}
          stripLeft={
            <>
              {statusText}
              {' · '}
              {t('sudoku.best')} {best > 0 ? `${best}s` : '—'}
            </>
          }
          stripRight={t('sudoku.category')}
          toolbar={
            <>
              <GameStat label={t('sudoku.time')} value={`${elapsed}s`} color={G.text} />
              <GameButton onClick={() => setChecked(true)}>{t('sudoku.check')}</GameButton>
              <GameButton onClick={restart} tone="accent">
                {t('sudoku.restart')}
              </GameButton>
              <GameButton onClick={() => setRulesOpen(true)} tone="icon" label={t('sudoku.rulesTitle')}>
                ?
              </GameButton>
            </>
          }
        >
          <Box maxW="460px" mx="auto">
            <Box
              role="grid"
              aria-label={t('sudoku.boardLabel')}
              display="grid"
              gridTemplateColumns={`repeat(${SIZE}, 1fr)`}
              gap="2px"
              p="6px"
              bg="rgba(255,255,255,0.02)"
              border="1px solid"
              borderColor={G.cellBorder}
              borderRadius="10px"
            >
              {grid.map((value, i) => {
                const row = Math.floor(i / SIZE)
                const col = i % SIZE
                const isGiven = given[i]
                const isSelected = selected === i
                const isPeer =
                  selected !== null &&
                  !isSelected &&
                  (Math.floor(selected / SIZE) === row ||
                    selected % SIZE === col ||
                    (Math.floor(Math.floor(selected / SIZE) / 3) === Math.floor(row / 3) &&
                      Math.floor((selected % SIZE) / 3) === Math.floor(col / 3)))
                const isBad = conflicts.has(i) || wrong.has(i)

                return (
                  <Box
                    key={i}
                    as="button"
                    type="button"
                    role="gridcell"
                    aria-label={`${row + 1}-${col + 1}`}
                    onClick={() => setSelected(i)}
                    aspectRatio="1 / 1"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    borderRadius="3px"
                    borderBottom={(row + 1) % 3 === 0 && row !== SIZE - 1 ? '2px solid rgba(255,255,255,0.18)' : '1px solid transparent'}
                    borderRight={(col + 1) % 3 === 0 && col !== SIZE - 1 ? '2px solid rgba(255,255,255,0.18)' : '1px solid transparent'}
                    bg={
                      isSelected
                        ? 'rgba(228,116,74,0.30)'
                        : isPeer
                          ? 'rgba(255,255,255,0.05)'
                          : 'rgba(255,255,255,0.02)'
                    }
                    color={isBad ? G.err : isGiven ? G.text : G.accent}
                    fontFamily="mono"
                    fontSize={['sm', 'md']}
                    fontWeight={isGiven ? 700 : 500}
                    lineHeight="1"
                    cursor="pointer"
                    transition="background 0.12s ease"
                    _hover={{ bg: isSelected ? 'rgba(228,116,74,0.36)' : 'rgba(255,255,255,0.09)' }}
                    _focusVisible={{ outline: `2px solid ${G.accent}`, outlineOffset: '1px' }}
                  >
                    {value !== 0 ? value : ''}
                  </Box>
                )
              })}
            </Box>

            {/* 数字键盘 */}
            <HStack spacing={1.5} mt={3} justify="center" flexWrap="wrap">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <Box
                  key={n}
                  as="button"
                  type="button"
                  onClick={() => setValue(selected, n)}
                  disabled={selected === null || status !== 'playing'}
                  aria-label={String(n)}
                  w={['30px', '34px']}
                  h={['34px', '38px']}
                  borderRadius="6px"
                  border="1px solid"
                  borderColor="rgba(255,255,255,0.16)"
                  bg="rgba(255,255,255,0.04)"
                  color={G.text}
                  fontFamily="mono"
                  fontSize="sm"
                  fontWeight={600}
                  cursor={selected === null ? 'not-allowed' : 'pointer'}
                  opacity={selected === null ? 0.45 : 1}
                  transition="background 0.15s ease, border-color 0.15s ease"
                  _hover={{ bg: 'rgba(255,255,255,0.10)', borderColor: 'rgba(255,255,255,0.4)' }}
                  _focusVisible={{ outline: `2px solid ${G.accent}`, outlineOffset: '2px' }}
                >
                  {n}
                </Box>
              ))}
              <GameButton onClick={() => setValue(selected, 0)}>{t('sudoku.erase')}</GameButton>
              <GameButton onClick={solveOne}>{t('sudoku.hintOne')}</GameButton>
            </HStack>

            <Flex align="center" justify="space-between" gap={2} mt={3} flexWrap="wrap">
              <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
                {t('sudoku.hint')}
              </Text>
              {checked && wrong.size > 0 && (
                <Text fontFamily="mono" fontSize="2xs" color={G.err} fontWeight={600}>
                  {t('sudoku.wrongCount', { n: wrong.size })}
                </Text>
              )}
            </Flex>

            {status === 'won' && (
              <Flex
                align="center"
                justify="space-between"
                gap={2}
                flexWrap="wrap"
                mt={3}
                px={3}
                py={2}
                border="1px dashed"
                borderColor={G.accent}
                borderRadius="7px"
                bg="rgba(228,116,74,0.10)"
              >
                <Text fontFamily="mono" fontSize="2xs" color={G.accent} fontWeight={600}>
                  {t('sudoku.wonBanner', { s: elapsed })}
                </Text>
                <GameButton onClick={restart}>{t('sudoku.restart')}</GameButton>
              </Flex>
            )}
          </Box>
        </GameShell>

        <GameLeaderboard board="sudoku" pendingValue={status === 'won' ? elapsed : null} />
        <Comments id="comment-sudoku" page="sudoku" titleKey="comments.titleSudoku" />
      </Container>

      <GameRulesDialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title={t('sudoku.rulesTitle')}
        rulesTitle={t('sudoku.rulesTitle')}
        rules={t('sudoku.rules')}
        scoringTitle={t('sudoku.scoringTitle')}
        scoring={t('sudoku.scoring')}
      />
      <Footer />
    </Box>
  )
}
