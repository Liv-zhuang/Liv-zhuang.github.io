// 申请表用的第三方表单服务（Formsubmit）。
//
// 为什么不用 AJAX 端点：Formsubmit 的 /ajax/ 接口不会把 multipart 里的文件字段当附件投递，
// 即使加 _attachments 也收不到（实测）。官方支持附件的是**原生表单提交**这条路。
//
// 所以申请表改成：真实 <form method="post" enctype="multipart/form-data"> → 隐藏 iframe
// → 用 `_next` 让 Formsubmit 提交成功后 302 回我们自己的 /thanks.html
// → iframe 落到同源页面，就能可靠判定「真的成功」，失败也不会假装成功。

export const FORM_ENDPOINT = 'https://formsubmit.co/zhuang9729@gmail.com'

export const RESUME_MAX_BYTES = 5 * 1024 * 1024
export const RESUME_EXTENSIONS = ['pdf', 'doc', 'docx']
export const RESUME_FIELD = 'attachment'

export const FORM_SOURCES = {
  jobCard: 'job_card',
  commentAbout: 'comment_about',
  commentJobs: 'comment_jobs',
}

export function isFormConfigured() {
  return /^https?:\/\//.test(FORM_ENDPOINT.trim())
}

// 成功页用当前站点的同源地址：线上是 liv-zhuang.github.io，本地预览是 127.0.0.1:xxxx
export function thanksUrl() {
  if (typeof window === 'undefined') return '/thanks.html'
  return `${window.location.origin}/thanks.html`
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
