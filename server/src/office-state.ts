import { OfficeStateData, ProjectDeskState } from './types.js';

const MAX_DESKS_PER_PROJECT = 10;

/**
 * Extract project identifier from a relative file path.
 * Returns the first path segment (top-level folder), or 'root' for root-level files.
 */
export function extractProject(relativePath: string): string {
  if (!relativePath || relativePath === '.') return 'root';
  const firstSlash = relativePath.indexOf('/');
  if (firstSlash === -1) return 'root'; // Root-level file like CLAUDE.md
  return relativePath.substring(0, firstSlash);
}

export class OfficeState {
  /** projectId → (agentId → deskNumber) */
  private projectDesks = new Map<string, Map<string, number>>();
  private busStopQueue: string[] = [];

  assignDesk(agentId: string, projectId: string): number | null {
    let desks = this.projectDesks.get(projectId);
    if (!desks) {
      desks = new Map();
      this.projectDesks.set(projectId, desks);
    }

    const existing = desks.get(agentId);
    if (existing !== undefined) return existing;

    const occupied = new Set(desks.values());
    for (let desk = 1; desk <= MAX_DESKS_PER_PROJECT; desk++) {
      if (!occupied.has(desk)) {
        desks.set(agentId, desk);
        return desk;
      }
    }
    return null;
  }

  releaseDesk(agentId: string): boolean {
    for (const desks of this.projectDesks.values()) {
      if (desks.delete(agentId)) return true;
    }
    return false;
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

  /** Load per-project desk assignments from persisted data */
  loadProjectDesks(projects: Record<string, { deskAssignments: Record<string, number> }>): void {
    this.projectDesks.clear();
    for (const [projectId, state] of Object.entries(projects)) {
      const desks = new Map<string, number>();
      for (const [agentId, desk] of Object.entries(state.deskAssignments)) {
        desks.set(agentId, desk);
      }
      this.projectDesks.set(projectId, desks);
    }
  }

  getDeskForAgent(agentId: string): number | null {
    for (const desks of this.projectDesks.values()) {
      const desk = desks.get(agentId);
      if (desk !== undefined) return desk;
    }
    return null;
  }

  /** Get the project ID for an agent based on desk assignment */
  getProjectForAgent(agentId: string): string | null {
    for (const [projectId, desks] of this.projectDesks) {
      if (desks.has(agentId)) return projectId;
    }
    return null;
  }

  /** Get list of all project IDs with desks assigned */
  getProjects(): string[] {
    return Array.from(this.projectDesks.keys());
  }

  getState(): OfficeStateData {
    const projects: Record<string, ProjectDeskState> = {};
    for (const [projectId, desks] of this.projectDesks) {
      const deskAssignments: Record<string, number> = {};
      for (const [agentId, desk] of desks) {
        deskAssignments[agentId] = desk;
      }
      projects[projectId] = { deskAssignments };
    }
    return { projects, busStopQueue: [...this.busStopQueue] };
  }
}
