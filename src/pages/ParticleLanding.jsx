import { useRef } from 'react'
import { Box, Container, Flex, Link, Text, VStack, useColorModeValue } from '@chakra-ui/react'
import { FaArrowRight } from 'react-icons/fa6'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import ParticleField from '../components/ParticleField'
import CursorReticle from '../components/CursorReticle'
import FishTile from '../components/FishTile'
import Footer from '../components/Footer'
import { HASH_ABOUT, HASH_JOBS } from '../lib/route'

const MotionBox = motion(Box)

function EntryCard({ href, title, desc, delay }) {
  return (
    <MotionBox
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      w="full"
      h="full"
    >
      <Link
        href={href}
        display="block"
        h="full"
        textDecoration="none"
        _hover={{ textDecoration: 'none' }}
        borderRadius="12px"
        mt={0}
      >
        <Flex
          align="center"
          justify="space-between"
          gap={4}
          h="full"
          px={[4, 5]}
          py={[4, 5]}
          bg="var(--card-bg)"
          border="1px solid"
          borderColor="var(--border-color)"
          borderRadius="12px"
          transition="border-color 0.2s ease, background 0.2s ease"
          _hover={{ borderColor: 'var(--accent-color)' }}
          _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
        >
          <Box textAlign="left" minW={0}>
            <Text fontFamily="mono" fontSize={['md', 'lg']} fontWeight={600} color="var(--text-color)" lineHeight="1.3">
              {title}
            </Text>
            <Text fontFamily="mono" fontSize="xs" color="var(--muted-text)" mt={1} lineHeight="1.5">
              {desc}
            </Text>
          </Box>
          <Box as={FaArrowRight} color="var(--accent-color)" boxSize={3.5} flexShrink={0} aria-hidden="true" />
        </Flex>
      </Link>
    </MotionBox>
  )
}

export default function ParticleLanding() {
  const { t } = useTranslation()
  const sectionRef = useRef(null)

  const research = t('hero.research', { returnObjects: true })
  const current = Array.isArray(research) && research.length > 0 ? research[research.length - 1] : null
  const roleLine = current ? `${current.title} · ${current.sub}` : ''

  const nameGradient = useColorModeValue(
    'linear(112deg, #ef6a38, #c44fbf, #3a5fd9)',
    'linear(112deg, #f0854e, #d76ad4, #8aa2f2)',
  )

  return (
    <>
      <Box position="relative" minH="calc(100vh - 70px)" display="flex" alignItems="center" py={[10, 16]} ref={sectionRef}>
      <ParticleField />
      <CursorReticle containerRef={sectionRef} />

      {/* 彩蛋：小方块里的线描鱼，点开是 2048 */}
      <Box position="absolute" right={[4, 6]} bottom={[4, 6]} zIndex={2}>
        <FishTile />
      </Box>

      <Container maxW="2xl" position="relative" zIndex={1} px={[4, 6]}>
        <VStack spacing={[6, 8]} align="center" textAlign="center">
          <VStack spacing={2}>
            <Text fontFamily="mono" fontSize="sm" color="var(--secondary-text)">
              {t('hero.greeting')}
            </Text>
            <Text
              as="h1"
              fontFamily="mono"
              fontSize={['4xl', '5xl', '6xl']}
              fontWeight={700}
              letterSpacing="-0.02em"
              lineHeight="1.1"
              bgGradient={nameGradient}
              bgClip="text"
            >
              {t('hero.name')}
            </Text>
            <Text fontFamily="mono" fontSize={['sm', 'md']} color="var(--secondary-text)" letterSpacing="0.02em">
              {roleLine}
            </Text>
          </VStack>

          <Box
            w="full"
            maxW="520px"
            display="grid"
            gridTemplateColumns={['1fr', '1fr 1fr']}
            alignItems="stretch"
            gap={3}
          >
            <EntryCard href={HASH_ABOUT} title={t('landing.aboutTitle')} desc={t('landing.aboutDesc')} delay={0.15} />
            <EntryCard href={HASH_JOBS} title={t('landing.jobsTitle')} desc={t('landing.jobsDesc')} delay={0.25} />
          </Box>
        </VStack>
      </Container>
      </Box>

      {/* 页脚：© + 访问量 / 访客数（不蒜子）。放在粒子层之上，避免被 canvas 盖住 */}
      <Box position="relative" zIndex={1}>
        <Footer />
      </Box>
    </>
  )
}
