import React, { useEffect, useMemo, useState } from 'react'
import { TILES, LINES, BOSSES, EVENT_START, EVENT_END, LINES_TO_WIN } from './data.js'
import { analyze } from './sim.js'

const STORE_KEY = 'assassino-bingo-v1'
const defaultKph = Object.fromEntries(Object.entries(BOSSES).map(([k, b]) => [k, b.kph]))
const defaultPeople = Object.fromEntries(Object.entries(BOSSES).map(([k, b]) => [k, b.people]))

// ---------- persistence ----------
function loadState() {
  let s = {}
  try { s = JSON.parse(localStorage.getItem(STORE_KEY)) || {} } catch { s = {} }
  const fromHash = decodeShare(window.location.hash)
  return {
    obtained: new Set(fromHash || s.obtained || []),
    kph: { ...defaultKph, ...(s.kph || {}) },
    people: { ...defaultPeople, ...(s.people || {}) },
    teamSize: s.teamSize || 4,
    loadedFromLink: !!fromHash,
  }
}
function encodeShare(obtained) {
  let bits = 0n
  TILES.forEach((t, i) => { if (obtained.has(t.id)) bits |= 1n << BigInt(i) })
  return `#p=${bits.toString(36)}`
}
function decodeShare(hash) {
  const m = /p=([0-9a-z]+)/.exec(hash || '')
  if (!m) return null
  try {
    let bits = 0n
    for (const ch of m[1]) bits = bits * 36n + BigInt(parseInt(ch, 36))
    return TILES.filter((_, i) => (bits >> BigInt(i)) & 1n).map(t => t.id)
  } catch { return null }
}

// ---------- helpers ----------
const fmtH = h => (h < 0.05 ? '0' : h < 10 ? h.toFixed(1) : Math.round(h).toString())
const pct = x => `${(x * 100).toFixed(x > 0.995 || x < 0.005 ? 1 : 0)}%`
const killsFor = (p, q) => Math.ceil(Math.log(1 - q) / Math.log(1 - p))

function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

function Plate({ children, as: Tag = 'h2', sub }) {
  return (
    <div className="plate">
      <Tag>{children}</Tag>
      {sub && <div className="plate-sub">{sub}</div>}
    </div>
  )
}

// ---------- countdown ----------
function Countdown({ now }) {
  const fmt = ms => {
    const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4)
    return `${d}d ${h}h ${m}m`
  }
  if (now < EVENT_START) return <span>Starts in <b>{fmt(EVENT_START - now)}</b></span>
  if (now < EVENT_END) return <span><b>{fmt(EVENT_END - now)}</b> left</span>
  return <span>Event over</span>
}

// ---------- board ----------
function Board({ obtained, toggle, highlight, completeLineIdx }) {
  const completeTiles = new Set(completeLineIdx.flatMap(li => LINES[li].idx))
  return (
    <div className="board" role="grid" aria-label="Bingo board">
      <div className="corner" />
      {[1, 2, 3, 4, 5].map(c => <div key={c} className="axis">Col {c}</div>)}
      {[0, 1, 2, 3, 4].map(r => (
        <React.Fragment key={r}>
          <div className="axis row-axis">Row {r + 1}</div>
          {[0, 1, 2, 3, 4].map(c => {
            const i = r * 5 + c, t = TILES[i], got = obtained.has(t.id)
            const cls = ['tile', got && 'got', highlight?.has(i) && 'hl', completeTiles.has(i) && 'line-done'].filter(Boolean).join(' ')
            return (
              <button key={i} className={cls} style={{ '--boss': BOSSES[t.boss].color }}
                onClick={() => toggle(t.id)} aria-pressed={got}
                title={`${t.name} - ${BOSSES[t.boss].name} (${t.label})\nClick to mark ${got ? 'not obtained' : 'obtained'}`}>
                <span className="tile-name">{t.name}</span>
                <span className="tile-boss">{BOSSES[t.boss].name}</span>
                <span className="tile-rate">{t.label}</span>
                {got && <span className="check" aria-hidden>✔</span>}
              </button>
            )
          })}
        </React.Fragment>
      ))}
    </div>
  )
}

