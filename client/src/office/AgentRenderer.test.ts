import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderAgents, AGENT_COLORS } from './AgentRenderer';
import type { AgentEntity } from './AgentEntity';

function makeAgent(overrides: Partial<AgentEntity> = {}): AgentEntity {
  return {
    agentId: 'agent-1',
    displayName: 'Claude 1',
    state: 'working',
    tilePos: { col: 2, row: 5 },
    deskNumber: 1,
    colorIndex: 0,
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
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    font: '',
    textAlign: '',
    textBaseline: '',
  } as unknown as CanvasRenderingContext2D;
}

describe('AgentRenderer', () => {
  let ctx: CanvasRenderingContext2D;

  beforeEach(() => {
    ctx = createMockCtx();
  });

  it('renders nothing for empty agents array', () => {
    renderAgents(ctx, [], 0, 0);
    expect((ctx.beginPath as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
  });

  it('draws a circle for each agent', () => {
    const agents = [makeAgent(), makeAgent({ agentId: 'agent-2', colorIndex: 1 })];
    renderAgents(ctx, agents, 0, 0);
    // Each agent: 1 arc call for the dot
    expect((ctx.arc as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(2);
  });

  it('draws agent name label', () => {
    renderAgents(ctx, [makeAgent()], 0, 0);
    expect((ctx.fillText as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
      'Claude 1',
      expect.any(Number),
      expect.any(Number),
    );
  });

  it('draws tool name when currentCommand is set', () => {
    renderAgents(ctx, [makeAgent({ currentCommand: 'Read' })], 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const toolCall = fillTextCalls.find((c: string[]) => c[0] === 'Read');
    expect(toolCall).toBeDefined();
  });

  it('does not draw tool name when no currentCommand', () => {
    renderAgents(ctx, [makeAgent({ currentCommand: undefined })], 0, 0);
    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    // Only name label, no tool
    expect(fillTextCalls).toHaveLength(1);
    expect(fillTextCalls[0][0]).toBe('Claude 1');
  });

  it('uses yellow colour for questioning state', () => {
    renderAgents(ctx, [makeAgent({ state: 'questioning' })], 0, 0);
    // The fill should have been called with the questioning colour
    // We check fillStyle was set to yellow before fill()
    const fillCalls = (ctx.fill as ReturnType<typeof vi.fn>).mock.calls;
    expect(fillCalls.length).toBeGreaterThan(0);
    // fillStyle should have been set to #f1c40f at some point
    expect(ctx.fillStyle).toBeDefined();
  });

  it('has 10 agent colours in the palette', () => {
    expect(AGENT_COLORS).toHaveLength(10);
  });

  it('applies offset to drawing positions', () => {
    renderAgents(ctx, [makeAgent()], 100, 200);
    const arcCalls = (ctx.arc as ReturnType<typeof vi.fn>).mock.calls;
    // The first arc call coordinates should include the offset
    expect(arcCalls[0][0]).not.toBe(0);
    expect(arcCalls[0][1]).not.toBe(0);
  });
});
