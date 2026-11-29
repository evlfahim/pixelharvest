import { TILE_COUNT, MAX_HEALTH, type GameState } from './types'
import { createGame } from './game'

export const SAVE_VERSION = 1
export const SAVE_KEY = 'pixelharvest-save'

export interface SaveData {
  version: number
  savedAt: number // ms epoch
  state: GameState
}

// Pure serialization — no DOM.
export function serialize(state: GameState, savedAt: number = Date.now()): SaveData {
  return { version: SAVE_VERSION, savedAt, state: JSON.parse(JSON.stringify(state)) }
}

export function toJSON(state: GameState, savedAt?: number): string {
  return JSON.stringify(serialize(state, savedAt))
}

export function fromJSON(json: string): GameState {
  const data = JSON.parse(json) as SaveData
  return validateSave(data)
}

function validateSave(data: unknown): GameState {
  if (!data || typeof data !== 'object') throw new Error('Invalid save: not an object')
  const d = data as Partial<SaveData>
  if (typeof d.version !== 'number' || d.version > SAVE_VERSION) throw new Error('Invalid save: unsupported version')
  const s = d.state as GameState | undefined
  if (!s || typeof s !== 'object') throw new Error('Invalid save: missing state')
  if (!Array.isArray(s.tiles) || s.tiles.length !== TILE_COUNT) throw new Error('Invalid save: bad tiles')
  if (typeof s.coins !== 'number' || typeof s.time !== 'number') throw new Error('Invalid save: bad economy fields')
  if (typeof s.health !== 'number' || typeof s.maxHealth !== 'number') throw new Error('Invalid save: bad health fields')
  if (!s.sentry || typeof s.sentry.level !== 'number') throw new Error('Invalid save: bad sentry')
  if (!s.waveState || typeof s.waveState.active !== 'boolean') throw new Error('Invalid save: bad wave state')
  // sanitize: clamp health, ensure events array
  const fresh = createGame()
  const state: GameState = {
    ...fresh,
    ...s,
    health: Math.min(Math.max(s.health, 0), s.maxHealth),
    events: Array.isArray(s.events) ? s.events : [],
  }
  return state
}

// LocalStorage wrapper (injectable storage for tests / non-browser hosts)
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function saveToStorage(state: GameState, storage: KeyValueStorage, key: string = SAVE_KEY): void {
  storage.setItem(key, toJSON(state))
}

export function loadFromStorage(storage: KeyValueStorage, key: string = SAVE_KEY): GameState | null {
  const raw = storage.getItem(key)
  if (!raw) return null
  try {
    return fromJSON(raw)
  } catch {
    return null
  }
}

export function loadSave(storage: KeyValueStorage, key: string = SAVE_KEY): SaveData | null {
  const raw = storage.getItem(key)
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as SaveData
    return { version: data.version, savedAt: typeof data.savedAt === 'number' ? data.savedAt : 0, state: validateSave(data) }
  } catch {
    return null
  }
}

export function clearStorage(storage: KeyValueStorage, key: string = SAVE_KEY): void {
  storage.removeItem(key)
}

export { MAX_HEALTH }
