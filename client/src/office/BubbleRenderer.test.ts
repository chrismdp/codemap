import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderBubbles, BUBBLE_COLORS } from './BubbleRenderer';
import type { AgentEntity } from './AgentEntity';

function makeAgent(overrides: Partial<AgentEntity> = {}): AgentEntity {
  return {
    agentId: 'agent-1',
    displayName: 'Claude 1',
    state: 'working',
    tilePos: { col: 2, row: 5 },
    deskNumber: 1,
    colorIndex: 0,
    currentCommand: 'Read',
    toolInput: 'types.ts',
    waitingForInput: false,
    isThinking: true,
    lastActivity: Date.now(),
    path: [],
    pathIndex: 0,
    walkProgress: 0,
    walkSpeed: 3,
    ...overrides,
  };
}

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
    roundRect: vi.fn(),
    measureText: vi.fn(() => ({ width: 60 })),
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

describe('BubbleRenderer', () => {
  let ctx: CanvasRenderingContext2D;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it('renders nothing for empty agents array', () => {
    renderBubbles(ctx, [], 0, 0, 0);
    expect((ctx.fillText as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
  });

  it('draws working bubble with tool name and file', () => {
    renderBubbles(ctx, [makeAgent({ state: 'working', currentCommand: 'Read', toolInput: 'types.ts' })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const texts = fillTextCalls.map((c: unknown[]) => c[0] as string);
    expect(texts.some((t) => t.includes('Read'))).toBe(true);
    expect(texts.some((t) => t.includes('types.ts'))).toBe(true);
  });

  it('draws working bubble with only tool name when no toolInput', () => {
    renderBubbles(ctx, [makeAgent({ state: 'working', currentCommand: 'Bash', toolInput: undefined })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const texts = fillTextCalls.map((c: unknown[]) => c[0] as string);
    expect(texts.some((t) => t.includes('Bash'))).toBe(true);
  });

  it('does not draw working bubble when no currentCommand', () => {
    renderBubbles(ctx, [makeAgent({ state: 'working', currentCommand: undefined })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    // No bubble text drawn for working agent with no command
    expect(fillTextCalls).toHaveLength(0);
  });

  it('draws questioning bubble with question mark', () => {
    renderBubbles(ctx, [makeAgent({ state: 'questioning' })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const texts = fillTextCalls.map((c: unknown[]) => c[0] as string);
    expect(texts.some((t) => t === '?')).toBe(true);
  });

  it('draws sleeping zzz animation', () => {
    renderBubbles(ctx, [makeAgent({ state: 'sleeping' })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const texts = fillTextCalls.map((c: unknown[]) => c[0] as string);
    expect(texts.some((t) => t === 'z')).toBe(true);
  });

  it('does not draw bubble for arriving agents', () => {
    renderBubbles(ctx, [makeAgent({ state: 'arriving' })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    expect(fillTextCalls).toHaveLength(0);
  });

  it('does not draw bubble for walking-to-desk agents', () => {
    renderBubbles(ctx, [makeAgent({ state: 'walking-to-desk' })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    expect(fillTextCalls).toHaveLength(0);
  });

  it('draws waiting dots for waiting-at-bus-stop agents', () => {
    renderBubbles(ctx, [makeAgent({ state: 'waiting-at-bus-stop' })], 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const texts = fillTextCalls.map((c: unknown[]) => c[0] as string);
    expect(texts.some((t) => t === '.')).toBe(true);
  });

  it('uses elapsedTime for waiting-at-bus-stop animation — different times differ', () => {
    const ctx1 = createMockCtx();
    const ctx2 = createMockCtx();
    renderBubbles(ctx1, [makeAgent({ state: 'waiting-at-bus-stop' })], 0, 0, 0);
    renderBubbles(ctx2, [makeAgent({ state: 'waiting-at-bus-stop' })], 0, 0, 1.0);
    const y1 = (ctx1.fillText as ReturnType<typeof vi.fn>).mock.calls.map((c: unknown[]) => c[2]);
    const y2 = (ctx2.fillText as ReturnType<typeof vi.fn>).mock.calls.map((c: unknown[]) => c[2]);
    expect(y1).not.toEqual(y2);
  });

  it('renders bubbles for multiple agents', () => {
    const agents = [
      makeAgent({ agentId: 'a1', state: 'working', currentCommand: 'Read', toolInput: 'a.ts' }),
      makeAgent({ agentId: 'a2', state: 'questioning', tilePos: { col: 4, row: 7 } }),
    ];
    renderBubbles(ctx, agents, 0, 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const texts = fillTextCalls.map((c: unknown[]) => c[0] as string);
    // Both agents should have bubbles
    expect(texts.some((t) => t.includes('Read'))).toBe(true);
    expect(texts.some((t) => t === '?')).toBe(true);
  });

  it('applies offset to bubble positions', () => {
    renderBubbles(ctx, [makeAgent({ state: 'questioning' })], 100, 200, 0);
    // The fillText calls should include offset coordinates
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    expect(fillTextCalls.length).toBeGreaterThan(0);
    // Y positions should be shifted by the offset
    const yPositions = fillTextCalls.map((c: unknown[]) => c[2] as number);
    expect(yPositions.every((y: number) => y !== 0)).toBe(true);
  });

  it('exports bubble color constants', () => {
    expect(BUBBLE_COLORS.working).toBeDefined();
    expect(BUBBLE_COLORS.questioning).toBeDefined();
    expect(BUBBLE_COLORS.sleeping).toBeDefined();
  });

  it('uses elapsedTime (seconds) for sleeping animation — consistent rate', () => {
    // After one full cycle (~2π/1.5 ≈ 4.189s), the first z should return
    // to approximately the same position as at t=0.
    const fullCycle = (2 * Math.PI) / 1.5; // ~4.189 seconds
    const ctx0 = createMockCtx();
    const ctxCycle = createMockCtx();
    renderBubbles(ctx0, [makeAgent({ state: 'sleeping' })], 0, 0, 0);
    renderBubbles(ctxCycle, [makeAgent({ state: 'sleeping' })], 0, 0, fullCycle);
    const y0 = (ctx0.fillText as ReturnType<typeof vi.fn>).mock.calls[0][2] as number;
    const yCycle = (ctxCycle.fillText as ReturnType<typeof vi.fn>).mock.calls[0][2] as number;
    // Positions should be approximately equal after a full cycle
    expect(Math.abs(y0 - yCycle)).toBeLessThan(0.01);
  });

  it('uses elapsedTime (seconds) for sleeping animation — different times differ', () => {
    const ctx1 = createMockCtx();
    const ctx2 = createMockCtx();
    renderBubbles(ctx1, [makeAgent({ state: 'sleeping' })], 0, 0, 0);
    renderBubbles(ctx2, [makeAgent({ state: 'sleeping' })], 0, 0, 1.0);
    const y1 = (ctx1.fillText as ReturnType<typeof vi.fn>).mock.calls.map((c: unknown[]) => c[2]);
    const y2 = (ctx2.fillText as ReturnType<typeof vi.fn>).mock.calls.map((c: unknown[]) => c[2]);
    expect(y1).not.toEqual(y2);
  });
});
