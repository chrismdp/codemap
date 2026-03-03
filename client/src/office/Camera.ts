export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;
export const ZOOM_STEP = 0.1;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/**
 * Compute new camera position so the world point under the cursor
 * stays fixed after a zoom change.
 *
 * Canvas transform order: translate(w/2, h/3) → scale(zoom) → translate(cam)
 */
export function zoomAtPoint(
  mouseX: number,
  mouseY: number,
  canvasWidth: number,
  canvasHeight: number,
  oldZoom: number,
  newZoom: number,
  camera: { x: number; y: number },
): { x: number; y: number } {
  const originX = canvasWidth / 2;
  const originY = canvasHeight / 3;
  const dx = mouseX - originX;
  const dy = mouseY - originY;

  return {
    x: dx * (1 / newZoom - 1 / oldZoom) + camera.x,
    y: dy * (1 / newZoom - 1 / oldZoom) + camera.y,
  };
}
