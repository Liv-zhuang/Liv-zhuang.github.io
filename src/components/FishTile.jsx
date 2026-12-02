import { Link, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { HASH_GAMES } from '../lib/route'
import { useGameViewport } from '../lib/gameViewport'

// 首页彩蛋：一个小方块，里面是一条线条画的鱼。点进去是游戏广场（永远是"第一个界面"）。
// 进入时顺便把窗口还原成普通大小 —— 从首页fresh进来，看到的就是广场本来的样子。
export default function FishTile() {
  const { t } = useTranslation()
  const { exit } = useGameViewport()
  return (
    <Link
      href={HASH_GAMES}
      onClick={() => exit()}
      aria-label={t('games.entryLabel')}
      title={t('games.entryLabel')}
      display="inline-flex"
      alignItems="center"
      justifyContent="center"
      w="48px"
      h="48px"
      borderRadius="10px"
      border="1px solid"
      borderColor="var(--border-color)"
      bg="var(--card-bg)"
      color="var(--secondary-text)"
      opacity={0.85}
      transition="border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease, transform 0.2s ease"
      _hover={{
        borderColor: 'var(--accent-color)',
        color: 'var(--accent-color)',
        opacity: 1,
        transform: 'translateY(-2px)',
        textDecoration: 'none',
      }}
      _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
    >
      <Text as="span" srOnly>
        {t('games.entryLabel')}
      </Text>
      <svg viewBox="0 0 36 28" width="30" height="24" fill="none" aria-hidden="true">
        <path
          d="M3 14c2.8-5.2 7.2-7.8 12.4-7.8 6.2 0 10.4 3.6 11.6 7.8-1.2 4.2-5.4 7.8-11.6 7.8C10.2 21.8 5.8 19.2 3 14Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M27 14l6.2-5.4v10.8L27 14Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M11 7.6c1.6 2.4 1.6 8.4 0 10.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="8" cy="12.2" r="1.05" fill="currentColor" />
      </svg>
    </Link>
  )
}
