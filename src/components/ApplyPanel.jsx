import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Flex, HStack, Input, Text, Textarea, VStack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { CITY_I18N_KEYS, jobTitle } from '../lib/jobs'
import {
  FORM_SOURCES,
  isEmail,
  isFormConfigured,
  RESUME_EXTENSIONS,
  submitToFormService,
  validateResume,
} from '../lib/forms'

const EMPTY_FORM = {
  name: '',
  contact: '',
  email: '',
  org: '',
  profileLink: '',
  message: '',
}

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

function FieldLabel({ htmlFor, label, required, optional }) {
  const { t } = useTranslation()
  return (
    <Text
      as="label"
      htmlFor={htmlFor}
      display="block"
      fontFamily="mono"
      fontSize="2xs"
      letterSpacing="0.04em"
      color="var(--muted-text)"
      mb={1.5}
    >
      {label}
      {required && (
        <Box as="span" color="var(--accent-color)" ml={0.5}>
          *
        </Box>
      )}
      {optional && (
        <Box as="span" color="var(--muted-text)" ml={1} opacity={0.85}>
          {t('form.optional')}
        </Box>
      )}
    </Text>
  )
}

export default function ApplyPanel({ job, onCollapse }) {
  const { t, i18n } = useTranslation()
  const [form, setForm] = useState(EMPTY_FORM)
  const [file, setFile] = useState(null)
  const [resumeError, setResumeError] = useState(null)
  const [status, setStatus] = useState('idle')
  const panelRef = useRef(null)
  const nameRef = useRef(null)
  const fileRef = useRef(null)

  const open = Boolean(job)

  // 每次切换职位：重置表单 + 聚焦首个输入框 + 平滑滚动到面板
  useEffect(() => {
    if (!open) return
    setForm(EMPTY_FORM)
    setFile(null)
    setResumeError(null)
    setStatus('idle')
    if (fileRef.current) fileRef.current.value = ''
    const raf = requestAnimationFrame(() => {
      try {
        nameRef.current?.focus({ preventScroll: true })
      } catch {
        nameRef.current?.focus()
      }
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
    return () => cancelAnimationFrame(raf)
  }, [open, job?.id])

  const locations = useMemo(() => {
    if (!job) return ''
    return job.location.map((city) => t(CITY_I18N_KEYS[city] || city)).join(' / ')
  }, [job, t])

  // 标题与邮件主题跟随当前语言（英文文案由用户提供，缺失时回落中文）
  const localizedTitle = job ? jobTitle(job, i18n.language) : ''

  const valid = form.name.trim() !== '' && form.contact.trim() !== '' && isEmail(form.email) && !resumeError

  const update = (key) => (event) => {
    const value = event.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
    if (status !== 'idle' && status !== 'sending') setStatus('idle')
  }

  const onFileChange = (event) => {
    const next = event.target.files && event.target.files[0] ? event.target.files[0] : null
    const error = validateResume(next)
    if (error) {
      setFile(null)
      setResumeError(error)
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    setFile(next)
    setResumeError(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!valid || status === 'sending') return
    setStatus('sending')
    const result = await submitToFormService({
      source: FORM_SOURCES.jobCard,
      subject: t('apply.title', { job: localizedTitle }),
      replyTo: form.email.trim(),
      fields: {
        name: form.name.trim(),
        contact: form.contact.trim(),
        org: form.org.trim(),
        profileLink: form.profileLink.trim(),
        message: form.message.trim(),
        jobId: job.id,
        jobTitle: localizedTitle,
      },
      file,
    })
    if (result.ok) {
      setStatus('success')
      setForm(EMPTY_FORM)
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
    } else if (result.code === 'not-configured') {
      setStatus('not-configured')
    } else if (result.code === 'rejected' && /activat/i.test(result.message || '')) {
      // Formsubmit 未激活：邮件没投递，明确告诉用户去点激活链接
      setStatus('not-activated')
    } else {
      setStatus('failed')
    }
  }

  if (!open) {
    return (
      <Box
        border="1px dashed"
        borderColor="var(--border-color)"
        borderRadius="10px"
        px={4}
        py={5}
        textAlign="center"
      >
        <Text fontFamily="mono" fontSize="xs" color="var(--muted-text)">
          {t('apply.chooseJob')}
        </Text>
      </Box>
    )
  }

  const showResult = status === 'success' || status === 'failed' || status === 'not-configured' || status === 'not-activated'

  return (
    <Box
      ref={panelRef}
      as="section"
      aria-live="polite"
      bg="var(--card-bg)"
      border="1px solid"
      borderColor="var(--accent-color)"
      borderRadius="11px"
      p={[4, 5]}
    >
      <Flex align="center" justify="space-between" gap={3} mb={4} flexWrap="wrap">
        <Text fontFamily="mono" fontSize="xs" fontWeight={600} color="var(--accent-color)" letterSpacing="0.02em">
          {t('apply.title', { job: localizedTitle })}
          {t('apply.titleSuffix', { locations })}
        </Text>
        <Box
          as="span"
          fontFamily="mono"
          fontSize="2xs"
          color="var(--muted-text)"
          border="1px solid"
          borderColor="var(--border-color)"
          borderRadius="5px"
          px={2}
          py={0.5}
        >
          {t('form.requiredNote')}
        </Box>
      </Flex>

      {!isFormConfigured() && (
        <Box
          mb={4}
          px={3}
          py={2}
          border="1px dashed"
          borderColor="var(--accent-color)"
          borderRadius="7px"
          bg="var(--accent-light)"
        >
          <Text fontFamily="mono" fontSize="2xs" color="var(--accent-color)">
            {t('form.badge')}
          </Text>
        </Box>
      )}

      <Box as="form" onSubmit={handleSubmit} noValidate>
        {/* 蜜罐：正常用户看不到也填不到 */}
        <input
          type="text"
          name="_honey"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
        />

        <Box
          display="grid"
          gridTemplateColumns="repeat(auto-fit, minmax(190px, 1fr))"
          gap="12px"
        >
          <Box>
            <FieldLabel htmlFor="apply-name" label={t('apply.name')} required />
            <Input
              id="apply-name"
              ref={nameRef}
              value={form.name}
              onChange={update('name')}
              placeholder={t('apply.namePh')}
              autoComplete="name"
              {...INPUT_PROPS}
            />
          </Box>

          <Box>
            <FieldLabel htmlFor="apply-contact" label={t('apply.contact')} required />
            <Input
              id="apply-contact"
              value={form.contact}
              onChange={update('contact')}
              placeholder={t('apply.contactPh')}
              autoComplete="off"
              {...INPUT_PROPS}
            />
          </Box>

          <Box>
            <FieldLabel htmlFor="apply-email" label={t('apply.email')} required />
            <Input
              id="apply-email"
              type="email"
              value={form.email}
              onChange={update('email')}
              placeholder={t('apply.emailPh')}
              autoComplete="email"
              isInvalid={form.email !== '' && !isEmail(form.email)}
              {...INPUT_PROPS}
            />
          </Box>

          <Box>
            <FieldLabel htmlFor="apply-org" label={t('apply.org')} optional />
            <Input
              id="apply-org"
              value={form.org}
              onChange={update('org')}
              placeholder={t('apply.orgPh')}
              {...INPUT_PROPS}
            />
          </Box>

          <Box>
            <FieldLabel htmlFor="apply-profile" label={t('apply.profileLink')} optional />
            <Input
              id="apply-profile"
              value={form.profileLink}
              onChange={update('profileLink')}
              placeholder={t('apply.profileLinkPh')}
              {...INPUT_PROPS}
            />
          </Box>

          <Box>
            <FieldLabel htmlFor="apply-resume" label={t('apply.resume')} optional />
            <Box
              bg="var(--elevated-bg)"
              border="1px solid"
              borderColor="var(--border-color)"
              borderRadius="7px"
              px={2.5}
              py={1.5}
              minH="36px"
            >
              <input
                id="apply-resume"
                ref={fileRef}
                type="file"
                accept={RESUME_EXTENSIONS.map((ext) => `.${ext}`).join(',')}
                onChange={onFileChange}
                aria-describedby="apply-resume-hint"
                style={{
                  width: '100%',
                  fontSize: '12px',
                  color: 'var(--secondary-text)',
                  fontFamily: 'inherit',
                  background: 'transparent',
                }}
              />
            </Box>
            <Text id="apply-resume-hint" fontFamily="mono" fontSize="2xs" color="var(--muted-text)" mt={1}>
              {t('apply.resumeHint')}
            </Text>
            {resumeError && (
              <Text fontFamily="mono" fontSize="2xs" color="var(--prompt-color)" mt={1}>
                {resumeError === 'type' ? t('apply.resumeType') : t('apply.resumeSize')}
              </Text>
            )}
          </Box>

          <Box gridColumn="1 / -1">
            <FieldLabel htmlFor="apply-message" label={t('apply.message')} optional />
            <Textarea
              id="apply-message"
              value={form.message}
              onChange={update('message')}
              placeholder={t('apply.messagePh')}
              rows={3}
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
          </Box>
        </Box>

        <Flex align="center" gap={2.5} mt={4} flexWrap="wrap">
          <Box
            as="button"
            type="submit"
            disabled={!valid || status === 'sending'}
            fontFamily="mono"
            fontSize="xs"
            fontWeight={600}
            px={4}
            py={2}
            borderRadius="7px"
            border="1px solid"
            borderColor="var(--accent-color)"
            bg="var(--accent-color)"
            color="var(--card-bg)"
            cursor={!valid || status === 'sending' ? 'not-allowed' : 'pointer'}
            opacity={!valid || status === 'sending' ? 0.45 : 1}
            transition="opacity 0.2s ease, background 0.2s ease, color 0.2s ease"
            _hover={valid && status !== 'sending' ? { bg: 'var(--card-bg)', color: 'var(--accent-color)' } : undefined}
            _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
          >
            {status === 'sending' ? t('form.sending') : t('apply.submit')}
          </Box>

          <Box
            as="button"
            type="button"
            onClick={onCollapse}
            fontFamily="mono"
            fontSize="xs"
            px={4}
            py={2}
            borderRadius="7px"
            border="1px solid"
            borderColor="var(--border-strong)"
            bg="transparent"
            color="var(--text-color)"
            cursor="pointer"
            transition="border-color 0.2s ease, background 0.2s ease"
            _hover={{ bg: 'var(--hover-color)', borderColor: 'var(--accent-color)' }}
            _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
          >
            {t('apply.collapse')}
          </Box>
        </Flex>
      </Box>

      {showResult && (
        <Box
          mt={4}
          border="1px dashed"
          borderColor={status === 'success' ? 'var(--accent-color)' : 'var(--prompt-color)'}
          borderRadius="8px"
          px={3}
          py={2.5}
          bg={status === 'success' ? 'var(--accent-light)' : 'rgba(190, 69, 25, 0.08)'}
        >
          <Text
            fontFamily="mono"
            fontSize="2xs"
            color={status === 'success' ? 'var(--accent-color)' : 'var(--prompt-color)'}
            lineHeight="1.7"
          >
            {status === 'success' && t('form.success')}
            {status === 'failed' && t('form.failed')}
            {status === 'not-configured' && t('form.notConfigured')}
            {status === 'not-activated' && t('form.notActivated')}
          </Text>
        </Box>
      )}

      <VStack align="start" spacing={1} mt={4}>
        <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" lineHeight="1.7">
          {t('form.privacy')}
        </Text>
        <Text fontFamily="mono" fontSize="2xs" color="var(--muted-text)" lineHeight="1.7">
          {t('form.fallbackLabel')}
          <Box as="span" color="var(--secondary-text)">
            {t('contact.wechatLabel')} {t('contact.wechat')} · {t('contact.email')}
          </Box>
        </Text>
      </VStack>
    </Box>
  )
}
