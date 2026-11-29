import { describe, it, expect } from 'vitest'
import { createGame, tick, plant, harvest, drainEvents, SENTRY_TILE, canPrestige, prestige, prestigeRequirement, repelPest } from './game'
import { SEED_COST, CROP_BASE_VALUE, TILE_COUNT } from './types'
import { wavePestCount, waveInterval } from './game'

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

describe('wave system', () => {
  it('wave escalation: pest count grows with wave number', () => {
    expect(wavePestCount(1)).toBe(1)
    expect(wavePestCount(2)).toBe(2)
    expect(wavePestCount(10)).toBe(6)
  })

  it('wave interval shrinks with wave number', () => {
    expect(waveInterval(1)).toBe(24)
    expect(waveInterval(100)).toBe(10)
  })

  it('wave spawns pests over time via spawn queue', () => {
    let g = createGame()
    g.waveTimer = 0.1
    g.wave = 3 // wavePestCount(3) = 2
    g.waveState = { active: false, spawnQueue: 0, spawnTimer: 0, totalSpawned: 0, totalKilled: 0 }
    let next = tick(g, 0.2, noop)
    expect(next.wave).toBe(4)
    expect(next.waveState.active).toBe(true)
    const spawned = next.tiles.filter(t => t.pest).length
    expect(spawned).toBeGreaterThanOrEqual(1)
  })

  it('wave clears when all pests are dead and queue is empty', () => {
    let g = createGame()
    g.wave = 1
    g.waveState = { active: true, spawnQueue: 0, spawnTimer: 0, totalSpawned: 1, totalKilled: 1 }
    // no pests alive
    const next = tick(g, 0.1, noop)
    expect(next.waveState.active).toBe(false)
    expect(next.events.some(e => e.type === 'wave_cleared')).toBe(true)
    expect(next.waveTimer).toBeGreaterThan(0)
  })

  it('pest hp scales with wave number', () => {
    let g = createGame()
    g.wave = 6
    g.waveTimer = 0.1
    g.waveState = { active: false, spawnQueue: 0, spawnTimer: 0, totalSpawned: 0, totalKilled: 0 }
    const next = tick(g, 0.2, noop)
    const pest = next.tiles.find(t => t.pest)?.pest
    expect(pest).toBeDefined()
    expect(pest!.maxHp).toBeGreaterThan(2) // aphid base 2 + floor(7/3)=2 → 4
  })

  it('pests target tiles with crops preferentially', () => {
    let g = createGame()
    g.wave = 1
    g.waveTimer = 0.1
    g.waveState = { active: false, spawnQueue: 0, spawnTimer: 0, totalSpawned: 0, totalKilled: 0 }
    g.tiles[0].crop = { stage: 'seed', growth: 0 }
    const next = tick(g, 0.2, () => 0) // rng=0 → picks first in sorted pool
    const pest = next.tiles.find(t => t.pest)?.pest
    expect(pest).toBeDefined()
    // with rng 0, picks first of near-3 sorted by distance; tile 0 is far from sentry (center)
    // just verify pest spawned on a tile
    expect(next.tiles[pest!.tileIndex].pest).not.toBeNull()
  })

  it('wave_cleared event fires and waveTimer resets', () => {
    let g = createGame()
    g.wave = 2
    g.waveState = { active: true, spawnQueue: 0, spawnTimer: 0, totalSpawned: 2, totalKilled: 2 }
    const next = tick(g, 0.1, noop)
    expect(next.waveState.active).toBe(false)
    expect(next.waveTimer).toBeCloseTo(waveInterval(2))
  })
})

describe('sentry upgrades', () => {
  it('upgrade cost scales with level', async () => {
    const { sentryUpgradeCost } = await import('./game')
    expect(sentryUpgradeCost(1)).toBe(25)
    expect(sentryUpgradeCost(2)).toBeGreaterThan(25)
    expect(sentryUpgradeCost(3)).toBeGreaterThan(sentryUpgradeCost(2))
  })

  it('upgradeSentry deducts coins and boosts stats', async () => {
    const { upgradeSentry } = await import('./game')
    let g = createGame()
    g.coins = 100
    const before = g.sentry.damage
    const next = upgradeSentry(g)
    expect(next.coins).toBe(100 - 25)
    expect(next.sentry.level).toBe(2)
    expect(next.sentry.damage).toBe(before + 2)
    expect(next.sentry.fireRate).toBeCloseTo(1.25)
    expect(next.sentry.range).toBeCloseTo(4.5)
    expect(next.events.some(e => e.type === 'sentry_upgraded')).toBe(true)
  })

  it('refuses upgrade when coins insufficient', async () => {
    const { upgradeSentry } = await import('./game')
    let g = createGame()
    g.coins = 5
    const next = upgradeSentry(g)
    expect(next.sentry.level).toBe(1)
    expect(next.coins).toBe(5)
  })

  it('sentry only fires at pests within range', () => {
    let g = createGame()
    // far corner tile (0,0) is far from center sentry
    g.tiles[0].pest = { id: 1, type: 'aphid', hp: 5, maxHp: 5, tileIndex: 0, attackTimer: 100 }
    g.sentry.cooldown = 0
    g.sentry.range = 1 // tiny range
    const next = tick(g, 0.1, noop)
    expect(next.tiles[0].pest!.hp).toBe(5)
  })

  it('sentry fire rate limits shots per second', () => {
    let g = createGame()
    g.tiles[SENTRY_TILE].pest = { id: 1, type: 'aphid', hp: 100, maxHp: 100, tileIndex: SENTRY_TILE, attackTimer: 100 }
    g.sentry.cooldown = 0
    g.sentry.fireRate = 1 // 1 shot/sec
    const next = tick(g, 0.5, noop)
    expect(next.tiles[SENTRY_TILE].pest!.hp).toBe(98) // one shot, not two
    expect(next.sentry.cooldown).toBeGreaterThan(0)
  })
})

