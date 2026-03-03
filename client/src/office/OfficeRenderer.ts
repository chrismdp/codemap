// Renders the isometric office scene using placeholder coloured tiles.
// Will be replaced with sprite-based rendering once assets are purchased.

import { TileType, type OfficeMap, type GridPos } from './OfficeMap';
import { tileToScreen, TILE_WIDTH, TILE_HEIGHT } from './IsoMath';

/** Colour palette for each tile type: top face, left face, right face */
export const TILE_COLORS: Record<
  TileType,
  { top: string; left: string; right: string }
> = {
  [TileType.Grass]: { top: '#4a7c59', left: '#3d6b4a', right: '#3d6b4a' },
  [TileType.Road]: { top: '#4a4a4a', left: '#3a3a3a', right: '#3a3a3a' },
  [TileType.Sidewalk]: { top: '#9e9e9e', left: '#858585', right: '#858585' },
  [TileType.BusStop]: { top: '#e8c84a', left: '#c9a83a', right: '#c9a83a' },
  [TileType.Wall]: { top: '#8b7355', left: '#6b563f', right: '#7a6449' },
  [TileType.Floor]: { top: '#c4a67a', left: '#a88e64', right: '#a88e64' },
  [TileType.Desk]: { top: '#6b4226', left: '#5a3520', right: '#5a3520' },
  [TileType.Door]: { top: '#d4956a', left: '#b87d56', right: '#b87d56' },
  [TileType.Reception]: { top: '#5b8db8', left: '#4a7a9e', right: '#4a7a9e' },
};

/** Height of wall blocks in pixels */
export const WALL_HEIGHT = 20;

const HW = TILE_WIDTH / 2;
const HH = TILE_HEIGHT / 2;

/** Return tile positions in back-to-front render order (sorted by depth = col+row) */
export function getRenderOrder(map: OfficeMap): GridPos[] {
  const positions: GridPos[] = [];
  for (let row = 0; row < map.rows; row++) {
    for (let col = 0; col < map.cols; col++) {
      positions.push({ col, row });
    }
  }
  // Sort by isometric depth: col+row determines screen Y, so lower sums are further back
  // Ties broken by row (lower row first) for consistent left-to-right within same depth band
  positions.sort((a, b) => {
    const depthA = a.col + a.row;
    const depthB = b.col + b.row;
    if (depthA !== depthB) return depthA - depthB;
    return a.row - b.row;
  });
  return positions;
}

