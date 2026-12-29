export interface Point2D {
  x: number;
  z: number;
}

export interface Collider2D {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Limits for the character's centre, not the architectural wall coordinates. */
export interface WalkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** The current starter room is intentionally empty: no demo-furniture blockers. */
export const ROOM_WALK_BOUNDS: WalkBounds = {
  minX: -3.25,
  maxX: 3.25,
  minZ: -2.72,
  maxZ: 2.72
};

export const CHARACTER_RADIUS = 0.22;
const MOVEMENT_STEP = 0.04;
const PATH_GRID_SIZE = 0.12;

function isInsideBounds(point: Point2D, bounds?: WalkBounds): boolean {
  if (!bounds) return true;
  return point.x >= bounds.minX && point.x <= bounds.maxX &&
    point.z >= bounds.minZ && point.z <= bounds.maxZ;
}

function isWalkable(
  point: Point2D,
  radius: number,
  colliders: readonly Collider2D[],
  bounds?: WalkBounds
): boolean {
  return isInsideBounds(point, bounds) && !isPositionBlocked(point, radius, colliders);
}

export function isPositionBlocked(
  point: Point2D,
  radius = CHARACTER_RADIUS,
  colliders: readonly Collider2D[] = []
): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) return true;
  const safeRadius = Math.max(0, Number.isFinite(radius) ? radius : CHARACTER_RADIUS);
  for (const collider of colliders) {
    const nearestX = Math.max(collider.minX, Math.min(point.x, collider.maxX));
    const nearestZ = Math.max(collider.minZ, Math.min(point.z, collider.maxZ));
    const dx = point.x - nearestX;
    const dz = point.z - nearestZ;
    if (dx * dx + dz * dz < safeRadius * safeRadius) return true;
  }
  return false;
}

/**
 * Moves a circular character footprint in small increments. If the direct
 * diagonal step hits furniture, each axis is tried separately to allow sliding.
 * Path planning should be used for longer trips around an obstacle.
 */
export function moveWithFurnitureCollisions(
  start: Point2D,
  movement: Point2D,
  radius = CHARACTER_RADIUS,
  colliders: readonly Collider2D[] = []
): Point2D {
  if (!Number.isFinite(start.x) || !Number.isFinite(start.z) ||
      !Number.isFinite(movement.x) || !Number.isFinite(movement.z)) return { ...start };

  const largestAxis = Math.max(Math.abs(movement.x), Math.abs(movement.z));
  const steps = Math.max(1, Math.ceil(largestAxis / MOVEMENT_STEP));
  const stepX = movement.x / steps;
  const stepZ = movement.z / steps;
  let x = start.x;
  let z = start.z;

  for (let step = 0; step < steps; step += 1) {
    const next = { x: x + stepX, z: z + stepZ };
    if (!isPositionBlocked(next, radius, colliders)) {
      x = next.x;
      z = next.z;
      continue;
    }

    const nextX = { x: x + stepX, z };
    if (!isPositionBlocked(nextX, radius, colliders)) x = nextX.x;

    const nextZ = { x, z: z + stepZ };
    if (!isPositionBlocked(nextZ, radius, colliders)) z = nextZ.z;
  }

  return { x, z };
}

/** Find a nearby free floor point; null means no valid point was found. */
export function findNearestWalkablePoint(
  desired: Point2D,
  radius = CHARACTER_RADIUS,
  maxSearchDistance = 1.2,
  colliders: readonly Collider2D[] = [],
  bounds?: WalkBounds
): Point2D | null {
  if (isWalkable(desired, radius, colliders, bounds)) return { ...desired };
  if (!Number.isFinite(desired.x) || !Number.isFinite(desired.z) ||
      !Number.isFinite(maxSearchDistance) || maxSearchDistance < 0) return null;

  const ringStep = 0.08;
  const angleSteps = 32;
  for (let distance = ringStep; distance <= maxSearchDistance + 1e-8; distance += ringStep) {
    for (let index = 0; index < angleSteps; index += 1) {
      const angle = (index / angleSteps) * Math.PI * 2;
      const candidate = {
        x: desired.x + Math.cos(angle) * distance,
        z: desired.z + Math.sin(angle) * distance
      };
      if (isWalkable(candidate, radius, colliders, bounds)) return candidate;
    }
  }

  return null;
}

