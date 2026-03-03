// Office tile grid definition
// Defines room templates of different sizes and generates OfficeMap instances.
// Each project folder gets its own room based on agent count.

export const MAX_DESKS = 10;

export enum TileType {
  Grass = 'grass',
  Road = 'road',
  Sidewalk = 'sidewalk',
  BusStop = 'bus-stop',
  Wall = 'wall',
  Floor = 'floor',
  Desk = 'desk',
  Door = 'door',
  Reception = 'reception',
}

export interface GridPos {
  col: number;
  row: number;
}

export type RoomSize = 'small' | 'medium' | 'large';

export interface OfficeMap {
  grid: TileType[][];
  rows: number;
  cols: number;
  desks: GridPos[];
  door: GridPos;
  reception: GridPos;
  busStop: GridPos;
  projectId?: string;
  isWalkable: (pos: GridPos) => boolean;
}

const WALKABLE = new Set<TileType>([
  TileType.Floor,
  TileType.Door,
  TileType.Reception,
  TileType.Road,
  TileType.Sidewalk,
  TileType.BusStop,
  TileType.Grass,
]);

/** Select room size based on desk count needed */
export function selectRoomSize(deskCount: number): RoomSize {
  if (deskCount <= 2) return 'small';
  if (deskCount <= 5) return 'medium';
  return 'large';
}

// ---------------------------------------------------------------------------
// Small room (2 desks): 8 cols × 9 rows
// ---------------------------------------------------------------------------
//  c0    c1    c2    c3    c4    c5    c6    c7
// r0: grass road  road  road  road  road  road  grass
// r1: grass road  road  BUS   road  road  road  grass
// r2: side  side  side  side  side  side  side  side
// r3: grass wall  wall  DOOR  wall  wall  wall  grass
// r4: grass wall  floor RECEP floor floor wall  grass
// r5: grass wall  DESK  floor DESK  floor wall  grass
// r6: grass wall  floor floor floor floor wall  grass
// r7: grass wall  wall  wall  wall  wall  wall  grass
// r8: grass grass grass grass grass grass grass grass

function buildSmallGrid(): { grid: TileType[][]; desks: GridPos[]; door: GridPos; reception: GridPos; busStop: GridPos } {
  const COLS = 8, ROWS = 9;
  const g: TileType[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(TileType.Grass));

  // Road (rows 0-1, cols 1-6)
  for (let r = 0; r <= 1; r++) for (let c = 1; c <= 6; c++) g[r][c] = TileType.Road;
  g[1][3] = TileType.BusStop;

  // Sidewalk (row 2, cols 0-7)
  for (let c = 0; c < COLS; c++) g[2][c] = TileType.Sidewalk;

  // Walls (rows 3-7, cols 1 and 6)
  for (let r = 3; r <= 7; r++) { g[r][1] = TileType.Wall; g[r][6] = TileType.Wall; }
  for (let c = 1; c <= 6; c++) { g[3][c] = TileType.Wall; g[7][c] = TileType.Wall; }

  // Door
  g[3][3] = TileType.Door;

  // Floor (rows 4-6, cols 2-5)
  for (let r = 4; r <= 6; r++) for (let c = 2; c <= 5; c++) g[r][c] = TileType.Floor;

  // Reception
  g[4][3] = TileType.Reception;

  // Desks
  g[5][2] = TileType.Desk;
  g[5][4] = TileType.Desk;

  return {
    grid: g,
    desks: [{ col: 2, row: 5 }, { col: 4, row: 5 }],
    door: { col: 3, row: 3 },
    reception: { col: 3, row: 4 },
    busStop: { col: 3, row: 1 },
  };
}

// ---------------------------------------------------------------------------
// Medium room (5 desks): 10 cols × 10 rows
// ---------------------------------------------------------------------------
//  c0    c1    c2    c3    c4    c5    c6    c7    c8    c9
// r0: grass road  road  road  road  road  road  road  road  grass
// r1: grass road  road  road  BUS   road  road  road  road  grass
// r2: side  side  side  side  side  side  side  side  side  side
// r3: grass wall  wall  wall  DOOR  wall  wall  wall  wall  grass
// r4: grass wall  floor floor RECEP floor floor floor wall  grass
// r5: grass wall  DESK  floor DESK  floor DESK  floor wall  grass
// r6: grass wall  floor floor floor floor floor floor wall  grass
// r7: grass wall  DESK  floor DESK  floor floor floor wall  grass
// r8: grass wall  wall  wall  wall  wall  wall  wall  wall  grass
// r9: grass grass grass grass grass grass grass grass grass grass

function buildMediumGrid(): { grid: TileType[][]; desks: GridPos[]; door: GridPos; reception: GridPos; busStop: GridPos } {
  const COLS = 10, ROWS = 10;
  const g: TileType[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(TileType.Grass));

  // Road (rows 0-1, cols 1-8)
  for (let r = 0; r <= 1; r++) for (let c = 1; c <= 8; c++) g[r][c] = TileType.Road;
  g[1][4] = TileType.BusStop;

  // Sidewalk (row 2, cols 0-9)
  for (let c = 0; c < COLS; c++) g[2][c] = TileType.Sidewalk;

  // Walls (rows 3-8, cols 1 and 8)
  for (let r = 3; r <= 8; r++) { g[r][1] = TileType.Wall; g[r][8] = TileType.Wall; }
  for (let c = 1; c <= 8; c++) { g[3][c] = TileType.Wall; g[8][c] = TileType.Wall; }

  // Door
  g[3][4] = TileType.Door;

  // Floor (rows 4-7, cols 2-7)
  for (let r = 4; r <= 7; r++) for (let c = 2; c <= 7; c++) g[r][c] = TileType.Floor;

  // Reception
  g[4][4] = TileType.Reception;

  // Desks - row 5: 3 desks, row 7: 2 desks = 5 total
  g[5][2] = TileType.Desk; g[5][4] = TileType.Desk; g[5][6] = TileType.Desk;
  g[7][2] = TileType.Desk; g[7][4] = TileType.Desk;

  return {
    grid: g,
    desks: [
      { col: 2, row: 5 }, { col: 4, row: 5 }, { col: 6, row: 5 },
      { col: 2, row: 7 }, { col: 4, row: 7 },
    ],
    door: { col: 4, row: 3 },
    reception: { col: 4, row: 4 },
    busStop: { col: 4, row: 1 },
  };
}

