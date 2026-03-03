import { useEffect, useRef, useCallback, useMemo } from 'react';
import { useFileActivity } from '../hooks/useFileActivity';
import { createOfficeMap } from '../office/OfficeMap';
import { renderScene, renderLighting } from '../office/OfficeRenderer';
import { AgentManager } from '../office/AgentManager';
import { renderAgents } from '../office/AgentRenderer';
import { renderBubbles } from '../office/BubbleRenderer';
import { Receptionist, renderReceptionist } from '../office/Receptionist';
import { renderBusStopFurniture } from '../office/BusStop';
import { zoomAtPoint, clampZoom, ZOOM_STEP } from '../office/Camera';
import { screenToWorld, hitTest, type HitResult } from '../office/HitTest';
import { renderHUD, type HUDState, type DebugData } from '../office/HUD';

const BG_COLOR = '#1a1a2e';
/** Max pixels of mouse movement to still count as a click (not a drag) */
const CLICK_THRESHOLD = 4;

export default function IsometricOffice() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const elapsedTimeRef = useRef(0);
  const cameraRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const dragRef = useRef<{ startX: number; startY: number; camX: number; camY: number } | null>(null);

  // Click/selection state
  const selectedRef = useRef<HitResult>({ type: 'none' });
  const debugDataRef = useRef<DebugData | undefined>(undefined);

  const {
    connectionStatusRef,
    thinkingAgentsRef,
    officeStateRef,
    thinkingVersionRef,
    officeStateVersionRef,
    busDepartureRef,
    busDepartureVersionRef,
  } = useFileActivity();
  const officeMap = useMemo(() => createOfficeMap(), []);
  const agentManagerRef = useRef(new AgentManager(officeMap));
  const receptionistRef = useRef(new Receptionist(officeMap.reception));
  const lastThinkingVersionRef = useRef(0);
  const lastOfficeStateVersionRef = useRef(0);
  const lastBusDepartureVersionRef = useRef(0);

  const draw = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, width, height);

    // Sync agents when server data changes
    if (
      lastThinkingVersionRef.current !== thinkingVersionRef.current ||
      lastOfficeStateVersionRef.current !== officeStateVersionRef.current
    ) {
      agentManagerRef.current.syncAgents(
        thinkingAgentsRef.current,
        officeStateRef.current,
      );
      lastThinkingVersionRef.current = thinkingVersionRef.current;
      lastOfficeStateVersionRef.current = officeStateVersionRef.current;
    }

    // Handle bus departure events
    if (lastBusDepartureVersionRef.current !== busDepartureVersionRef.current) {
      const departure = busDepartureRef.current;
      if (departure) {
        agentManagerRef.current.handleBusDeparture(departure.agentIds);
      }
      lastBusDepartureVersionRef.current = busDepartureVersionRef.current;
    }

    const cam = cameraRef.current;
    const zoom = zoomRef.current;

    ctx.save();
    ctx.translate(width / 2, height / 3);
    ctx.scale(zoom, zoom);
    ctx.translate(cam.x, cam.y);

    renderScene(ctx, officeMap, 0, 0);
    renderBusStopFurniture(ctx, officeMap.busStop, 0, 0);
    const agents = agentManagerRef.current.getAgents();
    renderReceptionist(ctx, receptionistRef.current.getState(), 0, 0, frameRef.current);
    renderAgents(ctx, agents, 0, 0);
    renderBubbles(ctx, agents, 0, 0, elapsedTimeRef.current);

    // Day/night lighting overlay — drawn last to tint the entire scene
    renderLighting(ctx, officeMap, 0, 0, { agentCount: agents.length });

    ctx.restore();

    // HUD layer (drawn outside transform — not affected by pan/zoom/lighting)
    const selected = selectedRef.current;
    const hudState: HUDState = {
      connectionStatus: connectionStatusRef.current as HUDState['connectionStatus'],
      agentCount: agents.length,
      selected,
      debugData: debugDataRef.current,
      selectedAgent: selected.type === 'agent'
        ? agentManagerRef.current.getAgent(selected.agent.agentId) ?? selected.agent
        : undefined,
      receptionistState: selected.type === 'receptionist'
        ? receptionistRef.current.getState()
        : undefined,
    };
    renderHUD(ctx, width, height, hudState);
  }, [connectionStatusRef, thinkingAgentsRef, officeStateRef, thinkingVersionRef, officeStateVersionRef, busDepartureRef, busDepartureVersionRef, officeMap]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let running = true;
    let lastTime = 0;

    function resize() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    resize();
    window.addEventListener('resize', resize);

    function loop(timestamp = 0) {
      if (!running || !ctx || !canvas) return;
      const deltaTime = lastTime > 0 ? (timestamp - lastTime) / 1000 : 0;
      lastTime = timestamp;

      agentManagerRef.current.updateAgents(deltaTime);
      receptionistRef.current.update(agentManagerRef.current.getAgents(), deltaTime);
      elapsedTimeRef.current += deltaTime;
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
    const zoom = zoomRef.current;
    cameraRef.current = {
      x: dragRef.current.camX + (e.clientX - dragRef.current.startX) / zoom,
      y: dragRef.current.camY + (e.clientY - dragRef.current.startY) / zoom,
    };
  }, []);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    const drag = dragRef.current;
    dragRef.current = null;

    // Detect click vs drag: if mouse barely moved, treat as click
    if (drag) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.sqrt(dx * dx + dy * dy) < CLICK_THRESHOLD) {
        handleClick(e);
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClick = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const world = screenToWorld(
      mouseX, mouseY,
      canvas.width, canvas.height,
      cameraRef.current, zoomRef.current,
    );

    const agents = agentManagerRef.current.getAgents();
    const receptionist = receptionistRef.current.getState();
    const result = hitTest(world.x, world.y, agents, receptionist, 0, 0);

    selectedRef.current = result;

    // Fetch debug data when receptionist is clicked
    if (result.type === 'receptionist') {
      fetch('/api/debug')
        .then((res) => res.json())
        .then((data) => {
          debugDataRef.current = {
            uptime: data.uptime ?? 0,
            connectedClients: data.connectedClients ?? 0,
            totalEventsReceived: data.totalEventsReceived ?? 0,
          };
        })
        .catch(() => { /* ignore fetch errors */ });
    } else {
      debugDataRef.current = undefined;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Zoom handler — zooms centred on mouse cursor
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const oldZoom = zoomRef.current;
    const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
    const newZoom = clampZoom(oldZoom + delta);
    if (newZoom === oldZoom) return;
    cameraRef.current = zoomAtPoint(mouseX, mouseY, canvas.width, canvas.height, oldZoom, newZoom, cameraRef.current);
    zoomRef.current = newZoom;
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ display: 'block', width: '100vw', height: '100vh', cursor: 'grab' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => { dragRef.current = null; }}
      onWheel={handleWheel}
    />
  );
}
