// Agent entity with state machine for the isometric office.
// Phase 3: agents teleport to desk position (no walking yet).

import type { GridPos } from './OfficeMap';

export type AgentState =
  | 'arriving'
  | 'walking-to-desk'
  | 'working'
  | 'questioning'
  | 'sleeping'
  | 'leaving'
  | 'waiting-at-bus-stop'
  | 'departed';

export interface AgentEntity {
  agentId: string;
  displayName: string;
  state: AgentState;
  /** Current tile position (Phase 3: set directly to desk) */
  tilePos: GridPos;
  /** Assigned desk number (1-based, from server OfficeState) */
  deskNumber: number;
  /** Colour index for rendering (cycles through palette) */
  colorIndex: number;
  /** Current tool being used (e.g. "Read", "Write", "Bash") */
  currentCommand?: string;
  /** Abbreviated tool input (filename, command preview) */
  toolInput?: string;
  /** True when agent is waiting for user input */
  waitingForInput: boolean;
  /** True when agent is actively thinking */
  isThinking: boolean;
  /** Timestamp of last activity */
  lastActivity: number;
}

let nextColorIndex = 0;

/** Create a new agent entity at the given desk position */
export function createAgentEntity(
  agentId: string,
  displayName: string,
  deskNumber: number,
  deskPos: GridPos,
): AgentEntity {
  return {
    agentId,
    displayName,
    state: 'working',
    tilePos: { col: deskPos.col, row: deskPos.row },
    deskNumber,
    colorIndex: nextColorIndex++,
    waitingForInput: false,
    isThinking: false,
    lastActivity: Date.now(),
  };
}

/** Reset the colour index counter (for testing) */
export function resetColorIndex(): void {
  nextColorIndex = 0;
}
