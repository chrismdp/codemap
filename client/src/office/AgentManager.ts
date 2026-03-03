// Manages agent entities — syncs from server state (thinking agents + office state).
// Phase 3: agents teleport to assigned desk position.

import type { AgentThinkingState, OfficeStateData } from '../types';
import type { OfficeMap, GridPos } from './OfficeMap';
import { createAgentEntity, resetColorIndex, type AgentEntity } from './AgentEntity';

export class AgentManager {
  private agents = new Map<string, AgentEntity>();
  private officeMap: OfficeMap;

  constructor(officeMap: OfficeMap) {
    this.officeMap = officeMap;
  }

  /** Sync agent entities from server state. Creates new agents, updates existing, removes departed. */
  syncAgents(
    thinkingAgents: AgentThinkingState[],
    officeState: OfficeStateData,
  ): void {
    const activeAgentIds = new Set<string>();

    for (const serverAgent of thinkingAgents) {
      const deskNumber = officeState.deskAssignments[serverAgent.agentId];
      if (deskNumber === undefined) continue; // No desk assigned — skip

      activeAgentIds.add(serverAgent.agentId);
      const existing = this.agents.get(serverAgent.agentId);

      if (existing) {
        // Update existing agent
        existing.displayName = serverAgent.displayName;
        existing.currentCommand = serverAgent.currentCommand;
        existing.toolInput = serverAgent.toolInput;
        existing.waitingForInput = serverAgent.waitingForInput ?? false;
        existing.isThinking = serverAgent.isThinking;
        existing.lastActivity = serverAgent.lastActivity;

        if (serverAgent.waitingForInput) {
          existing.state = 'questioning';
        } else if (serverAgent.isThinking) {
          existing.state = 'working';
        }
      } else {
        // New agent — place at desk
        const deskPos = this.getDeskPosition(deskNumber);
        if (!deskPos) continue;

        const agent = createAgentEntity(
          serverAgent.agentId,
          serverAgent.displayName,
          deskNumber,
          deskPos,
        );
        agent.currentCommand = serverAgent.currentCommand;
        agent.toolInput = serverAgent.toolInput;
        agent.waitingForInput = serverAgent.waitingForInput ?? false;
        agent.isThinking = serverAgent.isThinking;
        agent.lastActivity = serverAgent.lastActivity;

        if (serverAgent.waitingForInput) {
          agent.state = 'questioning';
        }

        this.agents.set(serverAgent.agentId, agent);
      }
    }

    // Remove agents no longer in server state
    for (const agentId of this.agents.keys()) {
      if (!activeAgentIds.has(agentId)) {
        this.agents.delete(agentId);
      }
    }
  }

  /** Get all current agent entities */
  getAgents(): AgentEntity[] {
    return Array.from(this.agents.values());
  }

  /** Get a single agent by ID */
  getAgent(agentId: string): AgentEntity | undefined {
    return this.agents.get(agentId);
  }

  /** Get desk grid position by desk number (1-based) */
  private getDeskPosition(deskNumber: number): GridPos | null {
    const index = deskNumber - 1;
    if (index < 0 || index >= this.officeMap.desks.length) return null;
    return this.officeMap.desks[index];
  }

  /** Clear all agents (for testing) */
  clear(): void {
    this.agents.clear();
    resetColorIndex();
  }
}
