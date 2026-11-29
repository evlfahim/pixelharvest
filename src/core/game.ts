import {
  CROP_BASE_VALUE, CROP_STAGE_TIMES, GRID_COLS, GRID_ROWS, MAX_HEALTH,
  PEST_STATS, SEED_COST, TILE_COUNT, WAVE_INTERVAL, WAVE_MIN_INTERVAL,
  WAVE_SPAWN_INTERVAL, WAVE_MAX_PESTS, WAVE_HP_SCALE_EVERY, WAVE_DAMAGE_SCALE_EVERY,
  SENTRY_UPGRADE_BASE_COST, SENTRY_UPGRADE_COST_SCALE, SENTRY_DAMAGE_PER_LEVEL,
  SENTRY_FIRE_RATE_PER_LEVEL, SENTRY_RANGE_PER_LEVEL,
  HEALTH_REGEN_RATE, HEALTH_LOW_THRESHOLD, PEST_OVERRUN_DECAY, HEALTH_ZERO_RECOVERY,
  PRESTIGE_BASE_REQUIREMENT, PRESTIGE_REQUIREMENT_SCALE, PRESTIGE_YIELD_BONUS, REPEL_COST,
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
    waveState: { active: false, spawnQueue: 0, spawnTimer: 0, totalSpawned: 0, totalKilled: 0 },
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

export function wavePestCount(wave: number): number {
  return Math.min(1 + Math.floor(wave / 2), WAVE_MAX_PESTS)
}

export function waveInterval(wave: number): number {
  return Math.max(WAVE_MIN_INTERVAL, WAVE_INTERVAL - wave)
}

function pickPestType(wave: number, rng: () => number): PestType {
  const r = rng()
  if (wave >= 4 && r < 0.25) return 'locust'
  if (wave >= 2 && r < 0.5) return 'slug'
  return 'aphid'
}

function pestHp(type: PestType, wave: number): number {
  return PEST_STATS[type].hp + Math.floor(wave / WAVE_HP_SCALE_EVERY)
}

export function pestDamage(type: PestType, wave: number): number {
  return PEST_STATS[type].damage + Math.floor(wave / WAVE_DAMAGE_SCALE_EVERY)
}

// Tile targeting: prefer tiles with crops, then nearest to sentry, then random free tile
function pickTargetTile(state: GameState, rng: () => number): Tile | null {
  const free = state.tiles.filter(t => !t.pest)
  if (free.length === 0) return null
  const withCrop = free.filter(t => t.crop)
  const pool = withCrop.length > 0 ? withCrop : free
  const sorted = [...pool].sort((a, b) => dist(SENTRY_TILE, a.index) - dist(SENTRY_TILE, b.index))
  const near = sorted.slice(0, Math.min(3, sorted.length))
  return near[Math.floor(rng() * near.length)]
}

function spawnPest(state: GameState, rng: () => number): void {
  const tile = pickTargetTile(state, rng)
  if (!tile) return
  const type = pickPestType(state.wave, rng)
  const hp = pestHp(type, state.wave)
  const pest: Pest = {
    id: state.nextPestId++,
    type,
    hp,
    maxHp: hp,
    tileIndex: tile.index,
    attackTimer: PEST_STATS[type].attackInterval,
  }
  tile.pest = pest
  state.waveState.totalSpawned++
  state.events.push({ type: 'pest_spawned', pestId: pest.id, pestType: type, tileIndex: tile.index })
}

function startWave(state: GameState, rng: () => number): void {
  state.wave++
  state.waveState = {
    active: true,
    spawnQueue: wavePestCount(state.wave),
    spawnTimer: 0,
    totalSpawned: 0,
    totalKilled: 0,
  }
  state.events.push({ type: 'wave_started', wave: state.wave })
  // spawn first pest immediately
  spawnPest(state, rng)
  state.waveState.spawnQueue--
}

function updateWave(state: GameState, dt: number, rng: () => number): void {
  if (state.waveState.active) {
    if (state.waveState.spawnQueue > 0) {
      state.waveState.spawnTimer -= dt
      if (state.waveState.spawnTimer <= 0) {
        spawnPest(state, rng)
        state.waveState.spawnQueue--
        state.waveState.spawnTimer = WAVE_SPAWN_INTERVAL
      }
    } else {
      const alive = state.tiles.some(t => t.pest)
      if (!alive) {
        state.waveState.active = false
        state.waveTimer = waveInterval(state.wave)
        state.events.push({ type: 'wave_cleared', wave: state.wave })
      }
    }
  } else {
    state.waveTimer -= dt
    if (state.waveTimer <= 0) startWave(state, rng)
  }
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
    waveState: { ...prev.waveState },
    events: [...prev.events],
  }
  state.time += dt

  updateWave(state, dt, rng)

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
      state.health = Math.max(0, state.health - pestDamage(pest.type, state.wave) * 0.5)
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
        state.waveState.totalKilled++
        state.events.push({ type: 'pest_killed', pestId: pest.id, tileIndex: best.tile.index })
        best.tile.pest = null
      }
    } else {
      sentry.cooldown = 0.1
    }
  }

  // health decay from pest overrun
  const pestCount = state.tiles.filter(t => t.pest).length
  const wasLow = state.health <= HEALTH_LOW_THRESHOLD
  if (pestCount > 0) state.health = Math.max(0, state.health - pestCount * PEST_OVERRUN_DECAY * dt)
  else state.health = Math.min(state.maxHealth, state.health + HEALTH_REGEN_RATE * dt)

  // health low warning event (edge-triggered)
  if (!wasLow && state.health <= HEALTH_LOW_THRESHOLD && state.health > 0) {
    state.events.push({ type: 'health_low', health: state.health })
  }

  // health zero: lose all crops, recover to 50%
  if (state.health <= 0) {
    let cropsLost = 0
    for (const tile of state.tiles) {
      if (tile.crop) {
        tile.crop = null
        cropsLost++
        state.events.push({ type: 'crop_lost', tileIndex: tile.index })
      }
    }
    state.health = state.maxHealth * HEALTH_ZERO_RECOVERY
    state.events.push({ type: 'farm_overrun', cropsLost })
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

export { SEED_COST, CROP_BASE_VALUE, SENTRY_UPGRADE_BASE_COST, REPEL_COST }

export function sentryUpgradeCost(level: number): number {
  return Math.round(SENTRY_UPGRADE_BASE_COST * Math.pow(SENTRY_UPGRADE_COST_SCALE, level - 1))
}

export function upgradeSentry(prev: GameState): GameState {
  const state: GameState = { ...prev, sentry: { ...prev.sentry }, events: [...prev.events] }
  const cost = sentryUpgradeCost(state.sentry.level)
  if (state.coins < cost) return state
  state.coins -= cost
  const s = state.sentry
  s.level += 1
  s.damage += SENTRY_DAMAGE_PER_LEVEL
  s.fireRate += SENTRY_FIRE_RATE_PER_LEVEL
  s.range += SENTRY_RANGE_PER_LEVEL
  state.events.push({ type: 'sentry_upgraded', level: s.level })
  return state
}

export function prestigeRequirement(prestige: number): number {
  return Math.round(PRESTIGE_BASE_REQUIREMENT * Math.pow(PRESTIGE_REQUIREMENT_SCALE, prestige))
}

export function canPrestige(state: GameState): boolean {
  return state.totalEarned >= prestigeRequirement(state.prestige)
}

export function prestige(prev: GameState): GameState {
  if (!canPrestige(prev)) return prev
  const prestigeCount = prev.prestige + 1
  const multiplier = 1 + PRESTIGE_YIELD_BONUS * prestigeCount
  const fresh = createGame()
  const state: GameState = {
    ...fresh,
    prestige: prestigeCount,
    prestigeMultiplier: multiplier,
    events: [...prev.events, { type: 'prestiged', prestige: prestigeCount, multiplier }],
  }
  return state
}

export function repelPest(prev: GameState, tileIndex: number): GameState {
  const state: GameState = { ...prev, tiles: prev.tiles.map(t => ({ ...t, crop: t.crop ? { ...t.crop } : null, pest: t.pest ? { ...t.pest } : null })), events: [...prev.events] }
  const tile = state.tiles[tileIndex]
  if (!tile || !tile.pest) return state
  if (state.coins < REPEL_COST) return state
  state.coins -= REPEL_COST
  const pest = tile.pest
  state.waveState.totalKilled++
  state.events.push({ type: 'pest_repelled', pestId: pest.id, tileIndex })
  tile.pest = null
  return state
}
