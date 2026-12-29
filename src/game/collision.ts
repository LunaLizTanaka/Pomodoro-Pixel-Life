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

export const CHARACTER_RADIUS = 0.22;

/**
 * Static footprint colliders for the current starter room.
 * Coordinates match the furniture positions in world.ts and are in metres.
 * These are deliberately 2D: the current life-sim room is a flat walking surface.
 */
export const ROOM_COLLIDERS: readonly Collider2D[] = [
  { id: 'bed', minX: -2.76, maxX: -0.94, minZ: -2.73, maxZ: -0.43 },
  { id: 'desk', minX: 1.05, maxX: 2.51, minZ: -2.62, maxZ: -1.88 },
  { id: 'desk-chair', minX: 1.50, maxX: 2.06, minZ: -1.60, maxZ: -1.02 },
  { id: 'kitchen-counter', minX: -3.17, maxX: -1.93, minZ: 1.30, maxZ: 2.00 },
  { id: 'sofa', minX: -1.30, maxX: 1.30, minZ: 1.88, maxZ: 2.88 },
  { id: 'coffee-table', minX: -0.53, maxX: 0.53, minZ: 0.94, maxZ: 1.56 },
  { id: 'shower', minX: 1.97, maxX: 3.13, minZ: -0.28, maxZ: 0.82 },
  { id: 'sink', minX: 2.20, maxX: 2.90, minZ: 1.43, maxZ: 1.95 },
  { id: 'plant', minX: -3.00, maxX: -2.50, minZ: -0.15, maxZ: 0.38 }
] as const;

export function isPositionBlocked(
  point: Point2D,
  radius = CHARACTER_RADIUS,
  colliders: readonly Collider2D[] = ROOM_COLLIDERS
): boolean {
  for (const collider of colliders) {
    const nearestX = Math.max(collider.minX, Math.min(point.x, collider.maxX));
    const nearestZ = Math.max(collider.minZ, Math.min(point.z, collider.maxZ));
    const dx = point.x - nearestX;
    const dz = point.z - nearestZ;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

/**
 * Moves a circular character footprint in small increments. If the direct
 * diagonal step hits furniture, each axis is tried separately to allow sliding
 * along the obstacle instead of clipping through it.
 */
export function moveWithFurnitureCollisions(
  start: Point2D,
  movement: Point2D,
  radius = CHARACTER_RADIUS,
  colliders: readonly Collider2D[] = ROOM_COLLIDERS
): Point2D {
  const largestAxis = Math.max(Math.abs(movement.x), Math.abs(movement.z));
  const steps = Math.max(1, Math.ceil(largestAxis / 0.04));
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

/** Find a nearby free floor point when a user taps the floor inside a collider. */
export function findNearestWalkablePoint(
  desired: Point2D,
  radius = CHARACTER_RADIUS,
  maxSearchDistance = 1.2,
  colliders: readonly Collider2D[] = ROOM_COLLIDERS
): Point2D {
  if (!isPositionBlocked(desired, radius, colliders)) return { ...desired };

  const ringStep = 0.08;
  const angleSteps = 24;
  for (let distance = ringStep; distance <= maxSearchDistance; distance += ringStep) {
    for (let index = 0; index < angleSteps; index += 1) {
      const angle = (index / angleSteps) * Math.PI * 2;
      const candidate = {
        x: desired.x + Math.cos(angle) * distance,
        z: desired.z + Math.sin(angle) * distance
      };
      if (!isPositionBlocked(candidate, radius, colliders)) return candidate;
    }
  }

  return { ...desired };
}
