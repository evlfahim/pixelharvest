# PixelHarvest

> A browser-based pixel-art farming/idle game where you grow crops, manage a tiny farm, and repel pests with a survival pressure loop (pest waves, hunger/health, and timed harvests) that generic idle games lack.

Task: PixelHarvest: browser farming/idle game where you grow crops, manage a tiny farm and repel pests; better than generic idle games by adding a survival pressure loop #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic idle games with no survival pressure: PixelHarvest adds pest waves and a decaying farm state that force periodic attention
- Couy69/vue-idle-game's equipment-only loop: PixelHarvest ties crops, pests, and upgrades into one farm economy
- IdleFantasy's offline-only sessions: PixelHarvest combines idle ticks with active survival events and a visible farm
- Simple auto-farm idlers: PixelHarvest adds a prestige/rebirth layer and a daily-ish wave escalation for long-term goals

## Features
- Pixel-art farm grid (e.g. 8x6 tiles) with crop growth stages (seed -> sprout -> mature -> harvestable)
- Pest waves: aphids, slugs, locusts attack tiles on a timer; repel with traps, sprays, or a sentry turret
- Idle tick loop (setInterval/requestAnimationFrame) with offline progress calculation on load
- Currency economy: coins from harvests, spent on seeds, tools, and sentry upgrades
- Sentry turret: auto-fires at pests, upgradeable (damage, fire rate, range)
- Survival pressure: farm health/hunger meter decays when pests overrun tiles; lose crops if it hits zero
- Prestige/rebirth: reset farm for permanent multipliers (e.g. +10% yield per prestige)
- LocalStorage save/load with export/import of save JSON
- Responsive pixel-art UI with animated crops and pests, plus a stats/log panel
- Plugin-ready core: pure game-logic module (no DOM) with a thin UI wrapper

## Stack
TypeScript + Vite + plain Canvas/DOM pixel-art UI, no paid services; core logic in a framework-agnostic module (src/core) with a thin UI shell (src/ui)

## Becoming a plugin
Core logic (game state, tick, pest AI, economy, prestige) lives in src/core as a pure TypeScript module with no DOM dependencies; the browser UI is a thin wrapper. To wrap as a plugin, expose the core as an ES module/npm package (e.g. pixelharvest-core) with a start/tick/save/load API and let any host app render it or drive it headlessly.

## Steps
- [x] 1. Scaffold Vite + TypeScript project (npm create vite@latest pixelharvest -- --template vanilla-ts) and add Vitest
- [ ] 2. Write core game-state types and a pure tick() function (crop growth, pest spawning, sentry fire, economy) with unit tests
- [ ] 3. Implement pest wave system: spawn schedule, tile targeting, damage/death, and wave escalation with tests
- [ ] 4. Implement sentry turret: range, damage, fire rate, upgrades, and tests
- [ ] 5. Implement survival pressure: farm health meter, decay on pest overrun, crop loss, and tests
- [ ] 6. Implement prestige/rebirth: reset farm, grant permanent multipliers, and tests
- [ ] 7. Add LocalStorage save/load plus export/import JSON with tests
- [ ] 8. Build pixel-art canvas UI: farm grid, crop stages, pests, sentry, HUD (coins, health, wave), and log panel
- [ ] 9. Add offline progress: compute elapsed time on load and apply idle ticks with a cap
- [ ] 10. Add responsive layout and mobile touch support for harvest/repel actions
- [ ] 11. Add README with how to run (npm install && npm run dev), how to test, and how to consume src/core as a plugin
