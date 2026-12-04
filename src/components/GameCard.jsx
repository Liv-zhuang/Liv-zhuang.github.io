// 游戏广场的一张卡片：live 可玩 / soon 即将上线 / ask 邀请
// 诚实原则：只有 status === 'live' 的卡片是真链接，其余点了只给说明。

const ART = {
  tile2048: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <rect x="36" y="8" width="60" height="60" rx="12" fill="#1f9fb4" />
      <rect x="36.5" y="8.5" width="59" height="59" rx="11.5" fill="none" stroke="rgba(255,255,255,0.18)" />
      <text x="66" y="45.5" textAnchor="middle" className="gp-art__num gp-art__num--big" fill="#fdf8f0">
        2048
      </text>
    </svg>
  ),
  // 斗地主：三张扇形牌（一大一小王 + A）
  doudizhu: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <g>
        <g transform="rotate(-12 52 40)">
          <rect x="38" y="17" width="28" height="42" rx="5" fill="#f6ead2" />
          <text x="52" y="34" textAnchor="middle" className="gp-art__num" fill="#241c14">A</text>
          <text x="52" y="50" textAnchor="middle" fontSize="12" fill="#c74a4f">♥</text>
        </g>
        <g transform="rotate(0 66 40)">
          <rect x="52" y="15" width="28" height="42" rx="5" fill="#f8dca8" />
          <text x="66" y="32" textAnchor="middle" className="gp-art__num" fill="#241c14">3</text>
          <text x="66" y="48" textAnchor="middle" fontSize="12" fill="#241c14">♠</text>
        </g>
        <g transform="rotate(12 80 40)">
          <rect x="66" y="17" width="28" height="42" rx="5" fill="#f7c078" />
          <text x="80" y="34" textAnchor="middle" className="gp-art__num" fill="#241c14">大王</text>
          <text x="80" y="50" textAnchor="middle" fontSize="12" fill="#c74a4f">★</text>
        </g>
      </g>
    </svg>
  ),
  // 掼蛋：两副牌叠在一起（四张扇形）
  guandan: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <g>
        <g transform="rotate(-16 56 40)">
          <rect x="40" y="18" width="24" height="38" rx="4" fill="#a04abf" opacity="0.75" />
        </g>
        <g transform="rotate(-6 62 40)">
          <rect x="48" y="16" width="24" height="38" rx="4" fill="#7250d4" opacity="0.85" />
        </g>
        <g transform="rotate(4 70 40)">
          <rect x="56" y="16" width="24" height="38" rx="4" fill="#f6ead2" />
          <text x="68" y="34" textAnchor="middle" className="gp-art__num" fill="#241c14">2</text>
          <text x="68" y="47" textAnchor="middle" fontSize="11" fill="#241c14">♣</text>
        </g>
        <g transform="rotate(14 78 40)">
          <rect x="64" y="18" width="24" height="38" rx="4" fill="#f8dca8" />
          <text x="76" y="36" textAnchor="middle" className="gp-art__num" fill="#241c14">K</text>
          <text x="76" y="49" textAnchor="middle" fontSize="11" fill="#c74a4f">♦</text>
        </g>
      </g>
    </svg>
  ),
  // 德州：两张底牌（牌背）+ 三枚筹码
  holdem: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <g>
        <rect x="34" y="18" width="26" height="38" rx="5" fill="#2a2340" stroke="rgba(255,255,255,0.22)" />
        <rect x="38" y="22" width="18" height="30" rx="3" fill="none" stroke="rgba(255,255,255,0.12)" />
        <rect x="52" y="14" width="26" height="38" rx="5" fill="#2a2340" stroke="rgba(255,255,255,0.22)" />
        <rect x="56" y="18" width="18" height="30" rx="3" fill="none" stroke="rgba(255,255,255,0.12)" />
        <g transform="translate(92 44)">
          <ellipse cx="0" cy="0" rx="14" ry="6" fill="#e4744a" />
          <ellipse cx="0" cy="-5" rx="14" ry="6" fill="#f08a5e" />
          <ellipse cx="0" cy="-10" rx="14" ry="6" fill="#f0c07a" />
        </g>
        <g transform="translate(76 58)">
          <ellipse cx="0" cy="0" rx="11" ry="5" fill="#2f6f8f" />
          <ellipse cx="0" cy="-4" rx="11" ry="5" fill="#3f8fb0" />
        </g>
      </g>
    </svg>
  ),
  // 跑酷：三车道透视 + 一个小人在中间跑
  runner: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <g>
        {/* 三条车道（透视） */}
        <path d="M52 78 L60 22 L64 22 L62 78 Z" fill="rgba(143,211,166,0.22)" />
        <path d="M80 78 L68 22 L72 22 L88 78 Z" fill="rgba(143,211,166,0.22)" />
        <path d="M58 22 L74 22 L98 78 L34 78 Z" fill="rgba(95,179,242,0.12)" />
        {/* 远处的金币 */}
        <circle cx="66" cy="30" r="2.6" fill="#f2c14e" />
        <circle cx="70" cy="40" r="3" fill="#f2c14e" />
        {/* 小人 */}
        <g transform="translate(66 58)">
          <circle cx="0" cy="-9" r="4" fill="#f3d6b8" />
          <rect x="-4" y="-5" width="8" height="12" rx="3.5" fill="#e4744a" />
          <rect x="-4.5" y="6" width="3" height="7" rx="1.5" fill="#2f6f8f" />
          <rect x="1.5" y="6" width="3" height="7" rx="1.5" fill="#2f6f8f" />
        </g>
      </g>
    </svg>
  ),
  // 麻将：一张立着的牌，牌面是红中
  mahjong: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <g>
        <rect x="44" y="10" width="34" height="52" rx="6" fill="#f2ead9" />
        <rect x="44" y="52" width="34" height="10" rx="5" fill="#d8cdb4" />
        <rect x="48" y="14" width="26" height="34" rx="4" fill="#fbf7ee" />
        <text x="61" y="41" textAnchor="middle" fontSize="24" fontWeight="800" fill="#c74a4f">中</text>
        <rect x="82" y="26" width="18" height="36" rx="4" fill="#f2ead9" opacity="0.45" />
      </g>
    </svg>
  ),
  minesweeper: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <g stroke="rgba(255,255,255,0.16)" strokeWidth="1">
        <rect x="40" y="8" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
        <rect x="59" y="8" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
        <rect x="78" y="8" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
        <rect x="40" y="27" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
        <rect x="59" y="27" width="17" height="17" rx="3" fill="rgba(228,116,74,0.32)" />
        <rect x="78" y="27" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
        <rect x="40" y="46" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
        <rect x="59" y="46" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
        <rect x="78" y="46" width="17" height="17" rx="3" fill="rgba(255,255,255,0.10)" />
      </g>
      <circle cx="67.5" cy="35.5" r="4" fill="#e4744a" />
    </svg>
  ),
  sudoku: (
    <svg viewBox="0 0 132 80" aria-hidden="true" focusable="false">
      <g stroke="rgba(255,255,255,0.16)" strokeWidth="1">
        <rect x="43" y="6" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="59" y="6" width="15" height="15" rx="2.5" fill="rgba(228,116,74,0.30)" />
        <rect x="75" y="6" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="43" y="22" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="59" y="22" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="75" y="22" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="43" y="38" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="59" y="38" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="75" y="38" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.07)" />
        <rect x="43" y="54" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.045)" />
        <rect x="59" y="54" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.045)" />
        <rect x="75" y="54" width="15" height="15" rx="2.5" fill="rgba(255,255,255,0.045)" />
      </g>
      <text x="66.5" y="18" textAnchor="middle" className="gp-art__num" fill="#241c14">
        5
      </text>
      <text x="50.5" y="34" textAnchor="middle" className="gp-art__num" fill="rgba(243,236,226,0.72)">
        3
      </text>
      <text x="82.5" y="50" textAnchor="middle" className="gp-art__num" fill="rgba(243,236,226,0.72)">
        7
      </text>
    </svg>
  ),
}

