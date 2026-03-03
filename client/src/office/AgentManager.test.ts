import { describe, it, expect, beforeEach } from 'vitest';
import { AgentManager, SLEEP_TIMEOUT } from './AgentManager';
import { resetColorIndex } from './AgentEntity';
import { createOfficeMap, type OfficeMap } from './OfficeMap';
import type { AgentThinkingState, OfficeStateData } from '../types';

function makeThinkingAgent(overrides: Partial<AgentThinkingState> = {}): AgentThinkingState {
  return {
    agentId: 'agent-1',
    isThinking: true,
    lastActivity: Date.now(),
    displayName: 'Claude 1',
    ...overrides,
  };
}

function makeOfficeState(
  assignments: Record<string, number> = {},
  busStopQueue: string[] = [],
): OfficeStateData {
  return { deskAssignments: assignments, busStopQueue };
}

describe('AgentManager', () => {
  let map: OfficeMap;
  let manager: AgentManager;

  beforeEach(() => {
    map = createOfficeMap();
    manager = new AgentManager(map);
    resetColorIndex();
  });

  describe('syncAgents', () => {
    it('creates an agent when server has a thinking agent with desk assignment', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );

      const agents = manager.getAgents();
      expect(agents).toHaveLength(1);
      expect(agents[0].agentId).toBe('agent-1');
      expect(agents[0].displayName).toBe('Claude 1');
      expect(agents[0].deskNumber).toBe(1);
    });

    it('new agent starts at door position', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );

      const agent = manager.getAgents()[0];
      expect(agent.tilePos.col).toBe(map.door.col);
      expect(agent.tilePos.row).toBe(map.door.row);
    });

    it('new agent starts in arriving state', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );

      expect(manager.getAgents()[0].state).toBe('arriving');
    });

    it('new agent has path from door toward reception', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );

      const agent = manager.getAgents()[0];
      expect(agent.path.length).toBeGreaterThan(0);
      // Path ends at reception
      const lastTile = agent.path[agent.path.length - 1];
      expect(lastTile.col).toBe(map.reception.col);
      expect(lastTile.row).toBe(map.reception.row);
    });

    it('ignores agents without desk assignments', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({}), // no desk
      );

      expect(manager.getAgents()).toHaveLength(0);
    });

    it('updates existing agent properties on re-sync', () => {
      manager.syncAgents(
        [makeThinkingAgent({ currentCommand: 'Read' })],
        makeOfficeState({ 'agent-1': 1 }),
      );

      manager.syncAgents(
        [makeThinkingAgent({ currentCommand: 'Write', toolInput: 'index.ts' })],
        makeOfficeState({ 'agent-1': 1 }),
      );

      const agent = manager.getAgents()[0];
      expect(agent.currentCommand).toBe('Write');
      expect(agent.toolInput).toBe('index.ts');
    });

    it('removes agents no longer in server state', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(manager.getAgents()).toHaveLength(1);

      manager.syncAgents([], makeOfficeState({}));
      expect(manager.getAgents()).toHaveLength(0);
    });

    it('handles multiple agents at different desks', () => {
      manager.syncAgents(
        [
          makeThinkingAgent({ agentId: 'a1', displayName: 'Claude 1' }),
          makeThinkingAgent({ agentId: 'a2', displayName: 'Claude 2' }),
          makeThinkingAgent({ agentId: 'a3', displayName: 'Cursor 1' }),
        ],
        makeOfficeState({ a1: 1, a2: 3, a3: 7 }),
      );

      const agents = manager.getAgents();
      expect(agents).toHaveLength(3);
      const ids = agents.map(a => a.agentId).sort();
      expect(ids).toEqual(['a1', 'a2', 'a3']);
    });

    it('assigns unique colour indices to agents', () => {
      manager.syncAgents(
        [
          makeThinkingAgent({ agentId: 'a1', displayName: 'Claude 1' }),
          makeThinkingAgent({ agentId: 'a2', displayName: 'Claude 2' }),
        ],
        makeOfficeState({ a1: 1, a2: 2 }),
      );

      const agents = manager.getAgents();
      const colors = agents.map(a => a.colorIndex);
      expect(new Set(colors).size).toBe(colors.length);
    });

    it('does not override walking agent state to questioning', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(manager.getAgents()[0].state).toBe('arriving');

      // Re-sync with waitingForInput — walking agent keeps its state
      manager.syncAgents(
        [makeThinkingAgent({ waitingForInput: true })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(manager.getAgents()[0].state).toBe('arriving');
      // But the flag is stored for when they arrive
      expect(manager.getAgents()[0].waitingForInput).toBe(true);
    });

    it('sets arrived agent state to questioning when waitingForInput', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      // Manually set to working (simulating finished walking)
      agent.state = 'working';

      manager.syncAgents(
        [makeThinkingAgent({ waitingForInput: true })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(agent.state).toBe('questioning');
    });

    it('sets arrived agent state to working when thinking', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'questioning';

      manager.syncAgents(
        [makeThinkingAgent({ isThinking: true, waitingForInput: false })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(agent.state).toBe('working');
    });

    it('does not create agent for invalid desk number', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 99 }), // desk 99 doesn't exist
      );

      expect(manager.getAgents()).toHaveLength(0);
    });
  });

  describe('updateAgents — walking', () => {
    it('advances walkProgress based on deltaTime', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      expect(agent.walkProgress).toBe(0);

      manager.updateAgents(0.1); // 0.1s at 3 tiles/sec = 0.3 progress
      expect(agent.walkProgress).toBeCloseTo(0.3, 1);
    });

    it('moves tilePos to next tile when walkProgress reaches 1', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      const firstPathTile = agent.path[0];

      // Advance enough to reach the first tile (1/walkSpeed seconds)
      manager.updateAgents(1 / agent.walkSpeed);
      expect(agent.tilePos.col).toBe(firstPathTile.col);
      expect(agent.tilePos.row).toBe(firstPathTile.row);
    });

    it('transitions from arriving to walking-to-desk at reception', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      expect(agent.state).toBe('arriving');

      // Walk all the way through the arriving path
      // Door to reception is 1 tile, so 1/walkSpeed seconds
      const timeToReception = agent.path.length / agent.walkSpeed;
      manager.updateAgents(timeToReception + 0.01);

      expect(agent.state).toBe('walking-to-desk');
      expect(agent.tilePos.col).toBe(map.reception.col);
      expect(agent.tilePos.row).toBe(map.reception.row);
    });

    it('has new path toward desk after reaching reception', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];

      // Walk to reception
      const timeToReception = agent.path.length / agent.walkSpeed;
      manager.updateAgents(timeToReception + 0.01);

      expect(agent.state).toBe('walking-to-desk');
      expect(agent.path.length).toBeGreaterThan(0);
      expect(agent.pathIndex).toBe(0);
    });

    it('transitions to working after reaching desk', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];

      // Walk to reception
      const timeToReception = agent.path.length / agent.walkSpeed;
      manager.updateAgents(timeToReception + 0.001);
      expect(agent.state).toBe('walking-to-desk');

      // Walk to desk
      const timeToDesk = agent.path.length / agent.walkSpeed;
      manager.updateAgents(timeToDesk + 0.001);
      expect(agent.state).toBe('working');
    });

    it('transitions to questioning at desk if waitingForInput', () => {
      manager.syncAgents(
        [makeThinkingAgent({ waitingForInput: true })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];

      // Walk to reception
      const t1 = agent.path.length / agent.walkSpeed;
      manager.updateAgents(t1 + 0.001);

      // Walk to desk
      const t2 = agent.path.length / agent.walkSpeed;
      manager.updateAgents(t2 + 0.001);

      expect(agent.state).toBe('questioning');
    });

    it('does not advance agent with no path', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      // Manually clear path to simulate an edge case
      agent.path = [];
      agent.pathIndex = 0;
      const pos = { ...agent.tilePos };

      manager.updateAgents(1);
      expect(agent.tilePos.col).toBe(pos.col);
      expect(agent.tilePos.row).toBe(pos.row);
    });

    it('does not move agent with zero deltaTime', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];

      manager.updateAgents(0);
      expect(agent.walkProgress).toBe(0);
      expect(agent.tilePos.col).toBe(map.door.col);
      expect(agent.tilePos.row).toBe(map.door.row);
    });
  });

  describe('sleeping state', () => {
    it('transitions working agent to sleeping after idle timeout', () => {
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: false, lastActivity: Date.now() - (SLEEP_TIMEOUT + 1) * 1000 })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      // Force to working state (simulate completed walk)
      agent.state = 'working';
      agent.path = [];
      agent.pathIndex = 0;

      manager.updateAgents(0.016); // one frame
      expect(agent.state).toBe('sleeping');
    });

    it('does not sleep agent that is still thinking', () => {
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: true, lastActivity: Date.now() - (SLEEP_TIMEOUT + 1) * 1000 })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'working';
      agent.path = [];
      agent.pathIndex = 0;

      manager.updateAgents(0.016);
      expect(agent.state).toBe('working');
    });

    it('does not sleep agent with recent activity', () => {
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: false, lastActivity: Date.now() })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'working';
      agent.path = [];
      agent.pathIndex = 0;

      manager.updateAgents(0.016);
      expect(agent.state).toBe('working');
    });

    it('wakes sleeping agent when server sends isThinking', () => {
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: false, lastActivity: Date.now() - 120_000 })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'sleeping';

      // Server sends new activity
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: true, lastActivity: Date.now() })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(agent.state).toBe('working');
    });

    it('wakes sleeping agent to questioning when waitingForInput', () => {
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: false, lastActivity: Date.now() - 120_000 })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'sleeping';

      manager.syncAgents(
        [makeThinkingAgent({ waitingForInput: true, lastActivity: Date.now() })],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(agent.state).toBe('questioning');
    });

    it('SLEEP_TIMEOUT is 60 seconds', () => {
      expect(SLEEP_TIMEOUT).toBe(60);
    });
  });

  describe('getAgent', () => {
    it('returns agent by ID', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );

      const agent = manager.getAgent('agent-1');
      expect(agent).toBeDefined();
      expect(agent!.agentId).toBe('agent-1');
    });

    it('returns undefined for unknown ID', () => {
      expect(manager.getAgent('nonexistent')).toBeUndefined();
    });
  });

  describe('leaving / bus stop', () => {
    it('transitions working agent to leaving when it appears in busStopQueue', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'working';
      // Simulate being at desk (not at door)
      agent.tilePos = { col: map.desks[0].col + 1, row: map.desks[0].row };
      agent.path = [];
      agent.pathIndex = 0;

      // Re-sync with agent in bus stop queue (desk released on server)
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: false })],
        makeOfficeState({ 'agent-1': 1 }, ['agent-1']),
      );

      expect(agent.state).toBe('leaving');
      expect(agent.path.length).toBeGreaterThan(0);
    });

    it('transitions sleeping agent to leaving when it appears in busStopQueue', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'sleeping';
      // Simulate being at desk (not at door)
      agent.tilePos = { col: map.desks[0].col + 1, row: map.desks[0].row };
      agent.path = [];
      agent.pathIndex = 0;

      manager.syncAgents(
        [makeThinkingAgent({ isThinking: false })],
        makeOfficeState({ 'agent-1': 1 }, ['agent-1']),
      );

      expect(agent.state).toBe('leaving');
    });

    it('leaving agent has path toward the door', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      // Simulate being at desk
      agent.state = 'working';
      agent.tilePos = { col: map.desks[0].col + 1, row: map.desks[0].row }; // next to desk (walkable)
      agent.path = [];
      agent.pathIndex = 0;

      manager.syncAgents(
        [makeThinkingAgent({ isThinking: false })],
        makeOfficeState({ 'agent-1': 1 }, ['agent-1']),
      );

      expect(agent.state).toBe('leaving');
      // Path should end at door
      const lastTile = agent.path[agent.path.length - 1];
      expect(lastTile.col).toBe(map.door.col);
      expect(lastTile.row).toBe(map.door.row);
    });

    it('transitions from leaving to walking-to-bus-stop after reaching door', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      // Put agent at door, in leaving state with empty path (just arrived)
      agent.state = 'leaving';
      agent.tilePos = { col: map.door.col, row: map.door.row };
      agent.path = [{ col: map.door.col, row: map.door.row }];
      agent.pathIndex = 0;

      // Walk to complete path
      const t = agent.path.length / agent.walkSpeed;
      manager.updateAgents(t + 0.001);

      expect(agent.state).toBe('walking-to-bus-stop');
      expect(agent.path.length).toBeGreaterThan(0);
      // Path should end at bus stop
      const lastTile = agent.path[agent.path.length - 1];
      expect(lastTile.col).toBe(map.busStop.col);
      expect(lastTile.row).toBe(map.busStop.row);
    });

    it('transitions from walking-to-bus-stop to waiting-at-bus-stop at bus stop', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      // Put agent near bus stop
      agent.state = 'walking-to-bus-stop';
      agent.tilePos = { col: map.busStop.col, row: map.busStop.row + 1 };
      agent.path = [{ col: map.busStop.col, row: map.busStop.row }];
      agent.pathIndex = 0;

      const t = agent.path.length / agent.walkSpeed;
      manager.updateAgents(t + 0.001);

      expect(agent.state).toBe('waiting-at-bus-stop');
    });

    it('does not transition arriving agent to leaving even if in busStopQueue', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }, ['agent-1']),
      );
      const agent = manager.getAgents()[0];
      // New agents should still arrive normally
      expect(agent.state).toBe('arriving');
    });

    it('handleBusDeparture marks waiting agents as departed and removes them', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'waiting-at-bus-stop';
      agent.path = [];
      agent.pathIndex = 0;

      manager.handleBusDeparture(['agent-1']);

      expect(manager.getAgents()).toHaveLength(0);
    });

    it('handleBusDeparture only removes agents in the departure list', () => {
      manager.syncAgents(
        [
          makeThinkingAgent({ agentId: 'a1', displayName: 'Claude 1' }),
          makeThinkingAgent({ agentId: 'a2', displayName: 'Claude 2' }),
        ],
        makeOfficeState({ a1: 1, a2: 2 }),
      );

      const a1 = manager.getAgent('a1')!;
      a1.state = 'waiting-at-bus-stop';
      a1.path = [];

      manager.handleBusDeparture(['a1']);

      expect(manager.getAgent('a1')).toBeUndefined();
      expect(manager.getAgent('a2')).toBeDefined();
    });

    it('does not transition leaving/walking-to-bus-stop agents on re-sync', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      const agent = manager.getAgents()[0];
      agent.state = 'leaving';
      agent.path = [{ col: 5, row: 3 }]; // walking toward door

      // Re-sync should not change state
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: true })],
        makeOfficeState({ 'agent-1': 1 }, ['agent-1']),
      );

      expect(agent.state).toBe('leaving');
    });
  });

  describe('clear', () => {
    it('removes all agents', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );
      expect(manager.getAgents()).toHaveLength(1);

      manager.clear();
      expect(manager.getAgents()).toHaveLength(0);
    });
  });
});