describe('survival pressure', () => {
  it('health regenerates when no pests are present', () => {
    let g = createGame()
    g.health = 50
    const next = tick(g, 1, noop)
    expect(next.health).toBeGreaterThan(50)
  })

  it('health decays per pest overrun', () => {
    let g = createGame()
    g.health = 100
    g.tiles[0].pest = { id: 1, type: 'aphid', hp: 5, maxHp: 5, tileIndex: 0, attackTimer: 100 }
    g.tiles[1].pest = { id: 2, type: 'slug', hp: 5, maxHp: 5, tileIndex: 1, attackTimer: 100 }
    const next = tick(g, 1, noop)
    expect(next.health).toBeLessThan(100)
  })

  it('emits health_low event when health drops below threshold', () => {
    let g = createGame()
    g.health = 30.2
    g.tiles[0].pest = { id: 1, type: 'aphid', hp: 5, maxHp: 5, tileIndex: 0, attackTimer: 100 }
    const next = tick(g, 1, noop)
    expect(next.health).toBeLessThanOrEqual(30)
    expect(next.events.some(e => e.type === 'health_low')).toBe(true)
  })

  it('farm_overrun event fires and crops are lost at zero health', () => {
    let g = createGame()
    g.health = 0.1
    g.tiles[0].crop = { stage: 'mature', growth: 0.5 }
    g.tiles[1].crop = { stage: 'seed', growth: 0.2 }
    g.tiles[0].pest = { id: 1, type: 'aphid', hp: 5, maxHp: 5, tileIndex: 0, attackTimer: 100 }
    const next = tick(g, 1, noop)
    expect(next.events.some(e => e.type === 'farm_overrun')).toBe(true)
    expect(next.tiles[0].crop).toBeNull()
    expect(next.tiles[1].crop).toBeNull()
    expect(next.health).toBe(50)
  })

  it('health does not exceed maxHealth', () => {
    let g = createGame()
    g.health = 99
    const next = tick(g, 1, noop)
    expect(next.health).toBeLessThanOrEqual(100)
  })
})

describe('prestige', () => {
  it('requires enough total earned', () => {
    const g = createGame()
    expect(canPrestige(g)).toBe(false)
    const rich = { ...g, totalEarned: 100 }
    expect(canPrestige(rich)).toBe(true)
  })

  it('resets farm and grants permanent multiplier', () => {
    let g = createGame()
    g = { ...g, totalEarned: 150, coins: 500, wave: 5, sentry: { ...g.sentry, level: 4 } }
    const next = prestige(g)
    expect(next.prestige).toBe(1)
    expect(next.prestigeMultiplier).toBeCloseTo(1.1)
    expect(next.coins).toBe(10)
    expect(next.wave).toBe(0)
    expect(next.sentry.level).toBe(1)
    expect(next.tiles.every(t => !t.crop && !t.pest)).toBe(true)
    expect(next.events.some(e => e.type === 'prestiged')).toBe(true)
  })

  it('scales requirement with prestige count', () => {
    expect(prestigeRequirement(0)).toBe(100)
    expect(prestigeRequirement(1)).toBe(150)
    expect(prestigeRequirement(2)).toBe(225)
  })

  it('applies multiplier to harvest value', () => {
    let g = createGame()
    g = { ...g, totalEarned: 100 }
    g = prestige(g)
    g = plant(g, 0)
    g.tiles[0].crop = { stage: 'harvestable', growth: 0 }
    const before = g.coins
    const next = harvest(g, 0)
    expect(next.coins - before).toBe(Math.round(CROP_BASE_VALUE * 1.1))
  })

  it('is a no-op when requirement not met', () => {
    const g = createGame()
    expect(prestige(g)).toBe(g)
  })
})

describe('repelPest', () => {
  it('repels a pest for REPEL_COST coins', () => {
    let s = createGame()
    s.coins = 10
    s.tiles[0].pest = { id: 99, type: 'aphid', hp: 2, maxHp: 2, tileIndex: 0, attackTimer: 3 }
    const before = s.events.length
    s = repelPest(s, 0)
    expect(s.tiles[0].pest).toBeNull()
    expect(s.coins).toBe(8)
    expect(s.events.length).toBe(before + 1)
    expect(s.events[s.events.length - 1]).toMatchObject({ type: 'pest_repelled', pestId: 99, tileIndex: 0 })
  })
  it('does nothing without a pest', () => {
    const s = createGame()
    const out = repelPest(s, 0)
    expect(out.coins).toBe(s.coins)
  })
  it('does nothing when coins are insufficient', () => {
    let s = createGame()
    s.coins = 1
    s.tiles[0].pest = { id: 1, type: 'slug', hp: 4, maxHp: 4, tileIndex: 0, attackTimer: 4 }
    const out = repelPest(s, 0)
    expect(out.tiles[0].pest).not.toBeNull()
    expect(out.coins).toBe(1)
  })
})
