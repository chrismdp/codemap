// Isometric coordinate conversion utilities
// Standard 2:1 isometric projection (tile width = 2× tile height)

export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;

/** Convert tile grid coordinates to screen pixel coordinates */
export function tileToScreen(col: number, row: number): { x: number; y: number } {
  return {
    x: (col - row) * (TILE_WIDTH / 2),
    y: (col + row) * (TILE_HEIGHT / 2),
  };
}

/** Convert screen pixel coordinates back to tile grid coordinates */
export function screenToTile(x: number, y: number): { col: number; row: number } {
  return {
    col: (x / (TILE_WIDTH / 2) + y / (TILE_HEIGHT / 2)) / 2,
    row: (y / (TILE_HEIGHT / 2) - x / (TILE_WIDTH / 2)) / 2,
  };
}
