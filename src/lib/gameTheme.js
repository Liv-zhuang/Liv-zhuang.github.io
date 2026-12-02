// 游戏区共用的视觉常量。
// 刻意不跟随站点明暗主题：游戏是"另一个空间"，深色酒馆感。
// 2048 和游戏广场都用这一套，改色只改这里。

export const G = {
  bar: 'linear-gradient(180deg, #1d1828 0%, #15111e 100%)',
  barBorder: 'rgba(255,255,255,0.10)',
  toolbar: '#100d17',
  stage: '#0a0910',
  shellBorder: 'rgba(255,255,255,0.14)',
  text: '#f3ece2',
  secondaryText: 'rgba(243,236,226,0.72)',
  muted: 'rgba(243,236,226,0.52)',
  faint: 'rgba(243,236,226,0.34)',
  accent: '#e4744a',
  accentHi: '#f08a5e',
  accentSoft: 'rgba(228,116,74,0.14)',
  accentLine: 'rgba(228,116,74,0.42)',
  cellBg: 'rgba(255,255,255,0.045)',
  cellBorder: 'rgba(255,255,255,0.07)',
  panel: '#14111c',
  elevated: '#1a1624',
  elevatedHi: '#212030',
  ok: '#5fb87a',
  warn: '#e8b45a',
  err: '#e35d6a',
}

// 抽象色板：数字越大越冷越深（固定值，不随主题变）
export const TILE_COLORS = [
  '#f6ead2',
  '#f8dca8',
  '#f7c078',
  '#f2a05c',
  '#ec7f58',
  '#e05d68',
  '#c74a95',
  '#a04abf',
  '#7250d4',
  '#4278dc',
  '#1f9fb4',
  '#38b96c',
]

export function tileColor(value) {
  if (!value) return null
  const step = Math.log2(value)
  const index = Math.min(Math.max(step - 1, 0), TILE_COLORS.length - 1)
  return { bg: TILE_COLORS[index], ink: index <= 4 ? '#241c14' : '#fdf8f0' }
}
