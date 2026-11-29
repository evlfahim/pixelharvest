# Changelog

All notable changes to PixelHarvest are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-11-30

First playable release.

### Added
- Pixel-art farm grid (8x6) with crop growth stages: seed → sprout → mature → harvestable
- Pest waves (aphids, slugs, locusts) with spawn schedule, tile targeting, damage/death, and wave escalation
- Sentry turret: auto-fires at pests, upgradeable (damage, fire rate, range)
- Survival pressure: farm health meter decays when pests overrun tiles; crops are lost at zero health
- Idle tick loop with offline progress (capped at 4 hours) computed on load
- Economy: coins from harvests, spent on seeds, sentry upgrades, and pest repels
- Prestige/rebirth: reset the farm for a permanent yield multiplier (+10% per prestige)
- LocalStorage save/load plus JSON export/import (versioned, validated)
- Responsive pixel-art UI with touch support, HUD (coins, health, wave), and an event log
- Framework-agnostic core (`src/core`) exposed as an ES-module barrel for plugin use
- Vitest unit suite covering game logic, pest waves, sentry, survival pressure, prestige, save/load, and offline progress
