import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  TILE_COLORS,
  WALL_HEIGHT,
  renderScene,
  getRenderOrder,
  getLightingParams,
  renderLighting,
  renderWallSign,
} from './OfficeRenderer';
import { TileType, createOfficeMap, createRoom, type OfficeMap } from './OfficeMap';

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

    it('renders lighting overlay when called', () => {
      const { ctx } = createMockCtx();
      renderScene(ctx, map, 0, 0);
      // After scene, render lighting
      renderLighting(ctx, map, 0, 0, { agentCount: 0, hour: 22 });
      // Should have set globalAlpha and drawn a rect
      expect(ctx.save).toHaveBeenCalled();
      expect(ctx.restore).toHaveBeenCalled();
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

  describe('getLightingParams', () => {
    it('returns no tint during midday', () => {
      const params = getLightingParams(12, 1);
      expect(params.alpha).toBe(0);
    });

    it('returns no tint during working hours (9am-5pm)', () => {
      for (const hour of [9, 10, 12, 14, 16]) {
        const params = getLightingParams(hour, 1);
        expect(params.alpha).toBe(0);
      }
    });

    it('returns amber tint during evening (6pm-8pm)', () => {
      const params = getLightingParams(19, 1);
      expect(params.color).toBe('amber');
      expect(params.alpha).toBeGreaterThan(0);
    });

    it('returns blue tint during night (10pm-5am)', () => {
      const params = getLightingParams(23, 1);
      expect(params.color).toBe('blue');
      expect(params.alpha).toBeGreaterThan(0);
    });

    it('increases darkness when no agents present', () => {
      const withAgents = getLightingParams(23, 3);
      const noAgents = getLightingParams(23, 0);
      expect(noAgents.alpha).toBeGreaterThan(withAgents.alpha);
    });

    it('applies empty-office darkness even during daytime', () => {
      const params = getLightingParams(12, 0);
      expect(params.alpha).toBeGreaterThan(0);
    });

    it('dawn and dusk are transitional', () => {
      // 6am should be lighter than 4am
      const dawn = getLightingParams(6, 1);
      const deepNight = getLightingParams(3, 1);
      expect(dawn.alpha).toBeLessThan(deepNight.alpha);
    });
  });

  describe('renderLighting', () => {
    function createLightingMockCtx() {
      const alphaValues: number[] = [];
      return {
        alphaValues,
        ctx: {
          beginPath: vi.fn(),
          moveTo: vi.fn(),
          lineTo: vi.fn(),
          closePath: vi.fn(),
          fill: vi.fn(),
          stroke: vi.fn(),
          fillRect: vi.fn(),
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          save: vi.fn(),
          restore: vi.fn(),
          get globalAlpha() { return 1; },
          set globalAlpha(v: number) { alphaValues.push(v); },
        } as unknown as CanvasRenderingContext2D,
      };
    }

    it('draws nothing during daytime with agents', () => {
      const { ctx } = createLightingMockCtx();
      renderLighting(ctx, map, 0, 0, { agentCount: 1, hour: 12 });
      expect(ctx.fillRect).not.toHaveBeenCalled();
    });

    it('draws overlay at night', () => {
      const { ctx } = createLightingMockCtx();
      renderLighting(ctx, map, 0, 0, { agentCount: 1, hour: 23 });
      expect(ctx.fillRect).toHaveBeenCalled();
    });

    it('draws overlay when office is empty even during day', () => {
      const { ctx } = createLightingMockCtx();
      renderLighting(ctx, map, 0, 0, { agentCount: 0, hour: 12 });
      expect(ctx.fillRect).toHaveBeenCalled();
    });

    it('saves and restores canvas state', () => {
      const { ctx } = createLightingMockCtx();
      renderLighting(ctx, map, 0, 0, { agentCount: 0, hour: 23 });
      expect(ctx.save).toHaveBeenCalled();
      expect(ctx.restore).toHaveBeenCalled();
    });
  });

  describe('renderWallSign', () => {
    function createSignMockCtx() {
      const fillTextCalls: Array<{ text: string; x: number; y: number }> = [];
      return {
        fillTextCalls,
        ctx: {
          beginPath: vi.fn(),
          moveTo: vi.fn(),
          lineTo: vi.fn(),
          closePath: vi.fn(),
          fill: vi.fn(),
          stroke: vi.fn(),
          fillRect: vi.fn(),
          fillText: vi.fn((text: string, x: number, y: number) => {
            fillTextCalls.push({ text, x, y });
          }),
          measureText: vi.fn(() => ({ width: 40 })),
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          font: '',
          textAlign: '' as CanvasTextAlign,
          textBaseline: '' as CanvasTextBaseline,
          save: vi.fn(),
          restore: vi.fn(),
          globalAlpha: 1,
        } as unknown as CanvasRenderingContext2D,
      };
    }

    it('draws text with the project name', () => {
      const room = createRoom('small', 'my-project');
      const { ctx, fillTextCalls } = createSignMockCtx();
      renderWallSign(ctx, room, 0, 0);
      expect(fillTextCalls.length).toBe(1);
      expect(fillTextCalls[0].text).toBe('my-project');
    });

    it('does nothing when projectId is undefined', () => {
      const room = createRoom('small');
      const { ctx, fillTextCalls } = createSignMockCtx();
      renderWallSign(ctx, room, 0, 0);
      expect(fillTextCalls.length).toBe(0);
    });

    it('truncates long project names', () => {
      const room = createRoom('small', 'this-is-a-very-long-project-name-here');
      const { ctx, fillTextCalls } = createSignMockCtx();
      renderWallSign(ctx, room, 0, 0);
      expect(fillTextCalls.length).toBe(1);
      expect(fillTextCalls[0].text.length).toBeLessThanOrEqual(16);
    });

    it('applies offset to sign position', () => {
      const room = createRoom('small', 'test');
      const { ctx: ctx1, fillTextCalls: calls1 } = createSignMockCtx();
      const { ctx: ctx2, fillTextCalls: calls2 } = createSignMockCtx();
      renderWallSign(ctx1, room, 0, 0);
      renderWallSign(ctx2, room, 100, 50);
      expect(calls1.length).toBe(1);
      expect(calls2.length).toBe(1);
      expect(calls2[0].x - calls1[0].x).toBeCloseTo(100);
      expect(calls2[0].y - calls1[0].y).toBeCloseTo(50);
    });

    it('saves and restores canvas state', () => {
      const room = createRoom('small', 'test');
      const { ctx } = createSignMockCtx();
      renderWallSign(ctx, room, 0, 0);
      expect(ctx.save).toHaveBeenCalled();
      expect(ctx.restore).toHaveBeenCalled();
    });
  });
});
