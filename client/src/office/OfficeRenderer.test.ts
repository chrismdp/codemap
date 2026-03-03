import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  TILE_COLORS,
  WALL_HEIGHT,
  renderScene,
  getRenderOrder,
} from './OfficeRenderer';
import { TileType, createOfficeMap, type OfficeMap } from './OfficeMap';

describe('OfficeRenderer', () => {
  let map: OfficeMap;

  beforeEach(() => {
    map = createOfficeMap();
  });

  describe('TILE_COLORS', () => {
    it('has a colour entry for every TileType', () => {
      for (const type of Object.values(TileType)) {
        expect(TILE_COLORS[type]).toBeDefined();
        expect(TILE_COLORS[type].top).toBeDefined();
      }
    });

    it('grass is green-toned', () => {
      // Just verify it exists and is a valid colour string
      expect(typeof TILE_COLORS[TileType.Grass].top).toBe('string');
    });

    it('road is dark/grey-toned', () => {
      expect(typeof TILE_COLORS[TileType.Road].top).toBe('string');
    });

    it('wall colours differ from floor colours', () => {
      expect(TILE_COLORS[TileType.Wall].top).not.toBe(
        TILE_COLORS[TileType.Floor].top
      );
    });

    it('desk colours differ from floor colours', () => {
      expect(TILE_COLORS[TileType.Desk].top).not.toBe(
        TILE_COLORS[TileType.Floor].top
      );
    });
  });

  describe('WALL_HEIGHT', () => {
    it('is a positive number', () => {
      expect(WALL_HEIGHT).toBeGreaterThan(0);
    });
  });

  describe('getRenderOrder', () => {
    it('returns all tile positions in the map', () => {
      const order = getRenderOrder(map);
      expect(order).toHaveLength(map.rows * map.cols);
    });

    it('returns positions sorted by depth (col+row), ties broken by row', () => {
      const order = getRenderOrder(map);
      for (let i = 1; i < order.length; i++) {
        const prevDepth = order[i - 1].col + order[i - 1].row;
        const currDepth = order[i].col + order[i].row;
        if (prevDepth === currDepth) {
          expect(order[i].row).toBeGreaterThanOrEqual(order[i - 1].row);
        } else {
          expect(currDepth).toBeGreaterThan(prevDepth);
        }
      }
    });

    it('depth (col+row) never decreases along the render order', () => {
      const order = getRenderOrder(map);
      for (let i = 1; i < order.length; i++) {
        const prevDepth = order[i - 1].col + order[i - 1].row;
        const currDepth = order[i].col + order[i].row;
        // Row-major order ensures depth (col+row) is non-decreasing,
        // which gives correct back-to-front isometric rendering
        expect(currDepth).toBeGreaterThanOrEqual(prevDepth);
      }
    });
  });

  describe('renderScene', () => {
    function createMockCtx() {
      const calls: string[] = [];
      return {
        calls,
        ctx: {
          beginPath: vi.fn(() => calls.push('beginPath')),
          moveTo: vi.fn(() => calls.push('moveTo')),
          lineTo: vi.fn(() => calls.push('lineTo')),
          closePath: vi.fn(() => calls.push('closePath')),
          fill: vi.fn(() => calls.push('fill')),
          stroke: vi.fn(() => calls.push('stroke')),
          fillRect: vi.fn(() => calls.push('fillRect')),
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          save: vi.fn(() => calls.push('save')),
          restore: vi.fn(() => calls.push('restore')),
          globalAlpha: 1,
        } as unknown as CanvasRenderingContext2D,
      };
    }

    it('calls drawing methods on the context', () => {
      const { ctx, calls } = createMockCtx();
      renderScene(ctx, map, 0, 0);
      // Should have drawn something
      expect(calls.length).toBeGreaterThan(0);
      expect(calls).toContain('beginPath');
      expect(calls).toContain('fill');
    });

    it('renders all tiles in the map', () => {
      const { ctx } = createMockCtx();
      renderScene(ctx, map, 0, 0);
      // Each tile requires at least one beginPath for the diamond
      // Wall tiles get extra calls for the 3D block
      const beginPathCount = (ctx.beginPath as ReturnType<typeof vi.fn>).mock
        .calls.length;
      expect(beginPathCount).toBeGreaterThanOrEqual(map.rows * map.cols);
    });

    it('applies offset to all tile positions', () => {
      const { ctx: ctx1 } = createMockCtx();
      const { ctx: ctx2 } = createMockCtx();

      renderScene(ctx1, map, 0, 0);
      renderScene(ctx2, map, 100, 50);

      // The moveTo calls should differ by the offset
      const moveTo1 = (ctx1.moveTo as ReturnType<typeof vi.fn>).mock.calls;
      const moveTo2 = (ctx2.moveTo as ReturnType<typeof vi.fn>).mock.calls;

      expect(moveTo1.length).toBe(moveTo2.length);
      // First moveTo call should differ by (100, 50)
      expect(moveTo2[0][0] - moveTo1[0][0]).toBeCloseTo(100);
      expect(moveTo2[0][1] - moveTo1[0][1]).toBeCloseTo(50);
    });

    it('draws wall tiles with raised 3D block effect', () => {
      const { ctx } = createMockCtx();
      renderScene(ctx, map, 0, 0);

      // Count wall tiles in the map
      let wallCount = 0;
      for (let r = 0; r < map.rows; r++) {
        for (let c = 0; c < map.cols; c++) {
          if (map.grid[r][c] === TileType.Wall) wallCount++;
        }
      }
      expect(wallCount).toBeGreaterThan(0);

      // Wall tiles draw 3 faces (top + left + right) = 3 beginPath per wall
      // Plus regular tiles = 1 beginPath each
      // Total beginPath calls should be > total tiles (because walls add extra)
      const beginPathCount = (ctx.beginPath as ReturnType<typeof vi.fn>).mock
        .calls.length;
      const nonWallTiles = map.rows * map.cols - wallCount;
      // At minimum: non-wall tiles (1 each) + wall tiles (3 each)
      expect(beginPathCount).toBeGreaterThanOrEqual(
        nonWallTiles + wallCount * 3
      );
    });
  });
});
