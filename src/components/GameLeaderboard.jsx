import { useCallback, useEffect, useState } from 'react'
import { Box, Flex, Input, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { BOARDS, NAME_MAX, fetchScores, formatScore, postScore } from '../lib/scores'

const NAME_KEY = 'livgame.name'

function readName() {
  try {
    return window.localStorage.getItem(NAME_KEY) || ''
  } catch {
    return ''
  }
}

function formatDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// 游戏排行榜：扫雷 / 数独 复用；2048 有自己的那块（带分数提交）。
// pendingValue 有值（本局完成）时才显示提交入口。
export default function GameLeaderboard({ board, pendingValue }) {
  const { t } = useTranslation()
  const [scores, setScores] = useState([])
  const [state, setState] = useState('loading')
  const [name, setName] = useState(readName)
  const [submitState, setSubmitState] = useState('idle')
  // 服务端读 KV 失败时不要伪装成"榜单是空的"
  const [degraded, setDegraded] = useState(false)

  const load = useCallback(async () => {
    setState('loading')
    const res = await fetchScores(board)
    if (res.ok) {
      setScores(res.scores)
      setDegraded(Boolean(res.degraded))
      setState('ready')
    } else if (res.code === 'not-deployed' || res.code === 'not-configured' || res.code === 'network') {
      setState('pending')
    } else {
      setState('failed')
    }
  }, [board])

  useEffect(() => {
    load()
  }, [load])

  const submit = async () => {
    if (!name.trim() || !pendingValue || submitState === 'submitting') return
    setSubmitState('submitting')
    const res = await postScore({ name, score: pendingValue, board })
    if (res.ok) {
      try {
        window.localStorage.setItem(NAME_KEY, name.trim())
      } catch {
        /* 忽略 */
      }
      setSubmitState('done')
      load()
    } else {
      setSubmitState('failed')
    }
  }

  return (
    <Box mt={[6, 8]}>
      <Flex align="center" gap={2} mb={3}>
        <Box w="3px" h="12px" bg="accent" borderRadius="full" flexShrink={0} />
        <Text
          as="h3"
          fontFamily="mono"
          fontSize="xs"
          fontWeight={600}
          letterSpacing="wider"
          textTransform="uppercase"
          color="var(--secondary-text)"
        >
          {t('leaderboard.title')}
        </Text>
        <Box flex="1" />
        <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)">
          {BOARDS[board]?.metric === 'score' ? t('leaderboard.metricScore') : t('leaderboard.metricTime')}
        </Text>
      </Flex>

      <Box border="1px solid" borderColor="var(--border-color)" borderRadius="10px" bg="var(--card-bg)" overflow="hidden">
        {state === 'pending' ? (
          <Box px={3} py={3}>
            <Box border="1px dashed" borderColor="var(--accent-color)" borderRadius="7px" bg="var(--accent-light)" px={3} py={2.5}>
              <Text fontFamily="mono" fontSize="2xs" color="var(--accent-color)" fontWeight={600} mb={1}>
                {t('leaderboard.pendingTitle')}
              </Text>
              <Text fontFamily="mono" fontSize="2xs" color="var(--secondary-text)" lineHeight="1.7">
                {t('leaderboard.pendingBody')}
              </Text>
            </Box>
          </Box>
        ) : (
          <>
            {state === 'loading' && (
              <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" px={3} py={3}>
                {t('leaderboard.loading')}
              </Text>
            )}
            {state === 'ready' && scores.length === 0 && (
              <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" px={3} py={3}>
                {degraded ? t('leaderboard.degraded') : t('leaderboard.empty')}
              </Text>
            )}
            {scores.slice(0, 10).map((item, index) => (
              <Flex
                key={`${item.ts}-${index}`}
                align="center"
                gap={3}
                px={3}
                py={2}
                borderTop={index === 0 ? 'none' : '1px solid'}
                borderColor="var(--border-color)"
              >
                <Text fontFamily="mono" fontSize="2xs" color={index === 0 ? 'var(--accent-color)' : 'var(--muted-text)'} w="18px" flexShrink={0}>
                  {index + 1}
                </Text>
                <Text fontFamily="mono" fontSize="xs" color="var(--text-color)" flex="1" noOfLines={1}>
                  {item.name}
                </Text>
                <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" display={['none', 'block']}>
                  {formatDate(item.ts)}
                </Text>
                <Text fontFamily="mono" fontSize="xs" fontWeight={700} color="var(--accent-color)" minW="52px" textAlign="right">
                  {formatScore(item.score, board)}
                </Text>
              </Flex>
            ))}

            {pendingValue ? (
              <Box borderTop="1px solid" borderColor="var(--border-color)" px={3} py={2.5} bg="var(--elevated-bg)">
                <Flex align="center" gap={2} flexWrap="wrap">
                  <Text fontFamily="mono" fontSize="2xs" color="var(--secondary-text)">
                    {BOARDS[board]?.metric === 'score' ? t('leaderboard.yourScore') : t('leaderboard.yourTime')} <b>{formatScore(pendingValue, board)}</b>
                  </Text>
                  <Box flex="1" minW="0" />
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      setSubmitState('idle')
                    }}
                    placeholder={t('leaderboard.namePh')}
                    aria-label={t('leaderboard.yourName')}
                    maxLength={NAME_MAX}
                    size="xs"
                    maxW="150px"
                    bg="var(--card-bg)"
                    border="1px solid"
                    borderColor="var(--border-color)"
                    borderRadius="5px"
                    fontFamily="mono"
                    fontSize="2xs"
                    h="26px"
                    px={2}
                    color="var(--text-color)"
                    _placeholder={{ color: 'var(--muted-text)' }}
                    _focus={{ borderColor: 'var(--accent-color)', boxShadow: '0 0 0 1px var(--accent-color)' }}
                  />
                  <Box
                    as="button"
                    type="button"
                    onClick={submit}
                    disabled={!name.trim() || submitState === 'submitting' || submitState === 'done'}
                    fontFamily="mono"
                    fontSize="2xs"
                    fontWeight={600}
                    px={2.5}
                    py={1}
                    borderRadius="5px"
                    border="1px solid"
                    borderColor="var(--accent-color)"
                    bg={submitState === 'done' ? 'transparent' : 'var(--accent-color)'}
                    color={submitState === 'done' ? 'var(--accent-color)' : 'var(--card-bg)'}
                    cursor={!name.trim() || submitState === 'done' ? 'not-allowed' : 'pointer'}
                    opacity={!name.trim() ? 0.45 : 1}
                    _hover={name.trim() && submitState === 'idle' ? { bg: 'var(--card-bg)', color: 'var(--accent-color)' } : undefined}
                  >
                    {submitState === 'done' ? t('leaderboard.submitted') : t('leaderboard.submit')}
                  </Box>
                </Flex>
                {submitState === 'failed' && (
                  <Text fontFamily="mono" fontSize="2xs" color="var(--prompt-color)" mt={1.5}>
                    {t('leaderboard.failed')}
                  </Text>
                )}
                <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" mt={1.5}>
                  {t('leaderboard.note')}
                </Text>
              </Box>
            ) : null}
          </>
        )}
      </Box>
    </Box>
  )
}
