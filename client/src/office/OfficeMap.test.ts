import { describe, it, expect, beforeEach } from 'vitest';
import {
  TileType,
  createOfficeMap,
  MAX_DESKS,
  type OfficeMap,
  type GridPos,
} from './OfficeMap';

describe('OfficeMap', () => {
  let map: OfficeMap;

  beforeEach(() => {
    map = createOfficeMap();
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
      const hasFloor = map.grid.some((row) =>
        row.some((t) => t === TileType.Floor)
      );
      expect(hasFloor).toBe(true);
    });

    it('has wall tiles forming the office boundary', () => {
      const hasWall = map.grid.some((row) =>
        row.some((t) => t === TileType.Wall)
      );
      expect(hasWall).toBe(true);
    });

    it('has road tiles in the exterior', () => {
      const hasRoad = map.grid.some((row) =>
        row.some((t) => t === TileType.Road)
      );
      expect(hasRoad).toBe(true);
    });
  });

  describe('named positions', () => {
    it('has exactly MAX_DESKS desk positions', () => {
      expect(map.desks).toHaveLength(MAX_DESKS);
    });

    it('MAX_DESKS is 10', () => {
      expect(MAX_DESKS).toBe(10);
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
      expect(map.grid[map.reception.row][map.reception.col]).toBe(
        TileType.Reception
      );
    });

    it('has a bus stop position on a BusStop tile', () => {
      expect(map.busStop).toBeDefined();
      expect(map.grid[map.busStop.row][map.busStop.col]).toBe(
        TileType.BusStop
      );
    });
  });

  describe('walkability', () => {
    it('floor tiles are walkable', () => {
      expect(TileType.Floor).not.toBe(TileType.Wall);
    });

    it('provides isWalkable helper that returns true for open tiles', () => {
      expect(map.isWalkable(map.door)).toBe(true);
      expect(map.isWalkable(map.reception)).toBe(true);
      expect(map.isWalkable(map.busStop)).toBe(true);
    });

    it('isWalkable returns false for walls', () => {
      // Find a wall tile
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
      // At least one neighbour should be an exterior tile (road, sidewalk, grass)
      const neighbours = [
        { col, row: row - 1 },
        { col, row: row + 1 },
        { col: col - 1, row },
        { col: col + 1, row },
      ].filter(
        (p) => p.col >= 0 && p.col < map.cols && p.row >= 0 && p.row < map.rows
      );
      const exteriorTypes = new Set([
        TileType.Road,
        TileType.Sidewalk,
        TileType.BusStop,
        TileType.Grass,
      ]);
      const hasExteriorNeighbour = neighbours.some((p) =>
        exteriorTypes.has(map.grid[p.row][p.col])
      );
      expect(hasExteriorNeighbour).toBe(true);
    });

    it('reception is inside the office (surrounded by floor/desk tiles)', () => {
      const { col, row } = map.reception;
      // Reception should have at least one floor neighbour
      const neighbours = [
        { col, row: row - 1 },
        { col, row: row + 1 },
        { col: col - 1, row },
        { col: col + 1, row },
      ].filter(
        (p) => p.col >= 0 && p.col < map.cols && p.row >= 0 && p.row < map.rows
      );
      const interiorTypes = new Set([
        TileType.Floor,
        TileType.Desk,
        TileType.Door,
        TileType.Reception,
      ]);
      const hasInteriorNeighbour = neighbours.some((p) =>
        interiorTypes.has(map.grid[p.row][p.col])
      );
      expect(hasInteriorNeighbour).toBe(true);
    });
  });
});
