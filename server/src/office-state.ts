import { OfficeStateData } from './types.js';

const MAX_DESKS = 10;

export class OfficeState {
  private deskAssignments = new Map<string, number>();
  private busStopQueue: string[] = [];

  assignDesk(agentId: string): number | null {
    const existing = this.deskAssignments.get(agentId);
    if (existing !== undefined) return existing;

    const occupied = new Set(this.deskAssignments.values());
    for (let desk = 1; desk <= MAX_DESKS; desk++) {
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

  isAtBusStop(agentId: string): boolean {
    return this.busStopQueue.includes(agentId);
  }

  loadBusStopQueue(queue: string[]): void {
    this.busStopQueue = [...queue];
  }

  getDeskForAgent(agentId: string): number | null {
    return this.deskAssignments.get(agentId) ?? null;
  }

  getState(): OfficeStateData {
    const deskAssignments: Record<string, number> = {};
    for (const [agentId, desk] of this.deskAssignments) {
      deskAssignments[agentId] = desk;
    }
    return { deskAssignments, busStopQueue: [...this.busStopQueue] };
  }
}