// ---------------------------------------------------------------------------
// Large room (10 desks): 12 cols × 12 rows  (original layout)
// ---------------------------------------------------------------------------

function buildLargeGrid(): { grid: TileType[][]; desks: GridPos[]; door: GridPos; reception: GridPos; busStop: GridPos } {
  const COLS = 12, ROWS = 12;
  const g: TileType[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(TileType.Grass));

  // Road strip (rows 0-1, cols 3-8)
  for (let r = 0; r <= 1; r++) for (let c = 3; c <= 8; c++) g[r][c] = TileType.Road;
  g[1][5] = TileType.BusStop;

  // Sidewalk (row 2, cols 1-10)
  for (let c = 1; c <= 10; c++) g[2][c] = TileType.Sidewalk;

  // Office walls (rows 3-10, cols 1 and 10 = side walls)
  for (let r = 3; r <= 10; r++) { g[r][1] = TileType.Wall; g[r][10] = TileType.Wall; }
  for (let c = 1; c <= 10; c++) { g[3][c] = TileType.Wall; g[10][c] = TileType.Wall; }

  // Door
  g[3][5] = TileType.Door;

  // Floor fill (rows 4-9, cols 2-9)
  for (let r = 4; r <= 9; r++) for (let c = 2; c <= 9; c++) g[r][c] = TileType.Floor;

  // Reception
  g[4][5] = TileType.Reception;

  // Desks — 3 rows of 4/4/2 = 10 total
  g[5][2] = TileType.Desk; g[5][4] = TileType.Desk; g[5][6] = TileType.Desk; g[5][8] = TileType.Desk;
  g[7][2] = TileType.Desk; g[7][4] = TileType.Desk; g[7][6] = TileType.Desk; g[7][8] = TileType.Desk;
  g[9][2] = TileType.Desk; g[9][4] = TileType.Desk;

  return {
    grid: g,
    desks: [
      { col: 2, row: 5 }, { col: 4, row: 5 }, { col: 6, row: 5 }, { col: 8, row: 5 },
      { col: 2, row: 7 }, { col: 4, row: 7 }, { col: 6, row: 7 }, { col: 8, row: 7 },
      { col: 2, row: 9 }, { col: 4, row: 9 },
    ],
    door: { col: 5, row: 3 },
    reception: { col: 5, row: 4 },
    busStop: { col: 5, row: 1 },
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const builders: Record<RoomSize, () => ReturnType<typeof buildSmallGrid>> = {
  small: buildSmallGrid,
  medium: buildMediumGrid,
  large: buildLargeGrid,
};

/** Create an office room of the given size, optionally tagged with a project ID */
export function createRoom(size: RoomSize, projectId?: string): OfficeMap {
  const { grid, desks, door, reception, busStop } = builders[size]();
  const rows = grid.length;
  const cols = grid[0].length;

  return {
    grid,
    rows,
    cols,
    desks,
    door,
    reception,
    busStop,
    projectId,
    isWalkable(pos: GridPos): boolean {
      if (pos.col < 0 || pos.row < 0 || pos.col >= cols || pos.row >= rows) {
        return false;
      }
      return WALKABLE.has(grid[pos.row][pos.col]);
    },
  };
}

/** Create the default large office (backward-compatible) */
export function createOfficeMap(): OfficeMap {
  return createRoom('large');
}

// ---------------------------------------------------------------------------
// Room scaler — handles upgrade/downgrade with grace period
// ---------------------------------------------------------------------------

const SIZE_RANK: Record<RoomSize, number> = { small: 0, medium: 1, large: 2 };

export class RoomScaler {
  private currentSize: RoomSize;
  private lastHighDemandTime: number;
  private gracePeriodMs: number;

  constructor(initialSize: RoomSize, gracePeriodMs = 30_000) {
    this.currentSize = initialSize;
    this.lastHighDemandTime = 0;
    this.gracePeriodMs = gracePeriodMs;
  }

  shouldResize(deskCount: number, now?: number): { shouldChange: boolean; newSize: RoomSize } {
    const currentTime = now ?? Date.now();
    const desiredSize = selectRoomSize(deskCount);

    if (SIZE_RANK[desiredSize] >= SIZE_RANK[this.currentSize]) {
      // Demand is at or above current size — update high-demand timestamp
      this.lastHighDemandTime = currentTime;
      if (desiredSize !== this.currentSize) {
        this.currentSize = desiredSize;
        return { shouldChange: true, newSize: desiredSize };
      }
      return { shouldChange: false, newSize: this.currentSize };
    }

    // Desired is smaller — only downgrade after grace period
    if (currentTime - this.lastHighDemandTime >= this.gracePeriodMs) {
      this.currentSize = desiredSize;
      return { shouldChange: true, newSize: desiredSize };
    }

    return { shouldChange: false, newSize: this.currentSize };
  }

  getCurrentSize(): RoomSize {
    return this.currentSize;
  }
}
