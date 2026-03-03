import { describe, it, expect, vi } from 'vitest';
import { renderBusStopFurniture, BUS_STOP_SIGN_COLOR, BUS_STOP_BENCH_COLOR } from './BusStop';

function createMockCtx() {
  return {
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    closePath: vi.fn(),
    fillText: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    roundRect: vi.fn(),
    measureText: vi.fn(() => ({ width: 30 })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    font: '',
    textAlign: '' as CanvasTextAlign,
    textBaseline: '' as CanvasTextBaseline,
    save: vi.fn(),
    restore: vi.fn(),
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

describe('BusStop', () => {
  describe('renderBusStopFurniture', () => {
    it('does not throw when rendering', () => {
      const ctx = createMockCtx();
      expect(() => renderBusStopFurniture(ctx, { col: 5, row: 1 }, 0, 0)).not.toThrow();
    });

    it('draws something to the canvas', () => {
      const ctx = createMockCtx();
      renderBusStopFurniture(ctx, { col: 5, row: 1 }, 0, 0);
      // Uses fillRect for rectangles (pole, sign, bench)
      expect((ctx.fillRect as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    });

    it('draws the bus stop sign pole', () => {
      const ctx = createMockCtx();
      renderBusStopFurniture(ctx, { col: 5, row: 1 }, 0, 0);
      // Sign pole uses fillRect
      expect((ctx.fillRect as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    });

    it('draws "BUS" text on the sign', () => {
      const ctx = createMockCtx();
      renderBusStopFurniture(ctx, { col: 5, row: 1 }, 0, 0);
      const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
      const texts = fillTextCalls.map((c: unknown[]) => c[0] as string);
      expect(texts).toContain('BUS');
    });

    it('applies offset to drawing positions', () => {
      const ctx1 = createMockCtx();
      const ctx2 = createMockCtx();
      renderBusStopFurniture(ctx1, { col: 5, row: 1 }, 0, 0);
      renderBusStopFurniture(ctx2, { col: 5, row: 1 }, 100, 50);
      // fillRect calls should differ by offset
      const rects1 = (ctx1.fillRect as ReturnType<typeof vi.fn>).mock.calls;
      const rects2 = (ctx2.fillRect as ReturnType<typeof vi.fn>).mock.calls;
      expect(rects1.length).toBe(rects2.length);
      expect(rects2[0][0] - rects1[0][0]).toBeCloseTo(100);
      expect(rects2[0][1] - rects1[0][1]).toBeCloseTo(50);
    });

    it('exports colour constants', () => {
      expect(typeof BUS_STOP_SIGN_COLOR).toBe('string');
      expect(typeof BUS_STOP_BENCH_COLOR).toBe('string');
    });
  });
});
