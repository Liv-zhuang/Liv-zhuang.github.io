import { useEffect, useState } from 'react'
import { Box, Container, Text, VStack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { isWorkerConfigured, workerUrl } from '../lib/workerApi'

const BUSUANZI_SRC = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js'
const REQUEST_TIMEOUT_MS = 6000

export default function Footer() {
  const { t } = useTranslation()
  // 优先用自建 Cloudflare Worker 的真实计数；拿不到才退回不蒜子
  const [stats, setStats] = useState(null) // { pv, uv }
  const [useFallback, setUseFallback] = useState(false)

  useEffect(() => {
    if (!isWorkerConfigured()) {
      setUseFallback(true)
      return undefined
    }
    let alive = true
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    fetch(workerUrl('/api/visits'), { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('http ' + res.status))))
      .then((data) => {
        if (!alive) return
        if (data && data.ok && typeof data.pv === 'number') {
          setStats({ pv: data.pv, uv: typeof data.uv === 'number' ? data.uv : 0 })
        } else {
          setUseFallback(true)
        }
      })
      .catch(() => {
        if (alive) setUseFallback(true)
      })
      .finally(() => clearTimeout(timer))

    return () => {
      alive = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [])

  // 兜底：注入不蒜子脚本（仅在自建接口不可用时）
  useEffect(() => {
    if (!useFallback) return
    if (document.getElementById('busuanzi-script')) return
    const s = document.createElement('script')
    s.id = 'busuanzi-script'
    s.src = BUSUANZI_SRC
    s.async = true
    document.head.appendChild(s)
  }, [useFallback])

  return (
    <Box as="footer" w="full" py={[6, 8]} mt={[8, 12]} borderTop="1px solid" borderColor="var(--border-color)">
      <Container maxW="7xl" px={[4, 6, 8]}>
        <VStack spacing={[3, 4]} textAlign="center">
          <Text fontFamily="mono" fontSize={['2xs', 'xs']} letterSpacing="0.04em" color="textMuted">
            {t('footer.text')} {new Date().getFullYear()} {t('hero.name')}
          </Text>
          <Text fontFamily="mono" fontSize={['2xs', 'xs']} color="textMuted">
            {t('footer.visits')}{' '}
            <Text as="span" color="textSecondary" fontWeight="600">
              {stats ? stats.pv : <span id="busuanzi_value_site_pv">…</span>}
            </Text>
            {' · '}
            {t('footer.visitors')}{' '}
            <Text as="span" color="textSecondary" fontWeight="600">
              {stats ? stats.uv : <span id="busuanzi_value_site_uv">…</span>}
            </Text>
          </Text>
        </VStack>
      </Container>
    </Box>
  )
}
