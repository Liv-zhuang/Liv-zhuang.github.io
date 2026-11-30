import { Box, Flex, Text, Wrap, WrapItem } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'

// 这份名单是用户口述的业务信息：原样使用，不展开全称、不增删改、不推断公司信息。
// 分 5 组，组顺序与组内顺序都按用户给定：大厂 / 大模型初创 / aigc / 具身初创 / 研究院
const NETWORK_GROUPS = [
  {
    key: 'bigTech',
    names: ['seed', 'qwen', 'hunyuan', 'amap', '华为', 'jd探院'],
  },
  {
    key: 'llm',
    names: ['dpsk', 'kimi', 'glm'],
  },
  {
    key: 'aigc',
    names: ['meshy', 'vast', 'vivix'],
  },
  {
    key: 'embodied',
    names: [
      '自变量',
      '智元',
      '星动纪元',
      '千寻',
      '星海图',
      '银河通用',
      '苏度科技',
      '将闲科技',
      '物原科技',
      '费莫一',
      '珂珂矩阵',
      '无界动力',
      '至简动力',
      '星尘智能',
      '超维动力',
      '诺亦腾',
      '诺因智能',
      '傅里叶',
      '极佳世界',
    ],
  },
  {
    key: 'research',
    names: ['智源研究院', '上海ailab', '北京人形'],
  },
]

export default function NetworkChips({ id = 'network' }) {
  const { t } = useTranslation()
  const total = NETWORK_GROUPS.reduce((sum, g) => sum + g.names.length, 0)

  return (
    <Box id={id} mt={[6, 8]} w="full">
      <Box bg="var(--card-bg)" border="1px solid" borderColor="var(--border-color)" borderRadius="10px" p={[4, 5]}>
        <Flex align="center" gap={2.5} mb={2}>
          <Box w="3px" h="16px" bg="accent" borderRadius="full" flexShrink={0} />
          <Text
            as="h3"
            fontFamily="mono"
            fontSize={['md', 'lg']}
            fontWeight={700}
            letterSpacing="-0.01em"
            color="var(--text-color)"
            lineHeight="1.3"
          >
            {t('network.title')}
          </Text>
          <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" mt={0.5}>
            {total}
          </Text>
        </Flex>

        <Text fontFamily="mono" fontSize={['xs', 'sm']} color="var(--secondary-text)" mb={4} lineHeight="1.7">
          {t('network.line2')}
        </Text>

        <Flex direction="column" gap={4}>
          {NETWORK_GROUPS.map((group) => (
            <Box key={group.key}>
              <Flex align="center" gap={1.5} mb={2}>
                <Box w="2px" h="10px" bg="var(--accent-color)" borderRadius="full" flexShrink={0} />
                <Text
                  fontFamily="mono"
                  fontSize="2xs"
                  fontWeight={700}
                  letterSpacing="0.08em"
                  textTransform="uppercase"
                  color="var(--secondary-text)"
                >
                  {t(`network.groups.${group.key}`)}
                </Text>
                <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)">
                  {group.names.length}
                </Text>
              </Flex>

              <Wrap spacing={2}>
                {group.names.map((name) => (
                  <WrapItem key={name}>
                    <Box
                      fontFamily="mono"
                      fontSize="xs"
                      color="var(--accent-color)"
                      bg="var(--accent-light)"
                      border="1px solid"
                      borderColor="var(--accent-color)"
                      borderRadius="6px"
                      px={2.5}
                      py={1}
                      lineHeight="1.5"
                      whiteSpace="nowrap"
                      transition="background 0.2s ease, color 0.2s ease"
                      _hover={{ bg: 'var(--accent-color)', color: 'var(--card-bg)' }}
                    >
                      {name}
                    </Box>
                  </WrapItem>
                ))}
              </Wrap>
            </Box>
          ))}
        </Flex>
      </Box>
    </Box>
  )
}
