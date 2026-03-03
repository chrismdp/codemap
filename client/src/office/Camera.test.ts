import { describe, it, expect } from 'vitest';
import { zoomAtPoint, clampZoom, ZOOM_STEP, MIN_ZOOM, MAX_ZOOM } from './Camera';

describe('Camera', () => {
  describe('zoomAtPoint', () => {
    const canvasWidth = 800;
    const canvasHeight = 600;
    // Canvas origin is at (width/2, height/3) = (400, 200)
    const originX = canvasWidth / 2;
    const originY = canvasHeight / 3;

    it('returns adjusted camera so world point under cursor stays fixed', () => {
      const camera = { x: 0, y: 0 };
      const oldZoom = 1;
      const newZoom = 1.5;
      // Mouse at canvas origin — zooming here should not change camera
      const result = zoomAtPoint(originX, originY, canvasWidth, canvasHeight, oldZoom, newZoom, camera);
      expect(result.x).toBeCloseTo(0);
      expect(result.y).toBeCloseTo(0);
    });

    it('adjusts camera when zooming in away from origin', () => {
      const camera = { x: 0, y: 0 };
      const oldZoom = 1;
      const newZoom = 2;
      // Mouse at (600, 400) — offset (200, 200) from origin
      const result = zoomAtPoint(600, 400, canvasWidth, canvasHeight, oldZoom, newZoom, camera);
      // world point before: (600-400)/1 - 0 = 200, (400-200)/1 - 0 = 200
      // new cam.x = (600-400)*(1/2 - 1/1) + 0 = 200 * -0.5 = -100
      expect(result.x).toBeCloseTo(-100);
      expect(result.y).toBeCloseTo(-100);
    });

    it('adjusts camera when zooming out', () => {
      const camera = { x: -50, y: -30 };
      const oldZoom = 2;
      const newZoom = 1;
      // Mouse at (600, 400)
      const result = zoomAtPoint(600, 400, canvasWidth, canvasHeight, oldZoom, newZoom, camera);
      // new cam.x = (600-400)*(1/1 - 1/2) + (-50) = 200*0.5 - 50 = 50
      // new cam.y = (400-200)*(1/1 - 1/2) + (-30) = 200*0.5 - 30 = 70
      expect(result.x).toBeCloseTo(50);
      expect(result.y).toBeCloseTo(70);
    });

    it('preserves world point identity (zoom in then out returns to original camera)', () => {
      const camera = { x: 10, y: -20 };
      const mouseX = 500;
      const mouseY = 350;
      const mid = zoomAtPoint(mouseX, mouseY, canvasWidth, canvasHeight, 1, 2, camera);
      const back = zoomAtPoint(mouseX, mouseY, canvasWidth, canvasHeight, 2, 1, mid);
      expect(back.x).toBeCloseTo(camera.x);
      expect(back.y).toBeCloseTo(camera.y);
    });

    it('handles mouse at top-left corner', () => {
      const camera = { x: 0, y: 0 };
      const result = zoomAtPoint(0, 0, canvasWidth, canvasHeight, 1, 2, camera);
      // offset from origin: (-400, -200)
      // new cam = (-400)*(1/2 - 1) = (-400)*(-0.5) = 200
      expect(result.x).toBeCloseTo(200);
      expect(result.y).toBeCloseTo(100);
    });
  });

  describe('clampZoom', () => {
    it('clamps zoom to MIN_ZOOM', () => {
      expect(clampZoom(0.1)).toBe(MIN_ZOOM);
    });

    it('clamps zoom to MAX_ZOOM', () => {
      expect(clampZoom(5)).toBe(MAX_ZOOM);
    });

    it('passes through valid zoom values', () => {
      expect(clampZoom(1.5)).toBe(1.5);
    });
  });

  describe('ZOOM_STEP', () => {
    it('is defined', () => {
      expect(ZOOM_STEP).toBe(0.1);
    });
  });
});