export default function GameCard({ game, lang, labels, record, onSoon }) {
  const name = game.name[lang] || game.name.zh
  const desc = game.desc[lang] || game.desc.zh
  const live = game.status === 'live'

  const content = (
    <>
      <div className="gp-art">{ART[game.art] || null}</div>
      <div>
        <div className="gp-head">
          <span className="gp-name">{name}</span>
          <span className={`gp-tag ${live ? 'gp-tag--live' : 'gp-tag--soon'}`}>
            {live ? labels.tagLive : labels.tagSoon}
          </span>
        </div>
        <p className="gp-desc">{desc}</p>
      </div>
      <div className="gp-foot">
        {live ? (
          game.foot === 'room' ? (
            <span>{labels.roomFoot}</span>
          ) : (
            <span>
              {record.label} <b>{record.value}</b>
            </span>
          )
        ) : (
          <span>{labels.soonFoot}</span>
        )}
        <span className="gp-go">{live ? labels.enter : labels.soonGo}</span>
      </div>
    </>
  )

  if (live) {
    return (
      <a className="gp-card gp-card--live" href={game.href}>
        {content}
      </a>
    )
  }

  return (
    <button className="gp-card gp-card--soon" type="button" onClick={() => onSoon(name)}>
      {content}
    </button>
  )
}
