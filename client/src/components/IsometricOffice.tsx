import { useEffect, useRef, useCallback } from 'react';
import { tileToScreen, TILE_WIDTH, TILE_HEIGHT } from '../office/IsoMath';
import { useFileActivity } from '../hooks/useFileActivity';

const GRID_COLS = 10;
const GRID_ROWS = 10;

// Placeholder tile colours (will be replaced by sprites in Phase 2)
const TILE_FILL = '#3a506b';
const TILE_STROKE = '#5bc0be';
const BG_COLOR = '#1a1a2e';

/** Draw a single isometric diamond tile */
function drawTile(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  fill: string,
  stroke: string,
) {
  const hw = TILE_WIDTH / 2;
  const hh = TILE_HEIGHT / 2;

  ctx.beginPath();
  ctx.moveTo(screenX, screenY - hh);       // top
  ctx.lineTo(screenX + hw, screenY);        // right
  ctx.lineTo(screenX, screenY + hh);        // bottom
  ctx.lineTo(screenX - hw, screenY);        // left
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export default function IsometricOffice() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const cameraRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; camX: number; camY: number } | null>(null);

  const { connectionStatusRef } = useFileActivity();

  const draw = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, width, height);

    const cam = cameraRef.current;
    // Centre the grid in the canvas
    const offsetX = width / 2 + cam.x;
    const offsetY = height / 4 + cam.y;

    // Draw tiles back-to-front for correct overlap
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const { x, y } = tileToScreen(col, row);
        drawTile(ctx, offsetX + x, offsetY + y, TILE_FILL, TILE_STROKE);
      }
    }

    // Connection status indicator
    const status = connectionStatusRef.current;
    const statusColor =
      status === 'connected' ? '#22c55e' :
      status === 'connecting' ? '#eab308' : '#ef4444';
    ctx.beginPath();
    ctx.arc(width - 16, 16, 6, 0, Math.PI * 2);
    ctx.fillStyle = statusColor;
    ctx.fill();
  }, [connectionStatusRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let running = true;

    function resize() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    resize();
    window.addEventListener('resize', resize);

    function loop() {
      if (!running || !ctx || !canvas) return;
      frameRef.current++;
      draw(ctx, canvas.width, canvas.height);
      requestAnimationFrame(loop);
    }

    loop();

    return () => {
      running = false;
      window.removeEventListener('resize', resize);
    };
  }, [draw]);

  // Pan handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      camX: cameraRef.current.x,
      camY: cameraRef.current.y,
    };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragRef.current) return;
    cameraRef.current = {
      x: dragRef.current.camX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.camY + (e.clientY - dragRef.current.startY),
    };
  }, []);

  const handleMouseUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ display: 'block', width: '100vw', height: '100vh', cursor: 'grab' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    />
  );
}
