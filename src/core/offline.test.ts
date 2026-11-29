import { describe, it, expect } from 'vitest'
import { createGame, plant } from './game'
import { applyOfflineProgress, MAX_OFFLINE_SECONDS } from './offline'

describe('applyOfflineProgress', () => {
  it('advances time by elapsed seconds', () => {
    const g = createGame()
    const out = applyOfflineProgress(g, 30)
    expect(out.time).toBeCloseTo(30, 1)
  })

  it('caps elapsed at MAX_OFFLINE_SECONDS', () => {
    const g = createGame()
    const out = applyOfflineProgress(g, 100000)
    expect(out.time).toBeCloseTo(MAX_OFFLINE_SECONDS, 1)
  })

  it('returns state unchanged for zero/negative elapsed', () => {
    const g = createGame()
    expect(applyOfflineProgress(g, 0)).toBe(g)
    expect(applyOfflineProgress(g, -5)).toBe(g)
  })

  it('grows crops while offline', () => {
    let g = createGame()
    g = plant(g, 0)
    const out = applyOfflineProgress(g, 20)
    expect(out.tiles[0].crop).not.toBeNull()
    expect(out.tiles[0].crop!.stage).not.toBe('seed')
  })

  it('emits a single offline_progress event and drains internal events', () => {
    let g = createGame()
    g = plant(g, 0)
    const out = applyOfflineProgress(g, 30)
    const offline = out.events.filter(e => e.type === 'offline_progress')
    expect(offline).toHaveLength(1)
    expect(offline[0]).toMatchObject({ elapsed: 30 })
    expect(out.events.filter(e => e.type !== 'offline_progress')).toHaveLength(0)
  })

  it('handles harvestable crops and pests without crashing', () => {
    let g = createGame()
    g = plant(g, 1)
    g = plant(g, 2)
    const out = applyOfflineProgress(g, 60)
    expect(out.time).toBeCloseTo(60, 1)
    expect(out.tiles).toHaveLength(48)
  })
})
