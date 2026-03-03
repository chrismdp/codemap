// Receptionist NPC — sits at reception with idle animation, waves at new arrivals.

import type { GridPos } from './OfficeMap';
import type { AgentEntity } from './AgentEntity';
import { tileToScreen, TILE_HEIGHT } from './IsoMath';

/** How long the greeting wave lasts in seconds */
export const GREETING_DURATION = 1.5;

/** Receptionist dot color */
export const RECEPTIONIST_COLOR = '#e91e63'; // pink
export const RECEPTIONIST_OUTLINE = '#880e4f';

export interface ReceptionistState {
  tilePos: GridPos;
  /** Whether currently waving at an arrival */
  isGreeting: boolean;
  /** Remaining greeting time in seconds */
  greetingTimer: number;
  /** Frame counter for idle animation */
  idleFrame: number;
}

export class Receptionist {
  private state: ReceptionistState;
  private knownAgentIds = new Set<string>();

  constructor(receptionPos: GridPos) {
    this.state = {
      tilePos: { col: receptionPos.col, row: receptionPos.row },
      isGreeting: false,
      greetingTimer: 0,
      idleFrame: 0,
    };
  }

  /** Check for new arrivals and update animation timers */
  update(agents: AgentEntity[], deltaTime: number): void {
    // Detect new agents (not seen before)
    const currentIds = new Set<string>();
    for (const agent of agents) {
      currentIds.add(agent.agentId);
      if (!this.knownAgentIds.has(agent.agentId)) {
        // New agent arrived — start greeting
        this.state.isGreeting = true;
        this.state.greetingTimer = GREETING_DURATION;
      }
    }
    this.knownAgentIds = currentIds;

    // Tick greeting timer
    if (this.state.isGreeting) {
      this.state.greetingTimer -= deltaTime;
      if (this.state.greetingTimer <= 0) {
        this.state.isGreeting = false;
        this.state.greetingTimer = 0;
      }
    }

    // Advance idle animation
    this.state.idleFrame++;
  }

  getState(): ReceptionistState {
    return this.state;
  }

  /** Clear known agents (for testing) */
  clear(): void {
    this.knownAgentIds.clear();
    this.state.isGreeting = false;
    this.state.greetingTimer = 0;
    this.state.idleFrame = 0;
  }
}

const DOT_RADIUS = 7;
const LABEL_FONT = '9px monospace';

/** Render the receptionist NPC onto the canvas */
export function renderReceptionist(
  ctx: CanvasRenderingContext2D,
  receptionist: ReceptionistState,
  offsetX: number,
  offsetY: number,
  frame: number,
): void {
  const { x, y } = tileToScreen(receptionist.tilePos.col, receptionist.tilePos.row);
  const sx = offsetX + x;
  const baseY = offsetY + y - TILE_HEIGHT / 4;

  // Idle breathing animation — gentle vertical bob
  const breathe = Math.sin(frame * 0.04) * 1.5;
  const sy = baseY + breathe;

  if (receptionist.isGreeting) {
    drawGreeting(ctx, sx, sy, receptionist);
  }

  // Draw dot
  ctx.beginPath();
  ctx.arc(sx, sy, DOT_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = RECEPTIONIST_COLOR;
  ctx.fill();
  ctx.strokeStyle = RECEPTIONIST_OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Draw name label
  ctx.font = LABEL_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Receptionist', sx, sy - DOT_RADIUS - 2);
}

/** Draw the greeting wave animation above the receptionist */
function drawGreeting(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  state: ReceptionistState,
): void {
  // Wave progress: 0 → 1 over GREETING_DURATION
  const progress = 1 - state.greetingTimer / GREETING_DURATION;

  // Waving hand: swings back and forth, fades in then out
  const swingAngle = Math.sin(progress * Math.PI * 4) * 0.5; // 4 waves
  const alpha = progress < 0.2
    ? progress / 0.2 // fade in
    : progress > 0.8
      ? (1 - progress) / 0.2 // fade out
      : 1;

  const handX = sx + 12 + Math.sin(swingAngle) * 4;
  const handY = sy - 14;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Draw waving hand (small circle)
  ctx.beginPath();
  ctx.arc(handX, handY, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#FFD5B5';
  ctx.fill();
  ctx.strokeStyle = '#c9a88a';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Draw "Hi!" text
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Hi!', sx, sy - DOT_RADIUS - 14);

  ctx.restore();
}
