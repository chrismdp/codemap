// Renders agent entities as coloured circles with name labels.
// Phase 3: simple dots at desk positions. Phase 4 replaces with sprites.

import type { AgentEntity } from './AgentEntity';
import { tileToScreen, TILE_HEIGHT } from './IsoMath';

/** Colour palette for agent dots */
export const AGENT_COLORS = [
  '#e74c3c', // red
  '#3498db', // blue
  '#2ecc71', // green
  '#f39c12', // orange
  '#9b59b6', // purple
  '#1abc9c', // teal
  '#e67e22', // dark orange
  '#e84393', // pink
  '#00cec9', // cyan
  '#6c5ce7', // indigo
];

const DOT_RADIUS = 6;
const LABEL_FONT = '10px monospace';
const LABEL_COLOR = '#ffffff';
const QUESTIONING_COLOR = '#f1c40f';

/** Compute screen position for an agent, interpolating during walks */
export function getAgentScreenPos(
  agent: AgentEntity,
  offsetX: number,
  offsetY: number,
): { x: number; y: number } {
  const from = tileToScreen(agent.tilePos.col, agent.tilePos.row);

  if (agent.pathIndex < agent.path.length && agent.walkProgress > 0) {
    const next = agent.path[agent.pathIndex];
    const to = tileToScreen(next.col, next.row);
    return {
      x: offsetX + from.x + (to.x - from.x) * agent.walkProgress,
      y: offsetY + (from.y + (to.y - from.y) * agent.walkProgress) - TILE_HEIGHT / 4,
    };
  }

  return {
    x: offsetX + from.x,
    y: offsetY + from.y - TILE_HEIGHT / 4,
  };
}

/** Render all agents onto the canvas */
export function renderAgents(
  ctx: CanvasRenderingContext2D,
  agents: AgentEntity[],
  offsetX: number,
  offsetY: number,
): void {
  for (const agent of agents) {
    const { x: sx, y: sy } = getAgentScreenPos(agent, offsetX, offsetY);

    const color = agent.state === 'questioning'
      ? QUESTIONING_COLOR
      : AGENT_COLORS[agent.colorIndex % AGENT_COLORS.length];

    // Draw dot
    ctx.beginPath();
    ctx.arc(sx, sy, DOT_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw name label above dot
    ctx.font = LABEL_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = LABEL_COLOR;
    ctx.fillText(agent.displayName, sx, sy - DOT_RADIUS - 2);

    // Draw tool name below dot (if working)
    if (agent.currentCommand) {
      ctx.font = '8px monospace';
      ctx.fillStyle = '#aaaaaa';
      ctx.textBaseline = 'top';
      ctx.fillText(agent.currentCommand, sx, sy + DOT_RADIUS + 2);
    }
  }
}
