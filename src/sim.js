import { TILES, LINES, MOON_POOLS, MOON_ROLL, LINES_TO_WIN } from './data.js'

const N = 800 // simulated attempts per boss/sub-goal
const cache = new Map()

const geom = p => Math.max(1, Math.ceil(Math.log(1 - Math.random()) / Math.log(1 - p)))

// Returns N samples of "hours until every needed tile from this boss has dropped".
function simBoss(boss, neededIdx, kph) {
  const key = `${boss}|${kph}|${neededIdx.join(',')}`
  if (cache.has(key)) return cache.get(key)
  const out = new Float64Array(N)
  if (boss === 'moons') {
    const needIds = neededIdx.map(i => TILES[i].id)
    for (let s = 0; s < N; s++) {
      const need = new Set(needIds)
      let runs = 0
      while (need.size && runs < 1e6) {
        runs++
        for (const pool of Object.values(MOON_POOLS)) {
          if (Math.random() < MOON_ROLL) need.delete(pool[(Math.random() * pool.length) | 0])
        }
      }
      out[s] = runs / kph
    }
  } else {
    // independent rolls -> kills needed = max of each item's geometric wait
    for (let s = 0; s < N; s++) {
      let k = 0
      for (const i of neededIdx) k = Math.max(k, geom(TILES[i].rate))
      out[s] = k / kph
    }
  }
  cache.set(key, out)
  return out
}

function costOf(tileIdxSet, obtained, kph, people) {
  const byBoss = {}
  for (const i of tileIdxSet) {
    if (obtained.has(TILES[i].id)) continue
    ;(byBoss[TILES[i].boss] ||= []).push(i)
  }
  const sum = new Float64Array(N)
  const perBoss = {}
  for (const [boss, idx] of Object.entries(byBoss)) {
    idx.sort((a, b) => a - b)
    const s = simBoss(boss, idx, kph[boss])
    const ppl = people[boss] || 1
    let m = 0
    for (let j = 0; j < N; j++) { sum[j] += s[j] * ppl; m += s[j] }
    perBoss[boss] = { hours: m / N, people: ppl, teamHours: (m / N) * ppl, tiles: idx.length }
  }
  const sorted = Array.from(sum).sort((a, b) => a - b)
  const mean = sorted.reduce((a, b) => a + b, 0) / N
  return { mean, p80: sorted[Math.floor(N * 0.8)], perBoss }
}

export function analyze(obtained, kph, people) {
  const lines = LINES.map(l => {
    const done = l.idx.filter(i => obtained.has(TILES[i].id)).length
    return { ...l, done, complete: done === 5, ...costOf(l.idx, obtained, kph, people) }
  })
  const sets = []
  for (let a = 0; a < LINES.length; a++)
    for (let b = a + 1; b < LINES.length; b++)
      for (let c = b + 1; c < LINES.length; c++) {
        const tiles = new Set([...LINES[a].idx, ...LINES[b].idx, ...LINES[c].idx])
        const remaining = [...tiles].filter(i => !obtained.has(TILES[i].id)).length
        sets.push({ lines: [a, b, c], tiles, remaining, ...costOf(tiles, obtained, kph, people) })
      }
  sets.sort((x, y) => x.mean - y.mean)
  const completeLines = lines.filter(l => l.complete).length
  return { lines, sets, completeLines, won: completeLines >= LINES_TO_WIN }
}

export const clearSimCache = () => cache.clear()
