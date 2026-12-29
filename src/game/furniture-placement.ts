import type { FurniturePlacement } from './types';

export interface FurniturePosition { x: number; z: number; }

export function clampFurniturePosition(x: number, z: number): FurniturePosition {
  return { x: Math.max(-3.15, Math.min(3.15, x)), z: Math.max(-2.65, Math.min(2.65, z)) };
}

export function normalizeFurnitureRotation(rotation: number): number {
  const fullTurn = Math.PI * 2;
  return ((rotation + Math.PI) % fullTurn + fullTurn) % fullTurn - Math.PI;
}

/** Accepts older saves with no furniture list and filters invalid stored entries. */
export function normalizeFurniturePlacements(value: unknown): FurniturePlacement[] {
  if (!Array.isArray(value)) return [];
  const result: FurniturePlacement[] = [];
  const seen = new Set<string>();
  for (const candidate of value.slice(0, 100)) {
    if (!candidate || typeof candidate !== 'object') continue;
    const item = candidate as Partial<FurniturePlacement>;
    if (typeof item.id !== 'string' || !item.id || item.id.length > 120 ||
        typeof item.assetId !== 'string' || !item.assetId || item.assetId.length > 120 ||
        typeof item.name !== 'string' || !Number.isFinite(item.x) ||
        !Number.isFinite(item.z) || !Number.isFinite(item.rotation) || seen.has(item.id)) continue;
    const position = clampFurniturePosition(item.x as number, item.z as number);
    result.push({
      id: item.id, assetId: item.assetId, name: item.name.slice(0, 180),
      x: position.x, z: position.z,
      rotation: normalizeFurnitureRotation(item.rotation as number)
    });
    seen.add(item.id);
  }
  return result;
}
