import { describe, expect, it } from 'vitest';
import { clampFurnitureHeight, clampFurnitureLocalPosition, clampFurniturePosition, clampFurnitureScale, collectAttachedFurnitureIds, normalizeFurniturePlacements, normalizeFurnitureRotation } from '../src/game/furniture-placement';

describe('furniture placement persistence', () => {
  it('treats older saves without a furniture list as an empty room edit list', () => {
    expect(normalizeFurniturePlacements(undefined)).toEqual([]);
    expect(normalizeFurniturePlacements(null)).toEqual([]);
  });
  it('clamps furniture positions to the room bounds', () => {
    expect(clampFurniturePosition(99, -99)).toEqual({ x: 3.15, z: -2.85 });
  });
  it('keeps local coordinates for surface-attached decor', () => {
    expect(clampFurnitureLocalPosition(30, -30)).toEqual({ x: 20, z: -20 });
    const [item] = normalizeFurniturePlacements([{
      id: 'decor', assetId: 'asset-decor', name: 'Vaso',
      x: 0.25, y: 0.75, z: -0.5, rotation: 0,
      parentFurnitureId: 'table', parentSlotResourceKey: 'D3044521:00000000:0000000000000042',
      parentSlotIndex: 1, slotRotationRows: [1,0,0,0,1,0,0,0,1]
    }]);
    expect(item).toMatchObject({
      parentFurnitureId: 'table',
      parentSlotIndex: 1,
      x: 0.25, y: 0.75, z: -0.5,
      slotRotationRows: [1,0,0,0,1,0,0,0,1]
    });
  });
  it('normalizes rotations to one full turn', () => {
    expect(normalizeFurnitureRotation(Math.PI * 3)).toBeCloseTo(-Math.PI);
  });
  it('removes all nested furniture attachments with their container', () => {
    const placements = normalizeFurniturePlacements([
      { id: 'table', assetId: 'table-asset', name: 'Mesa', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'box', assetId: 'box-asset', name: 'Caixa', x: 0, y: 0.8, z: 0, rotation: 0,
        parentFurnitureId: 'table', parentSlotResourceKey: 'RSLT:1', parentSlotIndex: 0,
        slotRotationRows: [1,0,0,0,1,0,0,0,1] },
      { id: 'toy', assetId: 'toy-asset', name: 'Brinquedo', x: 0, y: 0.1, z: 0, rotation: 0,
        parentFurnitureId: 'box', parentSlotResourceKey: 'RSLT:2', parentSlotIndex: 1,
        slotRotationRows: [1,0,0,0,1,0,0,0,1] },
      { id: 'lamp', assetId: 'lamp-asset', name: 'Luminária', x: 2, y: 1, z: 2, rotation: 0 }
    ]);
    expect([...collectAttachedFurnitureIds(placements, ['table'])].sort()).toEqual(['box','table','toy']);
    expect([...collectAttachedFurnitureIds(placements, ['box'])].sort()).toEqual(['box','toy']);
  });
  it('clamps vertical placement to the room height', () => {
    expect(clampFurnitureHeight(-2)).toBe(0);
    expect(clampFurnitureHeight(1.45)).toBe(1.45);
    expect(clampFurnitureHeight(9)).toBe(2.7);
  });
  it('clamps furniture scale to a usable range', () => {
    expect(clampFurnitureScale(9)).toBe(2.5);
    expect(clampFurnitureScale(0.1)).toBe(0.4);
  });
  it('filters invalid and duplicate records while retaining valid placements', () => {
    const result = normalizeFurniturePlacements([
      { id: 'one', assetId: 'asset-a', name: 'Cama', x: 1, z: 2, rotation: 0, scale: 1.4, interaction: 'bed', anchor: 'wall', y: 1.6 },
      { id: 'one', assetId: 'asset-b', name: 'Duplicado', x: 0, z: 0, rotation: 0 },
      { id: 'bad', assetId: '', name: 'Inválido', x: 0, z: 0, rotation: 0 },
      { id: 'two', assetId: 'asset-c', name: 'Estante', x: 99, z: 0, rotation: Math.PI * 4 }
    ]);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ name: 'Cama', scale: 1.4, interaction: 'bed', anchor: 'wall', y: 1.6 });
    expect(result[1]).toMatchObject({ x: 3.15, rotation: 0, scale: 1 });
  });
});
