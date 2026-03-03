import { describe, it, expect, beforeEach } from 'vitest';
import {
  TileType,
  createOfficeMap,
  createRoom,
  selectRoomSize,
  MAX_DESKS,
  type OfficeMap,
  type GridPos,
} from './OfficeMap';

/** Shared tests that apply to any room size */
function describeRoom(name: string, factory: () => OfficeMap, expectedDesks: number) {
  describe(name, () => {
    let map: OfficeMap;

    beforeEach(() => {
      map = factory();
    });

    describe('grid structure', () => {
      it('has a non-empty 2D grid', () => {
        expect(map.grid.length).toBeGreaterThan(0);
        expect(map.grid[0].length).toBeGreaterThan(0);
      });

      it('grid is rectangular (all rows same length)', () => {
        const width = map.grid[0].length;
        for (const row of map.grid) {
          expect(row.length).toBe(width);
        }
      });

      it('exposes cols and rows dimensions', () => {
        expect(map.cols).toBe(map.grid[0].length);
        expect(map.rows).toBe(map.grid.length);
      });

      it('every cell is a valid TileType', () => {
        const validTypes = new Set(Object.values(TileType));
        for (let r = 0; r < map.rows; r++) {
          for (let c = 0; c < map.cols; c++) {
            expect(validTypes.has(map.grid[r][c])).toBe(true);
          }
        }
      });
    });

    describe('tile types', () => {
      it('has floor tiles inside the office', () => {
        const hasFloor = map.grid.some((row) => row.some((t) => t === TileType.Floor));
        expect(hasFloor).toBe(true);
      });

      it('has wall tiles forming the office boundary', () => {
        const hasWall = map.grid.some((row) => row.some((t) => t === TileType.Wall));
        expect(hasWall).toBe(true);
      });

      it('has road tiles in the exterior', () => {
        const hasRoad = map.grid.some((row) => row.some((t) => t === TileType.Road));
        expect(hasRoad).toBe(true);
      });
    });

    describe('named positions', () => {
      it(`has exactly ${expectedDesks} desk positions`, () => {
        expect(map.desks).toHaveLength(expectedDesks);
      });

      it('all desk positions are on Desk tiles', () => {
        for (const pos of map.desks) {
          expect(map.grid[pos.row][pos.col]).toBe(TileType.Desk);
        }
      });

      it('all desk positions are unique', () => {
        const keys = map.desks.map((p) => `${p.col},${p.row}`);
        expect(new Set(keys).size).toBe(keys.length);
      });

      it('has a door position on a Door tile', () => {
        expect(map.door).toBeDefined();
        expect(map.grid[map.door.row][map.door.col]).toBe(TileType.Door);
      });

      it('has a reception position on a Reception tile', () => {
        expect(map.reception).toBeDefined();
        expect(map.grid[map.reception.row][map.reception.col]).toBe(TileType.Reception);
      });

      it('has a bus stop position on a BusStop tile', () => {
        expect(map.busStop).toBeDefined();
        expect(map.grid[map.busStop.row][map.busStop.col]).toBe(TileType.BusStop);
      });
    });

    describe('walkability', () => {
      it('provides isWalkable helper that returns true for open tiles', () => {
        expect(map.isWalkable(map.door)).toBe(true);
        expect(map.isWalkable(map.reception)).toBe(true);
        expect(map.isWalkable(map.busStop)).toBe(true);
      });

      it('isWalkable returns false for walls', () => {
        let wallPos: GridPos | null = null;
        for (let r = 0; r < map.rows; r++) {
          for (let c = 0; c < map.cols; c++) {
            if (map.grid[r][c] === TileType.Wall) {
              wallPos = { col: c, row: r };
              break;
            }
          }
          if (wallPos) break;
        }
        expect(wallPos).not.toBeNull();
        expect(map.isWalkable(wallPos!)).toBe(false);
      });

      it('isWalkable returns false for out-of-bounds positions', () => {
        expect(map.isWalkable({ col: -1, row: 0 })).toBe(false);
        expect(map.isWalkable({ col: 0, row: -1 })).toBe(false);
        expect(map.isWalkable({ col: map.cols, row: 0 })).toBe(false);
        expect(map.isWalkable({ col: 0, row: map.rows })).toBe(false);
      });
    });

    describe('layout sanity', () => {
      it('door is on the office boundary (adjacent to exterior)', () => {
        const { col, row } = map.door;
        const neighbours = [
          { col, row: row - 1 },
          { col, row: row + 1 },
          { col: col - 1, row },
          { col: col + 1, row },
        ].filter((p) => p.col >= 0 && p.col < map.cols && p.row >= 0 && p.row < map.rows);
        const exteriorTypes = new Set([TileType.Road, TileType.Sidewalk, TileType.BusStop, TileType.Grass]);
        const hasExteriorNeighbour = neighbours.some((p) => exteriorTypes.has(map.grid[p.row][p.col]));
        expect(hasExteriorNeighbour).toBe(true);
      });

      it('reception is inside the office (surrounded by floor/desk tiles)', () => {
        const { col, row } = map.reception;
        const neighbours = [
          { col, row: row - 1 },
          { col, row: row + 1 },
          { col: col - 1, row },
          { col: col + 1, row },
        ].filter((p) => p.col >= 0 && p.col < map.cols && p.row >= 0 && p.row < map.rows);
        const interiorTypes = new Set([TileType.Floor, TileType.Desk, TileType.Door, TileType.Reception]);
        const hasInteriorNeighbour = neighbours.some((p) => interiorTypes.has(map.grid[p.row][p.col]));
        expect(hasInteriorNeighbour).toBe(true);
      });
    });
  });
}

// Test all three room sizes
describeRoom('Small room (2 desks)', () => createRoom('small'), 2);
describeRoom('Medium room (5 desks)', () => createRoom('medium'), 5);
describeRoom('Large room (10 desks)', () => createRoom('large'), 10);

// Backward compatibility
describeRoom('createOfficeMap() (large, backward-compat)', () => createOfficeMap(), 10);

describe('OfficeMap', () => {
  it('MAX_DESKS is 10', () => {
    expect(MAX_DESKS).toBe(10);
  });
});

describe('selectRoomSize', () => {
  it('selects small for 1-2 desks', () => {
    expect(selectRoomSize(1)).toBe('small');
    expect(selectRoomSize(2)).toBe('small');
  });

  it('selects medium for 3-5 desks', () => {
    expect(selectRoomSize(3)).toBe('medium');
    expect(selectRoomSize(4)).toBe('medium');
    expect(selectRoomSize(5)).toBe('medium');
  });

  it('selects large for 6+ desks', () => {
    expect(selectRoomSize(6)).toBe('large');
    expect(selectRoomSize(10)).toBe('large');
  });
});

describe('createRoom', () => {
  it('tags room with projectId when provided', () => {
    const room = createRoom('small', 'client');
    expect(room.projectId).toBe('client');
  });

  it('projectId is undefined when not provided', () => {
    const room = createRoom('small');
    expect(room.projectId).toBeUndefined();
  });

  it('small room is smaller than medium', () => {
    const small = createRoom('small');
    const medium = createRoom('medium');
    expect(small.cols * small.rows).toBeLessThan(medium.cols * medium.rows);
  });

  it('medium room is smaller than large', () => {
    const medium = createRoom('medium');
    const large = createRoom('large');
    expect(medium.cols * medium.rows).toBeLessThan(large.cols * large.rows);
  });
});
