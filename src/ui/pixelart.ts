import { GRID_COLS, GRID_ROWS, type GameState, type PestType, type CropStage } from '../core/types'
import { SENTRY_TILE } from '../core/game'

export const TILE_PX = 96 // canvas is 768x576

export function tilePos(index: number): { x: number; y: number } {
  return { x: (index % GRID_COLS) * TILE_PX, y: Math.floor(index / GRID_COLS) * TILE_PX }
}

const CROP_COLORS: Record<CropStage, string> = {
  seed: '#c9a227',
  sprout: '#7ed957',
  mature: '#3fa34d',
  harvestable: '#ffd166',
}

const PEST_COLORS: Record<PestType, string> = {
  aphid: '#8ee06e',
  slug: '#c9a0dc',
  locust: '#f4a259',
}

function drawPixelRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function drawTile(ctx: CanvasRenderingContext2D, index: number, time: number) {
  const { x, y } = tilePos(index)
  const alt = (index % GRID_COLS + Math.floor(index / GRID_COLS)) % 2 === 0
  drawPixelRect(ctx, x, y, TILE_PX, TILE_PX, alt ? '#3a5f2e' : '#35582b')
  // dirt speckles
  ctx.fillStyle = '#2c4a24'
  const seed = index * 7919
  for (let i = 0; i < 3; i++) {
    const sx = x + ((seed * (i + 3)) % (TILE_PX - 8)) + 4
    const sy = y + ((seed * (i + 7)) % (TILE_PX - 8)) + 4
    ctx.fillRect(sx, sy, 4, 4)
  }
  // subtle shimmer on hover-less idle
  if (Math.floor(time * 2 + index) % 7 === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.03)'
    ctx.fillRect(x, y, TILE_PX, TILE_PX)
  }
}

function drawCrop(ctx: CanvasRenderingContext2D, index: number, stage: CropStage, growth: number, time: number) {
  const { x, y } = tilePos(index)
  const cx = x + TILE_PX / 2
  const base = y + TILE_PX - 18
  const sway = Math.sin(time * 2 + index) * 2
  if (stage === 'seed') {
    drawPixelRect(ctx, cx - 6, base - 4, 12, 8, CROP_COLORS.seed)
    return
  }
  const heights: Record<CropStage, number> = { seed: 0, sprout: 18, mature: 32, harvestable: 40 }
  const h = heights[stage] + growth * 6
  // stem
  drawPixelRect(ctx, cx - 2 + sway, base - h, 4, h, '#2f7a33')
  // leaves
  drawPixelRect(ctx, cx - 12 + sway, base - h * 0.6, 8, 5, '#3fa34d')
  drawPixelRect(ctx, cx + 4 + sway, base - h * 0.7, 8, 5, '#3fa34d')
  // head
  const headY = base - h - 8
  if (stage === 'harvestable') {
    const pulse = 1 + Math.sin(time * 5 + index) * 0.15
    const r = 10 * pulse
    drawPixelRect(ctx, cx - r + sway, headY - r + 8, r * 2, r * 2, CROP_COLORS.harvestable)
    drawPixelRect(ctx, cx - r / 2 + sway, headY - r / 2 + 8, r, r, '#fff3b0')
  } else {
    drawPixelRect(ctx, cx - 7 + sway, headY, 14, 12, CROP_COLORS[stage])
  }
}

function drawPest(ctx: CanvasRenderingContext2D, index: number, type: PestType, hp: number, maxHp: number, time: number) {
  const { x, y } = tilePos(index)
  const cx = x + TILE_PX / 2
  const cy = y + TILE_PX - 22 + Math.sin(time * 6 + index * 2) * 3
  const color = PEST_COLORS[type]
  if (type === 'aphid') {
    drawPixelRect(ctx, cx - 10, cy - 6, 20, 12, color)
    drawPixelRect(ctx, cx - 6, cy - 12, 12, 8, color)
    drawPixelRect(ctx, cx - 3, cy - 14, 2, 4, '#1d3a16')
    drawPixelRect(ctx, cx + 3, cy - 14, 2, 4, '#1d3a16')
  } else if (type === 'slug') {
    drawPixelRect(ctx, cx - 16, cy - 4, 32, 10, color)
    drawPixelRect(ctx, cx - 10, cy - 10, 20, 8, color)
    drawPixelRect(ctx, cx - 6, cy - 16, 3, 6, '#1d3a16')
    drawPixelRect(ctx, cx + 4, cy - 16, 3, 6, '#1d3a16')
  } else {
    // locust
    drawPixelRect(ctx, cx - 12, cy - 8, 24, 14, color)
    drawPixelRect(ctx, cx - 16, cy - 2, 6, 8, '#d97b3f')
    drawPixelRect(ctx, cx + 10, cy - 2, 6, 8, '#d97b3f')
    drawPixelRect(ctx, cx - 4, cy - 16, 8, 8, '#d97b3f')
  }
  // hp bar
  const w = 28
  drawPixelRect(ctx, cx - w / 2, cy - 24, w, 4, '#1a1423')
  drawPixelRect(ctx, cx - w / 2, cy - 24, w * Math.max(0, hp / maxHp), 4, '#ff6b6b')
}

function drawSentry(ctx: CanvasRenderingContext2D, time: number) {
  const { x, y } = tilePos(SENTRY_TILE)
  const cx = x + TILE_PX / 2
  const cy = y + TILE_PX / 2
  // base
  drawPixelRect(ctx, cx - 22, cy + 6, 44, 18, '#4a3b5c')
  drawPixelRect(ctx, cx - 16, cy - 6, 32, 14, '#6b5583')
  // barrel (rotates slightly)
  const angle = Math.sin(time * 1.5) * 0.3
  ctx.save()
  ctx.translate(cx, cy - 8)
  ctx.rotate(angle)
  drawPixelRect(ctx, -4, -26, 8, 24, '#ffd166')
  ctx.restore()
  drawPixelRect(ctx, cx - 8, cy - 14, 16, 10, '#8a6a1f')
}

export function drawFarm(ctx: CanvasRenderingContext2D, state: GameState, time: number) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  for (let i = 0; i < GRID_COLS * GRID_ROWS; i++) drawTile(ctx, i, time)
  for (const tile of state.tiles) {
    if (tile.crop) drawCrop(ctx, tile.index, tile.crop.stage, tile.crop.growth, time)
  }
  drawSentry(ctx, time)
  for (const tile of state.tiles) {
    if (tile.pest) drawPest(ctx, tile.index, tile.pest.type, tile.pest.hp, tile.pest.maxHp, time)
  }
  // grid lines
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'
  ctx.lineWidth = 2
  for (let c = 1; c < GRID_COLS; c++) {
    ctx.beginPath(); ctx.moveTo(c * TILE_PX, 0); ctx.lineTo(c * TILE_PX, GRID_ROWS * TILE_PX); ctx.stroke()
  }
  for (let r = 1; r < GRID_ROWS; r++) {
    ctx.beginPath(); ctx.moveTo(0, r * TILE_PX); ctx.lineTo(GRID_COLS * TILE_PX, r * TILE_PX); ctx.stroke()
  }
}

export function canvasTileAt(canvas: HTMLCanvasElement, clientX: number, clientY: number): number | null {
  const rect = canvas.getBoundingClientRect()
  const scaleX = canvas.width / rect.width
  const scaleY = canvas.height / rect.height
  const x = (clientX - rect.left) * scaleX
  const y = (clientY - rect.top) * scaleY
  const col = Math.floor(x / TILE_PX)
  const row = Math.floor(y / TILE_PX)
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null
  return row * GRID_COLS + col
}
