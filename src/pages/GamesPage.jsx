import { useEffect, useRef, useState } from 'react'
import { Box, Container } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import Comments from '../components/Comments'
import Footer from '../components/Footer'
import GameCard from '../components/GameCard'
import { WindowLights } from '../components/GameChrome'
import { useFullscreen } from '../lib/fullscreen'
import { GAMES, LIVE_COUNT, SOON_COUNT } from '../lib/games'
import { BOARDS, fetchScores, formatScore } from '../lib/scores'
import { HASH_HOME } from '../lib/route'
import '../games.css'

export default function GamesPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'zh'
  const shellRef = useRef(null)
  const { isFull, toggle: toggleFullscreen } = useFullscreen(shellRef)

  // 每个榜的第一名：2048 是分数，扫雷/数独是用时。取不到就显示 ——（不写死）
  const [records, setRecords] = useState({})
  const [toast, setToast] = useState('')
  const toastTimer = useRef(0)

  useEffect(() => {
    let alive = true
    const boards = [...new Set(GAMES.filter((g) => g.board).map((g) => g.board))]
    Promise.all(boards.map((board) => fetchScores(board).then((res) => ({ board, res }))))
      .then((pairs) => {
        if (!alive) return
        const next = {}
        for (const { board, res } of pairs) {
          if (res.ok && res.scores && res.scores.length > 0) next[board] = res.scores[0].score
        }
        setRecords(next)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const showToast = (message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2400)
  }

  const recordFor = (game) => {
    const metric = (BOARDS[game.board] || BOARDS['2048']).metric
    const value = records[game.board]
    return {
      label: metric === 'time' ? t('games.fastest') : t('games.highScore'),
      value: typeof value === 'number' ? formatScore(value, game.board) : '—',
    }
  }

  const labels = {
    tagLive: t('games.tagLive'),
    tagSoon: t('games.tagSoon'),
    soonFoot: t('games.soonFoot'),
    enter: t('games.enter'),
    soonGo: t('games.soonGo'),
  }

  return (
    <Box w="full" py={[5, 9]}>
      <Container maxW={['full', 'full', '3xl']} px={[3, 6]}>
        <div className="gp-wrap">
          <section className="gp-win" aria-labelledby="gp-title" ref={shellRef}>
            <div className="gp-win__bar">
              <WindowLights
                onFullscreen={toggleFullscreen}
                isFull={isFull}
                closeHref={HASH_HOME}
                closeLabel={t('games.close')}
                fullscreenLabel={isFull ? t('common.exitFullscreen') : t('common.fullscreen')}
              />

              <h1 className="gp-title" id="gp-title">
                {t('games.title')}
              </h1>

              <span style={{ flex: 1 }} />

              <span className="gp-count">
                <b>{LIVE_COUNT}</b> {t('games.countSuffix')}
              </span>
            </div>

            <div className="gp-strip">
              <span>
                {SOON_COUNT > 0
                  ? t('games.strip', { live: LIVE_COUNT, soon: SOON_COUNT })
                  : t('games.stripLive', { live: LIVE_COUNT })}
              </span>
              <span>{t('games.category')}</span>
            </div>

            <div className="gp-stage">
              <p className="gp-lead">
                {t('games.lead1')}
                <br />
                {t('games.lead2')}
              </p>

              <div className="gp-grid">
                {GAMES.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    lang={lang}
                    labels={labels}
                    record={recordFor(game)}
                    onSoon={(name) => showToast(t('games.toastSoon', { name }))}
                  />
                ))}

                <button
                  className="gp-card gp-card--ask"
                  type="button"
                  onClick={() => showToast(t('games.toastAsk'))}
                >
                  <div className="gp-art gp-art--ask" aria-hidden="true">
                    <span>＋</span>
                  </div>
                  <div>
                    <div className="gp-head">
                      <span className="gp-name">{t('games.askTitle')}</span>
                    </div>
                    <p className="gp-desc">{t('games.askDesc')}</p>
                  </div>
                  <div className="gp-foot">
                    <span>{t('games.askFoot')}</span>
                    <span className="gp-go">{t('games.askGo')}</span>
                  </div>
                </button>
              </div>

              <p className="gp-hint">{t('games.hint')}</p>
            </div>
          </section>

          <p className={`gp-toast${toast ? ' is-on' : ''}`} role="status" aria-live="polite">
            {toast}
          </p>
        </div>

        <Comments id="comment-games" page="games" titleKey="comments.titleGames" />
      </Container>

      <Footer />
    </Box>
  )
}
