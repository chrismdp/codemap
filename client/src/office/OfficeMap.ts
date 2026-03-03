// Office tile grid definition
// Defines the layout of the isometric office: tile types, desk positions,
// and named landmarks (door, reception, bus stop).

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

export interface OfficeMap {
  grid: TileType[][];
  rows: number;
  cols: number;
  desks: GridPos[];
  door: GridPos;
  reception: GridPos;
  busStop: GridPos;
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

// Grid layout (16 cols × 14 rows)
//
// Row  0:  grass  grass  grass  ... road road road ...  grass
// Row  1:  grass  grass  grass  ... road road road ...  grass
// Row  2:  grass  sidewalk ........sidewalk..........  grass
// Row  3:  grass  wall  wall  wall  wall  DOOR wall  wall  wall  wall  wall  grass
// Row  4:  grass  wall  floor floor RECEP floor floor floor floor floor wall  grass
// Row  5:  grass  wall  DESK  floor DESK  floor DESK  floor DESK  floor wall  grass
// Row  6:  grass  wall  floor floor floor floor floor floor floor floor wall  grass
// Row  7:  grass  wall  DESK  floor DESK  floor DESK  floor DESK  floor wall  grass
// Row  8:  grass  wall  floor floor floor floor floor floor floor floor wall  grass
// Row  9:  grass  wall  DESK  floor DESK  floor floor floor floor floor wall  grass
// Row 10:  grass  wall  wall  wall  wall  wall  wall  wall  wall  wall  wall  grass
// Row 11:  grass  grass  grass  grass  ... BUS  grass  grass  grass  grass  grass
//
// Desks arranged in 3 rows of 4/4/2 = 10 total

const COLS = 12;
const ROWS = 12;

function buildGrid(): TileType[][] {
  const g: TileType[][] = Array.from({ length: ROWS }, () =>
    Array(COLS).fill(TileType.Grass)
  );

  // Road strip (rows 0-1, cols 3-8)
  for (let r = 0; r <= 1; r++) {
    for (let c = 3; c <= 8; c++) {
      g[r][c] = TileType.Road;
    }
  }

  // Bus stop
  g[1][5] = TileType.BusStop;

  // Sidewalk (row 2, cols 1-10)
  for (let c = 1; c <= 10; c++) {
    g[2][c] = TileType.Sidewalk;
  }

  // Office walls (rows 3-10, cols 1 and 10 = side walls)
  for (let r = 3; r <= 10; r++) {
    g[r][1] = TileType.Wall;
    g[r][10] = TileType.Wall;
  }
  // Top wall (row 3, cols 1-10)
  for (let c = 1; c <= 10; c++) {
    g[3][c] = TileType.Wall;
  }
  // Bottom wall (row 10, cols 1-10)
  for (let c = 1; c <= 10; c++) {
    g[10][c] = TileType.Wall;
  }

  // Door in front wall (row 3, col 5)
  g[3][5] = TileType.Door;

  // Floor fill (rows 4-9, cols 2-9)
  for (let r = 4; r <= 9; r++) {
    for (let c = 2; c <= 9; c++) {
      g[r][c] = TileType.Floor;
    }
  }

  // Reception (row 4, col 5) — just inside the door
  g[4][5] = TileType.Reception;

  // Desks — 3 rows of desks (rows 5, 7, 9), 4 per row for first two, 2 for last
  // Row 5: cols 2, 4, 6, 8
  g[5][2] = TileType.Desk;
  g[5][4] = TileType.Desk;
  g[5][6] = TileType.Desk;
  g[5][8] = TileType.Desk;

  // Row 7: cols 2, 4, 6, 8
  g[7][2] = TileType.Desk;
  g[7][4] = TileType.Desk;
  g[7][6] = TileType.Desk;
  g[7][8] = TileType.Desk;

  // Row 9: cols 2, 4
  g[9][2] = TileType.Desk;
  g[9][4] = TileType.Desk;

  // Bottom exterior row (row 11) — grass with bus stop area already set via row 1

  return g;
}

export function createOfficeMap(): OfficeMap {
  const grid = buildGrid();

  const desks: GridPos[] = [
    { col: 2, row: 5 },
    { col: 4, row: 5 },
    { col: 6, row: 5 },
    { col: 8, row: 5 },
    { col: 2, row: 7 },
    { col: 4, row: 7 },
    { col: 6, row: 7 },
    { col: 8, row: 7 },
    { col: 2, row: 9 },
    { col: 4, row: 9 },
  ];

  const door: GridPos = { col: 5, row: 3 };
  const reception: GridPos = { col: 5, row: 4 };
  const busStop: GridPos = { col: 5, row: 1 };

  return {
    grid,
    rows: ROWS,
    cols: COLS,
    desks,
    door,
    reception,
    busStop,
    isWalkable(pos: GridPos): boolean {
      if (pos.col < 0 || pos.row < 0 || pos.col >= COLS || pos.row >= ROWS) {
        return false;
      }
      return WALKABLE.has(grid[pos.row][pos.col]);
    },
  };
}
