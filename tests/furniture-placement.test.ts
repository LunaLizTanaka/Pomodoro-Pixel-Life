import { describe, expect, it } from 'vitest';
import { clampFurniturePosition, normalizeFurniturePlacements, normalizeFurnitureRotation } from '../src/game/furniture-placement';

describe('furniture placement persistence', () => {
  it('treats older saves without a furniture list as an empty room edit list', () => {
    expect(normalizeFurniturePlacements(undefined)).toEqual([]);
    expect(normalizeFurniturePlacements(null)).toEqual([]);
  });
  it('clamps furniture positions to the room bounds', () => {
    expect(clampFurniturePosition(99, -99)).toEqual({ x: 3.15, z: -2.65 });
  });
  it('normalizes rotations to one full turn', () => {
    expect(normalizeFurnitureRotation(Math.PI * 3)).toBeCloseTo(-Math.PI);
  });
  it('filters invalid and duplicate records while retaining valid placements', () => {
    const result = normalizeFurniturePlacements([
      { id: 'one', assetId: 'asset-a', name: 'Cama', x: 1, z: 2, rotation: 0 },
      { id: 'one', assetId: 'asset-b', name: 'Duplicado', x: 0, z: 0, rotation: 0 },
      { id: 'bad', assetId: '', name: 'Inválido', x: 0, z: 0, rotation: 0 },
      { id: 'two', assetId: 'asset-c', name: 'Estante', x: 99, z: 0, rotation: Math.PI * 4 }
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Cama');
    expect(result[1]).toMatchObject({ x: 3.15, rotation: 0 });
  });
});
