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

export interface GameState {
  time: number // seconds elapsed
  coins: number
  totalEarned: number
  health: number // 0..100
  maxHealth: number
  wave: number
  waveTimer: number // seconds until next wave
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
  | { type: 'crop_lost'; tileIndex: number }
  | { type: 'wave_started'; wave: number }
  | { type: 'harvested'; tileIndex: number; coins: number }
  | { type: 'planted'; tileIndex: number }
  | { type: 'sentry_fired'; pestId: number }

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
