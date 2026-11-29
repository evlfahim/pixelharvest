import { tick, drainEvents } from './game'
import type { GameState } from './types'

export const MAX_OFFLINE_SECONDS = 4 * 3600 // cap offline progress at 4 hours
export const OFFLINE_CHUNK = 0.5 // seconds per tick chunk

// Apply idle ticks for elapsed seconds (capped). Events generated during
// offline progress are summarized into a single offline_progress event.
export function applyOfflineProgress(
  prev: GameState,
  elapsedSeconds: number,
  rng: () => number = Math.random,
  cap: number = MAX_OFFLINE_SECONDS,
): GameState {
  const elapsed = Math.max(0, Math.min(elapsedSeconds, cap))
  if (elapsed <= 0) return prev
  let state = prev
  let remaining = elapsed
  while (remaining > 0) {
    const dt = Math.min(OFFLINE_CHUNK, remaining)
    state = tick(state, dt, rng)
    state = drainEvents(state)
    remaining -= dt
  }
  state = {
    ...state,
    events: [...state.events, { type: 'offline_progress', elapsed }],
  }
  return state
}