/** Draw a flat isometric diamond (top face of a tile) */
function drawDiamond(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  fill: string,
  stroke: string,
) {
  ctx.beginPath();
  ctx.moveTo(sx, sy - HH);
  ctx.lineTo(sx + HW, sy);
  ctx.lineTo(sx, sy + HH);
  ctx.lineTo(sx - HW, sy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Draw a raised isometric block (3 visible faces: top, left, right) */
function drawBlock(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  height: number,
  colors: { top: string; left: string; right: string },
) {
  // Left face
  ctx.beginPath();
  ctx.moveTo(sx - HW, sy);
  ctx.lineTo(sx - HW, sy - height);
  ctx.lineTo(sx, sy + HH - height);
  ctx.lineTo(sx, sy + HH);
  ctx.closePath();
  ctx.fillStyle = colors.left;
  ctx.fill();

  // Right face
  ctx.beginPath();
  ctx.moveTo(sx + HW, sy);
  ctx.lineTo(sx + HW, sy - height);
  ctx.lineTo(sx, sy + HH - height);
  ctx.lineTo(sx, sy + HH);
  ctx.closePath();
  ctx.fillStyle = colors.right;
  ctx.fill();

  // Top face (diamond shifted up by height)
  ctx.beginPath();
  ctx.moveTo(sx, sy - HH - height);
  ctx.lineTo(sx + HW, sy - height);
  ctx.lineTo(sx, sy + HH - height);
  ctx.lineTo(sx - HW, sy - height);
  ctx.closePath();
  ctx.fillStyle = colors.top;
  ctx.fill();
}

/** Lighting tint result */
export interface LightingParams {
  /** Overlay color name: 'amber' | 'blue' | 'none' */
  color: 'amber' | 'blue' | 'none';
  /** Overlay alpha (0 = no overlay, higher = darker) */
  alpha: number;
}

/**
 * Compute lighting overlay parameters from time of day and agent presence.
 * @param hour - Hour of day (0-23)
 * @param agentCount - Number of active agents in the office
 */
export function getLightingParams(hour: number, agentCount: number): LightingParams {
  let color: 'amber' | 'blue' | 'none' = 'none';
  let alpha = 0;

  // Time-of-day tint
  if (hour >= 8 && hour < 17) {
    // Daytime: no tint
    color = 'none';
    alpha = 0;
  } else if (hour >= 17 && hour < 20) {
    // Evening: amber tint, increasing from 0.05 to 0.2
    color = 'amber';
    alpha = 0.05 + ((hour - 17) / 3) * 0.15;
  } else if (hour >= 20 && hour < 21) {
    // Late evening transition: amber to blue
    color = 'blue';
    alpha = 0.2;
  } else if (hour >= 5 && hour < 8) {
    // Dawn: blue fading out from 0.25 to 0
    color = 'blue';
    alpha = 0.25 * (1 - (hour - 5) / 3);
  } else {
    // Night (21-5): blue tint
    color = 'blue';
    alpha = 0.3;
  }

  // Empty office: add darkness overlay
  if (agentCount === 0) {
    alpha += 0.15;
  }

  return { color, alpha };
}

/** RGB values for lighting tint colors */
const TINT_COLORS: Record<string, string> = {
  amber: 'rgba(180, 120, 40,',
  blue: 'rgba(20, 30, 80,',
};

export interface LightingOptions {
  agentCount: number;
  hour?: number;
}

/** Render a lighting overlay across the whole scene */
export function renderLighting(
  ctx: CanvasRenderingContext2D,
  map: OfficeMap,
  offsetX: number,
  offsetY: number,
  options: LightingOptions,
): void {
  const hour = options.hour ?? new Date().getHours();
  const params = getLightingParams(hour, options.agentCount);

  if (params.alpha <= 0) return;

  ctx.save();

  // Cover the entire map area with a generous margin
  const margin = 200;
  const { x: minX, y: minY } = tileToScreen(0, map.rows);
  const { x: maxX } = tileToScreen(map.cols, 0);
  const { y: bottomY } = tileToScreen(map.cols, map.rows);

  const left = offsetX + minX - margin;
  const top = offsetY + minY - margin;
  const right = offsetX + maxX + margin;
  const bottom = offsetY + bottomY + margin;

  const tintBase = TINT_COLORS[params.color] || TINT_COLORS.blue;
  ctx.fillStyle = `${tintBase} ${params.alpha})`;
  ctx.fillRect(left, top, right - left, bottom - top);

  ctx.restore();
}

/** Max characters displayed on wall sign before truncation */
const SIGN_MAX_CHARS = 14;

/** Render a wall sign showing the project name above the door */
export function renderWallSign(
  ctx: CanvasRenderingContext2D,
  map: OfficeMap,
  offsetX: number,
  offsetY: number,
): void {
  if (!map.projectId) return;

  ctx.save();

  // Position the sign on the wall tile to the right of the door
  const signCol = map.door.col + 1;
  const signRow = map.door.row;
  const { x, y } = tileToScreen(signCol, signRow);
  const sx = offsetX + x;
  const sy = offsetY + y - WALL_HEIGHT;

  // Truncate long names
  let label = map.projectId;
  if (label.length > SIGN_MAX_CHARS) {
    label = label.slice(0, SIGN_MAX_CHARS - 1) + '\u2026';
  }

  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8e0d0';
  ctx.fillText(label, sx, sy);

  ctx.restore();
}

/** Render the full office scene to the canvas context */
export function renderScene(
  ctx: CanvasRenderingContext2D,
  map: OfficeMap,
  offsetX: number,
  offsetY: number,
): void {
  const order = getRenderOrder(map);

  for (const { col, row } of order) {
    const tile = map.grid[row][col];
    const { x, y } = tileToScreen(col, row);
    const sx = offsetX + x;
    const sy = offsetY + y;
    const colors = TILE_COLORS[tile];

    if (tile === TileType.Wall) {
      drawBlock(ctx, sx, sy, WALL_HEIGHT, colors);
    } else {
      drawDiamond(ctx, sx, sy, colors.top, colors.left);
    }
  }
}
