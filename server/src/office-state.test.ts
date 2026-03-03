import { describe, it, expect, beforeEach } from 'vitest';
import { OfficeState, extractProject } from './office-state.js';

describe('OfficeState', () => {
  let state: OfficeState;

  beforeEach(() => {
    state = new OfficeState();
  });

  describe('assignDesk', () => {
    it('assigns desk 1 to the first agent in a project', () => {
      const desk = state.assignDesk('agent-1', 'client');
      expect(desk).toBe(1);
    });

    it('assigns sequential desks within same project', () => {
      state.assignDesk('agent-1', 'client');
      const desk = state.assignDesk('agent-2', 'client');
      expect(desk).toBe(2);
    });

    it('returns existing desk if agent already assigned in that project', () => {
      const first = state.assignDesk('agent-1', 'server');
      const second = state.assignDesk('agent-1', 'server');
      expect(first).toBe(1);
      expect(second).toBe(1);
    });

    it('fills gaps left by released desks', () => {
      state.assignDesk('agent-1', 'client'); // desk 1
      state.assignDesk('agent-2', 'client'); // desk 2
      state.assignDesk('agent-3', 'client'); // desk 3
      state.releaseDesk('agent-2'); // free desk 2
      const desk = state.assignDesk('agent-4', 'client');
      expect(desk).toBe(2); // fills the gap
    });

    it('returns null when all 10 desks in a project are occupied', () => {
      for (let i = 1; i <= 10; i++) {
        state.assignDesk(`agent-${i}`, 'client');
      }
      const desk = state.assignDesk('agent-11', 'client');
      expect(desk).toBeNull();
    });

    it('assigns all 10 desks sequentially within a project', () => {
      const desks: number[] = [];
      for (let i = 1; i <= 10; i++) {
        desks.push(state.assignDesk(`agent-${i}`, 'server')!);
      }
      expect(desks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });

    it('assigns desk 1 independently in different projects', () => {
      const deskA = state.assignDesk('agent-1', 'client');
      const deskB = state.assignDesk('agent-2', 'server');
      expect(deskA).toBe(1);
      expect(deskB).toBe(1);
    });

    it('each project has its own desk pool', () => {
      // Fill up client project
      for (let i = 1; i <= 10; i++) {
        state.assignDesk(`agent-c${i}`, 'client');
      }
      // Server project still has desks available
      const desk = state.assignDesk('agent-s1', 'server');
      expect(desk).toBe(1);
    });
  });

  describe('releaseDesk', () => {
    it('returns true when releasing an assigned desk', () => {
      state.assignDesk('agent-1', 'client');
      expect(state.releaseDesk('agent-1')).toBe(true);
    });

    it('returns false when agent has no desk', () => {
      expect(state.releaseDesk('agent-1')).toBe(false);
    });

    it('allows reassignment after release', () => {
      state.assignDesk('agent-1', 'client');
      state.releaseDesk('agent-1');
      const desk = state.assignDesk('agent-2', 'client');
      expect(desk).toBe(1);
    });

    it('releases desk across projects (searches all)', () => {
      state.assignDesk('agent-1', 'client');
      state.assignDesk('agent-2', 'server');
      expect(state.releaseDesk('agent-2')).toBe(true);
      expect(state.getDeskForAgent('agent-2')).toBeNull();
    });
  });

  describe('addToBusStop', () => {
    it('adds agent to bus stop queue', () => {
      state.addToBusStop('agent-1');
      const s = state.getState();
      expect(s.busStopQueue).toEqual(['agent-1']);
    });

    it('adds multiple agents in order', () => {
      state.addToBusStop('agent-1');
      state.addToBusStop('agent-2');
      const s = state.getState();
      expect(s.busStopQueue).toEqual(['agent-1', 'agent-2']);
    });

    it('does not add duplicate agents', () => {
      state.addToBusStop('agent-1');
      state.addToBusStop('agent-1');
      const s = state.getState();
      expect(s.busStopQueue).toEqual(['agent-1']);
    });
  });

  describe('clearBusStop', () => {
    it('returns empty array when bus stop is empty', () => {
      expect(state.clearBusStop()).toEqual([]);
    });

    it('returns and clears all queued agents', () => {
      state.addToBusStop('agent-1');
      state.addToBusStop('agent-2');
      const cleared = state.clearBusStop();
      expect(cleared).toEqual(['agent-1', 'agent-2']);
      expect(state.getState().busStopQueue).toEqual([]);
    });
  });

  describe('getState', () => {
    it('returns empty state initially', () => {
      const s = state.getState();
      expect(s).toEqual({ projects: {}, busStopQueue: [] });
    });

    it('returns per-project desk assignments', () => {
      state.assignDesk('agent-1', 'client');
      state.assignDesk('agent-2', 'server');
      const s = state.getState();
      expect(s.projects).toEqual({
        client: { deskAssignments: { 'agent-1': 1 } },
        server: { deskAssignments: { 'agent-2': 1 } },
      });
    });

    it('reflects released desks', () => {
      state.assignDesk('agent-1', 'client');
      state.assignDesk('agent-2', 'client');
      state.releaseDesk('agent-1');
      const s = state.getState();
      expect(s.projects.client.deskAssignments).toEqual({ 'agent-2': 2 });
    });

    it('returns a snapshot (not live reference)', () => {
      state.assignDesk('agent-1', 'client');
      const s1 = state.getState();
      state.assignDesk('agent-2', 'client');
      const s2 = state.getState();
      expect(Object.keys(s1.projects.client.deskAssignments)).toHaveLength(1);
      expect(Object.keys(s2.projects.client.deskAssignments)).toHaveLength(2);
    });
  });

  describe('getDeskForAgent', () => {
    it('returns null for unknown agent', () => {
      expect(state.getDeskForAgent('agent-1')).toBeNull();
    });

    it('returns desk number for assigned agent', () => {
      state.assignDesk('agent-1', 'client');
      expect(state.getDeskForAgent('agent-1')).toBe(1);
    });

    it('finds agent across projects', () => {
      state.assignDesk('agent-1', 'server');
      expect(state.getDeskForAgent('agent-1')).toBe(1);
    });
  });

  describe('getProjectForAgent', () => {
    it('returns null for unknown agent', () => {
      expect(state.getProjectForAgent('agent-1')).toBeNull();
    });

    it('returns project ID for assigned agent', () => {
      state.assignDesk('agent-1', 'client');
      expect(state.getProjectForAgent('agent-1')).toBe('client');
    });
  });

  describe('getProjects', () => {
    it('returns empty array initially', () => {
      expect(state.getProjects()).toEqual([]);
    });

    it('returns all project IDs', () => {
      state.assignDesk('agent-1', 'client');
      state.assignDesk('agent-2', 'server');
      expect(state.getProjects().sort()).toEqual(['client', 'server']);
    });
  });

  describe('isAtBusStop', () => {
    it('returns false for agent not at bus stop', () => {
      expect(state.isAtBusStop('agent-1')).toBe(false);
    });

    it('returns true for agent at bus stop', () => {
      state.addToBusStop('agent-1');
      expect(state.isAtBusStop('agent-1')).toBe(true);
    });

    it('returns false after bus stop is cleared', () => {
      state.addToBusStop('agent-1');
      state.clearBusStop();
      expect(state.isAtBusStop('agent-1')).toBe(false);
    });
  });

  describe('loadBusStopQueue', () => {
    it('restores bus stop queue from persisted data', () => {
      state.loadBusStopQueue(['agent-1', 'agent-2']);
      expect(state.getState().busStopQueue).toEqual(['agent-1', 'agent-2']);
    });

    it('replaces existing bus stop queue', () => {
      state.addToBusStop('agent-old');
      state.loadBusStopQueue(['agent-new']);
      expect(state.getState().busStopQueue).toEqual(['agent-new']);
    });

    it('handles empty array', () => {
      state.addToBusStop('agent-1');
      state.loadBusStopQueue([]);
      expect(state.getState().busStopQueue).toEqual([]);
    });
  });

  describe('loadProjectDesks', () => {
    it('restores per-project desk assignments', () => {
      state.loadProjectDesks({
        client: { deskAssignments: { 'agent-1': 1, 'agent-2': 3 } },
        server: { deskAssignments: { 'agent-3': 2 } },
      });
      expect(state.getDeskForAgent('agent-1')).toBe(1);
      expect(state.getDeskForAgent('agent-2')).toBe(3);
      expect(state.getDeskForAgent('agent-3')).toBe(2);
      expect(state.getProjectForAgent('agent-1')).toBe('client');
      expect(state.getProjectForAgent('agent-3')).toBe('server');
    });

    it('replaces existing state', () => {
      state.assignDesk('agent-old', 'client');
      state.loadProjectDesks({
        server: { deskAssignments: { 'agent-new': 1 } },
      });
      expect(state.getDeskForAgent('agent-old')).toBeNull();
      expect(state.getDeskForAgent('agent-new')).toBe(1);
    });
  });
});

describe('extractProject', () => {
  it('extracts first path segment as project', () => {
    expect(extractProject('client/src/App.tsx')).toBe('client');
    expect(extractProject('server/src/index.ts')).toBe('server');
    expect(extractProject('hooks/thinking-hook.sh')).toBe('hooks');
  });

  it('returns "root" for root-level files', () => {
    expect(extractProject('CLAUDE.md')).toBe('root');
    expect(extractProject('package.json')).toBe('root');
  });

  it('returns "root" for empty or dot paths', () => {
    expect(extractProject('')).toBe('root');
    expect(extractProject('.')).toBe('root');
  });

  it('handles deeply nested paths', () => {
    expect(extractProject('client/src/office/OfficeMap.ts')).toBe('client');
  });
});

describe('msUntilNext4am', () => {
  function msUntilNext4am(now: Date): number {
    const next4am = new Date(now);
    next4am.setHours(4, 0, 0, 0);
    if (next4am.getTime() <= now.getTime()) {
      next4am.setDate(next4am.getDate() + 1);
    }
    return next4am.getTime() - now.getTime();
  }

  it('returns time until 4am when before 4am', () => {
    const now = new Date('2026-03-03T02:00:00');
    const ms = msUntilNext4am(now);
    expect(ms).toBe(2 * 60 * 60 * 1000);
  });

  it('returns ~24 hours when just after 4am', () => {
    const now = new Date('2026-03-03T04:00:01');
    const ms = msUntilNext4am(now);
    expect(ms).toBeGreaterThan(23 * 60 * 60 * 1000);
    expect(ms).toBeLessThan(24 * 60 * 60 * 1000);
  });

  it('returns next day 4am when at exactly 4am', () => {
    const now = new Date('2026-03-03T04:00:00');
    const ms = msUntilNext4am(now);
    expect(ms).toBe(24 * 60 * 60 * 1000);
  });

  it('returns correct time from afternoon', () => {
    const now = new Date('2026-03-03T15:00:00');
    const ms = msUntilNext4am(now);
    expect(ms).toBe(13 * 60 * 60 * 1000);
  });

  it('returns correct time from midnight', () => {
    const now = new Date('2026-03-03T00:00:00');
    const ms = msUntilNext4am(now);
    expect(ms).toBe(4 * 60 * 60 * 1000);
  });
});
