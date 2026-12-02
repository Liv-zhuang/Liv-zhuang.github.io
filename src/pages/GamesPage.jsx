import { useEffect, useRef, useState } from 'react'
import { Box, Container } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import Comments from '../components/Comments'
import Footer from '../components/Footer'
import GameCard from '../components/GameCard'
import { GAMES, LIVE_COUNT, SOON_COUNT } from '../lib/games'
import { HASH_HOME } from '../lib/route'
import { fetchScores } from '../lib/scores'
import '../games.css'

const LIGHT_COLORS = ['#e35d6a', '#e8b45a', '#5fb87a']

export default function GamesPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'zh'

  // 2048 的最高分：从已有的排行榜接口取，取不到就显示 ——（不写死）
  const [highScore, setHighScore] = useState('—')
  const [toast, setToast] = useState('')
  const toastTimer = useRef(0)

  useEffect(() => {
    let alive = true
    fetchScores()
      .then((res) => {
        if (!alive || !res.ok) return
        const best = (res.scores || []).reduce((max, s) => Math.max(max, Number(s.score) || 0), 0)
        if (best > 0) setHighScore(String(best))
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

  const labels = {
    tagLive: t('games.tagLive'),
    tagSoon: t('games.tagSoon'),
    highScore: t('games.highScore'),
    soonFoot: t('games.soonFoot'),
    enter: t('games.enter'),
    soonGo: t('games.soonGo'),
  }

  return (
    <Box w="full" py={[5, 9]}>
      <Container maxW={['full', 'full', '3xl']} px={[3, 6]}>
        <div className="gp-wrap">
          <section className="gp-win" aria-labelledby="gp-title">
            <div className="gp-win__bar">
              <span className="gp-lights" aria-hidden="true">
                {LIGHT_COLORS.map((color) => (
                  <i key={color} style={{ background: color }} />
                ))}
              </span>

              <h1 className="gp-title" id="gp-title">
                {t('games.title')}
              </h1>

              <span style={{ flex: 1 }} />

              <span className="gp-count">
                <b>{LIVE_COUNT}</b> {t('games.countSuffix')}
              </span>

              <a className="gp-close" href={HASH_HOME} aria-label={t('games.close')} title={t('games.close')}>
                ×
              </a>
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
                    highScore={highScore}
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
