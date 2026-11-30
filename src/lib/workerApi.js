// 站点自建 Cloudflare Worker 的根地址。
// 和统计埋点（src/analytics.js）用的是同一个 Worker，不是密钥 —— 该域名本来就随前端公开。
export const WORKER_API = 'https://liv-stats.zhuang9729.workers.dev'

export function isWorkerConfigured() {
  return /^https?:\/\//.test(WORKER_API.trim())
}

export function workerUrl(path) {
  return `${WORKER_API.trim().replace(/\/+$/, '')}${path}`
}
