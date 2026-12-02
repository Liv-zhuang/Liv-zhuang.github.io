import { Box, Flex, HStack, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { G } from '../lib/gameTheme'
import { HASH_GAMES } from '../lib/route'
import { MAXIMIZED_SX, useBodyScrollLock, useGameViewport, useWindowActions } from '../lib/gameViewport'

// 窗口左上角的三个"交通灯"（语义像桌面窗口）：
//   红 = 关闭（放大时先还原窗口并留在本页，普通时回上一级）
//   黄 = 最小化到后台（回上一级，但保留窗口形态）
//   绿 = 页面全屏 ⇄ 还原（铺满浏览器可视区，不是系统全屏）
// 视觉上是 9px 的小圆点，点击区用 padding 放大，避免难点中。
export function WindowLights({ parentHref = HASH_GAMES, minimizeShrinks = false }) {
  const { t } = useTranslation()
  const { maximized, toggle } = useGameViewport()
  const { close, minimize } = useWindowActions(parentHref, { minimizeShrinks })

  const hit = {
    p: '5px',
    lineHeight: '0',
    borderRadius: 'full',
    cursor: 'pointer',
    transition: 'background 0.15s ease',
    _hover: { bg: 'rgba(255,255,255,0.12)' },
    _focusVisible: { outline: `2px solid ${G.accent}`, outlineOffset: '2px' },
  }

  return (
    <HStack spacing={0.5} flexShrink={0}>
      <Box
        as="button"
        type="button"
        onClick={close}
        aria-label={maximized ? t('common.restoreWindow') : t('common.closeWindow')}
        title={maximized ? t('common.restoreWindow') : t('common.closeWindow')}
        {...hit}
      >
        <Box w="9px" h="9px" borderRadius="full" bg="#e35d6a" display="block" />
      </Box>
      <Box
        as="button"
        type="button"
        onClick={minimize}
        aria-label={minimizeShrinks && maximized ? t('common.shrinkToHall') : t('common.minimize')}
        title={minimizeShrinks && maximized ? t('common.shrinkToHall') : t('common.minimize')}
        {...hit}
      >
        <Box w="9px" h="9px" borderRadius="full" bg="#e8b45a" display="block" />
      </Box>
      <Box
        as="button"
        type="button"
        onClick={toggle}
        aria-label={maximized ? t('common.restoreWindow') : t('common.fullscreen')}
        title={maximized ? t('common.restoreWindow') : t('common.fullscreen')}
        aria-pressed={maximized}
        {...hit}
      >
        <Box w="9px" h="9px" borderRadius="full" bg="#5fb87a" display="block" />
      </Box>
    </HStack>
  )
}

// 通用游戏窗口：标题栏（灯 + 标题 + 右侧按钮）+ 状态条 + 舞台
export function GameShell({ title, shellRef, parentHref = HASH_GAMES, toolbar, stripLeft, stripRight, children }) {
  const { maximized } = useGameViewport()
  useBodyScrollLock(maximized)

  return (
    <Box
      ref={shellRef}
      data-game-shell="1"
      data-maximized={maximized ? '1' : '0'}
      border={maximized ? 'none' : '1px solid'}
      borderColor={G.shellBorder}
      borderRadius={maximized ? 0 : '14px'}
      overflow={maximized ? 'auto' : 'hidden'}
      bg={G.stage}
      boxShadow={maximized ? 'none' : '0 28px 64px -24px rgba(0,0,0,0.85)'}
      sx={maximized ? MAXIMIZED_SX : undefined}
    >
      <Flex
        align="center"
        gap={2.5}
        px={[3, 4]}
        py={2.5}
        bg={G.bar}
        borderBottom="1px solid"
        borderColor={G.barBorder}
        position={maximized ? 'sticky' : undefined}
        top={maximized ? 0 : undefined}
        zIndex={maximized ? 2 : undefined}
      >
        <WindowLights parentHref={parentHref} />

        <Text fontFamily="mono" fontSize="xs" fontWeight={600} color={G.text} noOfLines={1}>
          {title}
        </Text>

        <Box flex="1" />

        <HStack spacing={2} flexShrink={0}>
          {toolbar}
        </HStack>
      </Flex>

      <Flex
        align="center"
        justify="space-between"
        gap={3}
        px={[3, 4]}
        py={1.5}
        bg={G.toolbar}
        borderBottom="1px solid"
        borderColor={G.barBorder}
      >
        <Text fontFamily="mono" fontSize="2xs" color={G.muted}>
          {stripLeft}
        </Text>
        <Text fontFamily="mono" fontSize="2xs" color={G.muted} display={['none', 'block']}>
          {stripRight}
        </Text>
      </Flex>

      <Box position="relative" px={[3, 5]} py={[4, 5]} bg={G.stage}>
        {children}
      </Box>
    </Box>
  )
}

// 窗口里的小按钮（和 2048 的手感一致）
export function GameButton({ children, onClick, tone = 'quiet', disabled, label, ...rest }) {
  const accent = tone === 'accent'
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
      borderColor={accent ? G.accent : 'rgba(255,255,255,0.16)'}
      bg={accent ? G.accent : 'rgba(255,255,255,0.04)'}
      color={accent ? '#1a1116' : G.text}
      cursor={disabled ? 'not-allowed' : 'pointer'}
      opacity={disabled ? 0.4 : 1}
      fontWeight={600}
      lineHeight="1.2"
      transition="background 0.18s ease, border-color 0.18s ease, color 0.18s ease"
      _hover={disabled ? undefined : { borderColor: 'rgba(255,255,255,0.42)', bg: accent ? G.accentHi : 'rgba(255,255,255,0.1)' }}
      _focusVisible={{ outline: `2px solid ${G.accent}`, outlineOffset: '2px' }}
      {...rest}
    >
      {children}
    </Box>
  )
}

