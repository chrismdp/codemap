import { describe, it, expect, beforeEach } from 'vitest';
import { Receptionist, GREETING_DURATION, renderReceptionist } from './Receptionist';
import { createAgentEntity, resetColorIndex, type AgentEntity } from './AgentEntity';

function makeAgent(id: string): AgentEntity {
  return createAgentEntity(id, `Agent ${id}`, 1, { col: 5, row: 3 });
}

describe('Receptionist', () => {
  let receptionist: Receptionist;

  beforeEach(() => {
    receptionist = new Receptionist({ col: 5, row: 4 });
    resetColorIndex();
  });

  describe('initial state', () => {
    it('starts at the given reception position', () => {
      const state = receptionist.getState();
      expect(state.tilePos).toEqual({ col: 5, row: 4 });
    });

    it('starts not greeting', () => {
      expect(receptionist.getState().isGreeting).toBe(false);
    });

    it('starts with zero greeting timer', () => {
      expect(receptionist.getState().greetingTimer).toBe(0);
    });

    it('starts with zero idle frame', () => {
      expect(receptionist.getState().idleFrame).toBe(0);
    });
  });

  describe('idle animation', () => {
    it('increments idle frame on each update', () => {
      receptionist.update([], 0.016);
      expect(receptionist.getState().idleFrame).toBe(1);

      receptionist.update([], 0.016);
      expect(receptionist.getState().idleFrame).toBe(2);
    });
  });

  describe('greeting on new arrival', () => {
    it('starts greeting when a new agent appears', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);

      expect(receptionist.getState().isGreeting).toBe(true);
    });

    it('sets greeting timer to GREETING_DURATION on new arrival', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);

      // Timer decreases by deltaTime in same frame, so check it's close
      expect(receptionist.getState().greetingTimer).toBeCloseTo(GREETING_DURATION - 0.016, 2);
    });

    it('does not re-trigger greeting for already-known agents', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);

      // Let greeting expire
      receptionist.update([agent], GREETING_DURATION);
      expect(receptionist.getState().isGreeting).toBe(false);

      // Same agent on next update — no new greeting
      receptionist.update([agent], 0.016);
      expect(receptionist.getState().isGreeting).toBe(false);
    });

    it('triggers greeting for a second new agent', () => {
      const agent1 = makeAgent('a1');
      receptionist.update([agent1], 0.016);

      // Let greeting expire
      receptionist.update([agent1], GREETING_DURATION);
      expect(receptionist.getState().isGreeting).toBe(false);

      // New agent arrives
      const agent2 = makeAgent('a2');
      receptionist.update([agent1, agent2], 0.016);
      expect(receptionist.getState().isGreeting).toBe(true);
    });

    it('resets greeting timer when a new agent arrives during existing greeting', () => {
      const agent1 = makeAgent('a1');
      receptionist.update([agent1], 0.016);

      // Partially through greeting
      receptionist.update([agent1], 0.5);
      expect(receptionist.getState().isGreeting).toBe(true);
      const timerBefore = receptionist.getState().greetingTimer;
      expect(timerBefore).toBeLessThan(GREETING_DURATION);

      // Second agent arrives — timer resets
      const agent2 = makeAgent('a2');
      receptionist.update([agent1, agent2], 0.016);
      expect(receptionist.getState().greetingTimer).toBeCloseTo(GREETING_DURATION - 0.016, 2);
    });
  });

  describe('greeting timer countdown', () => {
    it('counts down greeting timer by deltaTime', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);

      receptionist.update([agent], 0.5);
      const state = receptionist.getState();
      expect(state.greetingTimer).toBeCloseTo(GREETING_DURATION - 0.016 - 0.5, 2);
      expect(state.isGreeting).toBe(true);
    });

    it('stops greeting when timer reaches zero', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);

      // Fast-forward past duration
      receptionist.update([agent], GREETING_DURATION);
      const state = receptionist.getState();
      expect(state.isGreeting).toBe(false);
      expect(state.greetingTimer).toBe(0);
    });
  });

  describe('agent departure tracking', () => {
    it('forgets departed agents so they trigger greeting if they return', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);

      // Agent leaves
      receptionist.update([], GREETING_DURATION);
      expect(receptionist.getState().isGreeting).toBe(false);

      // Same agent returns
      receptionist.update([agent], 0.016);
      expect(receptionist.getState().isGreeting).toBe(true);
    });
  });

  describe('clear', () => {
    it('resets all state', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);
      receptionist.update([agent], 0.016); // advance idle frame

      receptionist.clear();
      const state = receptionist.getState();
      expect(state.isGreeting).toBe(false);
      expect(state.greetingTimer).toBe(0);
      expect(state.idleFrame).toBe(0);
    });

    it('allows re-greeting after clear', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);

      receptionist.clear();
      receptionist.update([agent], 0.016);
      expect(receptionist.getState().isGreeting).toBe(true);
    });
  });

  describe('renderReceptionist', () => {
    it('does not throw when rendering idle state', () => {
      const ctx = createMockContext();
      const state = receptionist.getState();

      expect(() => renderReceptionist(ctx, state, 0, 0, 0)).not.toThrow();
    });

    it('does not throw when rendering greeting state', () => {
      const agent = makeAgent('a1');
      receptionist.update([agent], 0.016);
      const ctx = createMockContext();
      const state = receptionist.getState();

      expect(() => renderReceptionist(ctx, state, 0, 0, 0)).not.toThrow();
    });
  });
});

/** Minimal mock CanvasRenderingContext2D for rendering tests */
function createMockContext(): CanvasRenderingContext2D {
  return {
    beginPath: () => {},
    arc: () => {},
    fill: () => {},
    stroke: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    fillText: () => {},
    measureText: () => ({ width: 50 }),
    save: () => {},
    restore: () => {},
    fillRect: () => {},
    roundRect: () => {},
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}
