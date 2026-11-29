import {
  CROP_BASE_VALUE, CROP_STAGE_TIMES, GRID_COLS, GRID_ROWS, MAX_HEALTH,
  PEST_STATS, SEED_COST, TILE_COUNT, WAVE_INTERVAL,
  type CropStage, type GameState, type Pest, type PestType, type Tile,
} from './types'

export const SENTRY_TILE = Math.floor(GRID_ROWS / 2) * GRID_COLS + Math.floor(GRID_COLS / 2)

export function createGame(): GameState {
  const tiles: Tile[] = Array.from({ length: TILE_COUNT }, (_, i) => ({ index: i, crop: null, pest: null }))
  return {
    time: 0,
    coins: 10,
    totalEarned: 0,
    health: MAX_HEALTH,
    maxHealth: MAX_HEALTH,
    wave: 0,
    waveTimer: WAVE_INTERVAL,
    tiles,
    sentry: { level: 1, damage: 2, fireRate: 1, range: 4, cooldown: 0 },
    prestige: 0,
    prestigeMultiplier: 1,
    nextPestId: 1,
    events: [],
  }
}

function tilePos(index: number): { x: number; y: number } {
  return { x: index % GRID_COLS, y: Math.floor(index / GRID_COLS) }
}

function dist(a: number, b: number): number {
  const pa = tilePos(a), pb = tilePos(b)
  return Math.hypot(pa.x - pb.x, pa.y - pb.y)
}

function pickPestType(wave: number, rng: () => number): PestType {
  const r = rng()
  if (wave >= 4 && r < 0.25) return 'locust'
  if (wave >= 2 && r < 0.5) return 'slug'
  return 'aphid'
}

function spawnPest(state: GameState, rng: () => number): void {
  const empty = state.tiles.filter(t => !t.pest)
  if (empty.length === 0) return
  const tile = empty[Math.floor(rng() * empty.length)]
  const type = pickPestType(state.wave, rng)
  const stats = PEST_STATS[type]
  const pest: Pest = {
    id: state.nextPestId++,
    type,
    hp: stats.hp + Math.floor(state.wave / 3),
    maxHp: stats.hp + Math.floor(state.wave / 3),
    tileIndex: tile.index,
    attackTimer: stats.attackInterval,
  }
  tile.pest = pest
  state.events.push({ type: 'pest_spawned', pestId: pest.id, pestType: type, tileIndex: tile.index })
}

function startWave(state: GameState, rng: () => number): void {
  state.wave++
  state.events.push({ type: 'wave_started', wave: state.wave })
  const count = Math.min(1 + Math.floor(state.wave / 2), 6)
  for (let i = 0; i < count; i++) spawnPest(state, rng)
  state.waveTimer = Math.max(10, WAVE_INTERVAL - state.wave)
}

function growCrop(crop: { stage: CropStage; growth: number }, dt: number): boolean {
  if (crop.stage === 'harvestable') return false
  const stageTime = CROP_STAGE_TIMES[crop.stage]
  crop.growth += dt / stageTime
  if (crop.growth >= 1) {
    crop.growth = 0
    const order: CropStage[] = ['seed', 'sprout', 'mature', 'harvestable']
    const next = order[order.indexOf(crop.stage) + 1]
    crop.stage = next
    return next === 'harvestable'
  }
  return false
}

export function tick(prev: GameState, dt: number, rng: () => number = Math.random): GameState {
  const state: GameState = {
    ...prev,
    tiles: prev.tiles.map(t => ({ ...t, crop: t.crop ? { ...t.crop } : null, pest: t.pest ? { ...t.pest } : null })),
    sentry: { ...prev.sentry },
    events: [...prev.events],
  }
  state.time += dt

  // wave timer
  state.waveTimer -= dt
  if (state.waveTimer <= 0) startWave(state, rng)

  // crop growth
  for (const tile of state.tiles) {
    if (!tile.crop) continue
    const matured = growCrop(tile.crop, dt)
    if (matured) state.events.push({ type: 'crop_matured', tileIndex: tile.index })
  }

  // pest attacks
  for (const tile of state.tiles) {
    const pest = tile.pest
    if (!pest) continue
    pest.attackTimer -= dt
    if (pest.attackTimer <= 0) {
      const stats = PEST_STATS[pest.type]
      pest.attackTimer = stats.attackInterval
      state.health = Math.max(0, state.health - stats.damage * 0.5)
      state.events.push({ type: 'pest_attack', pestId: pest.id, tileIndex: tile.index })
      if (tile.crop) {
        tile.crop.growth -= 0.34
        if (tile.crop.growth < 0) {
          tile.crop = null
          state.events.push({ type: 'crop_lost', tileIndex: tile.index })
        }
      }
    }
  }

  // sentry fire
  const sentry = state.sentry
  sentry.cooldown -= dt
  if (sentry.cooldown <= 0) {
    let best: { tile: Tile; dist: number } | null = null
    for (const tile of state.tiles) {
      if (!tile.pest) continue
      const d = dist(SENTRY_TILE, tile.index)
      if (d <= sentry.range && (!best || d < best.dist)) best = { tile, dist: d }
    }
    if (best) {
      sentry.cooldown = 1 / sentry.fireRate
      const pest = best.tile.pest!
      pest.hp -= sentry.damage
      state.events.push({ type: 'sentry_fired', pestId: pest.id })
      if (pest.hp <= 0) {
        const stats = PEST_STATS[pest.type]
        const reward = Math.round(stats.coinReward * state.prestigeMultiplier)
        state.coins += reward
        state.totalEarned += reward
        state.events.push({ type: 'pest_killed', pestId: pest.id, tileIndex: best.tile.index })
        best.tile.pest = null
      }
    } else {
      sentry.cooldown = 0.1
    }
  }

  // health decay from pest overrun
  const pestCount = state.tiles.filter(t => t.pest).length
  if (pestCount > 0) state.health = Math.max(0, state.health - pestCount * 0.4 * dt)

  // health zero: lose all crops, recover to 50%
  if (state.health <= 0) {
    for (const tile of state.tiles) {
      if (tile.crop) {
        tile.crop = null
        state.events.push({ type: 'crop_lost', tileIndex: tile.index })
      }
    }
    state.health = state.maxHealth * 0.5
  }

  return state
}

export function plant(prev: GameState, tileIndex: number): GameState {
  const state: GameState = { ...prev, tiles: prev.tiles.map(t => ({ ...t, crop: t.crop ? { ...t.crop } : null, pest: t.pest ? { ...t.pest } : null })), events: [...prev.events] }
  const tile = state.tiles[tileIndex]
  if (!tile || tile.crop || tile.pest) return state
  if (state.coins < SEED_COST) return state
  state.coins -= SEED_COST
  tile.crop = { stage: 'seed', growth: 0 }
  state.events.push({ type: 'planted', tileIndex })
  return state
}

export function harvest(prev: GameState, tileIndex: number): GameState {
  const state: GameState = { ...prev, tiles: prev.tiles.map(t => ({ ...t, crop: t.crop ? { ...t.crop } : null, pest: t.pest ? { ...t.pest } : null })), events: [...prev.events] }
  const tile = state.tiles[tileIndex]
  if (!tile || !tile.crop || tile.crop.stage !== 'harvestable') return state
  const value = Math.round(CROP_BASE_VALUE * state.prestigeMultiplier)
  state.coins += value
  state.totalEarned += value
  tile.crop = null
  state.events.push({ type: 'harvested', tileIndex, coins: value })
  return state
}

export function drainEvents(state: GameState): GameState {
  return { ...state, events: [] }
}

export { SEED_COST, CROP_BASE_VALUE }
