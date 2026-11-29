import { describe, it, expect } from 'vitest'
import { createGame, tick, plant, harvest, drainEvents, SENTRY_TILE } from './game'
import { SEED_COST, CROP_BASE_VALUE, TILE_COUNT } from './types'

const noop = () => 0.5

describe('createGame', () => {
  it('creates a fresh farm with empty tiles', () => {
    const g = createGame()
    expect(g.tiles).toHaveLength(TILE_COUNT)
    expect(g.tiles.every(t => !t.crop && !t.pest)).toBe(true)
    expect(g.health).toBe(100)
    expect(g.wave).toBe(0)
  })
})

describe('plant/harvest', () => {
  it('plants a seed and deducts coins', () => {
    const g = createGame()
    const before = g.coins
    const next = plant(g, 0)
    expect(next.coins).toBe(before - SEED_COST)
    expect(next.tiles[0].crop?.stage).toBe('seed')
  })

  it('refuses to plant on occupied tile', () => {
    let g = createGame()
    g = plant(g, 0)
    const next = plant(g, 0)
    expect(next.coins).toBe(g.coins)
  })

  it('harvests a mature crop for coins', () => {
    let g = createGame()
    g = plant(g, 0)
    g.tiles[0].crop = { stage: 'harvestable', growth: 0 }
    const before = g.coins
    const next = harvest(g, 0)
    expect(next.coins).toBe(before + CROP_BASE_VALUE)
    expect(next.tiles[0].crop).toBeNull()
  })
})

describe('tick', () => {
  it('advances time and grows crops', () => {
    let g = createGame()
    g = plant(g, 0)
    const next = tick(g, 2, noop)
    expect(next.time).toBeCloseTo(2)
    expect(next.tiles[0].crop!.growth).toBeGreaterThan(0)
  })

  it('matures a crop through stages', () => {
    let g = createGame()
    g = plant(g, 0)
    g.tiles[0].crop = { stage: 'mature', growth: 0.9 }
    const next = tick(g, 1, noop)
    expect(next.tiles[0].crop!.stage).toBe('harvestable')
  })

  it('starts a wave after the wave timer expires', () => {
    let g = createGame()
    g.waveTimer = 0.5
    const next = tick(g, 1, noop)
    expect(next.wave).toBe(1)
    expect(next.events.some(e => e.type === 'wave_started')).toBe(true)
  })

  it('sentry fires at a pest in range', () => {
    let g = createGame()
    g.tiles[SENTRY_TILE].pest = { id: 99, type: 'aphid', hp: 5, maxHp: 5, tileIndex: SENTRY_TILE, attackTimer: 3 }
    g.sentry.cooldown = 0
    const next = tick(g, 0.1, noop)
    expect(next.tiles[SENTRY_TILE].pest!.hp).toBeLessThan(5)
  })

  it('killing a pest awards coins', () => {
    let g = createGame()
    g.tiles[SENTRY_TILE].pest = { id: 99, type: 'aphid', hp: 1, maxHp: 1, tileIndex: SENTRY_TILE, attackTimer: 3 }
    g.sentry.cooldown = 0
    const before = g.coins
    const next = tick(g, 0.1, noop)
    expect(next.tiles[SENTRY_TILE].pest).toBeNull()
    expect(next.coins).toBeGreaterThan(before)
  })

  it('pest attack damages health and can lose a crop', () => {
    let g = createGame()
    g.tiles[0].crop = { stage: 'seed', growth: 0.1 }
    g.tiles[0].pest = { id: 1, type: 'slug', hp: 5, maxHp: 5, tileIndex: 0, attackTimer: 0.01 }
    const next = tick(g, 0.1, noop)
    expect(next.health).toBeLessThan(100)
  })

  it('health zero clears crops and resets health to 50%', () => {
    let g = createGame()
    g.health = 0.1
    g.tiles[0].crop = { stage: 'mature', growth: 0.5 }
    g.tiles[0].pest = { id: 1, type: 'aphid', hp: 5, maxHp: 5, tileIndex: 0, attackTimer: 100 }
    const next = tick(g, 0.5, noop)
    expect(next.tiles[0].crop).toBeNull()
    expect(next.health).toBe(50)
  })

  it('drainEvents clears the event log', () => {
    let g = createGame()
    g = plant(g, 0)
    const next = drainEvents(g)
    expect(next.events).toHaveLength(0)
  })
})
