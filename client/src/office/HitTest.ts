// Hit-testing for click interactions on the isometric office canvas.
// Converts screen coordinates to world coordinates and tests against entities.

import type { AgentEntity } from './AgentEntity';
import type { ReceptionistState } from './Receptionist';
import { getAgentScreenPos } from './AgentRenderer';
import { tileToScreen, TILE_HEIGHT } from './IsoMath';

/** Camera state needed for coordinate conversion */
export interface CameraState {
  x: number;
  y: number;
}

/** Result of a hit-test — which entity was clicked */
export type HitResult =
  | { type: 'agent'; agent: AgentEntity }
  | { type: 'receptionist' }
  | { type: 'none' };

/** Agent dot radius for hit-testing (generous — larger than visual 6px) */
const AGENT_HIT_RADIUS = 12;
/** Receptionist dot radius for hit-testing (generous — larger than visual 7px) */
const RECEPTIONIST_HIT_RADIUS = 14;

/** Convert screen (mouse) coordinates to world coordinates inside the camera transform.
 *  Reverses: translate(w/2, h/3) → scale(zoom) → translate(cam.x, cam.y) */
export function screenToWorld(
  mouseX: number,
  mouseY: number,
  canvasWidth: number,
  canvasHeight: number,
  camera: CameraState,
  zoom: number,
): { x: number; y: number } {
  return {
    x: (mouseX - canvasWidth / 2) / zoom - camera.x,
    y: (mouseY - canvasHeight / 3) / zoom - camera.y,
  };
}

/** Hit-test all agents. Returns the closest agent within hit radius, or null. */
export function hitTestAgents(
  worldX: number,
  worldY: number,
  agents: AgentEntity[],
  offsetX: number,
  offsetY: number,
): AgentEntity | null {
  let closest: AgentEntity | null = null;
  let closestDist = AGENT_HIT_RADIUS;

  for (const agent of agents) {
    const { x, y } = getAgentScreenPos(agent, offsetX, offsetY);
    const dx = worldX - x;
    const dy = worldY - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < closestDist) {
      closestDist = dist;
      closest = agent;
    }
  }

  return closest;
}

/** Hit-test the receptionist NPC. Returns true if click is within hit radius. */
export function hitTestReceptionist(
  worldX: number,
  worldY: number,
  receptionist: ReceptionistState,
  offsetX: number,
  offsetY: number,
): boolean {
  const { x, y } = tileToScreen(receptionist.tilePos.col, receptionist.tilePos.row);
  const sx = offsetX + x;
  const sy = offsetY + y - TILE_HEIGHT / 4;
  const dx = worldX - sx;
  const dy = worldY - sy;
  return Math.sqrt(dx * dx + dy * dy) < RECEPTIONIST_HIT_RADIUS;
}

/** Run hit-tests against all clickable entities. Agents are tested first (in front). */
export function hitTest(
  worldX: number,
  worldY: number,
  agents: AgentEntity[],
  receptionist: ReceptionistState,
  offsetX: number,
  offsetY: number,
): HitResult {
  const agent = hitTestAgents(worldX, worldY, agents, offsetX, offsetY);
  if (agent) return { type: 'agent', agent };

  if (hitTestReceptionist(worldX, worldY, receptionist, offsetX, offsetY)) {
    return { type: 'receptionist' };
  }

  return { type: 'none' };
}