// 窗口里的小统计块（得分 / 计时 / 剩余雷数）
export function GameStat({ label, value, color }) {
  return (
    <Flex align="baseline" gap={1.5}>
      <Text fontFamily="mono" fontSize="2xs" color={G.muted} textTransform="uppercase" letterSpacing="0.08em">
        {label}
      </Text>
      <Text fontFamily="mono" fontSize="sm" fontWeight={700} color={color || G.accent} lineHeight="1">
        {value}
      </Text>
    </Flex>
  )
}

// 规则弹窗：玩法 + 计分规则（说明为什么能上榜）
export function GameRulesDialog({ open, onClose, title, rulesTitle, rules, scoringTitle, scoring }) {
  if (!open) return null
  return (
    <Box position="fixed" inset={0} zIndex={1200} display="flex" alignItems="center" justifyContent="center" p={4}>
      <Box position="absolute" inset={0} bg="rgba(6,5,10,0.78)" onClick={onClose} />
      <Box
        position="relative"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        w="full"
        maxW="520px"
        bg={G.panel}
        border="1px solid"
        borderColor={G.shellBorder}
        borderRadius="12px"
        p={[4, 5]}
        boxShadow="0 28px 64px -24px rgba(0,0,0,0.9)"
      >
        <Flex align="center" gap={2} mb={3}>
          <Text fontFamily="mono" fontSize="sm" fontWeight={700} color={G.text}>
            {title}
          </Text>
          <Box flex="1" />
          <GameButton onClick={onClose} tone="icon" label="×">
            ×
          </GameButton>
        </Flex>

        <Text fontFamily="mono" fontSize="2xs" fontWeight={700} color={G.accent} mb={1.5} letterSpacing="0.04em">
          {rulesTitle}
        </Text>
        <Text fontFamily="mono" fontSize="2xs" color={G.secondaryText} lineHeight="1.9" mb={4} whiteSpace="pre-wrap">
          {rules}
        </Text>

        <Text fontFamily="mono" fontSize="2xs" fontWeight={700} color={G.accent} mb={1.5} letterSpacing="0.04em">
          {scoringTitle}
        </Text>
        <Text fontFamily="mono" fontSize="2xs" color={G.secondaryText} lineHeight="1.9" whiteSpace="pre-wrap">
          {scoring}
        </Text>
      </Box>
    </Box>
  )
}
