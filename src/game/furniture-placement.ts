import type { FurnitureAnchor, FurniturePlacement } from './types';

export interface FurniturePosition { x: number; z: number; }

export function clampFurniturePosition(x: number, z: number): FurniturePosition {
  return { x: Math.max(-3.15, Math.min(3.15, x)), z: Math.max(-2.85, Math.min(2.65, z)) };
}

export function clampFurnitureLocalPosition(x: number, z: number): FurniturePosition {
  return { x: Math.max(-20, Math.min(20, x)), z: Math.max(-20, Math.min(20, z)) };
}

export function normalizeFurnitureRotation(rotation: number): number {
  const fullTurn = Math.PI * 2;
  return ((rotation + Math.PI) % fullTurn + fullTurn) % fullTurn - Math.PI;
}

export function clampFurnitureHeight(height: number): number {
  return Math.max(0, Math.min(2.7, height));
}

export function clampFurnitureScale(scale: number): number {
  return Math.max(0.4, Math.min(2.5, scale));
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
    const anchors: FurnitureAnchor[] = ['floor', 'wall', 'ceiling', 'surface'];
    const parentFurnitureId = typeof item.parentFurnitureId === 'string' &&
      item.parentFurnitureId.length > 0 && item.parentFurnitureId.length <= 120 &&
      item.parentFurnitureId !== item.id ? item.parentFurnitureId : undefined;
    const position = parentFurnitureId
      ? clampFurnitureLocalPosition(item.x as number, item.z as number)
      : clampFurniturePosition(item.x as number, item.z as number);
    const anchor = typeof item.anchor === 'string' && anchors.includes(item.anchor as FurnitureAnchor)
      ? item.anchor as FurnitureAnchor : undefined;
    const y = Number.isFinite(item.y)
      ? (parentFurnitureId
        ? Math.max(-10, Math.min(10, item.y as number))
        : clampFurnitureHeight(item.y as number))
      : undefined;
    const parentSlotResourceKey = parentFurnitureId &&
      typeof item.parentSlotResourceKey === 'string' && item.parentSlotResourceKey.length <= 100
      ? item.parentSlotResourceKey : undefined;
    const parentSlotIndex = parentSlotResourceKey && Number.isInteger(item.parentSlotIndex) &&
      (item.parentSlotIndex as number) >= 0 && (item.parentSlotIndex as number) < 4096
      ? item.parentSlotIndex as number : undefined;
    const slotRotationRows = parentSlotIndex !== undefined &&
      Array.isArray(item.slotRotationRows) && item.slotRotationRows.length === 9 &&
      item.slotRotationRows.every(Number.isFinite)
      ? item.slotRotationRows.map(Number) : undefined;
    const parentSlotDirectionLocked = parentSlotIndex !== undefined &&
      item.parentSlotDirectionLocked === true ? true : undefined;
    const parentSlotMatchMode = parentSlotIndex !== undefined &&
      (item.parentSlotMatchMode === 'explicit-type' || item.parentSlotMatchMode === 'generic-deco-size')
      ? item.parentSlotMatchMode : undefined;
    const parentSlotTypeSet = parentSlotIndex !== undefined &&
      typeof item.parentSlotTypeSet === 'string' && item.parentSlotTypeSet.length <= 16
      ? item.parentSlotTypeSet : undefined;
    const parentSlotClientOnlyParenting = parentSlotIndex !== undefined &&
      typeof item.parentSlotClientOnlyParenting === 'boolean' ? item.parentSlotClientOnlyParenting : undefined;
    const parentSlotForceFullFootprintChecks = parentSlotIndex !== undefined &&
      typeof item.parentSlotForceFullFootprintChecks === 'boolean' ? item.parentSlotForceFullFootprintChecks : undefined;
    const worldRotationQuaternion = Array.isArray(item.worldRotationQuaternion) &&
      item.worldRotationQuaternion.length === 4 && item.worldRotationQuaternion.every(Number.isFinite)
      ? item.worldRotationQuaternion.map(Number) : undefined;
    const validInteractions = ['bed', 'desk', 'kitchen', 'sofa', 'phone', 'bathroom', 'plant'];
    const interaction = typeof item.interaction === 'string' && validInteractions.includes(item.interaction)
      ? item.interaction as FurniturePlacement['interaction'] : undefined;
    result.push({
      id: item.id, assetId: item.assetId, name: item.name.slice(0, 180),
      x: position.x, z: position.z,
      rotation: normalizeFurnitureRotation(item.rotation as number),
      scale: clampFurnitureScale(Number.isFinite(item.scale) ? item.scale as number : 1),
      ...(interaction ? { interaction } : {}),
      ...(anchor ? { anchor } : {}),
      ...(y !== undefined ? { y } : {}),
      ...(parentFurnitureId && parentSlotResourceKey && parentSlotIndex !== undefined && slotRotationRows
        ? { parentFurnitureId, parentSlotResourceKey, parentSlotIndex, slotRotationRows,
            ...(parentSlotDirectionLocked !== undefined ? { parentSlotDirectionLocked } : {}),
            ...(parentSlotMatchMode ? { parentSlotMatchMode } : {}),
            ...(parentSlotTypeSet ? { parentSlotTypeSet } : {}),
            ...(parentSlotClientOnlyParenting !== undefined ? { parentSlotClientOnlyParenting } : {}),
            ...(parentSlotForceFullFootprintChecks !== undefined ? { parentSlotForceFullFootprintChecks } : {}) }
        : {}),
      ...(worldRotationQuaternion ? { worldRotationQuaternion } : {})
    });
    seen.add(item.id);
  }
  return result;
}


/** Returns the complete descendant tree for one or more furniture removals. */
export function collectAttachedFurnitureIds(
  placements: readonly FurniturePlacement[],
  roots: Iterable<string>
): Set<string> {
  const ids = new Set(roots);
  let changed = true;
  while (changed) {
    changed = false;
    for (const placement of placements) {
      if (placement.parentFurnitureId && ids.has(placement.parentFurnitureId) && !ids.has(placement.id)) {
        ids.add(placement.id);
        changed = true;
      }
    }
  }
  return ids;
}
