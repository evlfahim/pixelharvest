import {
  createGame, tick, plant, harvest, drainEvents, upgradeSentry, sentryUpgradeCost,
  canPrestige, prestige, prestigeRequirement, SENTRY_TILE, repelPest,
} from '../core/game'
import { loadSave, saveToStorage, toJSON, fromJSON } from '../core/save'
import { applyOfflineProgress } from '../core/offline'
import type { GameState, GameEvent } from '../core/types'
import { drawFarm, canvasTileAt } from './pixelart'

const canvas = document.getElementById('farm-canvas') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const hudCoins = document.getElementById('hud-coins')!
const hudWave = document.getElementById('hud-wave')!
const hudPrestige = document.getElementById('hud-prestige')!
const healthFill = document.getElementById('health-fill')!
const healthText = document.getElementById('health-text')!
const sentryStats = document.getElementById('sentry-stats')!
const logList = document.getElementById('log-list')!
const btnUpgrade = document.getElementById('btn-upgrade') as HTMLButtonElement
const btnPrestige = document.getElementById('btn-prestige') as HTMLButtonElement
const btnExport = document.getElementById('btn-export') as HTMLButtonElement
const btnImport = document.getElementById('btn-import') as HTMLButtonElement

let state: GameState
{
  const save = loadSave(localStorage)
  if (save) {
    const elapsed = Math.max(0, (Date.now() - save.savedAt) / 1000)
    state = applyOfflineProgress(save.state, elapsed)
  } else {
    state = createGame()
  }
}
let lastTime = performance.now()
let saveTimer = 0

function logEvent(e: GameEvent) {
  const li = document.createElement('li')
  let cls = 'info'
  let msg = ''
  switch (e.type) {
    case 'planted': msg = `Planted seed on tile ${e.tileIndex}`; cls = 'info'; break
    case 'harvested': msg = `Harvested +${e.coins}🪙`; cls = 'good'; break
    case 'crop_matured': msg = `Crop ready on tile ${e.tileIndex}`; cls = 'good'; break
    case 'crop_lost': msg = `Crop lost on tile ${e.tileIndex}`; cls = 'bad'; break
    case 'pest_spawned': msg = `${e.pestType} appeared (tile ${e.tileIndex})`; cls = 'bad'; break
    case 'pest_killed': msg = `Pest killed (tile ${e.tileIndex})`; cls = 'good'; break
    case 'pest_attack': msg = `Pest attacked (tile ${e.tileIndex})`; cls = 'bad'; break
    case 'pest_repelled': msg = `Pest repelled (tile ${e.tileIndex})`; cls = 'good'; break
    case 'wave_started': msg = `Wave ${e.wave} started`; cls = 'info'; break
    case 'wave_cleared': msg = `Wave ${e.wave} cleared!`; cls = 'good'; break
    case 'sentry_fired': return // too noisy
    case 'sentry_upgraded': msg = `Sentry upgraded to Lv ${e.level}`; cls = 'good'; break
    case 'health_low': msg = `Health low: ${Math.round(e.health)}`; cls = 'bad'; break
    case 'farm_overrun': msg = `Farm overrun! Lost ${e.cropsLost} crops`; cls = 'bad'; break
    case 'prestiged': msg = `Prestiged! x${e.multiplier.toFixed(1)} yield`; cls = 'good'; break
    case 'offline_progress': msg = `Welcome back! ${Math.round(e.elapsed)}s of progress applied`; cls = 'info'; break
  }
  li.className = cls
  li.textContent = msg
  logList.prepend(li)
  while (logList.children.length > 60) logList.lastChild!.remove()
}

function renderHUD() {
  hudCoins.textContent = `🪙 ${Math.floor(state.coins)}`
  hudWave.textContent = `🌊 Wave ${state.wave}${state.waveState.active ? ' (active)' : ''}`
  hudPrestige.textContent = `✨ ${state.prestige}`
  const pct = (state.health / state.maxHealth) * 100
  healthFill.style.width = `${pct}%`
  healthText.textContent = `${Math.round(state.health)}/${state.maxHealth}`
  const s = state.sentry
  sentryStats.innerHTML = `
    <div class="row"><span>Level</span><span>${s.level}</span></div>
    <div class="row"><span>Damage</span><span>${s.damage}</span></div>
    <div class="row"><span>Fire rate</span><span>${s.fireRate.toFixed(2)}/s</span></div>
    <div class="row"><span>Range</span><span>${s.range.toFixed(1)}</span></div>
    <div class="row"><span>Yield x</span><span>${state.prestigeMultiplier.toFixed(2)}</span></div>
    <div class="row"><span>Total earned</span><span>${Math.floor(state.totalEarned)}</span></div>
  `
  const cost = sentryUpgradeCost(s.level)
  btnUpgrade.textContent = `Upgrade Sentry (${cost}🪙)`
  btnUpgrade.disabled = state.coins < cost
  const req = prestigeRequirement(state.prestige)
  btnPrestige.textContent = `Prestige (${req}🪙 earned)`
  btnPrestige.disabled = !canPrestige(state)
}

function handleTileClick(tileIndex: number) {
  if (tileIndex === SENTRY_TILE) return
  const tile = state.tiles[tileIndex]
  if (!tile) return
  if (tile.crop && tile.crop.stage === 'harvestable') {
    state = harvest(state, tileIndex)
  } else if (tile.pest) {
    state = repelPest(state, tileIndex)
  } else if (!tile.crop) {
    state = plant(state, tileIndex)
  }
}

canvas.addEventListener('pointerdown', (ev) => {
  const idx = canvasTileAt(canvas, ev.clientX, ev.clientY)
  if (idx !== null) handleTileClick(idx)
})

btnUpgrade.addEventListener('click', () => { state = upgradeSentry(state) })
btnPrestige.addEventListener('click', () => { state = prestige(state) })
btnExport.addEventListener('click', () => {
  const json = toJSON(state)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = 'pixelharvest-save.json'; a.click()
  URL.revokeObjectURL(url)
})
btnImport.addEventListener('click', () => {
  const json = prompt('Paste save JSON:')
  if (!json) return
  try {
    state = fromJSON(json)
    logList.innerHTML = ''
  } catch (err) {
    alert('Invalid save: ' + (err as Error).message)
  }
})

function frame(now: number) {
  const dt = Math.min(0.1, (now - lastTime) / 1000)
  lastTime = now
  state = tick(state, dt)
  for (const e of state.events) logEvent(e)
  state = drainEvents(state)
  drawFarm(ctx, state, now / 1000)
  renderHUD()
  saveTimer += dt
  if (saveTimer >= 2) { saveTimer = 0; saveToStorage(state, localStorage) }
  requestAnimationFrame(frame)
}

// save on unload
window.addEventListener('beforeunload', () => saveToStorage(state, localStorage))

drawFarm(ctx, state, 0)
renderHUD()
requestAnimationFrame(frame)
