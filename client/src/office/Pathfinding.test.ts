import { describe, it, expect, beforeEach } from 'vitest';
import { findPath, findNearestWalkable } from './Pathfinding';
import { createOfficeMap, TileType, type OfficeMap, type GridPos } from './OfficeMap';

describe('Pathfinding', () => {
  let map: OfficeMap;

  beforeEach(() => {
    map = createOfficeMap();
  });

  describe('findPath', () => {
    it('returns empty array when start equals goal', () => {
      const path = findPath(map, map.door, map.door);
      expect(path).toEqual([]);
    });

    it('finds path between adjacent walkable tiles', () => {
      // Door (5,3) to reception (5,4) — directly adjacent
      const path = findPath(map, map.door, map.reception)!;
      expect(path.length).toBeGreaterThan(0);
      // Path should not include start, but should include goal
      expect(path[path.length - 1]).toEqual(map.reception);
      expect(path).not.toContainEqual(map.door);
    });

    it('finds path from door to reception', () => {
      const path = findPath(map, map.door, map.reception)!;
      expect(path.length).toBe(1); // Direct neighbour
      expect(path[0]).toEqual(map.reception);
    });

    it('finds path from bus stop to door', () => {
      const path = findPath(map, map.busStop, map.door)!;
      expect(path.length).toBeGreaterThan(0);
      expect(path[path.length - 1]).toEqual(map.door);
    });

    it('every step in path is walkable', () => {
      const path = findPath(map, map.busStop, map.reception)!;
      for (const pos of path) {
        expect(map.isWalkable(pos)).toBe(true);
      }
    });

    it('every consecutive step is adjacent (no teleporting)', () => {
      const path = findPath(map, map.busStop, map.reception)!;
      const fullPath = [map.busStop, ...path];
      for (let i = 1; i < fullPath.length; i++) {
        const dx = Math.abs(fullPath[i].col - fullPath[i - 1].col);
        const dy = Math.abs(fullPath[i].row - fullPath[i - 1].row);
        // Only cardinal moves (4-directional)
        expect(dx + dy).toBe(1);
      }
    });

    it('does not walk through walls', () => {
      const path = findPath(map, map.busStop, map.reception)!;
      for (const pos of path) {
        expect(map.grid[pos.row][pos.col]).not.toBe(TileType.Wall);
      }
    });

    it('does not walk through desk tiles', () => {
      const path = findPath(map, map.door, { col: 3, row: 5 })!;
      for (const pos of path) {
        expect(map.grid[pos.row][pos.col]).not.toBe(TileType.Desk);
      }
    });

    it('returns null when no path exists (blocked)', () => {
      // Create a map where we make all neighbours of a tile unwalkable
      // Use an unreachable target (wall tile)
      const wallPos: GridPos = { col: 1, row: 3 }; // Known wall
      const result = findPath(map, map.door, wallPos);
      expect(result).toBeNull();
    });

    it('returns null for out-of-bounds goal', () => {
      const result = findPath(map, map.door, { col: -1, row: 0 });
      expect(result).toBeNull();
    });

    it('returns null for out-of-bounds start', () => {
      const result = findPath(map, { col: -1, row: 0 }, map.door);
      expect(result).toBeNull();
    });

    it('finds path from door to a floor tile near a desk', () => {
      // Floor tile next to desk at (2,5) — tile (3,5) is floor
      const target: GridPos = { col: 3, row: 5 };
      const path = findPath(map, map.door, target);
      expect(path).not.toBeNull();
      expect(path!.length).toBeGreaterThan(0);
      expect(path![path!.length - 1]).toEqual(target);
    });

    it('finds path from reception to far floor tile', () => {
      // Floor tile at (9,8) — deep inside office
      const target: GridPos = { col: 9, row: 8 };
      const path = findPath(map, map.reception, target);
      expect(path).not.toBeNull();
      expect(path!.length).toBeGreaterThan(0);
      expect(path![path!.length - 1]).toEqual(target);
    });

    it('produces a reasonably short path (no excessive detours)', () => {
      // Door (5,3) to reception (5,4) should be 1 step
      const path = findPath(map, map.door, map.reception);
      expect(path).not.toBeNull();
      expect(path!.length).toBe(1);

      // Bus stop (5,1) to door (5,3) — Manhattan distance is 2, through sidewalk
      const path2 = findPath(map, map.busStop, map.door);
      expect(path2).not.toBeNull();
      expect(path2!.length).toBe(2); // (5,2) then (5,3)
    });
  });

  describe('findNearestWalkable', () => {
    it('returns the position itself if it is walkable', () => {
      const result = findNearestWalkable(map, map.door);
      expect(result).toEqual(map.door);
    });

    it('returns adjacent walkable tile for a desk tile', () => {
      // Desk at (2,5) — should find adjacent floor tile
      const desk: GridPos = { col: 2, row: 5 };
      expect(map.grid[desk.row][desk.col]).toBe(TileType.Desk);

      const result = findNearestWalkable(map, desk);
      expect(result).not.toBeNull();
      expect(map.isWalkable(result!)).toBe(true);

      // Should be adjacent to the desk
      const dx = Math.abs(result!.col - desk.col);
      const dy = Math.abs(result!.row - desk.row);
      expect(dx + dy).toBeLessThanOrEqual(2); // Within 2 steps
    });

    it('returns adjacent walkable tile for a wall tile', () => {
      const wall: GridPos = { col: 1, row: 3 }; // Known wall
      expect(map.grid[wall.row][wall.col]).toBe(TileType.Wall);

      const result = findNearestWalkable(map, wall);
      expect(result).not.toBeNull();
      expect(map.isWalkable(result!)).toBe(true);
    });

    it('returns null for a completely isolated position', () => {
      // Out of bounds — no walkable neighbours
      const result = findNearestWalkable(map, { col: -10, row: -10 });
      expect(result).toBeNull();
    });

    it('finds walkable tile adjacent to each desk', () => {
      // Every desk should have a reachable walkable neighbour
      for (const desk of map.desks) {
        const result = findNearestWalkable(map, desk);
        expect(result).not.toBeNull();
        expect(map.isWalkable(result!)).toBe(true);
      }
    });
  });
});
