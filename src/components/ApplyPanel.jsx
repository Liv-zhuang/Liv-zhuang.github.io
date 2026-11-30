import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Flex, Input, Text, Textarea, VStack } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { CITY_I18N_KEYS, jobTitle } from '../lib/jobs'
import {
  FORM_ENDPOINT,
  FORM_SOURCES,
  RESUME_EXTENSIONS,
  RESUME_FIELD,
  isEmail,
  isFormConfigured,
  thanksUrl,
  validateResume,
} from '../lib/forms'

// 隐藏 iframe 的名字：原生表单提交到它，页面不跳转
const SINK_NAME = 'liv-form-sink'
const SUBMIT_TIMEOUT_MS = 30000
// 落到跨域页面（Formsubmit 的中间页）后，再等这么久看它会不会继续跳到我们的成功页
const CROSS_ORIGIN_GRACE_MS = 8000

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
  const [status, setStatus] = useState('idle') // idle | sending | success | failed
  const [copied, setCopied] = useState(false)

  const panelRef = useRef(null)
  const nameRef = useRef(null)
  const fileRef = useRef(null)
  const sinkRef = useRef(null)
  const pendingRef = useRef(false)
  const timerRef = useRef(null)
  const graceRef = useRef(null)
  const copyTimerRef = useRef(null)

  const open = Boolean(job)

  // 每次切换职位：重置表单 + 聚焦首个输入框 + 平滑滚动到面板
  useEffect(() => {
    if (!open) return undefined
    setForm(EMPTY_FORM)
    setFile(null)
    setResumeError(null)
    setStatus('idle')
    pendingRef.current = false
    clearTimeout(timerRef.current)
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

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current)
      clearTimeout(graceRef.current)
      clearTimeout(copyTimerRef.current)
    }
  }, [])

  const locations = useMemo(() => {
    if (!job) return ''
    return job.location.map((city) => t(CITY_I18N_KEYS[city] || city)).join(' / ')
  }, [job, t])

  // 标题与邮件主题跟随当前语言（英文文案由用户提供，缺失时回落中文）
  const localizedTitle = job ? jobTitle(job, i18n.language) : ''
  const mailSubject = job ? t('apply.title', { job: localizedTitle }) : ''

  const valid = form.name.trim() !== '' && form.contact.trim() !== '' && isEmail(form.email) && !resumeError

  const update = (key) => (event) => {
    const value = event.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
    if (status === 'success' || status === 'failed') setStatus('idle')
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

  // 原生提交：交给浏览器把 multipart（含附件）POST 到 Formsubmit。
  // 表单的 /ajax/ 端点会丢附件，所以必须走原生提交。
  const settleSuccess = useCallback(() => {
    if (!pendingRef.current) return
    pendingRef.current = false
    clearTimeout(timerRef.current)
    clearTimeout(graceRef.current)
    setStatus('success')
    setForm(EMPTY_FORM)
    setFile(null)
    if (fileRef.current) fileRef.current.value = ''
  }, [])

  const settleFailed = useCallback(() => {
    if (!pendingRef.current) return
    pendingRef.current = false
    clearTimeout(timerRef.current)
    clearTimeout(graceRef.current)
    setStatus('failed')
  }, [])

  // 成功页被加载时会给父页面发消息，这是最可靠的「真的成功了」信号
  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return
      if (!event.data || event.data.type !== 'liv-form-success') return
      settleSuccess()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [settleSuccess])

  const handleSubmit = (event) => {
    if (!valid || status === 'sending') {
      event.preventDefault()
      return
    }
    setStatus('sending')
    pendingRef.current = true
    clearTimeout(timerRef.current)
    clearTimeout(graceRef.current)
    timerRef.current = setTimeout(settleFailed, SUBMIT_TIMEOUT_MS)
  }

  const copyWechat = async () => {
    const value = t('contact.wechat')
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopied(false), 1600)
  }

  const handleSinkLoad = () => {
    if (!pendingRef.current) return // iframe 初始 about:blank 的加载，忽略
    const frame = sinkRef.current
    let onThanks = false
    try {
      const loc = frame.contentWindow.location
      onThanks = loc.origin === window.location.origin && loc.pathname.endsWith('/thanks.html')
    } catch {
      onThanks = false
    }
    if (onThanks) {
      settleSuccess()
      return
    }
    // Formsubmit 有时先返回一个 200 中间页（带 meta refresh）再跳成功页，
    // 所以这里不立刻判失败，给它一段宽限时间；真正的成功由上面的 message 兜住。
    clearTimeout(graceRef.current)
    graceRef.current = setTimeout(settleFailed, CROSS_ORIGIN_GRACE_MS)
  }

  if (!open) {
    return (
      <Box border="1px dashed" borderColor="var(--border-color)" borderRadius="10px" px={4} py={5} textAlign="center">
        <Text fontFamily="mono" fontSize="xs" color="var(--muted-text)">
          {t('apply.chooseJob')}
        </Text>
      </Box>
    )
  }

  const showResult = status === 'success' || status === 'failed'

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
        <Box mb={4} px={3} py={2} border="1px dashed" borderColor="var(--accent-color)" borderRadius="7px" bg="var(--accent-light)">
          <Text fontFamily="mono" fontSize="2xs" color="var(--accent-color)">
            {t('form.badge')}
          </Text>
        </Box>
      )}

      <form
        action={FORM_ENDPOINT}
        method="post"
        encType="multipart/form-data"
        target={SINK_NAME}
        onSubmit={handleSubmit}
        noValidate
      >
        {/* Formsubmit 控制字段 */}
        <input type="hidden" name="_subject" value={mailSubject} readOnly />
        <input type="hidden" name="_replyto" value={form.email} readOnly />
        <input type="hidden" name="_template" value="table" readOnly />
        <input type="hidden" name="_captcha" value="false" readOnly />
        <input type="hidden" name="_next" value={thanksUrl()} readOnly />
        <input type="hidden" name="source" value={FORM_SOURCES.jobCard} readOnly />
        <input type="hidden" name="jobId" value={job.id} readOnly />
        <input type="hidden" name="jobTitle" value={localizedTitle} readOnly />
        {/* 蜜罐：正常用户看不到也填不到 */}
        <input
          type="text"
          name="_honey"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
        />

        <Box display="grid" gridTemplateColumns="repeat(auto-fit, minmax(190px, 1fr))" gap="12px">
          <Box>
            <FieldLabel htmlFor="apply-name" label={t('apply.name')} required />
            <Input
              id="apply-name"
              name="name"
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
              name="contact"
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
              name="email"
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
              name="org"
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
              name="profileLink"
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
                name={RESUME_FIELD}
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
              name="message"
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
      </form>

      {/* 隐藏提交目标：不跳页，靠落到 /thanks.html 判定成功 */}
      <iframe
        ref={sinkRef}
        name={SINK_NAME}
        title="form-sink"
        onLoad={handleSinkLoad}
        style={{ display: 'none' }}
      />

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
            lineHeight="1.8"
          >
            {status === 'success' ? t('form.success', { wechat: t('contact.wechat') }) : t('form.failed')}
          </Text>

          {status === 'success' && (
            <Box
              as="button"
              type="button"
              onClick={copyWechat}
              mt={2}
              fontFamily="mono"
              fontSize="2xs"
              fontWeight={600}
              px={2.5}
              py={1}
              borderRadius="6px"
              border="1px solid"
              borderColor="var(--accent-color)"
              bg="transparent"
              color="var(--accent-color)"
              cursor="pointer"
              transition="background 0.2s ease, color 0.2s ease"
              _hover={{ bg: 'var(--accent-color)', color: 'var(--card-bg)' }}
              _focusVisible={{ outline: '2px solid var(--accent-color)', outlineOffset: '2px' }}
            >
              {copied
                ? t('contact.copied')
                : `${t('contact.wechatLabel')} ${t('contact.wechat')} · ${t('contact.copyHint')}`}
            </Box>
          )}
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
