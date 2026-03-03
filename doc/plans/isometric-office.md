# Isometric Office — Claude Code Agent Visualiser

## Context

Building a cute isometric pixel-art office where Claude Code agents appear as little robots. Each agent walks in, finds a desk, works (with status bubbles), and eventually catches the 4am bus home. Replaces the codemap hotel visualisation — gutting the existing fork in place to reuse its proven server, hooks, and deployed infrastructure.

See full concept: `/home/cp/vault/Isometric Office CC Visualiser.md`

## Approach: Gut Codemap In Place

**Keep:** Express server, WebSocket manager, agent state tracking, hook scripts, API key auth, monorepo structure, nginx/systemd deployment

**Delete:** ActivityStore (file tree watcher), git-activity scoring, all client drawing/components/layout (hotel-specific)

**Build:** Isometric canvas renderer, sprite-based office, agent entity state machine, pathfinding, bus stop lifecycle

## Art Assets (No Custom Drawing)

| Asset | Source | Cost | What |
|-------|--------|------|------|
| Office interiors | [pixel-salvaje](https://pixel-salvaje.itch.io/isometric-interiors) | $15 | Desks, computers, walls, floors, doors (400+ sprites, animated) |
| Characters | [pixel-salvaje template](https://pixel-salvaje.itch.io) | $7 | 64×64, 8-dir, multiple animation states, matches interiors style |
| Vehicles | [pixel-salvaje](https://pixel-salvaje.itch.io) | $4 | For the 4am bus |
| Exterior | [Kenney](https://kenney.nl/assets/tag:isometric) | Free | City tiles, roads, buildings, landscape (CC0) |

Assets go in `client/public/assets/` and are served by Vite.

---

## Phase 1: Strip Codemap, Render Static Tiles

**Goal:** Clean slate with a working canvas showing isometric floor tiles.

### Server — strip unused code

**Delete files:**
- `server/src/activity-store.ts`
- `server/src/git-activity.ts`

**Modify `server/src/index.ts`:**
- Remove ActivityStore import/instantiation and its `onGraphChange` callback
- Remove `activityStore.addActivity(event)` from `/api/activity` handler (keep all agent state logic)
- Remove graph broadcast from `/api/activity` handler
- Remove endpoints: `/api/graph`, `/api/hot-folders`, `/api/clear`, `/api/git-commit`
- Remove `clearGitCache` import

**Modify `server/src/types.ts`:**
- Remove `GraphNode`, `GraphLink`, `GraphData`, `LayoutUpdateData`
- Keep all agent types (`FileActivityEvent`, `ThinkingEvent`, `AgentThinkingState`, etc.)

**Modify `server/package.json`:**
- Remove `chokidar` dependency

### Client — delete hotel code, create canvas shell

**Delete entirely:**
- `client/src/components/HabboRoom.tsx`, `FileGraph.tsx`, `MultiFloorHotel.tsx`, `ActivityLegend.tsx`
- `client/src/drawing/` (entire directory)
- `client/src/layout/` (entire directory)
- `client/src/utils/graphBuilder.ts`, `screen-flash.ts`, `screen-flash.test.ts`, `integration.test.ts`

**Modify `client/src/types.ts`:**
- Remove graph types, keep agent types

**Modify `client/src/hooks/useFileActivity.ts`:**
- Remove `graphDataRef`, `layoutVersionRef`, `clearGraph`
- Remove graph fetch and layout-update WS handler
- Keep: `thinkingAgentsRef`, `recentActivityRef`, `activityHistoryRef`, version counters, connection status

**Modify `client/package.json`:**
- Remove `react-force-graph-2d`

**Modify `client/src/App.tsx`:**
- Single route to new `IsometricOffice` component

**Create new files:**
- `client/src/components/IsometricOffice.tsx` — canvas + requestAnimationFrame loop, draws test tile grid
- `client/src/office/SpriteLoader.ts` — loads PNGs from `/assets/`, returns `Map<string, HTMLImageElement>`
- `client/src/office/IsoMath.ts` — `tileToScreen(col, row)` / `screenToTile(x, y)` coordinate conversion

**Deliverable:** Page at hotel.chrismdp.com shows a flat grid of isometric tiles. Proves sprite pipeline works, server still runs.

---

## Phase 2: Static Office Layout

**Goal:** Full office scene — interior with desks, walls, reception; exterior with road, bus stop.

**Create:**
- `client/src/office/OfficeMap.ts` — tile grid definition with tile types (`floor`, `wall`, `desk`, `reception`, `road`, `bus-stop`, etc.), desk positions array (10 desks = MAX_AGENTS), reception/door/bus-stop coordinates
- `client/src/office/OfficeRenderer.ts` — `renderFloor()`, `renderWalls()`, `renderFurniture()`, `renderExterior()` — all using `drawImage` with loaded sprites, back-to-front depth sorting

**Update `IsometricOffice.tsx`:**
- Import OfficeMap and OfficeRenderer
- Render full scene in animation loop
- Add zoom/pan controls (wheel + drag)

**Deliverable:** Beautiful static isometric office scene. No agents yet.

---

## Phase 3: Agents at Desks (Data Connected)

**Goal:** Real agents appear at assigned desks as coloured dots. Connects live hook data to the visual.

### Server

**Create `server/src/office-state.ts`:**
- `OfficeState` class with `deskAssignments: Map<agentId, deskNumber>`, `busStopQueue: string[]`
- `assignDesk(agentId)` — finds lowest unoccupied desk (1-10)
- `releaseDesk(agentId)` — frees desk
- `addToBusStop(agentId)` — moves to bus queue
- `clearBusStop()` — returns cleared agent IDs
- `getState()` — serialisable snapshot

**Modify `server/src/index.ts`:**
- Import and instantiate `OfficeState`
- Call `assignDesk()` in `registerAgent()`, `releaseDesk()` in stale cleanup
- Add `GET /api/office-state` endpoint
- Include office state in 2-second sync broadcast

**Add to `server/src/types.ts`:**
- `OfficeStateData { deskAssignments: Record<string, number>; busStopQueue: string[] }`

### Client

**Update `useFileActivity.ts`:**
- Add `officeStateRef` and version counter
- Fetch initial state from `/api/office-state` on connect
- Handle `'office-state'` WS messages

**Create:**
- `client/src/office/AgentEntity.ts` — agent type with state machine: `arriving | walking-to-desk | working | questioning | sleeping | leaving | waiting-at-bus-stop | departed`
- `client/src/office/AgentManager.ts` — `syncAgents()` creates/updates entities from server data. Phase 3: agents teleport to desk position
- `client/src/office/AgentRenderer.ts` — draws coloured circle + name at agent's screen position

**Deliverable:** Start a CC session, dot appears at a desk. Session ends, dot disappears. Real-time.

---

## Phase 4: Walking Animations

**Goal:** Agents walk from door → reception → desk using character sprites.

**Create:**
- `client/src/office/Pathfinding.ts` — grid-based A* (`findPath(grid, start, end) → GridPos[]`)

**Update `AgentEntity.ts`:**
- Add `path`, `pathIndex`, `walkSpeed`, `direction` (8-dir), `animFrame`

**Update `AgentManager.ts`:**
- State transitions: new agent → `arriving` at door → pathfind to reception → pause → pathfind to desk → `working`
- `updateAgents(deltaTime)` steps movement along paths, calculates direction from movement vector

**Update `AgentRenderer.ts`:**
- Replace circles with pixel-salvaje character template sprites (64×64, 8-direction walk cycle)
- Reskin/recolour template as robot characters

**Deliverable:** Agents walk from the door through reception to their desk. Smooth isometric movement.

---

## Phase 5: Status Bubbles

**Goal:** Show what each agent is doing.

**Create `client/src/office/BubbleRenderer.ts`:**
- Working: white bubble with tool name (e.g. "Read | types.ts")
- Questioning: yellow "?" bubble (clickable — shows AskUserQuestion text)
- Sleeping: floating "zzz" animation

**Update `AgentManager.ts`:**
- No activity for 60s → state = `sleeping` (zzz at desk)
- `waitingForInput === true` → state = `questioning`
- New activity → wake up → state = `working`

**Update `IsometricOffice.tsx`:**
- Click handler: screen-to-grid conversion, hit-test on agents/bubbles
- Clicking "?" bubble shows question text overlay

**Deliverable:** Agents show tool names while working, "?" when stuck on a question (clickable), "zzz" when idle.

---

## Phase 6: Bus Stop Lifecycle

**Goal:** Session end → pack up → bus stop → 4am bus departure.

### Server

**Modify `server/src/index.ts`:**
- On agent-stop/stale timeout: `releaseDesk()` + `addToBusStop()` + broadcast
- Add 4am bus timer: `setTimeout` to next 4am, calls `clearBusStop()`, broadcasts `'bus-departure'`
- Persist bus stop queue in state file (survives restarts)

### Client

**Update `AgentManager.ts`:**
- `leaving` state: stand up, pathfind to door, walk to bus stop
- `waiting-at-bus-stop`: sit on bench
- Handle `'bus-departure'` WS message: animate bus arriving, agents boarding, bus driving away
- After animation: remove departed agents

**Update `OfficeRenderer.ts`:**
- Render bus sprite during departure animation

**Deliverable:** Full lifecycle. Session ends → agent walks out → sits at bus stop → 4am bus collects everyone.

---

## Phase 7: Polish

**Goal:** Atmosphere and interactivity.

- **Receptionist NPC** (`client/src/office/Receptionist.ts`): idle animation at reception, greeting wave on new arrivals, clickable for stats (from `/api/debug`)
- **Lighting**: dark overlay when office empty, lights on when first agent arrives, day/night tint (amber evening, blue night)
- **Click interactions**: click agent → detail overlay (name, model, tool, duration), click bus stop → departed list
- **Sounds**: door chime on arrival, goodbye on departure, bus engine at 4am
- **HUD**: connection status dot, agent count, mute button

---

## Key Files Summary

| File | Action | Phase |
|------|--------|-------|
| `server/src/activity-store.ts` | DELETE | 1 |
| `server/src/git-activity.ts` | DELETE | 1 |
| `server/src/index.ts` | Strip endpoints, add office-state, add 4am timer | 1,3,6 |
| `server/src/types.ts` | Remove graph types, add OfficeStateData | 1,3 |
| `server/src/office-state.ts` | CREATE — desk assignments, bus stop queue | 3 |
| `client/src/drawing/` (all) | DELETE | 1 |
| `client/src/components/Habbo*.tsx` etc | DELETE | 1 |
| `client/src/components/IsometricOffice.tsx` | CREATE — main canvas component | 1 |
| `client/src/office/SpriteLoader.ts` | CREATE | 1 |
| `client/src/office/IsoMath.ts` | CREATE | 1 |
| `client/src/office/OfficeMap.ts` | CREATE — tile grid layout | 2 |
| `client/src/office/OfficeRenderer.ts` | CREATE — tile/furniture rendering | 2 |
| `client/src/office/AgentEntity.ts` | CREATE — state machine | 3 |
| `client/src/office/AgentManager.ts` | CREATE — lifecycle orchestration | 3 |
| `client/src/office/AgentRenderer.ts` | CREATE — draw agents | 3 |
| `client/src/office/Pathfinding.ts` | CREATE — A* grid pathfinding | 4 |
| `client/src/office/BubbleRenderer.ts` | CREATE — status bubbles | 5 |
| `client/src/office/Receptionist.ts` | CREATE — NPC logic | 7 |
| `hooks/*` | No changes needed | — |

## Design: Room-Per-Project

Each project folder should get its own office room. The server already knows which project an agent is working in from hook event file paths.

**Concept:**
- Agents working in the same project folder share a room
- Rooms start small (1-2 desks) and upgrade to larger rooms as more agents spawn in that project
- Each room has a sign on the wall with the project/folder name
- A solo Ralph engineer gets a small office; 10 Ralph iterations deep and the codemap room becomes a busy bullpen
- This gives an instant visual read on where work is happening across all your projects

**Implications for the plan:**
- `OfficeMap.ts` needs to generate rooms dynamically per project, not a single fixed layout
- `OfficeState` desk assignments become per-project (each room has its own desks)
- Room sizing/upgrade logic: define 2-3 room templates (small/medium/large) and promote based on agent count
- Exterior layout arranges rooms spatially — could be a corridor/floor plan or separate buildings

This doesn't need to land in Phase 2 (start with a single room). The room-per-project split is a natural Phase 3+ evolution once agents are connected to desks.

---

## Verification

After each phase:
1. `npm run build` compiles cleanly (both server and client)
2. `systemctl restart codemap` picks up new server
3. `https://hotel.chrismdp.com` shows the current phase's visual
4. Hook data flows: start a CC session, verify agent appears/updates via WS messages in browser dev tools
5. Phase 3+: real CC sessions create visible agents at desks
