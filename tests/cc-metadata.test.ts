import { describe, expect, it } from 'vitest';
import {
  getContainerSlots,
  getManifestAnchor,
  getManifestSlotDecoSize,
  getPlacementFootprint,
  getPrimaryObjectDefinition,
  getSlotCompatibility,
  normalizeCcAssetManifest,
  type CcAssetManifest
} from '../src/game/cc-metadata';

const polygon = (nameHash: number) => ({
  nameHash,
  flags: 1,
  points: [[-0.5, -0.25], [0.5, -0.25], [0.5, 0.25], [-0.5, 0.25]] as Array<[number, number]>,
  bounds: { minX: -0.5, minZ: -0.25, maxX: 0.5, maxZ: 0.25, minY: 0, maxY: 1 }
});

describe('Sims 4 CC metadata', () => {
  it('keeps the catalog anchor and slot decoration size', () => {
    const manifest = normalizeCcAssetManifest({
      anchor: 'surface',
      placementFlagsLow: 0x100,
      slotDecoSize: 2,
      catalogEntries: [{
        instance: '0000000000000001',
        group: '00000000',
        flagsHigh: 0,
        flagsLow: 0x100,
        slotTypeSet: '0000000000000042',
        slotDecoSize: 2
      }]
    });
    expect(getManifestAnchor(manifest)).toBe('surface');
    expect(manifest.slotDecoSize).toBe(2);
    expect(manifest.catalogEntries).toHaveLength(1);
  });

  it('joins COBJ swatches to the OBJD with the same instance id', () => {
    const manifest = normalizeCcAssetManifest({
      catalogEntries: [
        { instance: '00000000000000AA', group: '00000000', flagsHigh: 0, flagsLow: 0, slotTypeSet: '0', slotDecoSize: 0 }
      ],
      objectDefinitions: [
        { instance: '00000000000000BB', group: '00000000', definition: { tuning: 'wrong_tuning' } },
        { instance: '00000000000000AA', group: '00000000', definition: { tuning: 'correct_tuning' } }
      ]
    });
    expect(getPrimaryObjectDefinition(manifest)?.definition.tuning).toBe('correct_tuning');
  });

  it('resolves the footprint linked by OBJD before unrelated package footprints', () => {
    const manifest: CcAssetManifest = normalizeCcAssetManifest({
      footprint: [polygon(999)],
      footprintResources: [
        {
          resourceKey: { instance: '0000000000000010', type: 'D382BF57', group: '00000000' },
          placement: [polygon(10)],
          routing: [],
          templateKey: { instance: '0000000000000020', type: 'D382BF57', group: '00000000' }
        },
        {
          resourceKey: { instance: '0000000000000020', type: 'D382BF57', group: '00000000' },
          placement: [polygon(20)],
          routing: []
        }
      ],
      objectDefinitions: [{
        instance: '00000000000000AA',
        group: '00000000',
        definition: {
          footprints: [{ instance: '0000000000000010', type: 'D382BF57', group: '00000000' }]
        }
      }]
    });
    expect(getPlacementFootprint(manifest)?.nameHash).toBe(10);
  });

  it('does not substitute an unrelated footprint when an OBJD reference is external', () => {
    const manifest = normalizeCcAssetManifest({
      footprint: [polygon(12)],
      objectDefinitions: [{
        instance: '00000000000000AA',
        group: '00000000',
        definition: {
          footprints: [{ instance: 'FFFFFFFFFFFFFFFF', type: 'D382BF57', group: '00000000' }]
        }
      }]
    });
    expect(getPlacementFootprint(manifest)).toBeUndefined();
  });

  it('resolves only the container slots linked by the selected OBJD', () => {
    const manifest = normalizeCcAssetManifest({
      catalogEntries: [{
        instance: '00000000000000AA', group: '00000000',
        flagsHigh: 0, flagsLow: 0, slotTypeSet: '0', slotDecoSize: 2
      }],
      objectDefinitions: [{
        instance: '00000000000000AA',
        group: '00000000',
        definition: {
          slots: [{ instance: '0000000000000042', type: 'D3044521', group: '00000000' }]
        }
      }],
      slotResources: [{
        resourceKey: { instance: '0000000000000042', type: 'D3044521', group: '00000000' },
        data: {
          version: 8,
          routes: [],
          containers: [{
            slotNameHash: 4097, boneNameHash: 8193, slotSize: 3,
            slotTypeSet: '000000000000AABB', slotDirectionLocked: false,
            slotLegacyHash: 12289, rotationRows: [1,0,0,0,1,0,0,0,1],
            position: [0.25,0.75,-0.5]
          }],
          effects: [], inverseKinematicsTargets: [], cones: []
        }
      }, {
        resourceKey: { instance: '0000000000000099', type: 'D3044521', group: '00000000' },
        data: {
          version: 8, routes: [],
          containers: [{
            slotNameHash: 1, boneNameHash: 2, slotSize: 3,
            slotTypeSet: '0', slotDirectionLocked: false, slotLegacyHash: 0,
            rotationRows: [1,0,0,0,1,0,0,0,1], position: [9,9,9]
          }],
          effects: [], inverseKinematicsTargets: [], cones: []
        }
      }]
    });
    const slots = getContainerSlots(manifest);
    expect(getManifestSlotDecoSize(manifest)).toBe(2);
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({
      resourceKeyId: 'D3044521:00000000:0000000000000042',
      slotIndex: 0, slotSize: 3, position: [0.25,0.75,-0.5]
    });
  });

  it('requires an explicit shared SlotTypeSet type for special placements', () => {
    const parent = normalizeCcAssetManifest({
      objectDefinitions: [{
        instance: '00000000000000AA',
        group: '00000000',
        definition: {
          slots: [{ instance: '0000000000000042', type: 'D3044521', group: '00000000' }]
        }
      }],
      slotResources: [{
        resourceKey: { instance: '0000000000000042', type: 'D3044521', group: '00000000' },
        data: {
          version: 8, routes: [], effects: [], inverseKinematicsTargets: [], cones: [],
          containers: [{
            slotNameHash: 1, boneNameHash: 2, slotSize: 0,
            slotTypeSet: '00000000000000B2', slotDirectionLocked: true,
            slotLegacyHash: 0, rotationRows: [1,0,0,0,1,0,0,0,1], position: [0,1,0]
          }]
        }
      }],
      slotTypeSets: [{
        instance: '00000000000000B2', type: '3F163505', group: '80000000',
        name: 'parent_special_slots', slotTypes: ['slot_RestaurantSignDecal'],
        clientOnlyParenting: true, forceFullFootprintChecks: true
      }]
    });
    const [slot] = getContainerSlots(parent);
    const matchingItem = normalizeCcAssetManifest({
      catalogEntries: [{
        instance: '00000000000000CC', group: '00000000',
        flagsHigh: 0, flagsLow: 0, slotTypeSet: '00000000000000C3', slotDecoSize: 0
      }],
      objectDefinitions: [{
        instance: '00000000000000CC', group: '00000000',
        definition: { tuning: 'sign_decal' }
      }],
      slotTypeSets: [{
        instance: '00000000000000C3', type: '3F163505', group: '80000000',
        name: 'item_sign_slot_rules', slotTypes: ['slot_RestaurantSignDecal'],
        clientOnlyParenting: false, forceFullFootprintChecks: false
      }]
    });
    const mismatchItem = normalizeCcAssetManifest({
      catalogEntries: [{
        instance: '00000000000000DD', group: '00000000',
        flagsHigh: 0, flagsLow: 0, slotTypeSet: '00000000000000D4', slotDecoSize: 0
      }],
      objectDefinitions: [{
        instance: '00000000000000DD', group: '00000000',
        definition: { tuning: 'wall_hanging' }
      }],
      slotTypeSets: [{
        instance: '00000000000000D4', type: '3F163505', group: '80000000',
        name: 'item_other_rules', slotTypes: ['slot_WallDeco'],
        clientOnlyParenting: false, forceFullFootprintChecks: false
      }]
    });
    expect(slot.slotTypeSetResolved).toBe(true);
    expect(getSlotCompatibility(slot, matchingItem)).toMatchObject({
      compatible: true, mode: 'explicit-type', reason: 'explicit-type-match',
      matchedSlotTypes: ['slot_RestaurantSignDecal'],
      clientOnlyParenting: true, forceFullFootprintChecks: true
    });
    expect(getSlotCompatibility(slot, mismatchItem)).toMatchObject({
      compatible: false, reason: 'type-set-mismatch'
    });
  });

  it('uses SlotDecoSize only for the generic decoration slot family', () => {
    const parent = normalizeCcAssetManifest({
      objectDefinitions: [{
        instance: '00000000000000AA', group: '00000000',
        definition: { slots: [{ instance: '0000000000000042', type: 'D3044521', group: '00000000' }] }
      }],
      slotResources: [{
        resourceKey: { instance: '0000000000000042', type: 'D3044521', group: '00000000' },
        data: {
          version: 8, routes: [], effects: [], inverseKinematicsTargets: [], cones: [],
          containers: [{
            slotNameHash: 1, boneNameHash: 2, slotSize: 2,
            slotTypeSet: 'CDE60D543233D335', slotDirectionLocked: false,
            slotLegacyHash: 0, rotationRows: [1,0,0,0,1,0,0,0,1], position: [0,1,0]
          }]
        }
      }]
    });
    const [slot] = getContainerSlots(parent);
    const smallDecoration = normalizeCcAssetManifest({
      catalogEntries: [{
        instance: '00000000000000CC', group: '00000000',
        flagsHigh: 0, flagsLow: 0, slotTypeSet: '0000000000000000', slotDecoSize: 2
      }],
      objectDefinitions: [{ instance: '00000000000000CC', group: '00000000', definition: {} }]
    });
    const tooLarge = normalizeCcAssetManifest({
      catalogEntries: [{
        instance: '00000000000000DD', group: '00000000',
        flagsHigh: 0, flagsLow: 0, slotTypeSet: '0000000000000000', slotDecoSize: 3
      }],
      objectDefinitions: [{ instance: '00000000000000DD', group: '00000000', definition: {} }]
    });
    expect(slot.slotTypeSetName).toBe('slotSet_Deco');
    expect(getSlotCompatibility(slot, smallDecoration)).toMatchObject({
      compatible: true, mode: 'generic-deco-size', reason: 'generic-size-match'
    });
    expect(getSlotCompatibility(slot, tooLarge)).toMatchObject({
      compatible: false, reason: 'slot-size-too-small'
    });
  });

  it('does not guess when a referenced custom slot type set is unavailable', () => {
    const slot = {
      resourceKey: { instance: '0000000000000042', type: 'D3044521', group: '00000000' },
      resourceKeyId: 'D3044521:00000000:0000000000000042',
      slotIndex: 0, slotNameHash: 1, slotSize: 3,
      slotTypeSet: 'FFFFFFFFFFFFFFFF', slotTypeNames: [],
      slotTypeSetResolved: false, slotDirectionLocked: false,
      clientOnlyParenting: false, forceFullFootprintChecks: false,
      position: [0,1,0] as [number,number,number],
      rotationRows: [1,0,0,0,1,0,0,0,1]
    };
    const item = normalizeCcAssetManifest({
      catalogEntries: [{
        instance: '00000000000000CC', group: '00000000',
        flagsHigh: 0, flagsLow: 0, slotTypeSet: 'EEEEEEEEEEEEEEEE', slotDecoSize: 2
      }],
      objectDefinitions: [{ instance: '00000000000000CC', group: '00000000', definition: {} }]
    });
    expect(getSlotCompatibility(slot, item)).toMatchObject({
      compatible: false, reason: 'slot-type-unresolved'
    });
  });

  it('preserves container slot transforms and cone slot metadata', () => {
    const manifest = normalizeCcAssetManifest({
      slotResources: [{
        resourceKey: { instance: '0000000000000042', type: 'D3044521', group: '00000000' },
        data: {
          version: 8,
          routes: [],
          containers: [{
            slotNameHash: 4097, boneNameHash: 8193, slotSize: 2,
            slotTypeSet: '0000000000AABBCC', slotDirectionLocked: false,
            slotLegacyHash: 12289, rotationRows: [1,0,0,0,1,0,0,0,1],
            position: [0.25,0.75,-0.5]
          }],
          effects: [],
          inverseKinematicsTargets: [],
          cones: [{
            slotNameHash: 4098, boneNameHash: 8194,
            rotationRows: [1,0,0,0,1,0,0,0,1],
            cone: { radius: 0.85, angle: 1.2 }
          }]
        }
      }]
    });
    expect(manifest.slotResources).toHaveLength(1);
    expect(manifest.slotResources?.[0].data.containers[0].position).toEqual([0.25,0.75,-0.5]);
    expect(manifest.slotResources?.[0].data.cones[0].cone.radius).toBe(0.85);
  });

  it('uses the checked footprint when OBJD has no footprint link', () => {
    const manifest = normalizeCcAssetManifest({
      footprint: [polygon(13)],
      objectDefinitions: [{
        instance: '00000000000000AA',
        group: '00000000',
        definition: { tuning: 'object_without_footprint' }
      }]
    });
    expect(getPlacementFootprint(manifest)?.nameHash).toBe(13);
  });
});
