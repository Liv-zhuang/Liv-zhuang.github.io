import { useCallback, useEffect, useState } from 'react'
import { Box, Flex, Input, Text, Textarea, VStack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import SectionHeading from './SectionHeading'
import { fetchComments, formatCommentDate, isCommentsConfigured, postComment } from '../lib/comments'

const INPUT_PROPS = {
  bg: 'var(--elevated-bg)',
  border: '1px solid',
  borderColor: 'var(--border-color)',
  borderRadius: '7px',
  fontSize: 'sm',
  h: '36px',
  px: 3,
  color: 'var(--text-color)',
  _placeholder: { color: 'var(--muted-text)' },
  _hover: { borderColor: 'var(--border-strong)' },
  _focus: { borderColor: 'var(--accent-color)', boxShadow: '0 0 0 1px var(--accent-color)' },
}

function Avatar({ name }) {
  const initial = (name || '?').trim().slice(0, 1).toUpperCase()
  return (
    <Flex
      w="36px"
      h="36px"
      borderRadius="full"
      bg="var(--accent-light)"
      border="1px solid"
      borderColor="var(--accent-color)"
      color="var(--accent-color)"
      align="center"
      justify="center"
      flexShrink={0}
      fontFamily="mono"
      fontSize="sm"
      fontWeight={700}
      aria-hidden="true"
    >
      {initial}
    </Flex>
  )
}

// 公开留言板：昵称 + 留言，所有人可见；不需要填邮箱。
export default function Comments({ id, page, titleKey }) {
  const { t } = useTranslation()
  const configured = isCommentsConfigured()

  const [items, setItems] = useState([])
  const [state, setState] = useState(configured ? 'loading' : 'pending')
  const [nickname, setNickname] = useState('')
  const [body, setBody] = useState('')
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState(null)

  const load = useCallback(async () => {
    if (!configured) return
    setState('loading')
    const res = await fetchComments(page)
    if (res.ok) {
      setItems(res.comments)
      setState('ready')
    } else if (res.code === 'not-deployed' || res.code === 'network') {
      setState('pending')
    } else {
      setState('loadFailed')
    }
  }, [configured, page])

  useEffect(() => {
    let alive = true
    if (!configured) return undefined
    setState('loading')
    fetchComments(page).then((res) => {
      if (!alive) return
      if (res.ok) {
        setItems(res.comments)
        setState('ready')
      } else if (res.code === 'not-deployed' || res.code === 'network') {
        setState('pending')
      } else {
        setState('loadFailed')
      }
    })
    return () => {
      alive = false
    }
  }, [configured, page])

  const nicknameOk = nickname.trim() !== ''
  const bodyOk = body.trim() !== ''
  const valid = nicknameOk && bodyOk

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!valid || posting) return
    setPosting(true)
    setPostError(null)
    const res = await postComment({ page, nickname, body })
    setPosting(false)
    if (res.ok) {
      setItems((prev) => [{ nickname: nickname.trim(), body: body.trim(), ts: Date.now() }, ...prev])
      setBody('')
      setState('ready')
    } else {
      setPostError(res.code === 'not-configured' || res.code === 'not-deployed' ? 'pending' : 'failed')
    }
  }

  return (
    <Box id={id} w="full" py={[4, 6]}>
      <SectionHeading title={t(titleKey)} />

      <Box
        bg="var(--card-bg)"
        border="1px solid"
        borderColor="var(--border-color)"
        borderRadius="10px"
        maxW="860px"
        overflow="hidden"
      >
        {state === 'pending' ? (
          <Box px={[3, 4]} py={[4, 5]}>
            <Box border="1px dashed" borderColor="var(--accent-color)" borderRadius="7px" bg="var(--accent-light)" px={3} py={2.5}>
              <Text fontFamily="mono" fontSize="2xs" color="var(--accent-color)" fontWeight={600} mb={1}>
                {t('comments.pendingTitle')}
              </Text>
              <Text fontFamily="mono" fontSize="2xs" color="var(--secondary-text)" lineHeight="1.7">
                {t('comments.pendingBody')}
              </Text>
            </Box>
          </Box>
        ) : (
          <>
            {/* 发帖区 */}
            <Box as="form" onSubmit={handleSubmit} noValidate px={[3, 4]} py={[3, 4]}>
              <Flex gap={2.5} align="flex-start">
                <Avatar name={nickname} />
                <VStack align="stretch" spacing={2} flex="1" minW={0}>
                  <Input
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value)
                      setPostError(null)
                    }}
                    placeholder={t('comments.nicknamePh')}
                    aria-label={t('comments.nickname')}
                    maxLength={24}
                    {...INPUT_PROPS}
                    h="32px"
                    maxW="240px"
                  />
                  <Textarea
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value)
                      setPostError(null)
                    }}
                    placeholder={t('comments.messagePh')}
                    aria-label={t('comments.message')}
                    rows={2}
                    maxLength={600}
                    bg="var(--elevated-bg)"
                    border="1px solid"
                    borderColor="var(--border-color)"
                    borderRadius="7px"
                    fontSize="sm"
                    px={3}
                    py={2}
                    color="var(--text-color)"
                    resize="vertical"
                    _placeholder={{ color: 'var(--muted-text)' }}
                    _hover={{ borderColor: 'var(--border-strong)' }}
                    _focus={{ borderColor: 'var(--accent-color)', boxShadow: '0 0 0 1px var(--accent-color)' }}
                  />
                  <Flex align="center" gap={2.5} flexWrap="wrap">
                    <Box
                      as="button"
                      type="submit"
                      disabled={!valid || posting}
                      fontFamily="mono"
                      fontSize="2xs"
                      fontWeight={600}
                      px={3}
                      py={1.5}
                      borderRadius="6px"
                      border="1px solid"
                      borderColor="var(--accent-color)"
                      bg="var(--accent-color)"
                      color="var(--card-bg)"
                      cursor={!valid || posting ? 'not-allowed' : 'pointer'}
                      opacity={!valid || posting ? 0.45 : 1}
                      transition="opacity 0.2s ease, background 0.2s ease, color 0.2s ease"
                      _hover={valid && !posting ? { bg: 'var(--card-bg)', color: 'var(--accent-color)' } : undefined}
                      _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
                    >
                      {posting ? t('form.sending') : t('comments.submit')}
                    </Box>
                    <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)">
                      {t('comments.privacy')}
                    </Text>
                  </Flex>
                  {postError && (
                    <Text fontFamily="mono" fontSize="2xs" color="var(--prompt-color)">
                      {postError === 'pending' ? t('comments.pendingBody') : t('comments.postFailed')}
                    </Text>
                  )}
                </VStack>
              </Flex>
            </Box>

            <Box borderTop="1px solid" borderColor="var(--border-color)" />

            {/* 列表 */}
            <Box px={[3, 4]} py={[2, 3]}>
              <Flex align="center" justify="space-between" mb={1}>
                <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)">
                  {t('comments.count', { n: items.length })}
                </Text>
                {state === 'loadFailed' && (
                  <Box
                    as="button"
                    type="button"
                    onClick={load}
                    fontFamily="mono"
                    fontSize="2xs"
                    color="var(--accent-color)"
                    bg="transparent"
                    border="none"
                    cursor="pointer"
                    _hover={{ textDecoration: 'underline' }}
                  >
                    {t('comments.loadFailed')}
                  </Box>
                )}
              </Flex>

              {state === 'loading' && (
                <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" py={3}>
                  {t('comments.loading')}
                </Text>
              )}

              {state !== 'loading' && items.length === 0 && (
                <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" py={3}>
                  {t('comments.empty')}
                </Text>
              )}

              <VStack align="stretch" spacing={0}>
                {items.map((item, index) => (
                  <Flex
                    key={`${item.ts}-${index}`}
                    gap={2.5}
                    py={3}
                    borderTop={index === 0 ? 'none' : '1px solid'}
                    borderColor="var(--border-color)"
                  >
                    <Avatar name={item.nickname} />
                    <Box flex="1" minW={0}>
                      <Flex align="baseline" gap={2} flexWrap="wrap">
                        <Text fontFamily="mono" fontSize="xs" fontWeight={600} color="var(--text-color)">
                          {item.nickname}
                        </Text>
                        <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)">
                          {formatCommentDate(item.ts)}
                        </Text>
                      </Flex>
                      <Text fontSize="sm" color="var(--secondary-text)" lineHeight="1.7" mt={1} whiteSpace="pre-wrap" wordBreak="break-word">
                        {item.body}
                      </Text>
                    </Box>
                  </Flex>
                ))}
              </VStack>
            </Box>
          </>
        )}
      </Box>
    </Box>
  )
}
