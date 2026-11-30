// 三个表单（职位卡片申请 / 关于我页评论 / 职位页评论）共用的第三方表单服务入口。
//
// endpoint 已配置为 Formsubmit（用 zhuang9729@gmail.com 收取，支持简历附件）。
// ⚠️ 首次使用需激活：向站点提交一次表单后，Formsubmit 会往收件箱发一封激活邮件，
//    点开确认链接之后，后续提交才会真正投递。激活前提交会「成功返回但不投递」。
//
// 注意：收件地址出现在 endpoint 里，因此等同公开（站点本身也已公开该邮箱）。

export const FORM_ENDPOINT = 'https://formsubmit.co/zhuang9729@gmail.com'

export const RESUME_MAX_BYTES = 5 * 1024 * 1024
export const RESUME_EXTENSIONS = ['pdf', 'doc', 'docx']

// 用隐藏字段 source 区分三种来源
export const FORM_SOURCES = {
  jobCard: 'job_card',
  commentAbout: 'comment_about',
  commentJobs: 'comment_jobs',
}

export function isFormConfigured() {
  return /^https?:\/\//.test(FORM_ENDPOINT.trim())
}

/**
 * Formsubmit 的普通端点会 302 跳到「感谢页」且不带 CORS 头，fetch 读不到真实结果；
 * 它另有 AJAX 端点（同一服务、返回 JSON）。这里自动改写，保证「失败」不会被误报成「成功」。
 */
export function resolveSubmitUrl(endpoint = FORM_ENDPOINT) {
  try {
    const url = new URL(endpoint)
    if (url.hostname.endsWith('formsubmit.co') && !url.pathname.startsWith('/ajax/')) {
      url.pathname = '/ajax' + url.pathname
    }
    return url.toString()
  } catch {
    return endpoint
  }
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((value || '').trim())
}

function extensionOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || '')
  return m ? m[1].toLowerCase() : ''
}

// null = 通过；'type' = 类型不符；'size' = 超出大小
export function validateResume(file) {
  if (!file) return null
  if (!RESUME_EXTENSIONS.includes(extensionOf(file.name))) return 'type'
  if (file.size > RESUME_MAX_BYTES) return 'size'
  return null
}

/**
 * multipart/form-data 提交到第三方表单服务。
 * @returns {{ok: true} | {ok: false, code: 'not-configured' | 'network' | 'rejected'}}
 */
export async function submitToFormService({ source, subject, replyTo, fields, file }) {
  if (!isFormConfigured()) return { ok: false, code: 'not-configured' }

  const body = new FormData()
  // 隐藏字段：邮件主题 / Reply-To / 可读排版 / 验证码与蜜罐开关 / 来源
  body.append('_subject', subject || '')
  body.append('_replyto', replyTo || '')
  body.append('_template', 'table')
  body.append('_captcha', 'false')
  body.append('_honey', '')
  body.append('source', source || '')
  body.append('email', replyTo || '')

  Object.entries(fields || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      body.append(key, String(value))
    }
  })

  if (file) {
    // Formsubmit 的 AJAX 模式不会自动识别 multipart 里的文件字段，
    // 必须用 _attachments 显式声明「哪个字段要作为邮件附件」，否则文件会被丢掉。
    // 参考：https://formsubmit.co/documentation（File uploads）+ 社区实测结论
    body.append('attachment', file, file.name)
    body.append('_attachments', 'attachment')
  }

  try {
    const res = await fetch(resolveSubmitUrl(), {
      method: 'POST',
      body,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return { ok: false, code: 'network' }

    // 有 JSON 就按它判断；没有就按 HTTP 状态判断
    let payload = null
    try {
      payload = await res.json()
    } catch {
      payload = null
    }
    if (payload && payload.success !== undefined) {
      const ok = payload.success === true || payload.success === 'true'
      const message = typeof payload.message === 'string' ? payload.message : ''
      return ok ? { ok: true } : { ok: false, code: 'rejected', message }
    }
    return { ok: true }
  } catch {
    return { ok: false, code: 'network' }
  }
}