interface QueueEntry {
  index: number;
  priority: number;
}

class MinPriorityQueue {
  private readonly values: QueueEntry[] = [];

  get size(): number {
    return this.values.length;
  }

  push(entry: QueueEntry): void {
    this.values.push(entry);
    let index = this.values.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.values[parent].priority <= entry.priority) break;
      this.values[index] = this.values[parent];
      index = parent;
    }
    this.values[index] = entry;
  }

  pop(): QueueEntry | undefined {
    if (this.values.length === 0) return undefined;
    const first = this.values[0];
    const last = this.values.pop();
    if (this.values.length === 0 || !last) return first;

    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      if (left >= this.values.length) break;
      let child = left;
      if (right < this.values.length &&
          this.values[right].priority < this.values[left].priority) child = right;
      if (this.values[child].priority >= last.priority) break;
      this.values[index] = this.values[child];
      index = child;
    }
    this.values[index] = last;
    return first;
  }
}

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function segmentIsWalkable(
  start: Point2D,
  end: Point2D,
  radius: number,
  colliders: readonly Collider2D[],
  bounds: WalkBounds
): boolean {
  const length = distance(start, end);
  const steps = Math.max(1, Math.ceil(length / MOVEMENT_STEP));
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const point = {
      x: start.x + (end.x - start.x) * t,
      z: start.z + (end.z - start.z) * t
    };
    if (!isWalkable(point, radius, colliders, bounds)) return false;
  }
  return true;
}

/**
 * A* route around the current furniture footprints. Returns ordered waypoints
 * (excluding start and including destination), or null when no route exists.
 * The route is simplified with line-of-sight checks to avoid grid-like walking.
 */