// ---------- calculators ----------
function DropCalc() {
  const [tileId, setTileId] = useState('hallowfell')
  const [custom, setCustom] = useState(100)
  const [kills, setKills] = useState(100)
  const tile = TILES.find(t => t.id === tileId)
  const p = tileId === 'custom' ? 1 / Math.max(1, custom) : tile.rate
  const n = Math.max(0, kills | 0)
  const atLeastOne = 1 - Math.pow(1 - p, n)
  const expected = n * p
  return (
    <div className="panel">
      <Plate as="h3">Drop chance & dry calculator</Plate>
      <div className="form-row">
        <label>Item
          <select value={tileId} onChange={e => setTileId(e.target.value)}>
            {TILES.map(t => <option key={t.id} value={t.id}>{t.name} ({t.label})</option>)}
            <option value="custom">Custom rate...</option>
          </select>
        </label>
        {tileId === 'custom' && (
          <label>Rate 1/
            <input type="number" min="1" value={custom} onChange={e => setCustom(+e.target.value)} />
          </label>
        )}
        <label>Kills / runs
          <input type="number" min="0" value={kills} onChange={e => setKills(+e.target.value)} />
        </label>
      </div>
      <div className="stats">
        <div><span className="big">{pct(atLeastOne)}</span><span>chance of at least one in {n.toLocaleString()} {tile?.boss === 'moons' ? 'runs' : 'kills'}</span></div>
        <div><span className="big">{expected.toFixed(2)}</span><span>expected drops</span></div>
        <div><span className="big">{pct(atLeastOne)}</span><span>of players would have it by now - if you're still dry, you're unluckier than that many people</span></div>
      </div>
      <table className="osrs-table compact">
        <thead><tr><th>Chance to have it</th><th>50%</th><th>75%</th><th>90%</th><th>95%</th></tr></thead>
        <tbody><tr><td>Kills needed</td>{[0.5, 0.75, 0.9, 0.95].map(q => <td key={q}>{killsFor(p, q).toLocaleString()}</td>)}</tr></tbody>
      </table>
      {tile?.boss === 'moons' && <p className="fine">Moons pieces: 1/56 per Moon for one of that Moon's 4 pieces = 1/224 for a specific piece per full run.</p>}
    </div>
  )
}

// ---------- main ----------
export default function App() {
  const initial = useMemo(loadState, [])
  const [obtained, setObtained] = useState(initial.obtained)
  const [kph, setKph] = useState(initial.kph)
  const [people, setPeople] = useState(initial.people)
  const [teamSize, setTeamSize] = useState(initial.teamSize)
  const [selected, setSelected] = useState(0)
  const [copied, setCopied] = useState(false)
  const [banner, setBanner] = useState(initial.loadedFromLink)
  const now = useNow()

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ obtained: [...obtained], kph, people, teamSize }))
    } catch { /* storage unavailable - state just won't persist */ }
  }, [obtained, kph, people, teamSize])

  useEffect(() => {
    if (initial.loadedFromLink) history.replaceState(null, '', window.location.pathname + window.location.search)
  }, [initial.loadedFromLink])

  const result = useMemo(() => analyze(obtained, kph, people), [obtained, kph, people])
  const best = result.sets.slice(0, 6)
  const sel = best[Math.min(selected, best.length - 1)]
  const highlight = sel ? sel.tiles : null
  const completeLineIdx = result.lines.map((l, i) => (l.complete ? i : -1)).filter(i => i >= 0)

  const daysLeft = Math.max(0.5, (EVENT_END - Math.max(now, EVENT_START)) / 864e5)
  const perPersonDay = h => h / Math.max(1, teamSize) / daysLeft

  const toggle = id => setObtained(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n
  })
  const share = async () => {
    const url = window.location.origin + window.location.pathname + encodeShare(obtained)
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { window.prompt('Copy this link:', url) }
  }
  const resetBoard = () => { if (confirm('Clear all obtained tiles on this device?')) setObtained(new Set()) }

  return (
    <div className="wrap">
      <header className="title-plate">
        <h1>Team Assassino · Boss Bingo</h1>
        <div className="title-meta">
          <Countdown now={now} />
          <span className="sep">|</span>
          <span>Lines: <b className={result.won ? 'win' : ''}>{result.completeLines}/{LINES_TO_WIN}</b></span>
          <span className="sep">|</span>
          <span>Tiles: <b>{obtained.size}/25</b></span>
        </div>
      </header>

      {banner && (
        <div className="chatbox">
          <span className="chat-name">Board:</span> Loaded progress from a shared link and saved it on this device.
          <button className="link-btn" onClick={() => setBanner(false)}>Dismiss</button>
        </div>
      )}
      {result.won && <div className="chatbox win-box"><span className="chat-name">Congratulations!</span> 3 lines complete. Screenshot those clogs!</div>}

      <section className="panel">
        <Plate sub="Click a tile when its drop is in the collection log. Progress saves in this browser.">The Board</Plate>
        <Board obtained={obtained} toggle={toggle} highlight={highlight} completeLineIdx={completeLineIdx} />
        <div className="board-legend">
          <span><i className="sw hl-sw" /> Selected plan</span>
          <span><i className="sw done-sw" /> Completed line</span>
          <span><i className="sw got-sw" /> Obtained</span>
        </div>
        <div className="btn-row">
          <button className="osrs-btn" onClick={share}>{copied ? 'Link copied!' : 'Copy share link'}</button>
          <button className="osrs-btn danger" onClick={resetBoard}>Reset board</button>
        </div>
        <p className="fine">The share link carries ticked tiles only, so teammates can open it and see the same board. Kill speeds stay per-device.</p>
      </section>

      <section className="panel">
        <Plate sub="Recomputed from what's still missing. Click a set to highlight it on the board.">Best 3-line plans from here</Plate>
        <div className="table-scroll"><table className="osrs-table clickable">
          <thead><tr><th>#</th><th>Lines</th><th>Tiles left</th><th>Avg team-hrs</th><th>Unlucky (80%)</th><th>Per person / day</th></tr></thead>
          <tbody>
            {best.map((s, i) => (
              <tr key={i} className={i === selected ? 'sel' : ''} onClick={() => setSelected(i)}>
                <td>{i + 1}</td>
                <td>{s.lines.map(li => LINES[li].name).join(' + ')}</td>
                <td>{s.remaining}</td>
                <td><b>{fmtH(s.mean)}</b></td>
                <td>{fmtH(s.p80)}</td>
                <td>{fmtH(perPersonDay(s.mean))} h <span className="muted">({fmtH(perPersonDay(s.p80))} unlucky)</span></td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {sel && (
          <div className="breakdown">
            <h4>Where the time goes - plan #{Math.min(selected, best.length - 1) + 1}</h4>
            <table className="osrs-table compact">
              <thead><tr><th>Boss</th><th>Tiles needed</th><th>Avg hours</th><th>People</th><th>Team-hours</th></tr></thead>
              <tbody>
                {Object.entries(sel.perBoss).sort((a, b) => b[1].teamHours - a[1].teamHours).map(([boss, v]) => (
                  <tr key={boss}>
                    <td><i className="sw" style={{ background: BOSSES[boss].color }} /> {BOSSES[boss].name}</td>
                    <td>{v.tiles}</td><td>{fmtH(v.hours)}</td><td>{v.people}</td><td><b>{fmtH(v.teamHours)}</b></td>
                  </tr>
                ))}
                {!Object.keys(sel.perBoss).length && <tr><td colSpan={5}>Nothing left - this plan is complete!</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <p className="fine">Team-hours = hours at a boss × people doing it. Per person/day uses a team of {teamSize} and {daysLeft.toFixed(1)} days left. Averages from simulated drop luck; real results can easily run 2×.</p>
      </section>

      <div className="two-col">
        <section className="panel">
          <Plate as="h3">Every line</Plate>
          <table className="osrs-table compact">
            <thead><tr><th>Line</th><th>Done</th><th>Avg team-hrs</th><th>Unlucky</th></tr></thead>
            <tbody>
              {[...result.lines].sort((a, b) => a.mean - b.mean).map(l => (
                <tr key={l.name} className={l.complete ? 'complete' : ''}>
                  <td>{l.name}</td><td>{l.done}/5</td><td>{l.complete ? '✔' : fmtH(l.mean)}</td><td>{l.complete ? '' : fmtH(l.p80)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <Plate as="h3">Team & kill speeds</Plate>
          <div className="form-row">
            <label>Team size <input type="number" min="1" max="4" value={teamSize} onChange={e => setTeamSize(Math.max(1, +e.target.value || 1))} /></label>
          </div>
          <table className="osrs-table compact settings">
            <thead><tr><th>Boss</th><th>Speed</th><th>People</th></tr></thead>
            <tbody>
              {Object.entries(BOSSES).map(([k, b]) => (
                <tr key={k} title={b.note}>
                  <td><i className="sw" style={{ background: b.color }} /> {b.name}</td>
                  <td><input type="number" min="0.5" step="0.5" value={kph[k]} onChange={e => setKph({ ...kph, [k]: Math.max(0.5, +e.target.value || 0.5) })} /> <span className="muted">{b.unit}</span></td>
                  <td><input type="number" min="1" max="4" value={people[k]} onChange={e => setPeople({ ...people, [k]: Math.max(1, +e.target.value || 1) })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="osrs-btn small" onClick={() => { setKph(defaultKph); setPeople(defaultPeople) }}>Reset to defaults</button>
          <p className="fine">Kill speed moves the plan more than drop rates do - set these to what your team actually gets.</p>
        </section>
      </div>

      <DropCalc />

      <section className="panel">
        <Plate>Who drops what</Plate>
        <div className="table-scroll"><table className="osrs-table">
          <thead><tr><th>Boss</th><th>Tiles on our board</th><th>Rate</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td>Moons of Peril</td><td>Eclipse helm / chest / tassets, Bloodmoon tassets / chestplate</td><td>1/224 each per full run</td><td>1/56 per Moon for one of its 4 pieces. Official.</td></tr>
            <tr><td>Hueycoatl</td><td>Hide / Tome of earth / DH wand / Huberte</td><td>~1/29 / 1/90 / 1/105 / 1/400</td><td>Rolled per player, scaled by contribution.</td></tr>
            <tr><td>Royal Titans</td><td>Fire crown / Ice crown</td><td>1/75 each solo</td><td>1/150 in a 50/50 duo. Official.</td></tr>
            <tr><td>Mad Angel</td><td>Hallowfell / Ardeaglais tp / Jar of Light</td><td>1/127 / 1/25 / 1/1,000</td><td>Official.</td></tr>
            <tr><td>General Graardor</td><td>Boots / chestplate / tassets / hilt</td><td>1/381 each / hilt 1/508</td><td>One drop per kill regardless of team size.</td></tr>
            <tr><td>Corrupted Gauntlet</td><td>Weapon seed / armour seed / enhanced seed / Youngllef</td><td>1/50 / 1/50 / 1/400 / 1/800</td><td>Regular Gauntlet: 1/120, 1/120, 1/2,000, 1/2,000.</td></tr>
            <tr><td>Phantom Muspah</td><td>Venator shard / Muphin</td><td>1/100 / 1/2,500</td><td></td></tr>
            <tr><td>King Black Dragon</td><td>KBD heads</td><td>1/128</td><td></td></tr>
          </tbody>
        </table></div>
        <p className="fine">Rates checked against the OSRS Wiki, 30 Nov 2026.</p>
      </section>

      <section className="panel">
        <Plate>Game plan</Plate>
        <ol className="plan">
          <li><b>Everyone runs Moons from day 1.</b> It's solo, and every full run rolls all five Moons tiles - it's the bottleneck for every good plan.</li>
          <li><b>One person on solo Royal Titans</b> until both crowns drop (~4-6 hrs).</li>
          <li><b>Hueycoatl as a group.</b> Uniques roll per player; with 5 or fewer, deal 25+ to the body and 75+ to head/tail to qualify.</li>
          <li><b>Mad Angel</b> for Hallowfell (~3 hrs); the Ardeaglais tp usually comes along the way.</li>
          <li><b>Duo General Graardor</b> for boots + hilt - the long side grind.</li>
          <li><b>Final days:</b> if 3 lines are out of reach, grab cheap tiles for the tiebreaker - CG seeds, Ardeaglais tp, KBD heads, Venator shard.</li>
        </ol>
      </section>

      <footer>Team Assassino · not affiliated with Jagex · rates from the OSRS Wiki</footer>
    </div>
  )
}
