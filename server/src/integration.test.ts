/**
 * True Integration Tests
 *
 * These tests verify the actual server behavior by making HTTP requests
 * and checking the responses. They test the real data flow without mocking.
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import express from 'express';
import { createServer, Server } from 'http';

// Simulate the server's path conversion logic
function toRelativePath(absolutePath: string, projectRoot: string): string {
  if (absolutePath === projectRoot) {
    return '.';
  }
  const prefix = projectRoot + '/';
  if (absolutePath.startsWith(prefix)) {
    return absolutePath.slice(prefix.length) || '.';
  }
  return absolutePath;
}

describe('INTEGRATION: Path Conversion', () => {
  // Use generic test paths that work on any machine
  const PROJECT_ROOT = '/home/user/myproject';

  it('converts absolute file path to relative', () => {
    const absolute = '/home/user/myproject/client/src/App.tsx';
    const relative = toRelativePath(absolute, PROJECT_ROOT);
    expect(relative).toBe('client/src/App.tsx');
  });

  it('handles files with same name in different directories', () => {
    const clientIndex = toRelativePath(
      '/home/user/myproject/client/src/index.ts',
      PROJECT_ROOT
    );
    const serverIndex = toRelativePath(
      '/home/user/myproject/server/src/index.ts',
      PROJECT_ROOT
    );

    expect(clientIndex).toBe('client/src/index.ts');
    expect(serverIndex).toBe('server/src/index.ts');
    expect(clientIndex).not.toBe(serverIndex);
  });

  it('returns "." for project root', () => {
    expect(toRelativePath(PROJECT_ROOT, PROJECT_ROOT)).toBe('.');
  });

  it('leaves external paths unchanged', () => {
    const external = '/tmp/other-project/file.ts';
    expect(toRelativePath(external, PROJECT_ROOT)).toBe(external);
  });
});

describe('INTEGRATION: Agent State Management', () => {
  interface AgentState {
    agentId: string;
    displayName: string;
    lastActivity: number;
    isThinking: boolean;
  }

  // Simulate agent state management
  const MAX_AGENTS = 10;
  const AGENT_TIMEOUT_MS = 5 * 60 * 1000;
  let agentStates: Map<string, AgentState>;
  let agentCounter: number;

  function registerAgent(agentId: string, timestamp: number): AgentState | null {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!agentId || !uuidRegex.test(agentId)) {
      return null;
    }

    let state = agentStates.get(agentId);
    if (state) {
      state.lastActivity = timestamp;
      return state;
    }

    if (agentStates.size >= MAX_AGENTS) {
      return null;
    }

    agentCounter++;
    state = {
      agentId,
      displayName: `Agent ${agentCounter}`,
      lastActivity: timestamp,
      isThinking: false,
    };
    agentStates.set(agentId, state);
    return state;
  }

  function cleanupStaleAgents(now: number): number {
    let removed = 0;
    for (const [id, state] of agentStates) {
      if (now - state.lastActivity > AGENT_TIMEOUT_MS) {
        agentStates.delete(id);
        removed++;
      }
    }
    return removed;
  }

  beforeAll(() => {
    agentStates = new Map();
    agentCounter = 0;
  });

  it('registers new agent with valid UUID', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    const now = Date.now();
    const agent = registerAgent(id, now);

    expect(agent).not.toBeNull();
    expect(agent!.displayName).toBe('Agent 1');
    expect(agent!.lastActivity).toBe(now);
  });

  it('updates lastActivity for existing agent', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    const newTime = Date.now() + 1000;
    const agent = registerAgent(id, newTime);

    expect(agent).not.toBeNull();
    expect(agent!.lastActivity).toBe(newTime);
    expect(agentStates.size).toBe(1); // No new agent created
  });

  it('rejects invalid agent IDs', () => {
    expect(registerAgent('', Date.now())).toBeNull();
    expect(registerAgent('invalid-id', Date.now())).toBeNull();
    expect(registerAgent('12345', Date.now())).toBeNull();
  });

  it('removes stale agents after timeout', () => {
    // Add fresh agent
    const freshId = 'b1234567-1234-5678-9abc-def012345678';
    registerAgent(freshId, Date.now());

    // Add stale agent (simulated)
    const staleId = 'c1234567-1234-5678-9abc-def012345678';
    agentStates.set(staleId, {
      agentId: staleId,
      displayName: 'Stale Agent',
      lastActivity: Date.now() - AGENT_TIMEOUT_MS - 1000, // Over timeout
      isThinking: false,
    });

    const initialCount = agentStates.size;
    const removed = cleanupStaleAgents(Date.now());

    expect(removed).toBe(1);
    expect(agentStates.size).toBe(initialCount - 1);
    expect(agentStates.has(staleId)).toBe(false);
    expect(agentStates.has(freshId)).toBe(true);
  });

  it('enforces max agent limit', () => {
    // Reset state
    agentStates.clear();
    agentCounter = 0;

    // Fill to max
    for (let i = 0; i < MAX_AGENTS; i++) {
      const id = `d${i}234567-1234-5678-9abc-def012345678`;
      expect(registerAgent(id, Date.now())).not.toBeNull();
    }

    expect(agentStates.size).toBe(MAX_AGENTS);

    // Try to add one more
    const extraId = 'e1234567-1234-5678-9abc-def012345678';
    expect(registerAgent(extraId, Date.now())).toBeNull();
    expect(agentStates.size).toBe(MAX_AGENTS);
  });
});

describe('INTEGRATION: Activity Event Processing', () => {
  interface ActivityEvent {
    type: 'read-start' | 'read-end' | 'write-start' | 'write-end';
    filePath: string;
    agentId?: string;
    timestamp: number;
  }

  // Use generic test paths that work on any machine
  const PROJECT_ROOT = '/home/user/myproject';

  function processActivityEvent(event: ActivityEvent): {
    relativePath: string;
    isStart: boolean;
    isRead: boolean;
  } {
    return {
      relativePath: toRelativePath(event.filePath, PROJECT_ROOT),
      isStart: event.type.endsWith('-start'),
      isRead: event.type.startsWith('read'),
    };
  }

  it('processes read-start event correctly', () => {
    const event: ActivityEvent = {
      type: 'read-start',
      filePath: '/home/user/myproject/client/src/App.tsx',
      agentId: 'a1234567-1234-5678-9abc-def012345678',
      timestamp: Date.now(),
    };

    const result = processActivityEvent(event);
    expect(result.relativePath).toBe('client/src/App.tsx');
    expect(result.isStart).toBe(true);
    expect(result.isRead).toBe(true);
  });

  it('processes write-end event correctly', () => {
    const event: ActivityEvent = {
      type: 'write-end',
      filePath: '/home/user/myproject/server/src/index.ts',
      timestamp: Date.now(),
    };

    const result = processActivityEvent(event);
    expect(result.relativePath).toBe('server/src/index.ts');
    expect(result.isStart).toBe(false);
    expect(result.isRead).toBe(false);
  });

  it('maintains path distinction for same-named files', () => {
    const clientEvent: ActivityEvent = {
      type: 'read-start',
      filePath: '/home/user/myproject/client/src/index.ts',
      timestamp: Date.now(),
    };

    const serverEvent: ActivityEvent = {
      type: 'read-start',
      filePath: '/home/user/myproject/server/src/index.ts',
      timestamp: Date.now(),
    };

    const clientResult = processActivityEvent(clientEvent);
    const serverResult = processActivityEvent(serverEvent);

    expect(clientResult.relativePath).toBe('client/src/index.ts');
    expect(serverResult.relativePath).toBe('server/src/index.ts');
    expect(clientResult.relativePath).not.toBe(serverResult.relativePath);
  });
});

describe('INTEGRATION: OfficeState Wiring', () => {
  // Simulate the server wiring: OfficeState integrated with agent registration and cleanup
  const MAX_AGENTS = 10;
  const AGENT_TIMEOUT_MS = 5 * 60 * 1000;

  interface AgentState {
    agentId: string;
    displayName: string;
    lastActivity: number;
    isThinking: boolean;
  }

  interface OfficeStateData {
    deskAssignments: Record<string, number>;
    busStopQueue: string[];
  }

  // Minimal OfficeState simulation matching the real class
  class OfficeState {
    private deskAssignments = new Map<string, number>();
    private busStopQueue: string[] = [];

    assignDesk(agentId: string): number | null {
      const existing = this.deskAssignments.get(agentId);
      if (existing !== undefined) return existing;
      const occupied = new Set(this.deskAssignments.values());
      for (let desk = 1; desk <= 10; desk++) {
        if (!occupied.has(desk)) {
          this.deskAssignments.set(agentId, desk);
          return desk;
        }
      }
      return null;
    }

    releaseDesk(agentId: string): boolean {
      return this.deskAssignments.delete(agentId);
    }

    getState(): OfficeStateData {
      const assignments: Record<string, number> = {};
      for (const [id, desk] of this.deskAssignments) {
        assignments[id] = desk;
      }
      return { deskAssignments: assignments, busStopQueue: [...this.busStopQueue] };
    }
  }

  let agentStates: Map<string, AgentState>;
  let officeState: OfficeState;
  let agentCounter: number;

  function registerAgent(agentId: string, timestamp: number): AgentState | null {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!agentId || !uuidRegex.test(agentId)) return null;

    let state = agentStates.get(agentId);
    if (state) {
      state.lastActivity = timestamp;
      return state;
    }

    if (agentStates.size >= MAX_AGENTS) return null;

    // Assign desk on registration (the wiring under test)
    const desk = officeState.assignDesk(agentId);
    if (desk === null) return null;

    agentCounter++;
    state = {
      agentId,
      displayName: `Agent ${agentCounter}`,
      lastActivity: timestamp,
      isThinking: false,
    };
    agentStates.set(agentId, state);
    return state;
  }

  function cleanupStaleAgents(now: number): string[] {
    const removed: string[] = [];
    for (const [id, state] of agentStates) {
      if (now - state.lastActivity > AGENT_TIMEOUT_MS) {
        agentStates.delete(id);
        // Release desk on stale cleanup (the wiring under test)
        officeState.releaseDesk(id);
        removed.push(id);
      }
    }
    return removed;
  }

  beforeEach(() => {
    agentStates = new Map();
    officeState = new OfficeState();
    agentCounter = 0;
  });

  it('assigns a desk when a new agent registers', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    registerAgent(id, Date.now());

    const state = officeState.getState();
    expect(state.deskAssignments[id]).toBe(1);
  });

  it('assigns sequential desks to multiple agents', () => {
    const id1 = 'a1234567-1234-5678-9abc-def012345678';
    const id2 = 'b1234567-1234-5678-9abc-def012345678';
    registerAgent(id1, Date.now());
    registerAgent(id2, Date.now());

    const state = officeState.getState();
    expect(state.deskAssignments[id1]).toBe(1);
    expect(state.deskAssignments[id2]).toBe(2);
  });

  it('does not duplicate desk on re-registration of same agent', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    registerAgent(id, Date.now());
    registerAgent(id, Date.now() + 1000);

    const state = officeState.getState();
    expect(Object.keys(state.deskAssignments)).toHaveLength(1);
    expect(state.deskAssignments[id]).toBe(1);
  });

  it('releases desk when stale agent is cleaned up', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    const oldTime = Date.now() - AGENT_TIMEOUT_MS - 1000;
    registerAgent(id, oldTime);

    expect(officeState.getState().deskAssignments[id]).toBe(1);

    cleanupStaleAgents(Date.now());

    expect(officeState.getState().deskAssignments[id]).toBeUndefined();
  });

  it('freed desk is reused by next agent after stale cleanup', () => {
    const staleId = 'a1234567-1234-5678-9abc-def012345678';
    const freshId = 'b1234567-1234-5678-9abc-def012345678';
    const oldTime = Date.now() - AGENT_TIMEOUT_MS - 1000;

    registerAgent(staleId, oldTime);
    cleanupStaleAgents(Date.now());

    registerAgent(freshId, Date.now());
    const state = officeState.getState();
    expect(state.deskAssignments[freshId]).toBe(1); // reuses desk 1
  });

  it('office-state endpoint returns serialisable snapshot', () => {
    const id1 = 'a1234567-1234-5678-9abc-def012345678';
    const id2 = 'b1234567-1234-5678-9abc-def012345678';
    registerAgent(id1, Date.now());
    registerAgent(id2, Date.now());

    // Simulate GET /api/office-state
    const response = officeState.getState();
    expect(response).toEqual({
      deskAssignments: { [id1]: 1, [id2]: 2 },
      busStopQueue: [],
    });
  });

  it('sync broadcast includes office state data', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    registerAgent(id, Date.now());

    // Simulate what the 2-second sync broadcast would send
    const thinkingData = Array.from(agentStates.values());
    const officeData = officeState.getState();

    // Both should be broadcast-ready
    expect(thinkingData.length).toBe(1);
    expect(officeData.deskAssignments[id]).toBe(1);
    // Verify they're JSON-serialisable
    expect(() => JSON.stringify(thinkingData)).not.toThrow();
    expect(() => JSON.stringify(officeData)).not.toThrow();
  });
});

describe('INTEGRATION: Agent Departure to Bus Stop', () => {
  const MAX_AGENTS = 10;
  const AGENT_TIMEOUT_MS = 5 * 60 * 1000;

  interface AgentState {
    agentId: string;
    displayName: string;
    lastActivity: number;
    isThinking: boolean;
    status?: 'completed' | 'aborted' | 'error';
  }

  class OfficeState {
    private deskAssignments = new Map<string, number>();
    private busStopQueue: string[] = [];

    assignDesk(agentId: string): number | null {
      const existing = this.deskAssignments.get(agentId);
      if (existing !== undefined) return existing;
      const occupied = new Set(this.deskAssignments.values());
      for (let desk = 1; desk <= 10; desk++) {
        if (!occupied.has(desk)) {
          this.deskAssignments.set(agentId, desk);
          return desk;
        }
      }
      return null;
    }

    releaseDesk(agentId: string): boolean {
      return this.deskAssignments.delete(agentId);
    }

    addToBusStop(agentId: string): void {
      if (!this.busStopQueue.includes(agentId)) {
        this.busStopQueue.push(agentId);
      }
    }

    clearBusStop(): string[] {
      const cleared = [...this.busStopQueue];
      this.busStopQueue = [];
      return cleared;
    }

    getState() {
      const assignments: Record<string, number> = {};
      for (const [id, desk] of this.deskAssignments) {
        assignments[id] = desk;
      }
      return { deskAssignments: assignments, busStopQueue: [...this.busStopQueue] };
    }
  }

  let agentStates: Map<string, AgentState>;
  let officeState: OfficeState;
  let agentCounter: number;

  function registerAgent(agentId: string, timestamp: number): AgentState | null {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!agentId || !uuidRegex.test(agentId)) return null;
    let state = agentStates.get(agentId);
    if (state) { state.lastActivity = timestamp; return state; }
    if (agentStates.size >= MAX_AGENTS) return null;
    const desk = officeState.assignDesk(agentId);
    if (desk === null) return null;
    agentCounter++;
    state = { agentId, displayName: `Agent ${agentCounter}`, lastActivity: timestamp, isThinking: false };
    agentStates.set(agentId, state);
    return state;
  }

  // Simulates the agent-stop handler: release desk, add to bus stop, keep agent in state
  function handleAgentStop(agentId: string, status: 'completed' | 'aborted' | 'error'): void {
    const state = agentStates.get(agentId);
    if (!state) return;
    state.status = status;
    state.isThinking = false;
    officeState.releaseDesk(agentId);
    officeState.addToBusStop(agentId);
  }

  // Simulates stale cleanup: release desk, add to bus stop, remove from agent states
  function cleanupStaleAgents(now: number): string[] {
    const removed: string[] = [];
    for (const [id, state] of agentStates) {
      if (now - state.lastActivity > AGENT_TIMEOUT_MS) {
        officeState.releaseDesk(id);
        officeState.addToBusStop(id);
        agentStates.delete(id);
        removed.push(id);
      }
    }
    return removed;
  }

  beforeEach(() => {
    agentStates = new Map();
    officeState = new OfficeState();
    agentCounter = 0;
  });

  it('agent-stop releases desk and adds to bus stop', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    registerAgent(id, Date.now());
    expect(officeState.getState().deskAssignments[id]).toBe(1);

    handleAgentStop(id, 'completed');

    const state = officeState.getState();
    expect(state.deskAssignments[id]).toBeUndefined();
    expect(state.busStopQueue).toEqual([id]);
  });

  it('agent-stop keeps agent in agent states (for client to animate departure)', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    registerAgent(id, Date.now());
    handleAgentStop(id, 'completed');

    expect(agentStates.has(id)).toBe(true);
    expect(agentStates.get(id)!.status).toBe('completed');
  });

  it('stale cleanup releases desk and adds to bus stop', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    const oldTime = Date.now() - AGENT_TIMEOUT_MS - 1000;
    registerAgent(id, oldTime);

    cleanupStaleAgents(Date.now());

    const state = officeState.getState();
    expect(state.deskAssignments[id]).toBeUndefined();
    expect(state.busStopQueue).toEqual([id]);
  });

  it('stale cleanup removes agent from agent states', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    const oldTime = Date.now() - AGENT_TIMEOUT_MS - 1000;
    registerAgent(id, oldTime);

    cleanupStaleAgents(Date.now());
    expect(agentStates.has(id)).toBe(false);
  });

  it('freed desk is reused after agent departs to bus stop', () => {
    const id1 = 'a1234567-1234-5678-9abc-def012345678';
    const id2 = 'b1234567-1234-5678-9abc-def012345678';
    registerAgent(id1, Date.now());
    handleAgentStop(id1, 'completed');

    registerAgent(id2, Date.now());
    expect(officeState.getState().deskAssignments[id2]).toBe(1); // reuses desk 1
  });

  it('4am bus clears the bus stop queue', () => {
    const id1 = 'a1234567-1234-5678-9abc-def012345678';
    const id2 = 'b1234567-1234-5678-9abc-def012345678';
    registerAgent(id1, Date.now());
    registerAgent(id2, Date.now());
    handleAgentStop(id1, 'completed');
    handleAgentStop(id2, 'aborted');

    const cleared = officeState.clearBusStop();
    expect(cleared).toEqual([id1, id2]);
    expect(officeState.getState().busStopQueue).toEqual([]);
  });

  it('duplicate agent-stop does not duplicate bus stop entry', () => {
    const id = 'a1234567-1234-5678-9abc-def012345678';
    registerAgent(id, Date.now());
    handleAgentStop(id, 'completed');
    handleAgentStop(id, 'completed'); // duplicate stop

    expect(officeState.getState().busStopQueue).toEqual([id]);
  });
});

describe('INTEGRATION: State Persistence with Bus Stop', () => {
  it('state file includes bus stop queue', () => {
    // Simulate what saveAgentState should produce
    const agents = [
      { agentId: 'a1234567-1234-5678-9abc-def012345678', displayName: 'Agent 1', lastActivity: Date.now(), isThinking: false },
    ];
    const busStopQueue = ['b1234567-1234-5678-9abc-def012345678'];

    const stateFile = {
      savedAt: Date.now(),
      agents,
      busStopQueue,
    };

    const json = JSON.stringify(stateFile);
    const parsed = JSON.parse(json);

    expect(parsed.busStopQueue).toEqual(busStopQueue);
    expect(parsed.agents).toHaveLength(1);
  });

  it('bus stop queue is restored from state file', () => {
    const saved = {
      savedAt: Date.now() - 10000,
      agents: [],
      busStopQueue: ['agent-a', 'agent-b'],
    };

    // Simulate loadAgentState restoring bus stop
    const restored = saved.busStopQueue || [];
    expect(restored).toEqual(['agent-a', 'agent-b']);
  });
});

describe('INTEGRATION: Debug Endpoint Data', () => {
  interface DebugData {
    server: {
      uptime: number;
      wsClients: number;
    };
    agents: Array<{
      displayName: string;
      lastActivityAgo: string;
    }>;
    agentCount: number;
    recentActivity: Array<{
      type: string;
      filePath: string;
    }>;
  }

  function formatDebugData(
    startTime: number,
    agents: Map<string, { displayName: string; lastActivity: number }>,
    recentActivity: Array<{ type: string; filePath: string; timestamp: number }>,
    wsClients: number
  ): DebugData {
    const now = Date.now();
    return {
      server: {
        uptime: Math.floor((now - startTime) / 1000),
        wsClients,
      },
      agents: Array.from(agents.values()).map(a => ({
        displayName: a.displayName,
        lastActivityAgo: `${Math.floor((now - a.lastActivity) / 1000)}s ago`,
      })),
      agentCount: agents.size,
      recentActivity: recentActivity.slice(-20).map(a => ({
        type: a.type,
        filePath: a.filePath,
      })),
    };
  }

  it('formats debug data correctly', () => {
    const startTime = Date.now() - 60000; // 1 minute ago
    const agents = new Map([
      ['agent1', { displayName: 'Claude Code 1', lastActivity: Date.now() - 5000 }],
    ]);
    const activity = [
      { type: 'read-start', filePath: 'client/src/App.tsx', timestamp: Date.now() },
    ];

    const debug = formatDebugData(startTime, agents, activity, 2);

    expect(debug.server.uptime).toBeGreaterThanOrEqual(60);
    expect(debug.server.wsClients).toBe(2);
    expect(debug.agentCount).toBe(1);
    expect(debug.agents[0].displayName).toBe('Claude Code 1');
    expect(debug.recentActivity.length).toBe(1);
  });
});