export function findPathAroundColliders(
  start: Point2D,
  destination: Point2D,
  radius = CHARACTER_RADIUS,
  colliders: readonly Collider2D[] = [],
  bounds: WalkBounds = ROOM_WALK_BOUNDS,
  gridSize = PATH_GRID_SIZE
): Point2D[] | null {
  if (![start.x, start.z, destination.x, destination.z, gridSize].every(Number.isFinite) ||
      gridSize <= 0 || bounds.minX >= bounds.maxX || bounds.minZ >= bounds.maxZ) return null;

  const safeStart = findNearestWalkablePoint(start, radius, 0.8, colliders, bounds);
  // Clamp out-of-room taps to the nearest reachable edge instead of rejecting
  // the entire move because the pointer ray landed just beyond the floor.
  const boundedDestination = {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, destination.x)),
    z: Math.max(bounds.minZ, Math.min(bounds.maxZ, destination.z))
  };
  const safeDestination = findNearestWalkablePoint(boundedDestination, radius, 1.2, colliders, bounds);
  if (!safeStart || !safeDestination) return null;
  if (segmentIsWalkable(safeStart, safeDestination, radius, colliders, bounds)) {
    return distance(safeStart, safeDestination) < 0.025 ? [] : [safeDestination];
  }

  const columns = Math.floor((bounds.maxX - bounds.minX) / gridSize) + 1;
  const rows = Math.floor((bounds.maxZ - bounds.minZ) / gridSize) + 1;
  const total = columns * rows;
  if (total <= 0 || total > 100_000) return null;

  const pointFor = (index: number): Point2D => ({
    x: bounds.minX + (index % columns) * gridSize,
    z: bounds.minZ + Math.floor(index / columns) * gridSize
  });
  const indexFor = (x: number, z: number): number => z * columns + x;
  const startX = Math.max(0, Math.min(columns - 1, Math.round((safeStart.x - bounds.minX) / gridSize)));
  const startZ = Math.max(0, Math.min(rows - 1, Math.round((safeStart.z - bounds.minZ) / gridSize)));
  const goalX = Math.max(0, Math.min(columns - 1, Math.round((safeDestination.x - bounds.minX) / gridSize)));
  const goalZ = Math.max(0, Math.min(rows - 1, Math.round((safeDestination.z - bounds.minZ) / gridSize)));

  const walkable = new Uint8Array(total);
  for (let index = 0; index < total; index += 1) {
    walkable[index] = isWalkable(pointFor(index), radius, colliders, bounds) ? 1 : 0;
  }

  const nearestGridNode = (originX: number, originZ: number): number => {
    const maxRing = Math.ceil(0.8 / gridSize);
    for (let ring = 0; ring <= maxRing; ring += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        for (const dz of ring === 0 ? [0] : [-ring, ring]) {
          const x = originX + dx;
          const z = originZ + dz;
          if (x >= 0 && x < columns && z >= 0 && z < rows) {
            const index = indexFor(x, z);
            if (walkable[index]) return index;
          }
        }
      }
      for (let dz = -ring + 1; dz < ring; dz += 1) {
        for (const dx of [-ring, ring]) {
          const x = originX + dx;
          const z = originZ + dz;
          if (x >= 0 && x < columns && z >= 0 && z < rows) {
            const index = indexFor(x, z);
            if (walkable[index]) return index;
          }
        }
      }
    }
    return -1;
  };

  const startIndex = nearestGridNode(startX, startZ);
  const goalIndex = nearestGridNode(goalX, goalZ);
  if (startIndex < 0 || goalIndex < 0) return null;
  if (startIndex === goalIndex) {
    return segmentIsWalkable(safeStart, safeDestination, radius, colliders, bounds)
      ? (distance(safeStart, safeDestination) < 0.025 ? [] : [safeDestination])
      : null;
  }

  const costs = new Float64Array(total);
  costs.fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(total);
  previous.fill(-1);
  const closed = new Uint8Array(total);
  const queue = new MinPriorityQueue();
  const goalPoint = pointFor(goalIndex);
  const heuristic = (point: Point2D): number => distance(point, goalPoint);

  costs[startIndex] = 0;
  queue.push({ index: startIndex, priority: heuristic(pointFor(startIndex)) });
  const directions = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-1, -1], [-1, 1], [1, -1], [1, 1]
  ] as const;

  while (queue.size > 0) {
    const current = queue.pop();
    if (!current || closed[current.index]) continue;
    if (current.index === goalIndex) break;
    closed[current.index] = 1;

    const currentX = current.index % columns;
    const currentZ = Math.floor(current.index / columns);
    for (const [dx, dz] of directions) {
      const x = currentX + dx;
      const z = currentZ + dz;
      if (x < 0 || x >= columns || z < 0 || z >= rows) continue;
      const neighbor = indexFor(x, z);
      if (!walkable[neighbor] || closed[neighbor]) continue;

      // Prevent diagonal corner-cutting through two touching furniture bounds.
      if (dx !== 0 && dz !== 0) {
        if (!walkable[indexFor(currentX + dx, currentZ)] ||
            !walkable[indexFor(currentX, currentZ + dz)]) continue;
      }

      const nextCost = costs[current.index] + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1);
      if (nextCost >= costs[neighbor]) continue;
      costs[neighbor] = nextCost;
      previous[neighbor] = current.index;
      queue.push({ index: neighbor, priority: nextCost + heuristic(pointFor(neighbor)) });
    }
  }

  if (previous[goalIndex] < 0) return null;
  const routeIndices: number[] = [];
  for (let cursor = goalIndex; cursor !== startIndex; cursor = previous[cursor]) {
    if (cursor < 0) return null;
    routeIndices.push(cursor);
  }
  routeIndices.reverse();

  const rawPoints = [
    safeStart,
    ...routeIndices.map(pointFor),
    safeDestination
  ];
  const waypoints: Point2D[] = [];
  let currentPoint = rawPoints[0];
  let cursor = 1;
  while (cursor < rawPoints.length) {
    // Do not assume even the first grid edge is valid: the nearest walkable
    // grid node may sit across a narrow collider from the exact start point.
    let furthest = -1;
    for (let candidate = rawPoints.length - 1; candidate >= cursor; candidate -= 1) {
      if (segmentIsWalkable(currentPoint, rawPoints[candidate], radius, colliders, bounds)) {
        furthest = candidate;
        break;
      }
    }
    if (furthest < cursor) return null;
    const waypoint = rawPoints[furthest];
    if (distance(currentPoint, waypoint) >= 0.025) waypoints.push(waypoint);
    currentPoint = waypoint;
    cursor = furthest + 1;
  }

  return waypoints;
}
