import { useEffect, useRef, useCallback } from 'react';
import { useFileActivity } from '../hooks/useFileActivity';
import { createRoom, selectRoomSize, RoomScaler, type OfficeMap } from '../office/OfficeMap';
import { renderScene, renderLighting, renderWallSign } from '../office/OfficeRenderer';
import { AgentManager } from '../office/AgentManager';
import { renderAgents } from '../office/AgentRenderer';
import { renderBubbles } from '../office/BubbleRenderer';
import { Receptionist, renderReceptionist } from '../office/Receptionist';
import { renderBusStopFurniture } from '../office/BusStop';
import { tileToScreen } from '../office/IsoMath';
import { zoomAtPoint, clampZoom, ZOOM_STEP } from '../office/Camera';
import { screenToWorld, hitTest, type HitResult } from '../office/HitTest';
import { renderHUD, type HUDState, type DebugData } from '../office/HUD';
import type { AgentEntity } from '../office/AgentEntity';

const BG_COLOR = '#1a1a2e';
/** Max pixels of mouse movement to still count as a click (not a drag) */
const CLICK_THRESHOLD = 4;
/** Tile columns of gap between rooms */
const ROOM_GAP_COLS = 3;

interface ProjectRoom {
  officeMap: OfficeMap;
  agentManager: AgentManager;
  receptionist: Receptionist;
  scaler: RoomScaler;
  /** Pixel offset for rendering this room */
  offsetX: number;
  offsetY: number;
}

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

  // Per-project rooms
  const roomsRef = useRef(new Map<string, ProjectRoom>());
  const lastThinkingVersionRef = useRef(0);
  const lastOfficeStateVersionRef = useRef(0);
  const lastBusDepartureVersionRef = useRef(0);

  /** Get or create a ProjectRoom for the given project, resizing if needed */
  function getOrCreateRoom(projectId: string, deskCount: number): ProjectRoom {
    const existing = roomsRef.current.get(projectId);
    if (existing) {
      const { shouldChange, newSize } = existing.scaler.shouldResize(deskCount);
      if (shouldChange) {
        const officeMap = createRoom(newSize, projectId);
        existing.officeMap = officeMap;
        existing.agentManager = new AgentManager(officeMap);
        existing.receptionist = new Receptionist(officeMap.reception);
      }
      return existing;
    }

    const size = selectRoomSize(deskCount);
    const officeMap = createRoom(size, projectId);
    const room: ProjectRoom = {
      officeMap,
      agentManager: new AgentManager(officeMap),
      receptionist: new Receptionist(officeMap.reception),
      scaler: new RoomScaler(size),
      offsetX: 0,
      offsetY: 0,
    };
    roomsRef.current.set(projectId, room);
    return room;
  }

  /** Recompute pixel offsets to lay rooms out side by side */
  function layoutRooms(): void {
    let tileColOffset = 0;
    for (const room of roomsRef.current.values()) {
      const { x, y } = tileToScreen(tileColOffset, 0);
      room.offsetX = x;
      room.offsetY = y;
      tileColOffset += room.officeMap.cols + ROOM_GAP_COLS;
    }
  }

  /** Find an agent by ID across all rooms */
  function findAgent(agentId: string): AgentEntity | undefined {
    for (const room of roomsRef.current.values()) {
      const agent = room.agentManager.getAgent(agentId);
      if (agent) return agent;
    }
    return undefined;
  }

  const draw = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, width, height);

    const officeState = officeStateRef.current;
    const thinkingAgents = thinkingAgentsRef.current;

    // Sync agents when server data changes
    if (
      lastThinkingVersionRef.current !== thinkingVersionRef.current ||
      lastOfficeStateVersionRef.current !== officeStateVersionRef.current
    ) {
      // Ensure rooms exist for all projects in the state
      const activeProjects = new Set<string>();
      for (const [projectId, projectState] of Object.entries(officeState.projects)) {
        activeProjects.add(projectId);
        const deskCount = Object.keys(projectState.deskAssignments).length;
        getOrCreateRoom(projectId, deskCount);
      }

      // Remove rooms for projects that no longer exist
      for (const projectId of roomsRef.current.keys()) {
        if (!activeProjects.has(projectId)) {
          roomsRef.current.delete(projectId);
        }
      }

      // Recompute room offsets
      layoutRooms();

      // Sync each room's agents with its project's state
      for (const [projectId, room] of roomsRef.current) {
        const projectState = officeState.projects[projectId];
        const deskAssignments = projectState?.deskAssignments ?? {};
        const projectAgents = thinkingAgents.filter(a => a.projectId === projectId);
        room.agentManager.syncAgents(projectAgents, {
          deskAssignments,
          busStopQueue: officeState.busStopQueue,
        });
      }

      lastThinkingVersionRef.current = thinkingVersionRef.current;
      lastOfficeStateVersionRef.current = officeStateVersionRef.current;
    }

    // Handle bus departure events
    if (lastBusDepartureVersionRef.current !== busDepartureVersionRef.current) {
      const departure = busDepartureRef.current;
      if (departure) {
        for (const room of roomsRef.current.values()) {
          room.agentManager.handleBusDeparture(departure.agentIds);
        }
      }
      lastBusDepartureVersionRef.current = busDepartureVersionRef.current;
    }

    const cam = cameraRef.current;
    const zoom = zoomRef.current;

    ctx.save();
    ctx.translate(width / 2, height / 3);
    ctx.scale(zoom, zoom);
    ctx.translate(cam.x, cam.y);

    // Render each room at its spatial offset
    const allAgents: AgentEntity[] = [];
    for (const room of roomsRef.current.values()) {
      const { offsetX: ox, offsetY: oy } = room;
      renderScene(ctx, room.officeMap, ox, oy);
      renderBusStopFurniture(ctx, room.officeMap.busStop, ox, oy);
      renderWallSign(ctx, room.officeMap, ox, oy);
      const agents = room.agentManager.getAgents();
      allAgents.push(...agents);
      renderReceptionist(ctx, room.receptionist.getState(), ox, oy, frameRef.current);
      renderAgents(ctx, agents, ox, oy);
      renderBubbles(ctx, agents, ox, oy, elapsedTimeRef.current);
    }

    // Day/night lighting overlay — covers all rooms
    // Use the first room's map for bounds (or skip if no rooms)
    const firstRoom = roomsRef.current.values().next().value;
    if (firstRoom) {
      renderLighting(ctx, firstRoom.officeMap, firstRoom.offsetX, firstRoom.offsetY, {
        agentCount: allAgents.length,
      });
    }

    ctx.restore();

    // HUD layer (drawn outside transform — not affected by pan/zoom/lighting)
    const selected = selectedRef.current;
    const hudState: HUDState = {
      connectionStatus: connectionStatusRef.current as HUDState['connectionStatus'],
      agentCount: allAgents.length,
      selected,
      debugData: debugDataRef.current,
      selectedAgent: selected.type === 'agent'
        ? findAgent(selected.agent.agentId) ?? selected.agent
        : undefined,
      receptionistState: selected.type === 'receptionist' && firstRoom
        ? firstRoom.receptionist.getState()
        : undefined,
    };
    renderHUD(ctx, width, height, hudState);
  }, [connectionStatusRef, thinkingAgentsRef, officeStateRef, thinkingVersionRef, officeStateVersionRef, busDepartureRef, busDepartureVersionRef]);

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

      for (const room of roomsRef.current.values()) {
        room.agentManager.updateAgents(deltaTime);
        room.receptionist.update(room.agentManager.getAgents(), deltaTime);
      }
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

    // Hit test across all rooms (test each room with its offset)
    let bestResult: HitResult = { type: 'none' };
    for (const room of roomsRef.current.values()) {
      const agents = room.agentManager.getAgents();
      const receptionist = room.receptionist.getState();
      const result = hitTest(world.x, world.y, agents, receptionist, room.offsetX, room.offsetY);
      if (result.type !== 'none') {
        bestResult = result;
        break;
      }
    }

    selectedRef.current = bestResult;

    // Fetch debug data when receptionist is clicked
    if (bestResult.type === 'receptionist') {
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
