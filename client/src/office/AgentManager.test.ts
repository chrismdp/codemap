import { describe, it, expect, beforeEach } from 'vitest';
import { AgentManager } from './AgentManager';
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

function makeOfficeState(assignments: Record<string, number> = {}): OfficeStateData {
  return { deskAssignments: assignments, busStopQueue: [] };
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

    it('places agent at the correct desk tile position', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 1 }),
      );

      const agent = manager.getAgents()[0];
      // Desk 1 is map.desks[0]
      expect(agent.tilePos.col).toBe(map.desks[0].col);
      expect(agent.tilePos.row).toBe(map.desks[0].row);
    });

    it('places agent at desk 5 (second row)', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 5 }),
      );

      const agent = manager.getAgents()[0];
      expect(agent.tilePos.col).toBe(map.desks[4].col);
      expect(agent.tilePos.row).toBe(map.desks[4].row);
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

    it('sets state to questioning when waitingForInput', () => {
      manager.syncAgents(
        [makeThinkingAgent({ waitingForInput: true })],
        makeOfficeState({ 'agent-1': 1 }),
      );

      expect(manager.getAgents()[0].state).toBe('questioning');
    });

    it('sets state to working when thinking', () => {
      manager.syncAgents(
        [makeThinkingAgent({ isThinking: true, waitingForInput: false })],
        makeOfficeState({ 'agent-1': 1 }),
      );

      expect(manager.getAgents()[0].state).toBe('working');
    });

    it('does not create agent for invalid desk number', () => {
      manager.syncAgents(
        [makeThinkingAgent()],
        makeOfficeState({ 'agent-1': 99 }), // desk 99 doesn't exist
      );

      expect(manager.getAgents()).toHaveLength(0);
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
