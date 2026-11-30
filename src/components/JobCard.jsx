import { Box, Flex, HStack, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { CITY_I18N_KEYS, jobSearchFocus, jobTitle } from '../lib/jobs'

// 卡片：折叠态 = 职位方向（主行）+ 寻访方向（mono 小字第二行）+ 地点 chip + 「我有兴趣」
// 视觉语言：1px 细边框、10px 小圆角、无阴影无渐变；hover 只改边框颜色。
export default function JobCard({ job, active, onSelect }) {
  const { t, i18n } = useTranslation()
  const title = jobTitle(job, i18n.language)
  const focus = jobSearchFocus(job, i18n.language)

  return (
    <Box
      as="article"
      h="full"
      p={4}
      bg="var(--card-bg)"
      border="1px solid"
      borderColor={active ? 'var(--accent-color)' : 'var(--border-color)'}
      borderRadius="10px"
      cursor="pointer"
      transition="border-color 0.2s ease"
      _hover={{ borderColor: 'var(--accent-color)' }}
      onClick={() => onSelect(job)}
      data-job-id={job.id}
    >
      <Flex direction="column" h="full" gap={3} justify="space-between">
        <Box>
          <Text fontSize={['sm', 'md']} fontWeight={600} color="var(--text-color)" lineHeight="1.35" wordBreak="break-word">
            {title}
          </Text>
          <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" mt={1.5} lineHeight="1.6">
            {focus}
          </Text>
        </Box>

        <Flex align="center" justify="space-between" gap={2} flexWrap="wrap">
          <HStack spacing={1.5} flexWrap="wrap">
            {job.location.map((city) => (
              <Box
                key={city}
                fontFamily="mono"
                fontSize="2xs"
                fontWeight={600}
                color="var(--accent-color)"
                bg="var(--accent-light)"
                border="1px solid"
                borderColor="var(--accent-color)"
                borderRadius="5px"
                px={2}
                py={0.5}
                lineHeight="1.6"
                whiteSpace="nowrap"
              >
                {t(CITY_I18N_KEYS[city] || city)}
              </Box>
            ))}
          </HStack>

          <Box
            as="button"
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect(job)
            }}
            aria-label={`${t('jobs.interest')}: ${title}`}
            fontFamily="mono"
            fontSize="2xs"
            fontWeight={700}
            px={3}
            py={1.5}
            borderRadius="6px"
            border="1px solid"
            borderColor="var(--accent-color)"
            bg="var(--accent-color)"
            color="var(--card-bg)"
            cursor="pointer"
            whiteSpace="nowrap"
            transition="background 0.2s ease, color 0.2s ease, transform 0.2s ease"
            _hover={{
              bg: 'var(--card-bg)',
              color: 'var(--accent-color)',
              transform: 'translateY(-1px)',
            }}
            _active={{ transform: 'scale(0.97)' }}
            _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
          >
            {t('jobs.interest')}
          </Box>
        </Flex>
      </Flex>
    </Box>
  )
}
