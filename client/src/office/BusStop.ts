// Renders bus stop furniture: a sign pole with "BUS" label and a small bench.
// Drawn on top of the bus stop tile, before agents.

import type { GridPos } from './OfficeMap';
import { tileToScreen, TILE_HEIGHT } from './IsoMath';

/** Sign post colour */
export const BUS_STOP_SIGN_COLOR = '#3a7bd5';
/** Bench seat colour */
export const BUS_STOP_BENCH_COLOR = '#8b6914';

const POLE_WIDTH = 2;
const POLE_HEIGHT = 28;
const SIGN_WIDTH = 18;
const SIGN_HEIGHT = 12;
const BENCH_WIDTH = 20;
const BENCH_HEIGHT = 4;
const BENCH_LEG_HEIGHT = 6;

/** Render bus stop sign and bench at the given tile position */
export function renderBusStopFurniture(
  ctx: CanvasRenderingContext2D,
  busStopPos: GridPos,
  offsetX: number,
  offsetY: number,
): void {
  const { x, y } = tileToScreen(busStopPos.col, busStopPos.row);
  const sx = offsetX + x;
  const baseY = offsetY + y - TILE_HEIGHT / 4;

  // --- Sign pole (right side of tile) ---
  const poleX = sx + 10;
  const poleBottom = baseY + 2;

  // Pole
  ctx.fillStyle = '#666666';
  ctx.fillRect(poleX - POLE_WIDTH / 2, poleBottom - POLE_HEIGHT, POLE_WIDTH, POLE_HEIGHT);

  // Sign board
  const signX = poleX - SIGN_WIDTH / 2;
  const signY = poleBottom - POLE_HEIGHT;
  ctx.fillStyle = BUS_STOP_SIGN_COLOR;
  ctx.fillRect(signX, signY, SIGN_WIDTH, SIGN_HEIGHT);

  // Sign border
  ctx.strokeStyle = '#2a5ba5';
  ctx.lineWidth = 1;
  ctx.strokeRect(signX, signY, SIGN_WIDTH, SIGN_HEIGHT);

  // "BUS" text
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('BUS', poleX, signY + SIGN_HEIGHT / 2);

  // --- Bench (left side of tile) ---
  const benchX = sx - 14;
  const benchBottom = baseY + 2;

  // Bench legs
  ctx.fillStyle = '#5a4a1a';
  ctx.fillRect(benchX, benchBottom - BENCH_LEG_HEIGHT, 2, BENCH_LEG_HEIGHT);
  ctx.fillRect(benchX + BENCH_WIDTH - 2, benchBottom - BENCH_LEG_HEIGHT, 2, BENCH_LEG_HEIGHT);

  // Bench seat
  ctx.fillStyle = BUS_STOP_BENCH_COLOR;
  ctx.fillRect(benchX, benchBottom - BENCH_LEG_HEIGHT - BENCH_HEIGHT, BENCH_WIDTH, BENCH_HEIGHT);
}
