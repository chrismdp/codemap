import { describe, it, expect } from 'vitest';
import { tileToScreen, screenToTile, TILE_WIDTH, TILE_HEIGHT } from './IsoMath';

describe('IsoMath', () => {
  describe('constants', () => {
    it('TILE_WIDTH is 64', () => {
      expect(TILE_WIDTH).toBe(64);
    });

    it('TILE_HEIGHT is 32 (2:1 ratio)', () => {
      expect(TILE_HEIGHT).toBe(32);
    });
  });

  describe('tileToScreen', () => {
    it('maps origin tile (0,0) to screen origin (0,0)', () => {
      const { x, y } = tileToScreen(0, 0);
      expect(x).toBe(0);
      expect(y).toBe(0);
    });

    it('maps tile (1,0) to right-and-down', () => {
      const { x, y } = tileToScreen(1, 0);
      expect(x).toBe(TILE_WIDTH / 2);   // 32
      expect(y).toBe(TILE_HEIGHT / 2);  // 16
    });

    it('maps tile (0,1) to left-and-down', () => {
      const { x, y } = tileToScreen(0, 1);
      expect(x).toBe(-TILE_WIDTH / 2);  // -32
      expect(y).toBe(TILE_HEIGHT / 2);  // 16
    });

    it('maps tile (1,1) to directly below origin', () => {
      const { x, y } = tileToScreen(1, 1);
      expect(x).toBe(0);
      expect(y).toBe(TILE_HEIGHT);  // 32
    });

    it('handles larger coordinates', () => {
      const { x, y } = tileToScreen(5, 3);
      expect(x).toBe((5 - 3) * (TILE_WIDTH / 2));   // 2 * 32 = 64
      expect(y).toBe((5 + 3) * (TILE_HEIGHT / 2));  // 8 * 16 = 128
    });
  });

  describe('screenToTile', () => {
    it('maps screen origin (0,0) to tile origin (0,0)', () => {
      const { col, row } = screenToTile(0, 0);
      expect(col).toBe(0);
      expect(row).toBe(0);
    });

    it('is the inverse of tileToScreen', () => {
      for (const [c, r] of [[0, 0], [1, 0], [0, 1], [3, 5], [7, 2]]) {
        const screen = tileToScreen(c, r);
        const tile = screenToTile(screen.x, screen.y);
        expect(tile.col).toBeCloseTo(c, 5);
        expect(tile.row).toBeCloseTo(r, 5);
      }
    });

    it('returns fractional coordinates for points between tiles', () => {
      const { col, row } = screenToTile(16, 8);
      expect(col).toBeCloseTo(0.5, 5);
      expect(row).toBeCloseTo(0, 5);
    });
  });
});
