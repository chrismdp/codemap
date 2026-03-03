// File activity event from Claude Code hooks
export interface FileActivityEvent {
  type: 'read-start' | 'read-end' | 'write-start' | 'write-end' | 'search-start' | 'search-end';
  filePath: string;  // For search: this is the search pattern (glob or regex)
  agentId?: string;  // Which agent triggered this activity
  timestamp: number;
}

export interface ThinkingEvent {
  type: 'thinking-start' | 'thinking-end';
  agentId: string;
  timestamp: number;
}

/** Per-project desk assignments */
export interface ProjectDeskState {
  deskAssignments: Record<string, number>;
}

/** Full office state: per-project desks + shared bus stop */
export interface OfficeStateData {
  projects: Record<string, ProjectDeskState>;
  busStopQueue: string[];
}

/** Agent status from stop events */
export type AgentStatus = 'completed' | 'aborted' | 'error';

export interface AgentThinkingState {
  agentId: string;
  isThinking: boolean;
  lastActivity: number;
  displayName: string;
  projectId?: string;  // Project folder this agent is working in
  currentCommand?: string;  // Current tool/command being executed
  toolInput?: string;  // Abbreviated tool input (file path, command, pattern)
  waitingForInput?: boolean;  // True when agent is waiting for user input
  agentType?: string;  // Agent type (Plan, Explore, Bash, etc.)
  model?: string;  // Model name (e.g., "claude-3.5-sonnet")
  lastDuration?: number;  // Last operation duration in ms
  status?: AgentStatus;  // Completion status (completed/aborted/error)
  statusTimestamp?: number;  // When status was set
}

