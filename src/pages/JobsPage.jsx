import { useEffect, useMemo, useState } from 'react'
import { Box, Container, Flex, SimpleGrid, Text } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import SectionHeading from '../components/SectionHeading'
import JobCard from '../components/JobCard'
import ApplyPanel from '../components/ApplyPanel'
import NetworkChips from '../components/NetworkChips'
import Comments from '../components/Comments'
import Contact from '../components/Contact'
import Footer from '../components/Footer'
import { ALL, JOBS, REGION_I18N_KEYS, REGION_VALUES, matchesRegion } from '../lib/jobs'

const CONTAINER_PROPS = { maxW: ['full', 'full', '7xl'], px: [2, 4, 8] }

export default function JobsPage() {
  const { t, i18n } = useTranslation()
  const [regionValue, setRegionValue] = useState(ALL)
  const [selectedId, setSelectedId] = useState(null)

  const filtered = useMemo(() => JOBS.filter((job) => matchesRegion(job, regionValue)), [regionValue])
  const selectedJob = useMemo(() => filtered.find((job) => job.id === selectedId) || null, [filtered, selectedId])

  // 筛选后当前申请的职位被筛掉了：自动收起面板
  useEffect(() => {
    if (selectedId && !filtered.some((job) => job.id === selectedId)) setSelectedId(null)
  }, [filtered, selectedId])

  const regionOptions = [
    { value: ALL, label: t('jobs.all') },
    ...REGION_VALUES.map((value) => ({ value, label: t(REGION_I18N_KEYS[value]) })),
  ]

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language.startsWith('zh') ? 'en' : 'zh')
  }

  return (
    <Box id="jobs" w="full" py={[4, 6]}>
      <Container {...CONTAINER_PROPS}>
        <Flex align="flex-start" justify="space-between" gap={3} flexWrap="wrap" mb={1}>
          <SectionHeading title={t('jobs.title')} />
          <Box
            as="button"
            type="button"
            onClick={toggleLanguage}
            fontFamily="mono"
            fontSize="2xs"
            px={2.5}
            py={1}
            mt={1}
            borderRadius="6px"
            border="1px solid"
            borderColor="var(--border-strong)"
            bg="transparent"
            color="var(--text-color)"
            cursor="pointer"
            transition="border-color 0.2s ease, background 0.2s ease"
            _hover={{ borderColor: 'var(--accent-color)', color: 'var(--accent-color)' }}
            _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
          >
            {t('jobs.switchLang')}
          </Box>
        </Flex>

        <Text fontFamily="mono" fontSize={['xs', 'sm']} color="var(--secondary-text)" mb={4} lineHeight="1.9" maxW="880px">
          {t('jobs.subtitle')}
        </Text>

        <Flex align="center" gap={2} flexWrap="wrap" mb={3}>
          <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" letterSpacing="0.04em" flexShrink={0} minW={['auto', '72px']}>
            {t('jobs.filterLocation')}
          </Text>
          <Flex gap={1.5} flexWrap="wrap">
            {regionOptions.map((option) => {
              const active = option.value === regionValue
              return (
                <Box
                  key={option.value}
                  as="button"
                  type="button"
                  onClick={() => setRegionValue(option.value)}
                  aria-pressed={active}
                  fontFamily="mono"
                  fontSize="2xs"
                  px={2.5}
                  py={1}
                  borderRadius="6px"
                  border="1px solid"
                  borderColor={active ? 'var(--accent-color)' : 'var(--border-color)'}
                  bg={active ? 'var(--accent-light)' : 'transparent'}
                  color={active ? 'var(--accent-color)' : 'var(--secondary-text)'}
                  cursor="pointer"
                  whiteSpace="nowrap"
                  transition="border-color 0.2s ease, color 0.2s ease, background 0.2s ease"
                  _hover={{ borderColor: 'var(--accent-color)', color: 'var(--accent-color)' }}
                  _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
                >
                  {option.label}
                </Box>
              )
            })}
          </Flex>
          <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" whiteSpace="nowrap" ml={[0, 2]}>
            {t('jobs.count', { n: filtered.length })}
          </Text>
        </Flex>

        {filtered.length === 0 ? (
          <Box border="1px dashed" borderColor="var(--border-color)" borderRadius="10px" px={4} py={8} textAlign="center">
            <Text fontFamily="mono" fontSize="sm" color="var(--text-color)">
              {t('jobs.empty')}
            </Text>
            <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" mt={1}>
              {t('jobs.emptyHint')}
            </Text>
          </Box>
        ) : (
          <SimpleGrid columns={[1, 2, 3]} spacing={[2.5, 3]}>
            {filtered.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                active={job.id === selectedId}
                onSelect={(next) => setSelectedId(next.id)}
              />
            ))}
          </SimpleGrid>
        )}

        <Box mt={[4, 5]}>
          <ApplyPanel job={selectedJob} onCollapse={() => setSelectedId(null)} />
        </Box>

        <NetworkChips />
      </Container>

      {/* 联系方式：与「关于我」页同一套内容，供导航标签跳转 */}
      <Contact />

      <Container {...CONTAINER_PROPS}>
        <Comments id="comment-jobs" page="jobs" titleKey="comments.titleJobs" />
      </Container>

      <Footer />
    </Box>
  )
}
