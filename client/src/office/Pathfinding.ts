// A* pathfinding on the OfficeMap tile grid.
// Returns cardinal-only (4-directional) paths as GridPos arrays.

import type { OfficeMap, GridPos } from './OfficeMap';

/** Directions: up, down, left, right */
const DIRS: GridPos[] = [
  { col: 0, row: -1 },
  { col: 0, row: 1 },
  { col: -1, row: 0 },
  { col: 1, row: 0 },
];

function posKey(pos: GridPos): string {
  return `${pos.col},${pos.row}`;
}

function manhattan(a: GridPos, b: GridPos): number {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

interface Node {
  pos: GridPos;
  g: number; // cost from start
  f: number; // g + heuristic
  parent: Node | null;
}

/**
 * Find a path from start to goal using A* on the tile grid.
 * Returns the path as GridPos[] (excluding start, including goal),
 * empty array if start === goal, or null if no path exists.
 * Only walks on tiles where map.isWalkable() returns true.
 */
export function findPath(
  map: OfficeMap,
  start: GridPos,
  goal: GridPos,
): GridPos[] | null {
  // Same position — no movement needed
  if (start.col === goal.col && start.row === goal.row) {
    return [];
  }

  // Validate bounds and walkability
  if (!map.isWalkable(start) || !map.isWalkable(goal)) {
    return null;
  }

  const startKey = posKey(start);
  const goalKey = posKey(goal);

  const open: Node[] = [
    { pos: start, g: 0, f: manhattan(start, goal), parent: null },
  ];
  const closed = new Set<string>();
  const bestG = new Map<string, number>();
  bestG.set(startKey, 0);

  while (open.length > 0) {
    // Find node with lowest f
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) {
        bestIdx = i;
      }
    }
    const current = open[bestIdx];
    open.splice(bestIdx, 1);

    const currentKey = posKey(current.pos);
    if (currentKey === goalKey) {
      // Reconstruct path (exclude start)
      const path: GridPos[] = [];
      let node: Node | null = current;
      while (node !== null && !(node.pos.col === start.col && node.pos.row === start.row)) {
        path.push(node.pos);
        node = node.parent;
      }
      path.reverse();
      return path;
    }

    closed.add(currentKey);

    for (const dir of DIRS) {
      const next: GridPos = {
        col: current.pos.col + dir.col,
        row: current.pos.row + dir.row,
      };
      const nextKey = posKey(next);

      if (closed.has(nextKey)) continue;
      if (!map.isWalkable(next)) continue;

      const g = current.g + 1;

      const existingG = bestG.get(nextKey);
      if (existingG !== undefined && g >= existingG) continue;

      bestG.set(nextKey, g);
      open.push({ pos: next, g, f: g + manhattan(next, goal), parent: current });
    }
  }

  return null; // No path found
}

/**
 * Find the nearest walkable tile to the given position.
 * If the position itself is walkable, returns it directly.
 * Uses BFS to find the closest walkable tile.
 * Returns null if no walkable tile is reachable within bounds.
 */
export function findNearestWalkable(
  map: OfficeMap,
  pos: GridPos,
): GridPos | null {
  if (map.isWalkable(pos)) return pos;

  const visited = new Set<string>();
  const queue: GridPos[] = [pos];
  visited.add(posKey(pos));

  while (queue.length > 0) {
    const current = queue.shift()!;

    for (const dir of DIRS) {
      const next: GridPos = {
        col: current.col + dir.col,
        row: current.row + dir.row,
      };
      const key = posKey(next);

      if (visited.has(key)) continue;
      if (next.col < 0 || next.row < 0 || next.col >= map.cols || next.row >= map.rows) continue;

      visited.add(key);

      if (map.isWalkable(next)) return next;
      queue.push(next);
    }
  }

  return null;
}
