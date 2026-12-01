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
const cx = (...c) => c.filter(Boolean).join(' ')

function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

function Card({ title, sub, children, className, right }) {
  return (
    <section className={cx('card', className)}>
      {(title || right) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {sub && <p className="card-sub">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

const Dot = ({ color, className }) => (
  <span className={cx('inline-block size-2.5 shrink-0 rounded-full', className)} style={{ background: color }} />
)

// ---------- header ----------
function Stat({ label, value, accent }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[.03] px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{label}</div>
      <div className={cx('num mt-0.5 whitespace-nowrap text-sm font-bold sm:text-2xl', accent || 'text-zinc-100')}>{value}</div>
    </div>
  )
}

function countdown(now) {
  const fmt = ms => {
    const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4)
    return `${d}d ${h}h ${m}m`
  }
  if (now < EVENT_START) return { label: 'Starts in', value: fmt(EVENT_START - now) }
  if (now < EVENT_END) return { label: 'Time left', value: fmt(EVENT_END - now) }
  return { label: 'Event', value: 'Over' }
}

// ---------- board ----------
function Board({ obtained, toggle, highlight, completeTiles }) {
  return (
    <div className="grid grid-cols-[1.25rem_repeat(5,minmax(0,1fr))] gap-1.5 sm:grid-cols-[3rem_repeat(5,minmax(0,1fr))] sm:gap-2" role="grid" aria-label="Bingo board">
      <div />
      {[1, 2, 3, 4, 5].map(c => (
        <div key={c} className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500 sm:text-xs">Col {c}</div>
      ))}
      {[0, 1, 2, 3, 4].map(r => (
        <React.Fragment key={r}>
          <div className="flex items-center justify-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500 [writing-mode:vertical-rl] rotate-180 sm:text-xs sm:[writing-mode:horizontal-tb] sm:rotate-0">
            Row {r + 1}
          </div>
          {[0, 1, 2, 3, 4].map(c => {
            const i = r * 5 + c, t = TILES[i], b = BOSSES[t.boss], got = obtained.has(t.id)
            const hl = highlight?.has(i), done = completeTiles.has(i)
            return (
              <button
                key={i}
                onClick={() => toggle(t.id)}
                aria-pressed={got}
                title={`${t.name} - ${b.name} (${t.label})\nClick to mark ${got ? 'not obtained' : 'obtained'}`}
                style={{
                  '--c': b.color,
                  background: got
                    ? 'color-mix(in oklab, #10b981 18%, #18181b)'
                    : 'color-mix(in oklab, var(--c) 14%, #18181b)',
                }}
                className={cx(
                  'group relative flex min-h-[5.25rem] flex-col items-center justify-center overflow-hidden rounded-lg border px-1 pb-5 pt-2 text-center transition duration-150 sm:min-h-[6.5rem] sm:rounded-xl sm:px-2',
                  'hover:-translate-y-0.5 hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300',
                  got ? 'border-emerald-400/50' : 'border-white/10',
                  hl && !done && 'ring-2 ring-amber-400/90 ring-offset-2 ring-offset-zinc-900',
                  done && 'ring-2 ring-yellow-300 shadow-[0_0_18px_rgba(253,224,71,.35)] ring-offset-2 ring-offset-zinc-900',
                )}
              >
                <span className="absolute inset-x-0 top-0 h-1" style={{ background: b.color, opacity: got ? 0.35 : 0.9 }} />
                <span className={cx('text-[10.5px] font-semibold leading-tight hyphens-auto break-words sm:text-sm', got ? 'text-zinc-400' : 'text-zinc-100')}>
                  {t.name}
                </span>
                <span className="mt-0.5 hidden text-[11px] text-zinc-400 sm:block">{b.name}</span>
                <span className="num absolute bottom-1 right-1.5 text-[10px] text-zinc-500 sm:text-[11px]">{t.label}</span>
                {got && (
                  <span className="absolute right-1 top-2 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-zinc-950 shadow sm:size-5 sm:text-xs" aria-hidden>
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </React.Fragment>
      ))}
    </div>
  )
}

// ---------- calculator ----------
function DropCalc() {
  const [tileId, setTileId] = useState('hallowfell')
  const [custom, setCustom] = useState(100)
  const [kills, setKills] = useState(100)
  const tile = TILES.find(t => t.id === tileId)
  const p = tileId === 'custom' ? 1 / Math.max(1, custom) : tile.rate
  const n = Math.max(0, kills | 0)
  const atLeastOne = 1 - Math.pow(1 - p, n)
  return (
    <Card title="Drop chance & dry calculator" sub="How likely a drop is after N kills, and how unlucky a dry streak really is.">
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-400">Item
          <select value={tileId} onChange={e => setTileId(e.target.value)} className="min-w-64">
            {TILES.map(t => <option key={t.id} value={t.id}>{t.name} ({t.label})</option>)}
            <option value="custom">Custom rate…</option>
          </select>
        </label>
        {tileId === 'custom' && (
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-400">Rate 1/
            <input type="number" min="1" value={custom} onChange={e => setCustom(+e.target.value)} className="w-28" />
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-400">{tile?.boss === 'moons' ? 'Full runs' : 'Kills'}
          <input type="number" min="0" value={kills} onChange={e => setKills(+e.target.value)} className="w-28" />
        </label>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Chance of ≥1 drop" value={pct(atLeastOne)} accent="text-amber-300" />
        <Stat label="Expected drops" value={(n * p).toFixed(2)} />
        <Stat label="Still dry? Unluckier than" value={`${pct(atLeastOne)} of players`} accent="text-rose-300" />
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {[0.5, 0.75, 0.9, 0.95].map(q => (
          <div key={q} className="rounded-lg bg-white/[.03] px-3 py-2 text-center">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">{q * 100}% by</div>
            <div className="num text-lg font-semibold text-zinc-100">{killsFor(p, q).toLocaleString()}</div>
          </div>
        ))}
      </div>
      {tile?.boss === 'moons' && (
        <p className="mt-3 text-xs text-zinc-500">Moons pieces: 1/56 per Moon for one of its 4 pieces = 1/224 for a specific piece per full run.</p>
      )}
    </Card>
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
  const selIdx = Math.min(selected, best.length - 1)
  const sel = best[selIdx]
  const highlight = sel ? sel.tiles : null
  const completeTiles = new Set(result.lines.filter(l => l.complete).flatMap(l => l.idx))

  const daysLeft = Math.max(0.5, (EVENT_END - Math.max(now, EVENT_START)) / 864e5)
  const perPersonDay = h => h / Math.max(1, teamSize) / daysLeft
  const cd = countdown(now)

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
    <div className="mx-auto max-w-6xl px-3 pb-16 pt-6 sm:px-6 sm:pt-10">
      {/* Header */}
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[.25em] text-amber-400/80">OSRS Boss Bingo · Dec 2026</div>
            <h1 className="font-display mt-1 bg-gradient-to-b from-amber-200 to-amber-500 bg-clip-text text-3xl font-black tracking-wide text-transparent sm:text-5xl">
              Team Assassino
            </h1>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
          <Stat label={cd.label} value={cd.value} />
          <Stat label="Lines" value={`${result.completeLines}/${LINES_TO_WIN}`} accent={result.won ? 'text-emerald-400' : 'text-amber-300'} />
          <Stat label="Tiles" value={`${obtained.size}/25`} />
        </div>
      </header>

      {banner && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-sky-400/30 bg-sky-400/10 px-4 py-3 text-sm text-sky-200">
          Loaded progress from a shared link and saved it on this device.
          <button className="font-semibold text-sky-300 hover:text-sky-100" onClick={() => setBanner(false)}>Dismiss</button>
        </div>
      )}
      {result.won && (
        <div className="mb-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm font-semibold text-emerald-200">
          🎉 3 lines complete - screenshot those clogs!
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Board */}
        <Card
          title="The board"
          sub="Tap a tile when it hits the collection log. Saves in this browser."
          right={
            <div className="flex gap-2">
              <button className="btn-primary" onClick={share}>{copied ? 'Copied!' : 'Share link'}</button>
              <button className="btn-danger" onClick={resetBoard}>Reset</button>
            </div>
          }
        >
          <Board obtained={obtained} toggle={toggle} highlight={highlight} completeTiles={completeTiles} />
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5"><span className="size-3 rounded ring-2 ring-amber-400" /> Selected plan</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded ring-2 ring-yellow-300 shadow-[0_0_8px_rgba(253,224,71,.6)]" /> Completed line</span>
            <span className="flex items-center gap-1.5"><span className="flex size-3.5 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-bold text-zinc-950">✓</span> Obtained</span>
          </div>
          <p className="mt-3 text-xs text-zinc-500">The share link carries ticked tiles only - teammates can open it to load the same board. Kill speeds stay per-device.</p>
        </Card>

        {/* Planner */}
        <Card title="Best plans from here" sub="Every 3-line combo, re-ranked as tiles drop. Tap one to highlight it.">
          <div className="space-y-2">
            {best.map((s, i) => (
              <button
                key={i}
                onClick={() => setSelected(i)}
                className={cx(
                  'w-full rounded-xl border px-4 py-3 text-left transition',
                  i === selIdx ? 'border-amber-400/60 bg-amber-400/10' : 'border-white/10 bg-white/[.02] hover:bg-white/[.05]',
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={cx('num flex size-6 items-center justify-center rounded-md text-xs font-bold', i === selIdx ? 'bg-amber-400 text-zinc-950' : 'bg-white/10 text-zinc-300')}>{i + 1}</span>
                    <span className="font-semibold text-zinc-100">{s.lines.map(li => LINES[li].name).join(' + ')}</span>
                  </div>
                  <span className="num text-lg font-bold text-amber-300">{fmtH(s.mean)}<span className="ml-0.5 text-xs font-medium text-zinc-500">h</span></span>
                </div>
                <div className="num mt-1 flex flex-wrap gap-x-4 pl-9 text-xs text-zinc-400">
                  <span>{s.remaining} tiles left</span>
                  <span>unlucky {fmtH(s.p80)}h</span>
                  <span>{fmtH(perPersonDay(s.mean))}h / person / day</span>
                </div>
              </button>
            ))}
          </div>

          {sel && (
            <div className="mt-5">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">Where the time goes · plan {selIdx + 1}</h3>
              {Object.keys(sel.perBoss).length ? (
                <div className="space-y-2">
                  {(() => {
                    const rows = Object.entries(sel.perBoss).sort((a, b) => b[1].teamHours - a[1].teamHours)
                    const max = rows[0][1].teamHours || 1
                    return rows.map(([boss, v]) => (
                      <div key={boss}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2"><Dot color={BOSSES[boss].color} />{BOSSES[boss].name}
                            <span className="text-xs text-zinc-500">· {v.tiles} tile{v.tiles > 1 ? 's' : ''}{v.people > 1 ? ` · ${v.people} people` : ''}</span>
                          </span>
                          <span className="num font-semibold text-zinc-100">{fmtH(v.teamHours)}h</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
                          <div className="h-full rounded-full" style={{ width: `${(v.teamHours / max) * 100}%`, background: BOSSES[boss].color }} />
                        </div>
                      </div>
                    ))
                  })()}
                </div>
              ) : <p className="text-sm text-emerald-300">Nothing left - this plan is complete!</p>}
            </div>
          )}
          <p className="mt-4 text-xs text-zinc-500">
            Team-hours = hours at a boss × people on it. Per person/day assumes {teamSize} players and {daysLeft.toFixed(1)} days left.
            Averages from simulated drop luck; real results can easily run 2×.
          </p>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Every line */}
        <Card title="Every line" sub="Team-hours to finish each line on its own.">
          <div className="space-y-1.5">
            {[...result.lines].sort((a, b) => a.mean - b.mean).map(l => (
              <div key={l.name} className="flex items-center gap-3 text-sm">
                <span className={cx('w-16 font-medium', l.complete ? 'text-emerald-400' : 'text-zinc-200')}>{l.name}</span>
                <div className="flex flex-1 gap-0.5">
                  {[0, 1, 2, 3, 4].map(k => (
                    <span key={k} className={cx('h-2 flex-1 rounded-sm', k < l.done ? 'bg-emerald-400' : 'bg-white/10')} />
                  ))}
                </div>
                <span className="num w-20 text-right">
                  {l.complete ? <span className="text-emerald-400">done</span> : <><span className="font-semibold text-zinc-100">{fmtH(l.mean)}h</span> <span className="text-xs text-zinc-500">/{fmtH(l.p80)}</span></>}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-zinc-500">Average / unlucky (80th percentile) team-hours.</p>
        </Card>

        {/* Settings */}
        <Card
          title="Team & kill speeds"
          sub="Kill speed moves the plan more than drop rates do."
          right={<button className="btn-ghost !py-1.5 text-xs" onClick={() => { setKph(defaultKph); setPeople(defaultPeople) }}>Reset defaults</button>}
        >
          <label className="mb-4 flex items-center gap-3 text-sm text-zinc-300">Team size
            <input type="number" min="1" max="4" value={teamSize} onChange={e => setTeamSize(Math.max(1, +e.target.value || 1))} className="w-20" />
          </label>
          <table className="tbl">
            <thead><tr><th>Boss</th><th>Speed</th><th>People</th></tr></thead>
            <tbody>
              {Object.entries(BOSSES).map(([k, b]) => (
                <tr key={k} title={b.note}>
                  <td><span className="flex items-center gap-2"><Dot color={b.color} />{b.name}</span></td>
                  <td>
                    <div className="flex items-center gap-2">
                      <input type="number" min="0.5" step="0.5" value={kph[k]} onChange={e => setKph({ ...kph, [k]: Math.max(0.5, +e.target.value || 0.5) })} className="w-20" />
                      <span className="hidden text-xs text-zinc-500 sm:inline">{b.unit}</span>
                    </div>
                  </td>
                  <td><input type="number" min="1" max="4" value={people[k]} onChange={e => setPeople({ ...people, [k]: Math.max(1, +e.target.value || 1) })} className="w-16" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="mt-6">
        <DropCalc />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card title="Who drops what" sub="Rates checked against the OSRS Wiki, 30 Nov 2026.">
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Boss</th><th>Tiles</th><th>Rate</th></tr></thead>
              <tbody>
                {[
                  ['moons', 'Eclipse helm / chest / tassets, Bloodmoon tassets / chestplate', '1/224 each per run', '1/56 per Moon for one of its 4 pieces.'],
                  ['huey', 'Hide / Tome of earth / DH wand / Huberte', '~1/29 · 1/90 · 1/105 · 1/400', 'Rolled per player, scaled by contribution.'],
                  ['titans', 'Fire crown / Ice crown', '1/75 each solo', '1/150 in a 50/50 duo.'],
                  ['mad', 'Hallowfell / Ardeaglais tp / Jar of Light', '1/127 · 1/25 · 1/1,000', 'Official Jagex rates.'],
                  ['bandos', 'Boots / chestplate / tassets / hilt', '1/381 each · hilt 1/508', 'One drop per kill regardless of team size.'],
                  ['cg', 'Weapon seed / armour seed / enhanced seed / Youngllef', '1/50 · 1/50 · 1/400 · 1/800', 'Regular Gauntlet: 1/120 · 1/120 · 1/2,000 · 1/2,000.'],
                  ['muspah', 'Venator shard / Muphin', '1/100 · 1/2,500', ''],
                  ['kbd', 'KBD heads', '1/128', ''],
                ].map(([k, tiles, rate, note]) => (
                  <tr key={k}>
                    <td className="align-top sm:whitespace-nowrap"><span className="flex items-center gap-2 font-medium text-zinc-100"><Dot color={BOSSES[k].color} />{BOSSES[k].name}</span></td>
                    <td className="align-top text-zinc-300">{tiles}{note && <div className="text-xs text-zinc-500">{note}</div>}</td>
                    <td className="num align-top text-amber-200/90 sm:whitespace-nowrap">{rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Game plan">
          <ol className="space-y-3">
            {[
              ['Everyone runs Moons from day 1', "It's solo, and every full run rolls all five Moons tiles - it's the bottleneck for every good plan."],
              ['One person on solo Royal Titans', 'Until both crowns drop (~4-6 hrs).'],
              ['Hueycoatl as a group', 'Uniques roll per player. With 5 or fewer, deal 25+ to the body and 75+ to head/tail to qualify.'],
              ['Mad Angel for Hallowfell', '~3 hrs. The Ardeaglais tp usually comes along the way.'],
              ['Duo General Graardor', 'Boots + hilt - the long side grind.'],
              ['Final days', "If 3 lines are out of reach, grab cheap tiles for the tiebreaker: CG seeds, Ardeaglais tp, KBD heads, Venator shard."],
            ].map(([h, d], i) => (
              <li key={i} className="flex gap-3">
                <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-xs font-bold text-amber-300">{i + 1}</span>
                <div className="text-sm"><div className="font-semibold text-zinc-100">{h}</div><div className="text-zinc-400">{d}</div></div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <footer className="mt-10 text-center text-xs text-zinc-600">Team Assassino · not affiliated with Jagex · rates from the OSRS Wiki</footer>
    </div>
  )
}
