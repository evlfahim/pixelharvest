# PixelHarvest

A browser-based pixel-art farming/idle game with a survival pressure loop: grow crops on an 8x6 grid, repel pest waves with an upgradeable sentry turret, and keep the farm alive — all while the game ticks in the background.

![PixelHarvest desktop](docs/screenshots/desktop.png)

![PixelHarvest mobile](docs/screenshots/mobile.png)

## Why it's better than the alternatives

| | PixelHarvest | Generic idle games | Equipment-only idlers (e.g. vue-idle-game) | Offline-only idlers (e.g. IdleFantasy) | Simple auto-farm idlers |
|---|---|---|---|---|---|
| Survival pressure (pest waves + decaying farm state) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Crops, pests and upgrades in one economy | ✅ | partial | ❌ (equipment only) | partial | partial |
| Idle ticks **and** active survival events | ✅ | ❌ | ❌ | ❌ (offline only) | partial |
| Prestige/rebirth + escalating waves | ✅ | ❌ | ❌ | ❌ | ❌ |
| Visible farm + HUD + event log | ✅ | ❌ | ❌ | ❌ | partial |

## Features

- Pixel-art farm grid (8x6) with crop growth stages: seed → sprout → mature → harvestable
- Pest waves (aphids, slugs, locusts) that spawn on a timer, target tiles, and attack
- Sentry turret: auto-fires at pests, upgradeable (damage, fire rate, range)
- Survival pressure: farm health decays when pests overrun tiles; crops are lost at zero health
- Idle tick loop with offline progress (capped at 4 hours) computed on load
- Economy: coins from harvests, spent on seeds, sentry upgrades, and pest repels
- Prestige/rebirth: reset the farm for a permanent yield multiplier (+10% per prestige)
- LocalStorage save/load plus JSON export/import
- Responsive pixel-art UI with touch support, HUD, and an event log
- Framework-agnostic core (`src/core`) with a thin UI shell (`src/ui`)

## Install and run

```sh
npm install
npm run dev
```

Then open the printed local URL (default http://localhost:5173).

Other scripts:

```sh
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build locally
```

## Tests

```sh
npm test
```

Vitest runs the unit suite in `src/core/*.test.ts` (game logic, pest waves, sentry, survival pressure, prestige, save/load, offline progress). Tests are pure and use injected RNG/storage — no DOM required.

## Plugin use

The core is a pure TypeScript module with no DOM dependencies, exposed as an ES-module barrel at `src/core/index.ts` (types, game logic, save/load, offline progress). Any host app can render the state or drive it headlessly.

```ts
import {
  createGame, tick, plant, harvest, repelPest,
  upgradeSentry, prestige, canPrestige,
  applyOfflineProgress, serialize, fromJSON,
  saveToStorage, loadFromStorage,
  type GameState, type GameEvent,
} from './src/core'

let state = createGame()

// per-frame / per-interval update
state = tick(state, dtSeconds)

// player actions
state = plant(state, tileIndex)
state = harvest(state, tileIndex)
state = repelPest(state, tileIndex)
state = upgradeSentry(state)
if (canPrestige(state)) state = prestige(state)

// offline progress on load
state = applyOfflineProgress(state, elapsedSeconds)

// persistence
const json = JSON.stringify(serialize(state))
const restored = fromJSON(json)
saveToStorage(state, localStorage)
const loaded = loadFromStorage(localStorage)
```

API notes:

- `tick(state, dt, rng?)` — pure; returns a new `GameState`. Events are appended to `state.events`; call `drainEvents(state)` to clear them after consuming.
- `plant` / `harvest` / `repelPest` / `upgradeSentry` / `prestige` — pure actions; return the unchanged state (or a shallow copy) when the action is not allowed (e.g. not enough coins).
- `applyOfflineProgress(state, elapsedSeconds, rng?, cap?)` — applies capped idle ticks (default cap 4h) and emits a single `offline_progress` event.
- `serialize` / `toJSON` / `fromJSON` — pure JSON save format (versioned, validated). `saveToStorage` / `loadFromStorage` / `loadSave` / `clearStorage` work against any injected `KeyValueStorage` (e.g. `localStorage`, or an in-memory shim in tests/headless hosts).
- `GameState` is plain JSON-serializable data — safe to persist, send over a wire, or render in any host app.

To package it as an npm plugin (e.g. `pixelharvest-core`), point the package's `main`/`exports` at `src/core/index.ts` (or build it with `tsc`) and let the host app render the state or drive it headlessly.

## Project layout

```
src/core/    pure game logic (no DOM): types, tick, pests, sentry, economy, prestige, save, offline
src/ui/      thin browser wrapper: canvas renderer + app loop
index.html   app shell
docs/        screenshots
```
