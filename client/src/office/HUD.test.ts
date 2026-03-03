import { describe, it, expect } from 'vitest';
import { renderHUD, type HUDState, type DebugData } from './HUD';
import type { AgentEntity } from './AgentEntity';
import type { ReceptionistState } from './Receptionist';

// Minimal canvas context mock that tracks draw calls
function createMockCtx() {
  const calls: { method: string; args: unknown[] }[] = [];

  const handler: ProxyHandler<Record<string, unknown>> = {
    get(_target, prop: string) {
      if (prop === '_calls') return calls;
      if (prop === 'roundRect') return (...args: unknown[]) => calls.push({ method: 'roundRect', args });
      if (prop === 'measureText') return (text: string) => {
        calls.push({ method: 'measureText', args: [text] });
        return { width: text.length * 7 }; // ~7px per char
      };
      // Return a function for any method
      return (...args: unknown[]) => {
        calls.push({ method: prop, args });
      };
    },
    set(_target, prop: string, value: unknown) {
      calls.push({ method: `set:${prop}`, args: [value] });
      return true;
    },
  };

  return new Proxy({} as Record<string, unknown>, handler) as unknown as CanvasRenderingContext2D & { _calls: typeof calls };
}

function makeAgent(overrides: Partial<AgentEntity> = {}): AgentEntity {
  return {
    agentId: 'agent-1',
    displayName: 'Claude 1',
    state: 'working',
    tilePos: { col: 3, row: 3 },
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

function makeReceptionist(overrides: Partial<ReceptionistState> = {}): ReceptionistState {
  return {
    tilePos: { col: 5, row: 4 },
    isGreeting: false,
    greetingTimer: 0,
    idleFrame: 0,
    ...overrides,
  };
}

describe('renderHUD', () => {
  it('renders connection dot and agent count for basic state', () => {
    const ctx = createMockCtx();
    const state: HUDState = {
      connectionStatus: 'connected',
      agentCount: 2,
      selected: { type: 'none' },
    };
    renderHUD(ctx, 800, 600, state);

    // Check that arc was called (connection dot)
    const arcs = ctx._calls.filter(c => c.method === 'arc');
    expect(arcs.length).toBeGreaterThanOrEqual(1);

    // Check agent count text was rendered
    const fillTexts = ctx._calls.filter(c => c.method === 'fillText');
    const agentCountText = fillTexts.find(c => (c.args[0] as string).includes('2 agents'));
    expect(agentCountText).toBeDefined();
  });

  it('renders singular "agent" for count of 1', () => {
    const ctx = createMockCtx();
    const state: HUDState = {
      connectionStatus: 'connected',
      agentCount: 1,
      selected: { type: 'none' },
    };
    renderHUD(ctx, 800, 600, state);

    const fillTexts = ctx._calls.filter(c => c.method === 'fillText');
    const agentCountText = fillTexts.find(c => (c.args[0] as string).includes('1 agent'));
    expect(agentCountText).toBeDefined();
    // Should NOT say "1 agents"
    const wrongText = fillTexts.find(c => (c.args[0] as string).includes('1 agents'));
    expect(wrongText).toBeUndefined();
  });

  it('renders agent detail panel when agent is selected', () => {
    const ctx = createMockCtx();
    const agent = makeAgent({ currentCommand: 'Read', toolInput: 'server/types.ts' });
    const state: HUDState = {
      connectionStatus: 'connected',
      agentCount: 1,
      selected: { type: 'agent', agent },
      selectedAgent: agent,
    };
    renderHUD(ctx, 800, 600, state);

    const fillTexts = ctx._calls.filter(c => c.method === 'fillText');
    const texts = fillTexts.map(c => c.args[0] as string);
    // Should contain agent name and details
    expect(texts).toContain('Claude 1');
    expect(texts.some(t => t.includes('Read'))).toBe(true);
    expect(texts.some(t => t.includes('types.ts'))).toBe(true);
  });

  it('renders receptionist panel with debug data', () => {
    const ctx = createMockCtx();
    const receptionist = makeReceptionist();
    const debugData: DebugData = {
      uptime: 3700,
      connectedClients: 3,
      totalEventsReceived: 142,
    };
    const state: HUDState = {
      connectionStatus: 'connected',
      agentCount: 0,
      selected: { type: 'receptionist' },
      receptionistState: receptionist,
      debugData,
    };
    renderHUD(ctx, 800, 600, state);

    const fillTexts = ctx._calls.filter(c => c.method === 'fillText');
    const texts = fillTexts.map(c => c.args[0] as string);
    expect(texts).toContain('Receptionist');
    expect(texts.some(t => t.includes('3'))).toBe(true); // clients
    expect(texts.some(t => t.includes('142'))).toBe(true); // events
  });

  it('uses correct status colors', () => {
    const ctx = createMockCtx();
    const state: HUDState = {
      connectionStatus: 'disconnected',
      agentCount: 0,
      selected: { type: 'none' },
    };
    renderHUD(ctx, 800, 600, state);

    const fills = ctx._calls.filter(c => c.method === 'set:fillStyle');
    expect(fills.some(c => c.args[0] === '#ef4444')).toBe(true);
  });

  it('shows waiting-for-input indicator for questioning agent', () => {
    const ctx = createMockCtx();
    const agent = makeAgent({ state: 'questioning', waitingForInput: true });
    const state: HUDState = {
      connectionStatus: 'connected',
      agentCount: 1,
      selected: { type: 'agent', agent },
      selectedAgent: agent,
    };
    renderHUD(ctx, 800, 600, state);

    const fillTexts = ctx._calls.filter(c => c.method === 'fillText');
    const texts = fillTexts.map(c => c.args[0] as string);
    expect(texts.some(t => t.includes('Waiting for input'))).toBe(true);
  });

  it('does not render panel when nothing is selected', () => {
    const ctx = createMockCtx();
    const state: HUDState = {
      connectionStatus: 'connected',
      agentCount: 0,
      selected: { type: 'none' },
    };
    renderHUD(ctx, 800, 600, state);

    const fillTexts = ctx._calls.filter(c => c.method === 'fillText');
    const texts = fillTexts.map(c => c.args[0] as string);
    // Should not contain panel title text like agent names
    expect(texts).not.toContain('Claude 1');
    expect(texts).not.toContain('Receptionist');
  });
});
