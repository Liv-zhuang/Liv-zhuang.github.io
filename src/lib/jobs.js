import raw from '../data/jobs.json'

// 唯一数据源：src/data/jobs.json
// 11 条国内（北京 / 上海 / 深圳，逐字来自 Excel）+ 1 条海外（北美 / 新加坡，用户口述补充）
export const JOBS = raw

export const ALL = 'all'

// 工作地点筛选：国内 / 海外
export const REGION_VALUES = ['domestic', 'overseas']

export const REGION_I18N_KEYS = {
  domestic: 'jobs.regionDomestic',
  overseas: 'jobs.regionOverseas',
}

// 城市 / 地区 → i18n key（切到英文时 chip 一起变）
export const CITY_I18N_KEYS = {
  北京: 'jobs.cityBeijing',
  上海: 'jobs.cityShanghai',
  深圳: 'jobs.cityShenzhen',
  北美: 'jobs.cityNorthAmerica',
  新加坡: 'jobs.citySingapore',
}

export function matchesRegion(job, regionValue) {
  if (regionValue === ALL) return true
  return job.region === regionValue
}

const isZh = (language) => !language || String(language).startsWith('zh')

// 英文文案由用户提供（titleEn / searchFocusEn），未提供时回落中文原值，不机翻、不留空
export function jobTitle(job, language) {
  return isZh(language) ? job.title : job.titleEn || job.title
}

export function jobSearchFocus(job, language) {
  return isZh(language) ? job.searchFocus : job.searchFocusEn || job.searchFocus
}
