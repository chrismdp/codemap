// Renders status bubbles above agent entities.
// Phase 5: working (tool name), questioning (?), sleeping (zzz).

import type { AgentEntity } from './AgentEntity';
import { getAgentScreenPos } from './AgentRenderer';

/** Bubble colour palette */
export const BUBBLE_COLORS = {
  working: { bg: '#ffffff', text: '#333333', border: '#cccccc' },
  questioning: { bg: '#f1c40f', text: '#333333', border: '#d4a90a' },
  sleeping: { text: '#aaaacc' },
};

const BUBBLE_FONT = '9px monospace';
const BUBBLE_PADDING_X = 6;
const BUBBLE_PADDING_Y = 3;
const BUBBLE_RADIUS = 4;
const BUBBLE_OFFSET_Y = -20; // above agent dot
const BUBBLE_POINTER_SIZE = 4;

/** Render status bubbles above agents onto the canvas */
export function renderBubbles(
  ctx: CanvasRenderingContext2D,
  agents: AgentEntity[],
  offsetX: number,
  offsetY: number,
  elapsedTime: number,
): void {
  for (const agent of agents) {
    if (agent.state === 'working') {
      drawWorkingBubble(ctx, agent, offsetX, offsetY);
    } else if (agent.state === 'questioning') {
      drawQuestioningBubble(ctx, agent, offsetX, offsetY);
    } else if (agent.state === 'sleeping') {
      drawSleepingZzz(ctx, agent, offsetX, offsetY, elapsedTime);
    } else if (agent.state === 'waiting-at-bus-stop') {
      drawWaitingDots(ctx, agent, offsetX, offsetY, elapsedTime);
    }
    // No bubbles for arriving, walking-to-desk, leaving, etc.
  }
}

/** White speech bubble showing "ToolName | filename" */
function drawWorkingBubble(
  ctx: CanvasRenderingContext2D,
  agent: AgentEntity,
  offsetX: number,
  offsetY: number,
): void {
  if (!agent.currentCommand) return;

  const { x: sx, y: sy } = getAgentScreenPos(agent, offsetX, offsetY);
  const text = agent.toolInput
    ? `${agent.currentCommand} | ${agent.toolInput}`
    : agent.currentCommand;

  drawSpeechBubble(ctx, sx, sy + BUBBLE_OFFSET_Y, text, BUBBLE_COLORS.working);
}

/** Yellow speech bubble with "?" */
function drawQuestioningBubble(
  ctx: CanvasRenderingContext2D,
  agent: AgentEntity,
  offsetX: number,
  offsetY: number,
): void {
  const { x: sx, y: sy } = getAgentScreenPos(agent, offsetX, offsetY);
  drawSpeechBubble(ctx, sx, sy + BUBBLE_OFFSET_Y, '?', BUBBLE_COLORS.questioning);
}

/** Floating "z z z" animation above sleeping agent.
 *  elapsedTime is in seconds — animation speed is framerate-independent. */
function drawSleepingZzz(
  ctx: CanvasRenderingContext2D,
  agent: AgentEntity,
  offsetX: number,
  offsetY: number,
  elapsedTime: number,
): void {
  const { x: sx, y: sy } = getAgentScreenPos(agent, offsetX, offsetY);
  const colors = BUBBLE_COLORS.sleeping;

  // Three z's at different phases, floating upward.
  // 1.5 rad/s gives a gentle ~4.2s full cycle.
  for (let i = 0; i < 3; i++) {
    const phase = (elapsedTime * 1.5 + i * 1.2) % (Math.PI * 2);
    const floatY = Math.sin(phase) * 4 - i * 8;
    const floatX = i * 6 - 6;
    const alpha = 0.5 + Math.sin(phase) * 0.3;
    const size = 8 + i * 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colors.text;
    ctx.fillText('z', sx + floatX, sy + BUBBLE_OFFSET_Y + floatY - 6);
    ctx.restore();
  }
}

/** Floating "..." dots above agent waiting at bus stop.
 *  Three dots appear sequentially in a gentle loop, like a loading indicator. */
function drawWaitingDots(
  ctx: CanvasRenderingContext2D,
  agent: AgentEntity,
  offsetX: number,
  offsetY: number,
  elapsedTime: number,
): void {
  const { x: sx, y: sy } = getAgentScreenPos(agent, offsetX, offsetY);

  // Three dots with staggered phase, cycling every ~3s
  for (let i = 0; i < 3; i++) {
    const phase = (elapsedTime * 2.0 + i * 0.8) % (Math.PI * 2);
    const floatY = Math.sin(phase) * 3;
    const dotX = sx + (i - 1) * 6;
    const alpha = 0.4 + Math.sin(phase) * 0.4;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('.', dotX, sy + BUBBLE_OFFSET_Y + floatY - 4);
    ctx.restore();
  }
}

/** Draw a rounded speech bubble with pointer */
function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  colors: { bg: string; text: string; border: string },
): void {
  ctx.font = BUBBLE_FONT;
  const metrics = ctx.measureText(text);
  const textWidth = metrics.width;
  const width = textWidth + BUBBLE_PADDING_X * 2;
  const height = 14 + BUBBLE_PADDING_Y * 2;
  const left = x - width / 2;
  const top = y - height;

  // Bubble background
  ctx.fillStyle = colors.bg;
  ctx.strokeStyle = colors.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(left, top, width, height, BUBBLE_RADIUS);
  } else {
    // Fallback for environments without roundRect
    ctx.fillRect(left, top, width, height);
  }
  ctx.fill();
  ctx.stroke();

  // Pointer triangle
  ctx.beginPath();
  ctx.moveTo(x - BUBBLE_POINTER_SIZE, top + height);
  ctx.lineTo(x, top + height + BUBBLE_POINTER_SIZE);
  ctx.lineTo(x + BUBBLE_POINTER_SIZE, top + height);
  ctx.closePath();
  ctx.fillStyle = colors.bg;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - BUBBLE_POINTER_SIZE, top + height);
  ctx.lineTo(x, top + height + BUBBLE_POINTER_SIZE);
  ctx.moveTo(x, top + height + BUBBLE_POINTER_SIZE);
  ctx.lineTo(x + BUBBLE_POINTER_SIZE, top + height);
  ctx.strokeStyle = colors.border;
  ctx.stroke();

  // Text
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, top + height / 2);
}
