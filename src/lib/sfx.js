// 极简音效：WebAudio 现场合成，不加载任何音频文件。
// 默认关闭，用户开关状态记在 localStorage。任何异常都静默失败，绝不影响游戏。
const KEY = 'liv2048.sound'

let ctx = null
let enabled = null

function readEnabled() {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function isSoundOn() {
  if (enabled === null) enabled = readEnabled()
  return enabled
}

export function setSoundOn(value) {
  enabled = Boolean(value)
  try {
    window.localStorage.setItem(KEY, enabled ? '1' : '0')
  } catch {
    /* 忽略 */
  }
  if (enabled) prime()
}

function prime() {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function blip({ freq, dur = 0.09, type = 'sine', gain = 0.05, slideTo = null, delay = 0 }) {
  if (!isSoundOn()) return
  const audio = prime()
  if (!audio) return
  try {
    const t0 = audio.currentTime + delay
    const osc = audio.createOscillator()
    const amp = audio.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
    amp.gain.setValueAtTime(0.0001, t0)
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012)
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(amp)
    amp.connect(audio.destination)
    osc.start(t0)
    osc.stop(t0 + dur + 0.02)
  } catch {
    /* 忽略 */
  }
}

// 移动：短促的"哒"，音高轻微随机，避免机械感
export function sfxMove() {
  const base = 190 + Math.random() * 30
  blip({ freq: base, dur: 0.055, type: 'triangle', gain: 0.03 })
}

// 合并：音高随数值升高（2→高一点，2048→更高），像上台阶
export function sfxMerge(value) {
  const step = Math.min(Math.log2(value) - 2, 10)
  const freq = 320 * Math.pow(2, step / 6)
  blip({ freq, dur: 0.1, type: 'sine', gain: 0.055, slideTo: freq * 1.35 })
}

// 胜利：三音和弦
export function sfxWin() {
  ;[523.25, 659.25, 783.99].forEach((f, i) => {
    blip({ freq: f, dur: 0.26, type: 'sine', gain: 0.05, delay: i * 0.08 })
  })
}

// 无效移动：低沉的一声
export function sfxBump() {
  blip({ freq: 150, dur: 0.07, type: 'square', gain: 0.018, slideTo: 105 })
}

// ── 跑酷用 ───────────────────────────────────────────
export function sfxJump() {
  blip({ freq: 320, dur: 0.12, type: 'triangle', gain: 0.045, slideTo: 620 })
}

export function sfxSlide() {
  blip({ freq: 420, dur: 0.14, type: 'sawtooth', gain: 0.03, slideTo: 160 })
}

export function sfxCoin() {
  blip({ freq: 880, dur: 0.07, type: 'square', gain: 0.028 })
  blip({ freq: 1320, dur: 0.08, type: 'square', gain: 0.022, delay: 0.05 })
}

export function sfxHit() {
  blip({ freq: 180, dur: 0.28, type: 'sawtooth', gain: 0.06, slideTo: 60 })
}

export function sfxPower() {
  blip({ freq: 520, dur: 0.16, type: 'sine', gain: 0.05, slideTo: 990 })
}

export function sfxShield() {
  blip({ freq: 240, dur: 0.2, type: 'triangle', gain: 0.05, slideTo: 520 })
}
