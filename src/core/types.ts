export const GRID_COLS = 8
export const GRID_ROWS = 6
export const TILE_COUNT = GRID_COLS * GRID_ROWS

export type CropStage = 'seed' | 'sprout' | 'mature' | 'harvestable'
export type PestType = 'aphid' | 'slug' | 'locust'

export interface Crop {
  stage: CropStage
  growth: number // 0..1 within current stage
}

export interface Pest {
  id: number
  type: PestType
  hp: number
  maxHp: number
  tileIndex: number
  attackTimer: number
}

export interface Tile {
  index: number
  crop: Crop | null
  pest: Pest | null
}

export interface Sentry {
  level: number
  damage: number
  fireRate: number // shots per second
  range: number // in tiles (euclidean)
  cooldown: number
}

export interface WaveState {
  active: boolean
  spawnQueue: number // pests left to spawn this wave
  spawnTimer: number // seconds until next spawn
  totalSpawned: number // pests spawned this wave
  totalKilled: number // pests killed this wave
}

export interface GameState {
  time: number // seconds elapsed
  coins: number
  totalEarned: number
  health: number // 0..100
  maxHealth: number
  wave: number
  waveTimer: number // seconds until next wave
  waveState: WaveState
  tiles: Tile[]
  sentry: Sentry
  prestige: number
  prestigeMultiplier: number // permanent yield multiplier
  nextPestId: number
  events: GameEvent[]
}

export type GameEvent =
  | { type: 'crop_matured'; tileIndex: number }
  | { type: 'pest_spawned'; pestId: number; pestType: PestType; tileIndex: number }
  | { type: 'pest_killed'; pestId: number; tileIndex: number }
  | { type: 'pest_attack'; pestId: number; tileIndex: number }
  | { type: 'pest_repelled'; pestId: number; tileIndex: number }
  | { type: 'crop_lost'; tileIndex: number }
  | { type: 'wave_started'; wave: number }
  | { type: 'wave_cleared'; wave: number }
  | { type: 'harvested'; tileIndex: number; coins: number }
  | { type: 'planted'; tileIndex: number }
  | { type: 'sentry_fired'; pestId: number }
  | { type: 'sentry_upgraded'; level: number }
  | { type: 'health_low'; health: number }
  | { type: 'farm_overrun'; cropsLost: number }
  | { type: 'prestiged'; prestige: number; multiplier: number }
  | { type: 'offline_progress'; elapsed: number }

export const CROP_STAGE_TIMES: Record<CropStage, number> = {
  seed: 4,
  sprout: 6,
  mature: 8,
  harvestable: Infinity,
}

export const PEST_STATS: Record<PestType, { hp: number; damage: number; attackInterval: number; coinReward: number }> = {
  aphid: { hp: 2, damage: 4, attackInterval: 3, coinReward: 2 },
  slug: { hp: 4, damage: 7, attackInterval: 4, coinReward: 4 },
  locust: { hp: 3, damage: 5, attackInterval: 2, coinReward: 6 },
}

export const CROP_BASE_VALUE = 5
export const SEED_COST = 3
export const WAVE_INTERVAL = 25
export const MAX_HEALTH = 100

// Wave escalation tuning
export const WAVE_MIN_INTERVAL = 10
export const WAVE_SPAWN_INTERVAL = 1.2 // seconds between pest spawns within a wave
export const WAVE_MAX_PESTS = 6
export const WAVE_HP_SCALE_EVERY = 3 // +1 hp per N waves
export const WAVE_DAMAGE_SCALE_EVERY = 4 // +1 damage per N waves

export const SENTRY_UPGRADE_BASE_COST = 25
export const SENTRY_UPGRADE_COST_SCALE = 1.6
export const SENTRY_DAMAGE_PER_LEVEL = 2
export const SENTRY_FIRE_RATE_PER_LEVEL = 0.25
export const SENTRY_RANGE_PER_LEVEL = 0.5

// Survival pressure tuning
export const HEALTH_REGEN_RATE = 1.5 // health per second when no pests
export const HEALTH_LOW_THRESHOLD = 30 // percent-ish absolute threshold
export const PEST_OVERRUN_DECAY = 0.4 // health per second per pest
export const HEALTH_ZERO_RECOVERY = 0.5 // health restored to this fraction on overrun

// Prestige tuning
export const PRESTIGE_BASE_REQUIREMENT = 100
export const PRESTIGE_REQUIREMENT_SCALE = 1.5
export const PRESTIGE_YIELD_BONUS = 0.1 // +10% yield per prestige

// Manual repel tuning
export const REPEL_COST = 2 // coins to repel a pest by tapping its tile
