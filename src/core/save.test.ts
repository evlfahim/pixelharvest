import { describe, it, expect } from 'vitest'
import { createGame, plant } from './game'
import { serialize, toJSON, fromJSON, saveToStorage, loadFromStorage, clearStorage, SAVE_KEY, SAVE_VERSION } from './save'
import { TILE_COUNT } from './types'

function memStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
    _map: map,
  }
}

describe('serialize/fromJSON', () => {
  it('round-trips a game state', () => {
    let g = createGame()
    g = plant(g, 0)
    const json = toJSON(g, 12345)
    const back = fromJSON(json)
    expect(back.coins).toBe(g.coins)
    expect(back.tiles[0].crop?.stage).toBe('seed')
    expect(back.time).toBe(g.time)
  })

  it('includes version and savedAt', () => {
    const data = serialize(createGame(), 999)
    expect(data.version).toBe(SAVE_VERSION)
    expect(data.savedAt).toBe(999)
  })

  it('rejects invalid JSON', () => {
    expect(() => fromJSON('not json')).toThrow()
    expect(() => fromJSON('{"version":99,"state":{}}')).toThrow()
    expect(() => fromJSON('{"version":1,"state":{"tiles":[]}}')).toThrow()
  })

  it('clamps out-of-range health on load', () => {
    const g = createGame()
    g.health = 250
    const back = fromJSON(toJSON(g))
    expect(back.health).toBeLessThanOrEqual(back.maxHealth)
  })
})

describe('storage helpers', () => {
  it('saves and loads via injected storage', () => {
    const s = memStorage()
    let g = createGame()
    g = plant(g, 1)
    saveToStorage(g, s)
    const loaded = loadFromStorage(s)
    expect(loaded).not.toBeNull()
    expect(loaded!.tiles[1].crop?.stage).toBe('seed')
    expect(loaded!.tiles).toHaveLength(TILE_COUNT)
  })

  it('returns null when no save exists', () => {
    expect(loadFromStorage(memStorage())).toBeNull()
  })

  it('returns null on corrupted save', () => {
    const s = memStorage()
    s.setItem(SAVE_KEY, '{"version":1,"state":{"tiles":"nope"}}')
    expect(loadFromStorage(s)).toBeNull()
  })

  it('clearStorage removes the save', () => {
    const s = memStorage()
    saveToStorage(createGame(), s)
    clearStorage(s)
    expect(loadFromStorage(s)).toBeNull()
  })
})
