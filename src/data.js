// ---- Edit this file to change the board, bosses, or default kill speeds ----

// Event window (UTC). Rules: starts Dec 1 00:00 UTC, ends when the 14th arrives at 00:00 UTC.
export const EVENT_START = Date.UTC(2026, 11, 1, 0, 0, 0)
export const EVENT_END = Date.UTC(2026, 11, 14, 0, 0, 0)
export const LINES_TO_WIN = 3

export const BOSSES = {
  moons:  { name: 'Moons of Peril',     kph: 7, people: 1,  unit: 'full runs/hr', color: '#e2b9b3', note: 'Solo. Every full run rolls all 3 Moons.' },
  huey:   { name: 'Hueycoatl',          kph: 8, people: 1,  unit: 'kills/hr',     color: '#bfdcb2', note: 'Uniques roll per player, scaled by contribution.' },
  titans: { name: 'Royal Titans',       kph: 20, people: 1, unit: 'kills/hr',     color: '#efc39b', note: 'Solo = 1/75 per crown. Duo halves it.' },
  mad:    { name: 'Mad Angel',          kph: 40, people: 1, unit: 'kills/hr',     color: '#f1dc95', note: 'Official Jagex rates.' },
  bandos: { name: 'General Graardor',   kph: 30, people: 2, unit: 'kills/hr',     color: '#d9c8ac', note: 'One drop per kill, so duoing buys speed, not extra rolls. 1/381 per armour piece, hilt 1/508.' },
  cg:     { name: 'Corrupted Gauntlet', kph: 5, people: 1,  unit: 'runs/hr',      color: '#bcdbe3', note: 'Corrupted rates (regular Gauntlet is much worse).' },
  muspah: { name: 'Phantom Muspah',     kph: 15, people: 1, unit: 'kills/hr',     color: '#cfc3e6', note: '' },
  kbd:    { name: 'King Black Dragon',  kph: 40, people: 1, unit: 'kills/hr',     color: '#c9c4ba', note: '' },
}

// Moons of Peril: each Moon defeated = 1/56 chance at one of that Moon's 4 pieces.
export const MOON_POOLS = {
  eclipse: ['ecl_helm', 'ecl_chest', 'ecl_tassets', 'eclipse_atlatl'],
  blood:   ['bm_tassets', 'bm_chest', 'bm_helm', 'dual_macuahuitl'],
}
export const MOON_ROLL = 1 / 56

// Board in reading order: row 1 left->right, then row 2, ...
// rate = chance per kill/run. pool = Moons table (rate handled by MOON_POOLS).
export const TILES = [
  { id: 'venator',      name: 'Venator shard',            boss: 'muspah', rate: 1 / 100,  label: '1/100' },
  { id: 'hallowfell',   name: 'Hallowfell',               boss: 'mad',    rate: 1 / 127,  label: '1/127' },
  { id: 'ardeaglais',   name: 'Ardeaglais teleport',      boss: 'mad',    rate: 1 / 25,   label: '1/25' },
  { id: 'youngllef',    name: 'Youngllef',                boss: 'cg',     rate: 1 / 800,  label: '1/800' },
  { id: 'cws',          name: 'Crystal weapon seed',      boss: 'cg',     rate: 1 / 50,   label: '1/50' },

  { id: 'bm_tassets',   name: 'Bloodmoon tassets',        boss: 'moons',  pool: 'blood',   label: '1/224' },
  { id: 'ecl_helm',     name: 'Eclipse moon helm',        boss: 'moons',  pool: 'eclipse', label: '1/224' },
  { id: 'tome',         name: 'Tome of earth',            boss: 'huey',   rate: 1 / 90,   label: '1/90' },
  { id: 'bandos_boots', name: 'Bandos boots',             boss: 'bandos', rate: 1 / 381,  label: '1/381' },
  { id: 'fire_crown',   name: 'Fire element staff crown', boss: 'titans', rate: 1 / 75,   label: '1/75' },

  { id: 'jar',          name: 'Jar of Light',             boss: 'mad',    rate: 1 / 1000, label: '1/1,000' },
  { id: 'ecl_chest',    name: 'Eclipse moon chest',       boss: 'moons',  pool: 'eclipse', label: '1/224' },
  { id: 'bm_chest',     name: 'Bloodmoon chestplate',     boss: 'moons',  pool: 'blood',   label: '1/224' },
  { id: 'dhw',          name: 'Dragon hunter wand',       boss: 'huey',   rate: 1 / 105,  label: '1/105' },
  { id: 'ice_crown',    name: 'Ice element staff crown',  boss: 'titans', rate: 1 / 75,   label: '1/75' },

  { id: 'bandos_chest', name: 'Bandos chestplate',        boss: 'bandos', rate: 1 / 381,  label: '1/381' },
  { id: 'ecl_tassets',  name: 'Eclipse tassets',          boss: 'moons',  pool: 'eclipse', label: '1/224' },
  { id: 'hilt',         name: 'Bandos hilt',              boss: 'bandos', rate: 1 / 508,  label: '1/508' },
  { id: 'bandos_tass',  name: 'Bandos tassets',           boss: 'bandos', rate: 1 / 381,  label: '1/381' },
  { id: 'huberte',      name: 'Huberte (pet)',            boss: 'huey',   rate: 1 / 400,  label: '1/400' },

  { id: 'enhanced',     name: 'Enhanced weapon seed',     boss: 'cg',     rate: 1 / 400,  label: '1/400' },
  { id: 'hide',         name: 'Hueycoatl hide',           boss: 'huey',   rate: 11 / 315, label: '~1/29' },
  { id: 'kbd_heads',    name: 'KBD heads',                boss: 'kbd',    rate: 1 / 128,  label: '1/128' },
  { id: 'armour_seed',  name: 'Crystal armour seed',      boss: 'cg',     rate: 1 / 50,   label: '1/50' },
  { id: 'muphin',       name: 'Muphin (pet)',             boss: 'muspah', rate: 1 / 2500, label: '1/2,500' },
]

// Effective per-run rate for Moons pieces (1/56 * 1/4)
TILES.forEach(t => { if (t.pool) t.rate = MOON_ROLL / 4 })

export const LINES = (() => {
  const l = []
  for (let r = 0; r < 5; r++) l.push({ name: `Row ${r + 1}`, idx: [0, 1, 2, 3, 4].map(c => r * 5 + c) })
  for (let c = 0; c < 5; c++) l.push({ name: `Col ${c + 1}`, idx: [0, 1, 2, 3, 4].map(r => r * 5 + c) })
  l.push({ name: 'Diag ↘', idx: [0, 6, 12, 18, 24] })
  l.push({ name: 'Diag ↙', idx: [4, 8, 12, 16, 20] })
  return l
})()
