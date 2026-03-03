import { describe, it, expect } from 'vitest';
import { screenToWorld, hitTestAgents, hitTestReceptionist, hitTest } from './HitTest';
import type { AgentEntity } from './AgentEntity';
import type { ReceptionistState } from './Receptionist';
import { tileToScreen, TILE_HEIGHT } from './IsoMath';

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

describe('screenToWorld', () => {
  it('returns origin when clicking center of canvas with no camera offset', () => {
    const result = screenToWorld(400, 200, 800, 600, { x: 0, y: 0 }, 1);
    expect(result.x).toBe(0);
    expect(result.y).toBe(0);
  });

  it('accounts for camera panning', () => {
    const result = screenToWorld(400, 200, 800, 600, { x: -50, y: -30 }, 1);
    expect(result.x).toBe(50);
    expect(result.y).toBe(30);
  });

  it('accounts for zoom', () => {
    const result = screenToWorld(400, 200, 800, 600, { x: 0, y: 0 }, 2);
    // At 2x zoom: (400 - 400) / 2 = 0, (200 - 200) / 2 = 0
    expect(result.x).toBe(0);
    expect(result.y).toBe(0);
  });

  it('zoomed click off-center is scaled correctly', () => {
    const result = screenToWorld(500, 300, 800, 600, { x: 0, y: 0 }, 2);
    expect(result.x).toBe(50); // (500 - 400) / 2 = 50
    expect(result.y).toBe(50); // (300 - 200) / 2 = 50
  });
});

describe('hitTestAgents', () => {
  it('returns null when no agents', () => {
    expect(hitTestAgents(0, 0, [], 0, 0)).toBeNull();
  });

  it('returns agent when clicking directly on their position', () => {
    const agent = makeAgent({ tilePos: { col: 3, row: 3 } });
    const screen = tileToScreen(3, 3);
    const worldX = screen.x;
    const worldY = screen.y - TILE_HEIGHT / 4;
    const result = hitTestAgents(worldX, worldY, [agent], 0, 0);
    expect(result).toBe(agent);
  });

  it('returns null when clicking far from agents', () => {
    const agent = makeAgent({ tilePos: { col: 3, row: 3 } });
    const result = hitTestAgents(999, 999, [agent], 0, 0);
    expect(result).toBeNull();
  });

  it('returns closest agent when two agents overlap', () => {
    const a1 = makeAgent({ agentId: 'a1', tilePos: { col: 3, row: 3 } });
    const a2 = makeAgent({ agentId: 'a2', tilePos: { col: 3, row: 4 } });
    const screen = tileToScreen(3, 3);
    const worldX = screen.x;
    const worldY = screen.y - TILE_HEIGHT / 4;
    const result = hitTestAgents(worldX, worldY, [a1, a2], 0, 0);
    expect(result?.agentId).toBe('a1');
  });

  it('accounts for offset', () => {
    const agent = makeAgent({ tilePos: { col: 0, row: 0 } });
    const screen = tileToScreen(0, 0);
    const worldX = screen.x + 100;
    const worldY = screen.y - TILE_HEIGHT / 4 + 50;
    const result = hitTestAgents(worldX, worldY, [agent], 100, 50);
    expect(result).toBe(agent);
  });
});

describe('hitTestReceptionist', () => {
  it('returns true when clicking on receptionist position', () => {
    const receptionist = makeReceptionist();
    const screen = tileToScreen(5, 4);
    const worldX = screen.x;
    const worldY = screen.y - TILE_HEIGHT / 4;
    expect(hitTestReceptionist(worldX, worldY, receptionist, 0, 0)).toBe(true);
  });

  it('returns false when clicking far from receptionist', () => {
    const receptionist = makeReceptionist();
    expect(hitTestReceptionist(999, 999, receptionist, 0, 0)).toBe(false);
  });
});

describe('hitTest', () => {
  it('returns agent hit when clicking on agent', () => {
    const agent = makeAgent({ tilePos: { col: 3, row: 3 } });
    const receptionist = makeReceptionist();
    const screen = tileToScreen(3, 3);
    const result = hitTest(
      screen.x, screen.y - TILE_HEIGHT / 4,
      [agent], receptionist, 0, 0,
    );
    expect(result.type).toBe('agent');
    if (result.type === 'agent') {
      expect(result.agent.agentId).toBe('agent-1');
    }
  });

  it('returns receptionist hit when clicking on receptionist', () => {
    const receptionist = makeReceptionist();
    const screen = tileToScreen(5, 4);
    const result = hitTest(
      screen.x, screen.y - TILE_HEIGHT / 4,
      [], receptionist, 0, 0,
    );
    expect(result.type).toBe('receptionist');
  });

  it('returns none when clicking on empty space', () => {
    const receptionist = makeReceptionist();
    const result = hitTest(999, 999, [], receptionist, 0, 0);
    expect(result.type).toBe('none');
  });

  it('prioritises agents over receptionist', () => {
    // Place agent at same position as receptionist
    const agent = makeAgent({ tilePos: { col: 5, row: 4 } });
    const receptionist = makeReceptionist();
    const screen = tileToScreen(5, 4);
    const result = hitTest(
      screen.x, screen.y - TILE_HEIGHT / 4,
      [agent], receptionist, 0, 0,
    );
    expect(result.type).toBe('agent');
  });
});
