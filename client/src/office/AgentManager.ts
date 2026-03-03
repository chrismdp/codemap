// Manages agent entities — syncs from server state, updates walking animations.
// Phase 6: agents leave via door to bus stop when session ends.

import type { AgentThinkingState } from '../types';
import type { OfficeMap, GridPos } from './OfficeMap';
import { createAgentEntity, resetColorIndex, type AgentEntity } from './AgentEntity';
import { findPath, findNearestWalkable } from './Pathfinding';

/** Seconds of no activity before agent falls asleep at desk */
export const SLEEP_TIMEOUT = 60;

/** States where an agent is in the departure flow and should not be interrupted */
const DEPARTURE_STATES = new Set(['leaving', 'walking-to-bus-stop', 'waiting-at-bus-stop', 'departed']);

export class AgentManager {
  private agents = new Map<string, AgentEntity>();
  private officeMap: OfficeMap;

  constructor(officeMap: OfficeMap) {
    this.officeMap = officeMap;
  }

  /** Sync agent entities from server state. Creates new agents at door, updates existing, removes departed.
   *  deskAssignments and busStopQueue are per-project slices extracted from the full OfficeStateData. */
  syncAgents(
    thinkingAgents: AgentThinkingState[],
    officeState: { deskAssignments: Record<string, number>; busStopQueue: string[] },
  ): void {
    const activeAgentIds = new Set<string>();
    const busStopSet = new Set(officeState.busStopQueue);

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

        // Don't change state for agents already in the departure flow
        if (DEPARTURE_STATES.has(existing.state)) {
          continue;
        }

        // Check if agent should start leaving (appeared in busStopQueue)
        if (busStopSet.has(serverAgent.agentId) &&
            (existing.state === 'working' || existing.state === 'questioning' || existing.state === 'sleeping')) {
          this.startLeaving(existing);
          continue;
        }

        // Only update state for agents that have finished walking
        if (existing.state === 'working' || existing.state === 'questioning' || existing.state === 'sleeping') {
          if (serverAgent.waitingForInput) {
            existing.state = 'questioning';
          } else if (serverAgent.isThinking) {
            existing.state = 'working';
          }
        }
      } else {
        // New agent — spawn at door, will walk to desk
        const deskPos = this.getDeskPosition(deskNumber);
        if (!deskPos) continue;

        const agent = createAgentEntity(
          serverAgent.agentId,
          serverAgent.displayName,
          deskNumber,
          this.officeMap.door, // Start at door
        );
        agent.currentCommand = serverAgent.currentCommand;
        agent.toolInput = serverAgent.toolInput;
        agent.waitingForInput = serverAgent.waitingForInput ?? false;
        agent.isThinking = serverAgent.isThinking;
        agent.lastActivity = serverAgent.lastActivity;

        // Compute initial path: door → reception
        const pathToReception = findPath(
          this.officeMap,
          this.officeMap.door,
          this.officeMap.reception,
        );
        if (pathToReception && pathToReception.length > 0) {
          agent.path = pathToReception;
        }

        this.agents.set(serverAgent.agentId, agent);
      }
    }

    // Remove agents no longer in server state (but keep departing agents)
    for (const agentId of this.agents.keys()) {
      if (!activeAgentIds.has(agentId)) {
        const agent = this.agents.get(agentId)!;
        if (!DEPARTURE_STATES.has(agent.state)) {
          this.agents.delete(agentId);
        }
      }
    }
  }

  /** Update walking agents each frame. deltaTime is in seconds. */
  updateAgents(deltaTime: number): void {
    const now = Date.now();

    for (const agent of this.agents.values()) {
      // Check for idle → sleeping transition at desk
      if (agent.state === 'working' && !agent.isThinking) {
        const idleSeconds = (now - agent.lastActivity) / 1000;
        if (idleSeconds >= SLEEP_TIMEOUT) {
          agent.state = 'sleeping';
        }
      }

      if (agent.pathIndex >= agent.path.length) continue;

      agent.walkProgress += agent.walkSpeed * deltaTime;

      // Advance through tiles as walkProgress accumulates
      while (agent.walkProgress >= 1 && agent.pathIndex < agent.path.length) {
        agent.walkProgress -= 1;
        agent.tilePos = { col: agent.path[agent.pathIndex].col, row: agent.path[agent.pathIndex].row };
        agent.pathIndex++;
      }

      // Path completed — transition state
      if (agent.pathIndex >= agent.path.length) {
        agent.walkProgress = 0;
        this.onPathComplete(agent);
      }
    }
  }

  /** Handle state transition when an agent finishes its current path */
  private onPathComplete(agent: AgentEntity): void {
    if (agent.state === 'arriving') {
      // Arrived at reception — now walk to desk
      agent.state = 'walking-to-desk';
      const deskPos = this.getDeskPosition(agent.deskNumber);
      if (!deskPos) {
        this.arriveAtDesk(agent);
        return;
      }
      const nearDesk = findNearestWalkable(this.officeMap, deskPos);
      if (!nearDesk) {
        this.arriveAtDesk(agent);
        return;
      }
      const path = findPath(this.officeMap, agent.tilePos, nearDesk);
      if (path && path.length > 0) {
        agent.path = path;
        agent.pathIndex = 0;
        agent.walkProgress = 0;
      } else {
        // Can't path — arrive immediately
        agent.tilePos = { col: nearDesk.col, row: nearDesk.row };
        this.arriveAtDesk(agent);
      }
    } else if (agent.state === 'walking-to-desk') {
      this.arriveAtDesk(agent);
    } else if (agent.state === 'leaving') {
      // Reached the door — now walk to bus stop
      agent.state = 'walking-to-bus-stop';
      const path = findPath(this.officeMap, agent.tilePos, this.officeMap.busStop);
      if (path && path.length > 0) {
        agent.path = path;
        agent.pathIndex = 0;
        agent.walkProgress = 0;
      } else {
        // Can't path — arrive immediately
        agent.tilePos = { col: this.officeMap.busStop.col, row: this.officeMap.busStop.row };
        agent.state = 'waiting-at-bus-stop';
      }
    } else if (agent.state === 'walking-to-bus-stop') {
      agent.state = 'waiting-at-bus-stop';
    }
  }

  /** Set agent to their desk state based on current server flags */
  private arriveAtDesk(agent: AgentEntity): void {
    agent.state = agent.waitingForInput ? 'questioning' : 'working';
  }

  /** Start the departure flow: path from current position to the door */
  private startLeaving(agent: AgentEntity): void {
    agent.state = 'leaving';
    const path = findPath(this.officeMap, agent.tilePos, this.officeMap.door);
    if (path && path.length > 0) {
      agent.path = path;
      agent.pathIndex = 0;
      agent.walkProgress = 0;
    } else {
      // Can't path — teleport to door and continue
      agent.tilePos = { col: this.officeMap.door.col, row: this.officeMap.door.row };
      this.onPathComplete(agent);
    }
  }

  /** Handle bus-departure event: remove agents that boarded the bus */
  handleBusDeparture(agentIds: string[]): void {
    for (const agentId of agentIds) {
      this.agents.delete(agentId);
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
