// Agent entity with state machine for the isometric office.
// Phase 6: agents walk from door → reception → desk, and leave via door → bus stop.

import type { GridPos } from './OfficeMap';

export type AgentState =
  | 'arriving'
  | 'walking-to-desk'
  | 'working'
  | 'questioning'
  | 'sleeping'
  | 'leaving'
  | 'walking-to-bus-stop'
  | 'waiting-at-bus-stop'
  | 'departed';

export interface AgentEntity {
  agentId: string;
  displayName: string;
  state: AgentState;
  /** Current tile position */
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
  /** Tiles to walk (excluding current tilePos, including destination) */
  path: GridPos[];
  /** Index of next tile to walk toward in path */
  pathIndex: number;
  /** 0→1 interpolation between tilePos and path[pathIndex] */
  walkProgress: number;
  /** Walking speed in tiles per second */
  walkSpeed: number;
}

let nextColorIndex = 0;

/** Default walk speed (tiles per second) */
export const DEFAULT_WALK_SPEED = 3;

/** Create a new agent entity at the given start position */
export function createAgentEntity(
  agentId: string,
  displayName: string,
  deskNumber: number,
  startPos: GridPos,
): AgentEntity {
  return {
    agentId,
    displayName,
    state: 'arriving',
    tilePos: { col: startPos.col, row: startPos.row },
    deskNumber,
    colorIndex: nextColorIndex++,
    waitingForInput: false,
    isThinking: false,
    lastActivity: Date.now(),
    path: [],
    pathIndex: 0,
    walkProgress: 0,
    walkSpeed: DEFAULT_WALK_SPEED,
  };
}

/** Reset the colour index counter (for testing) */
export function resetColorIndex(): void {
  nextColorIndex = 0;
}
