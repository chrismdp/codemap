// HUD overlay — renders UI elements outside the camera transform.
// Drawn in screen space (after ctx.restore()), so not affected by pan/zoom or lighting.

import type { AgentEntity } from './AgentEntity';
import type { ReceptionistState } from './Receptionist';
import type { HitResult } from './HitTest';

/** Connection status from the WebSocket hook */
export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected';

/** All state needed to render the HUD */
export interface HUDState {
  connectionStatus: ConnectionStatus;
  agentCount: number;
  selected: HitResult;
  /** Server debug data fetched when receptionist is clicked */
  debugData?: DebugData;
  /** Agent entity for detail panel (when selected.type === 'agent') */
  selectedAgent?: AgentEntity;
  /** Receptionist state for detail panel */
  receptionistState?: ReceptionistState;
}

/** Subset of /api/debug data we display */
export interface DebugData {
  uptime: number;
  connectedClients: number;
  totalEventsReceived: number;
}

const PANEL_BG = 'rgba(26, 26, 46, 0.92)';
const PANEL_BORDER = 'rgba(255, 255, 255, 0.15)';
const PANEL_TEXT = '#e0e0e0';
const PANEL_LABEL = '#888888';
const PANEL_FONT = '11px monospace';
const PANEL_TITLE_FONT = 'bold 12px monospace';
const PANEL_PADDING = 12;
const PANEL_WIDTH = 200;
const PANEL_LINE_HEIGHT = 18;
const PANEL_MARGIN = 16;
const PANEL_RADIUS = 6;

const BADGE_FONT = 'bold 11px monospace';
const BADGE_BG = 'rgba(26, 26, 46, 0.85)';
const BADGE_TEXT = '#e0e0e0';
const BADGE_PADDING_X = 8;
const BADGE_PADDING_Y = 4;
const BADGE_RADIUS = 4;

const STATUS_COLORS: Record<ConnectionStatus, string> = {
  connected: '#22c55e',
  connecting: '#eab308',
  disconnected: '#ef4444',
};

/** Render the full HUD overlay in screen space */
export function renderHUD(
  ctx: CanvasRenderingContext2D,
  width: number,
  _height: number,
  state: HUDState,
): void {
  renderConnectionDot(ctx, width, state.connectionStatus);
  renderAgentCount(ctx, state.agentCount);

  if (state.selected.type === 'agent' && state.selectedAgent) {
    renderAgentPanel(ctx, width, state.selectedAgent);
  } else if (state.selected.type === 'receptionist' && state.receptionistState) {
    renderReceptionistPanel(ctx, width, state.receptionistState, state.debugData);
  }
}

/** Connection status dot (top-right) */
function renderConnectionDot(
  ctx: CanvasRenderingContext2D,
  width: number,
  status: ConnectionStatus,
): void {
  ctx.beginPath();
  ctx.arc(width - 16, 16, 6, 0, Math.PI * 2);
  ctx.fillStyle = STATUS_COLORS[status];
  ctx.fill();
}

/** Agent count badge (top-left) */
function renderAgentCount(
  ctx: CanvasRenderingContext2D,
  count: number,
): void {
  const text = `${count} agent${count !== 1 ? 's' : ''}`;
  ctx.font = BADGE_FONT;
  const metrics = ctx.measureText(text);
  const bw = metrics.width + BADGE_PADDING_X * 2;
  const bh = 14 + BADGE_PADDING_Y * 2;
  const bx = PANEL_MARGIN;
  const by = PANEL_MARGIN;

  ctx.fillStyle = BADGE_BG;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(bx, by, bw, bh, BADGE_RADIUS);
  } else {
    ctx.rect(bx, by, bw, bh);
  }
  ctx.fill();

  ctx.fillStyle = BADGE_TEXT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + BADGE_PADDING_X, by + bh / 2);
}

/** Detail panel for a clicked agent (top-right, below connection dot) */
function renderAgentPanel(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  agent: AgentEntity,
): void {
  const lines: [string, string][] = [
    ['State', agent.state],
    ['Desk', `#${agent.deskNumber}`],
  ];

  if (agent.currentCommand) {
    lines.push(['Tool', agent.currentCommand]);
  }
  if (agent.toolInput) {
    lines.push(['Input', truncate(agent.toolInput, 22)]);
  }
  if (agent.waitingForInput) {
    lines.push(['', 'Waiting for input']);
  }

  const title = agent.displayName;
  drawPanel(ctx, canvasWidth, title, lines);
}

/** Detail panel for the receptionist NPC */
function renderReceptionistPanel(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  receptionist: ReceptionistState,
  debugData?: DebugData,
): void {
  const lines: [string, string][] = [
    ['Status', receptionist.isGreeting ? 'Greeting' : 'Idle'],
  ];

  if (debugData) {
    lines.push(['Uptime', formatUptime(debugData.uptime)]);
    lines.push(['Clients', `${debugData.connectedClients}`]);
    lines.push(['Events', `${debugData.totalEventsReceived}`]);
  }

  drawPanel(ctx, canvasWidth, 'Receptionist', lines);
}

/** Draw a detail panel at top-right of the canvas */
function drawPanel(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  title: string,
  lines: [string, string][],
): void {
  const x = canvasWidth - PANEL_WIDTH - PANEL_MARGIN;
  const y = 36; // below connection dot
  const contentHeight = PANEL_LINE_HEIGHT * (lines.length + 1) + PANEL_PADDING;
  const h = contentHeight + PANEL_PADDING;

  // Background
  ctx.fillStyle = PANEL_BG;
  ctx.strokeStyle = PANEL_BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, PANEL_WIDTH, h, PANEL_RADIUS);
  } else {
    ctx.rect(x, y, PANEL_WIDTH, h);
  }
  ctx.fill();
  ctx.stroke();

  // Title
  ctx.font = PANEL_TITLE_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PANEL_TEXT;
  ctx.fillText(title, x + PANEL_PADDING, y + PANEL_PADDING);

  // Separator line
  const sepY = y + PANEL_PADDING + PANEL_LINE_HEIGHT;
  ctx.beginPath();
  ctx.moveTo(x + PANEL_PADDING, sepY);
  ctx.lineTo(x + PANEL_WIDTH - PANEL_PADDING, sepY);
  ctx.strokeStyle = PANEL_BORDER;
  ctx.stroke();

  // Key-value rows
  ctx.font = PANEL_FONT;
  for (let i = 0; i < lines.length; i++) {
    const [label, value] = lines[i];
    const rowY = sepY + 4 + PANEL_LINE_HEIGHT * i;

    if (label) {
      ctx.fillStyle = PANEL_LABEL;
      ctx.textAlign = 'left';
      ctx.fillText(label, x + PANEL_PADDING, rowY);

      ctx.fillStyle = PANEL_TEXT;
      ctx.textAlign = 'right';
      ctx.fillText(value, x + PANEL_WIDTH - PANEL_PADDING, rowY);
    } else {
      // Full-width value (no label)
      ctx.fillStyle = '#f1c40f';
      ctx.textAlign = 'left';
      ctx.fillText(value, x + PANEL_PADDING, rowY);
    }
  }
}

function truncate(s: string, maxLen: number): string {
  return s.length > maxLen ? s.slice(0, maxLen - 1) + '\u2026' : s;
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}
