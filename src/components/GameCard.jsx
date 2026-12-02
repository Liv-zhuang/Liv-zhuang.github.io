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

export default function GameCard({ game, lang, labels, highScore, onSoon }) {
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
          <span>
            {labels.highScore} <b>{highScore}</b>
          </span>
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
