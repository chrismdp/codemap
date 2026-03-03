import { describe, it, expect, beforeEach } from 'vitest';
import { OfficeState } from './office-state.js';

describe('OfficeState', () => {
  let state: OfficeState;

  beforeEach(() => {
    state = new OfficeState();
  });

  describe('assignDesk', () => {
    it('assigns desk 1 to the first agent', () => {
      const desk = state.assignDesk('agent-1');
      expect(desk).toBe(1);
    });

    it('assigns sequential desks to different agents', () => {
      state.assignDesk('agent-1');
      const desk = state.assignDesk('agent-2');
      expect(desk).toBe(2);
    });

    it('returns existing desk if agent already assigned', () => {
      const first = state.assignDesk('agent-1');
      const second = state.assignDesk('agent-1');
      expect(first).toBe(1);
      expect(second).toBe(1);
    });

    it('fills gaps left by released desks', () => {
      state.assignDesk('agent-1'); // desk 1
      state.assignDesk('agent-2'); // desk 2
      state.assignDesk('agent-3'); // desk 3
      state.releaseDesk('agent-2'); // free desk 2
      const desk = state.assignDesk('agent-4');
      expect(desk).toBe(2); // fills the gap
    });

    it('returns null when all 10 desks are occupied', () => {
      for (let i = 1; i <= 10; i++) {
        state.assignDesk(`agent-${i}`);
      }
      const desk = state.assignDesk('agent-11');
      expect(desk).toBeNull();
    });

    it('assigns all 10 desks sequentially', () => {
      const desks: number[] = [];
      for (let i = 1; i <= 10; i++) {
        desks.push(state.assignDesk(`agent-${i}`)!);
      }
      expect(desks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });
  });

  describe('releaseDesk', () => {
    it('returns true when releasing an assigned desk', () => {
      state.assignDesk('agent-1');
      expect(state.releaseDesk('agent-1')).toBe(true);
    });

    it('returns false when agent has no desk', () => {
      expect(state.releaseDesk('agent-1')).toBe(false);
    });

    it('allows reassignment after release', () => {
      state.assignDesk('agent-1');
      state.releaseDesk('agent-1');
      const desk = state.assignDesk('agent-2');
      expect(desk).toBe(1);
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
      expect(s).toEqual({ deskAssignments: {}, busStopQueue: [] });
    });

    it('returns current desk assignments as Record', () => {
      state.assignDesk('agent-1');
      state.assignDesk('agent-2');
      const s = state.getState();
      expect(s.deskAssignments).toEqual({ 'agent-1': 1, 'agent-2': 2 });
    });

    it('reflects released desks', () => {
      state.assignDesk('agent-1');
      state.assignDesk('agent-2');
      state.releaseDesk('agent-1');
      const s = state.getState();
      expect(s.deskAssignments).toEqual({ 'agent-2': 2 });
    });

    it('returns a snapshot (not live reference)', () => {
      state.assignDesk('agent-1');
      const s1 = state.getState();
      state.assignDesk('agent-2');
      const s2 = state.getState();
      expect(Object.keys(s1.deskAssignments)).toHaveLength(1);
      expect(Object.keys(s2.deskAssignments)).toHaveLength(2);
    });
  });

  describe('getDeskForAgent', () => {
    it('returns null for unknown agent', () => {
      expect(state.getDeskForAgent('agent-1')).toBeNull();
    });

    it('returns desk number for assigned agent', () => {
      state.assignDesk('agent-1');
      expect(state.getDeskForAgent('agent-1')).toBe(1);
    });
  });
});
