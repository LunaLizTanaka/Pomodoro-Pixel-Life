import type { FurnitureAnchor } from './types';

export interface CcFootprintBounds {
  minX: number; minZ: number; maxX: number; maxZ: number;
  minY: number; maxY: number;
}
export interface CcFootprintPolygon {
  nameHash: number;
  flags: number;
  points: Array<[number, number]>;
  bounds: CcFootprintBounds;
}
export interface CcResourceKey {
  instance: string;
  type: string;
  group: string;
}
export interface CcObjectDefinition {
  instance: string;
  group: string;
  definition: {
    version?: number;
    tuning?: string | null;
    tuningId?: string | null;
    models?: CcResourceKey[];
    rigs?: CcResourceKey[];
    slots?: CcResourceKey[];
    footprints?: CcResourceKey[];
    components?: number[];
    materialVariant?: string | null;
    price?: number | null;
    positiveEnvironmentScore?: number | null;
    negativeEnvironmentScore?: number | null;
  };
}
export interface CcFootprintResource {
  resourceKey: CcResourceKey;
  placement: CcFootprintPolygon[];
  routing: CcFootprintPolygon[];
  templateKey?: CcResourceKey | null;
}

export interface CcSlotPart {
  slotNameHash: number;
  boneNameHash: number;
  slotSize: number;
  slotTypeSet: string;
  slotDirectionLocked: boolean;
  slotLegacyHash: number;
  rotationRows: number[];
  position: number[];
}
export interface CcConeSlot {
  slotNameHash: number;
  boneNameHash: number;
  rotationRows: number[];
  cone: { radius: number; angle: number };
}
export interface CcSlotResourceData {
  version: number;
  routes: CcSlotPart[];
  containers: CcSlotPart[];
  effects: CcSlotPart[];
  inverseKinematicsTargets: CcSlotPart[];
  cones: CcConeSlot[];
}
export interface CcSlotResource {
  resourceKey: CcResourceKey;
  data: CcSlotResourceData;
}
export interface CcSlotTypeSet {
  instance: string;
  type: string;
  group: string;
  name: string;
  xmlInstance?: string | null;
  xmlInstanceMatchesResource?: boolean;
  slotTypes: string[];
  clientOnlyParenting: boolean;
  forceFullFootprintChecks: boolean;
  fields?: Array<{ name: string; value: string }>;
  dataCompanions?: Array<{ instance: string; type: string; group: string; byteLength: number }>;
}
export interface CcSlotType {
  instance: string;
  type: string;
  group: string;
  name: string;
  xmlInstance?: string | null;
  xmlInstanceMatchesResource?: boolean;
  fields?: Array<{ name: string; value: string }>;
}
export interface CcSimDataResource {
  instance: string;
  type: string;
  group: string;
  byteLength: number;
}
export interface ResolvedContainerSlot {
  resourceKey: CcResourceKey;
  resourceKeyId: string;
  slotIndex: number;
  slotNameHash: number;
  slotSize: number;
  slotTypeSet: string;
  slotTypeSetName?: string;
  slotTypeNames: string[];
  slotTypeSetResolved: boolean;
  slotDirectionLocked: boolean;
  clientOnlyParenting: boolean;
  forceFullFootprintChecks: boolean;
  position: [number, number, number];
  rotationRows: number[];
}

export interface CcAssetManifest {
  schemaVersion?: number;
  anchor?: FurnitureAnchor;
  placementFlagsHigh?: number;
  placementFlagsLow?: number;
  catalogRecordsParsed?: number;
  slotDecoSize?: number;
  catalogEntries?: Array<{
    instance: string; group: string; objectVersion?: number;
    flagsHigh: number; flagsLow: number; slotTypeSet: string; slotDecoSize: number;
    catalogGroup?: string; stateUsage?: number; swatchColors?: number[];
    fenceHeight?: number; isStackable?: boolean; canItemDepreciate?: boolean;
    fallbackObjectKey?: CcResourceKey | null;
  }>;
  footprint?: CcFootprintPolygon[];
  routingFootprint?: CcFootprintPolygon[];
  footprintTemplates?: CcResourceKey[];
  footprintResources?: CcFootprintResource[];
  objectDefinitions?: CcObjectDefinition[];
  slotResources?: CcSlotResource[];
  slotTypeSets?: CcSlotTypeSet[];
  slotTypes?: CcSlotType[];
  simDataResources?: CcSimDataResource[];
  slots?: { routing?: number; containment?: number; fx?: number; target?: number; cone?: number };
}

export function normalizeCcAssetManifest(value: unknown): CcAssetManifest {
  if (!value || typeof value !== 'object') return {};
  const input = value as Partial<CcAssetManifest>;
  const anchors: FurnitureAnchor[] = ['floor', 'wall', 'ceiling', 'surface'];
  const footprint = Array.isArray(input.footprint) ? input.footprint.filter(isValidPolygon) : [];
  const routingFootprint = Array.isArray(input.routingFootprint)
    ? input.routingFootprint.filter(isValidPolygon) : [];
  return {
    schemaVersion: 1,
    ...(input.anchor && anchors.includes(input.anchor) ? { anchor: input.anchor } : {}),
    ...(Number.isFinite(input.placementFlagsHigh) ? { placementFlagsHigh: input.placementFlagsHigh } : {}),
    ...(Number.isFinite(input.placementFlagsLow) ? { placementFlagsLow: input.placementFlagsLow } : {}),
    ...(Number.isFinite(input.catalogRecordsParsed) ? { catalogRecordsParsed: input.catalogRecordsParsed } : {}),
    ...(Number.isFinite(input.slotDecoSize) ? { slotDecoSize: finiteCount(input.slotDecoSize) } : {}),
    catalogEntries: Array.isArray(input.catalogEntries) ? input.catalogEntries.slice(0, 128).filter(entry =>
      typeof entry?.instance === 'string' && typeof entry.group === 'string' &&
      Number.isFinite(entry.flagsHigh) && Number.isFinite(entry.flagsLow) &&
      typeof entry.slotTypeSet === 'string' && Number.isFinite(entry.slotDecoSize) &&
      (entry.swatchColors === undefined || (Array.isArray(entry.swatchColors) &&
        entry.swatchColors.length <= 128 && entry.swatchColors.every(Number.isFinite))) &&
      (entry.fallbackObjectKey === undefined || entry.fallbackObjectKey === null ||
        isValidResourceKey(entry.fallbackObjectKey))
    ) : [],
    footprint,
    routingFootprint,
    footprintTemplates: Array.isArray(input.footprintTemplates)
      ? input.footprintTemplates.filter(isValidResourceKey).slice(0, 128) : [],
    footprintResources: Array.isArray(input.footprintResources)
      ? input.footprintResources.filter(isValidFootprintResource).slice(0, 128) : [],
    objectDefinitions: Array.isArray(input.objectDefinitions)
      ? input.objectDefinitions.filter(isValidObjectDefinition).slice(0, 128) : [],
    slotResources: Array.isArray(input.slotResources)
      ? input.slotResources.filter(isValidSlotResource).slice(0, 128) : [],
    slotTypeSets: Array.isArray(input.slotTypeSets)
      ? input.slotTypeSets.filter(isValidSlotTypeSet).slice(0, 256) : [],
    slotTypes: Array.isArray(input.slotTypes)
      ? input.slotTypes.filter(isValidSlotType).slice(0, 512) : [],
    simDataResources: Array.isArray(input.simDataResources)
      ? input.simDataResources.filter(isValidSimDataResource).slice(0, 256) : [],
    slots: input.slots && typeof input.slots === 'object' ? {
      routing: finiteCount(input.slots.routing),
      containment: finiteCount(input.slots.containment),
      fx: finiteCount(input.slots.fx),
      target: finiteCount(input.slots.target),
      cone: finiteCount(input.slots.cone)
    } : undefined
  };
}

function isValidSlotTypeSet(value: unknown): value is CcSlotTypeSet {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CcSlotTypeSet>;
  return typeof item.instance === 'string' && typeof item.type === 'string' &&
    typeof item.group === 'string' && typeof item.name === 'string' &&
    Array.isArray(item.slotTypes) && item.slotTypes.length <= 256 &&
    item.slotTypes.every(name => typeof name === 'string' && name.length <= 256) &&
    typeof item.clientOnlyParenting === 'boolean' &&
    typeof item.forceFullFootprintChecks === 'boolean' &&
    (item.fields === undefined || (Array.isArray(item.fields) && item.fields.length <= 256 &&
      item.fields.every(field => !!field && typeof field.name === 'string' &&
        typeof field.value === 'string'))) &&
    (item.dataCompanions === undefined || (Array.isArray(item.dataCompanions) &&
      item.dataCompanions.length <= 16 && item.dataCompanions.every(data =>
        typeof data.instance === 'string' && typeof data.type === 'string' &&
        typeof data.group === 'string' && Number.isFinite(data.byteLength))));
}

function isValidSlotType(value: unknown): value is CcSlotType {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CcSlotType>;
  return typeof item.instance === 'string' && typeof item.type === 'string' &&
    typeof item.group === 'string' && typeof item.name === 'string' &&
    (item.fields === undefined || (Array.isArray(item.fields) && item.fields.length <= 256 &&
      item.fields.every(field => !!field && typeof field.name === 'string' &&
        typeof field.value === 'string')));
}

function isValidSimDataResource(value: unknown): value is CcSimDataResource {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CcSimDataResource>;
  return typeof item.instance === 'string' && typeof item.type === 'string' &&
    typeof item.group === 'string' && typeof item.byteLength === 'number' &&
    Number.isFinite(item.byteLength) && item.byteLength >= 0;
}

function isValidResourceKey(value: unknown): value is CcResourceKey {
  if (!value || typeof value !== 'object') return false;
  const key = value as Partial<CcResourceKey>;
  return typeof key.instance === 'string' && typeof key.type === 'string' && typeof key.group === 'string';
}

function isValidFootprintResource(value: unknown): value is CcFootprintResource {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CcFootprintResource>;
  return isValidResourceKey(item.resourceKey) &&
    Array.isArray(item.placement) && item.placement.every(isValidPolygon) &&
    Array.isArray(item.routing) && item.routing.every(isValidPolygon) &&
    (item.templateKey === undefined || item.templateKey === null || isValidResourceKey(item.templateKey));
}

function isValidSlotPart(value: unknown): value is CcSlotPart {
  if (!value || typeof value !== 'object') return false;
  const part = value as Partial<CcSlotPart>;
  return Number.isFinite(part.slotNameHash) && Number.isFinite(part.boneNameHash) &&
    Number.isFinite(part.slotSize) && typeof part.slotTypeSet === 'string' &&
    typeof part.slotDirectionLocked === 'boolean' && Number.isFinite(part.slotLegacyHash) &&
    Array.isArray(part.rotationRows) && part.rotationRows.length === 9 &&
    part.rotationRows.every(Number.isFinite) &&
    Array.isArray(part.position) && part.position.length === 3 && part.position.every(Number.isFinite);
}

function isValidConeSlot(value: unknown): value is CcConeSlot {
  if (!value || typeof value !== 'object') return false;
  const part = value as Partial<CcConeSlot>;
  return Number.isFinite(part.slotNameHash) && Number.isFinite(part.boneNameHash) &&
    Array.isArray(part.rotationRows) && part.rotationRows.length === 9 &&
    part.rotationRows.every(Number.isFinite) && !!part.cone &&
    Number.isFinite(part.cone.radius) && Number.isFinite(part.cone.angle);
}

function isValidSlotResource(value: unknown): value is CcSlotResource {
  if (!value || typeof value !== 'object') return false;
  const resource = value as Partial<CcSlotResource>;
  const data = resource.data as Partial<CcSlotResourceData> | undefined;
  return isValidResourceKey(resource.resourceKey) && !!data && Number.isFinite(data.version) &&
    [data.routes, data.containers, data.effects, data.inverseKinematicsTargets]
      .every(list => Array.isArray(list) && list.length <= 4096 && list.every(isValidSlotPart)) &&
    Array.isArray(data.cones) && data.cones.length <= 4096 && data.cones.every(isValidConeSlot);
}

function isValidObjectDefinition(value: unknown): value is CcObjectDefinition {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CcObjectDefinition>;
  if (typeof item.instance !== 'string' || typeof item.group !== 'string' ||
      !item.definition || typeof item.definition !== 'object') return false;
  const def = item.definition as Partial<CcObjectDefinition['definition']>;
  return [def.models, def.rigs, def.slots, def.footprints].every(list =>
    list === undefined || (Array.isArray(list) && list.every(isValidResourceKey))
  ) && (def.components === undefined ||
    (Array.isArray(def.components) && def.components.every(Number.isFinite)));
}

function finiteCount(value: unknown): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(4096, Number(value))) : 0;
}

function isValidPolygon(value: unknown): value is CcFootprintPolygon {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CcFootprintPolygon>;
  if (!Number.isFinite(item.flags) || !Array.isArray(item.points) || item.points.length < 3 ||
      item.points.length > 64 || !item.bounds || typeof item.bounds !== 'object') return false;
  if (!item.points.every(point => Array.isArray(point) && point.length === 2 &&
      Number.isFinite(point[0]) && Number.isFinite(point[1]))) return false;
  const bounds = item.bounds as Partial<CcFootprintBounds>;
  return [bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ, bounds.minY, bounds.maxY]
    .every(Number.isFinite);
}

export function getManifestAnchor(manifest?: CcAssetManifest): FurnitureAnchor {
  return manifest?.anchor ?? 'floor';
}

export function defaultAnchorHeight(anchor: FurnitureAnchor): number {
  switch (anchor) {
    case 'wall': return 1.35;
    case 'ceiling': return 2.65;
    case 'surface': return 0.85;
    default: return 0;
  }
}

function selectPlacementPolygon(polygons?: CcFootprintPolygon[]): CcFootprintPolygon | undefined {
  if (!polygons) return undefined;
  return polygons.find(poly => (poly.flags & 0x01) !== 0 && poly.points.length >= 3) ??
    polygons.find(poly => (poly.flags & 0x04) !== 0 && poly.points.length >= 3);
}

function sameResourceKey(left: CcResourceKey, right: CcResourceKey): boolean {
  return left.instance.toUpperCase() === right.instance.toUpperCase() &&
    left.type.toUpperCase() === right.type.toUpperCase() &&
    left.group.toUpperCase() === right.group.toUpperCase();
}

export function getPrimaryObjectDefinition(manifest?: CcAssetManifest): CcObjectDefinition | undefined {
  if (!manifest?.objectDefinitions?.length) return undefined;
  const primaryCatalogInstance = manifest.catalogEntries?.[0]?.instance;
  return (primaryCatalogInstance
    ? manifest.objectDefinitions.find(item => item.instance.toUpperCase() === primaryCatalogInstance.toUpperCase())
    : undefined) ?? manifest.objectDefinitions[0];
}

export function getManifestSlotDecoSize(manifest?: CcAssetManifest): number {
  const definition = getPrimaryObjectDefinition(manifest);
  const entry = manifest?.catalogEntries?.find(item =>
    definition && item.instance.toUpperCase() === definition.instance.toUpperCase()
  ) ?? manifest?.catalogEntries?.[0];
  return Math.max(0, Math.min(3, Math.trunc(entry?.slotDecoSize ?? manifest?.slotDecoSize ?? 0)));
}

export function getContainerSlots(manifest?: CcAssetManifest): ResolvedContainerSlot[] {
  const definition = getPrimaryObjectDefinition(manifest);
  if (!definition) return [];
  const result: ResolvedContainerSlot[] = [];
  for (const key of definition.definition.slots ?? []) {
    const resource = manifest?.slotResources?.find(item => sameResourceKey(item.resourceKey, key));
    if (!resource) continue;
    const resourceKeyId = [key.type, key.group, key.instance].map(value => value.toUpperCase()).join(':');
    resource.data.containers.forEach((slot, slotIndex) => {
      const resolvedSet = resolveSlotTypeSet(slot.slotTypeSet, manifest);
      if (!slot.position.every(Number.isFinite) || !slot.rotationRows.every(Number.isFinite)) return;
      result.push({
        resourceKey: key,
        resourceKeyId,
        slotIndex,
        slotNameHash: slot.slotNameHash,
        slotSize: slot.slotSize,
        slotTypeSet: slot.slotTypeSet,
        ...(resolvedSet ? { slotTypeSetName: resolvedSet.name } : {}),
        slotTypeNames: resolvedSet?.slotTypes ?? [],
        slotTypeSetResolved: !!resolvedSet,
        slotDirectionLocked: slot.slotDirectionLocked,
        clientOnlyParenting: resolvedSet?.clientOnlyParenting ?? false,
        forceFullFootprintChecks: resolvedSet?.forceFullFootprintChecks ?? false,
        position: [slot.position[0], slot.position[1], slot.position[2]],
        rotationRows: [...slot.rotationRows]
      });
    });
  }
  return result;
}

const GENERIC_DECOR_SLOT_TYPES = new Set([
  '_gameplaySlot_Deco_Small',
  '_gameplaySlot_Deco_Medium',
  '_gameplaySlot_Deco_Large'
]);

// Small built-in compatibility reference for common base-game slot sets.
// The complete tuning XML/SimData is intentionally not bundled: imported
// package resources take precedence, and unknown explicit sets are not guessed.
const BUILTIN_SLOT_TYPE_SETS: Record<string, { name: string; slotTypes: string[]; clientOnlyParenting?: boolean; forceFullFootprintChecks?: boolean }> = {
  'CDE60D543233D335': {
    name: 'slotSet_Deco',
    slotTypes: [...GENERIC_DECOR_SLOT_TYPES]
  },
  '6FFE3FB4DB6337E0': {
    name: 'objectSet_WallDeco',
    slotTypes: ['slot_WallDeco']
  },
  'B102F9605A81DFB7': {
    name: 'objectSet_SignDecal',
    slotTypes: ['slot_RestaurantSignDecal']
  },
  'CD9CD03A75399B6A': {
    name: 'slotSet_SignDeco',
    slotTypes: ['slot_RestaurantSignDecal']
  },
  '5D73AD0D899458C8': {
    name: 'objectSet_DecoHanging',
    slotTypes: ['slot_FenceRailSideDeco']
  },
  '650CF653F68F2856': {
    name: 'slotSet_Hang',
    slotTypes: ['slotType_Hang_lrg', 'slotType_Hang_med', 'slotType_Hang_sml']
  },
  '5A730CAFC2B27AF4': {
    name: 'objectSet_TableEndSnap',
    slotTypes: [
      'slot_TableEndSnap_H', 'slot_BookcaseFloorSnap_H', 'slot_DresserSnap2x1_H',
      'slot_DresserTallSnap_H', 'slot_ShelfFloorSnap_H', 'slot_TvStandSnap2x1_H',
      'slot_DeskSnap2x1_H', 'slot_TableCoffeeSnap_H'
    ],
    clientOnlyParenting: true,
    forceFullFootprintChecks: true
  },
  '951FCCE89B8976E4': {
    name: 'objectSet_BedSingle',
    slotTypes: [
      'slot_BedBunk_BedSingle_Parallel',
      'slot_BedBunk_BedSingle_PerpendicularE',
      'slot_BedBunk_BedSingle_PerpendicularW'
    ]
  },
  '00CA83C27D44F0E1': {
    name: 'objectSet_ShelfFloorSnap',
    slotTypes: [
      'slot_ShelfFloorSnap_H', 'slot_BookcaseFloorSnap_H', 'slot_DresserSnap2x1_H',
      'slot_DresserTallSnap_H', 'slot_TableEndSnap_H', 'slot_TvStandSnap2x1_H',
      'slot_DeskSnap2x1_H', 'slot_TableCoffeeSnap_H'
    ],
    clientOnlyParenting: true,
    forceFullFootprintChecks: true
  },
  'F9252DE16F50AC9E': {
    name: 'objectSet_TvStandSnap2x1',
    slotTypes: [
      'slot_TvStandSnap2x1_H', 'slot_BookcaseFloorSnap_H', 'slot_DresserSnap2x1_H',
      'slot_DresserTallSnap_H', 'slot_ShelfFloorSnap_H', 'slot_TableEndSnap_H',
      'slot_DeskSnap2x1_H', 'slot_TableCoffeeSnap_H'
    ],
    clientOnlyParenting: true,
    forceFullFootprintChecks: true
  }
};

export type SlotCompatibilityMode = 'explicit-type' | 'generic-deco-size';
export interface SlotCompatibility {
  compatible: boolean;
  mode?: SlotCompatibilityMode;
  reason: 'explicit-type-match' | 'generic-size-match' | 'type-set-unresolved' |
    'type-set-mismatch' | 'item-not-surface-decor' | 'slot-size-too-small' | 'slot-type-unresolved';
  matchedSlotTypes?: string[];
  itemSlotTypeSet?: string;
  parentSlotTypeSet?: string;
  forceFullFootprintChecks?: boolean;
  clientOnlyParenting?: boolean;
}

function normalizedInstance(value: string): string {
  return value.trim().replace(/^0x/i, '').toUpperCase().padStart(16, '0');
}

export function getObjectSlotTypeSetInstance(manifest?: CcAssetManifest): string | undefined {
  const definition = getPrimaryObjectDefinition(manifest);
  const entry = manifest?.catalogEntries?.find(item =>
    definition && item.instance.toUpperCase() === definition.instance.toUpperCase()
  ) ?? manifest?.catalogEntries?.[0];
  const instance = entry?.slotTypeSet;
  if (!instance || /^0+$/.test(instance)) return undefined;
  return normalizedInstance(instance);
}

export function resolveSlotTypeSet(
  instance: string | undefined,
  manifest?: CcAssetManifest
): Pick<CcSlotTypeSet, 'name' | 'slotTypes' | 'clientOnlyParenting' | 'forceFullFootprintChecks'> | undefined {
  if (!instance || /^0+$/.test(instance)) return undefined;
  const normalized = normalizedInstance(instance);
  const imported = manifest?.slotTypeSets?.find(item =>
    normalizedInstance(item.instance) === normalized &&
    item.xmlInstanceMatchesResource !== false
  );
  if (imported) return {
    name: imported.name,
    slotTypes: imported.slotTypes,
    clientOnlyParenting: imported.clientOnlyParenting,
    forceFullFootprintChecks: imported.forceFullFootprintChecks
  };
  const builtIn = BUILTIN_SLOT_TYPE_SETS[normalized];
  return builtIn ? {
    name: builtIn.name,
    slotTypes: builtIn.slotTypes,
    clientOnlyParenting: builtIn.clientOnlyParenting ?? false,
    forceFullFootprintChecks: builtIn.forceFullFootprintChecks ?? false
  } : undefined;
}

export function getSlotCompatibility(
  slot: ResolvedContainerSlot,
  itemManifest?: CcAssetManifest
): SlotCompatibility {
  const itemSize = getManifestSlotDecoSize(itemManifest);
  const itemInstance = getObjectSlotTypeSetInstance(itemManifest);
  if (itemSize <= 0 && !itemInstance) {
    return { compatible: false, reason: 'item-not-surface-decor' };
  }
  const parentInstance = normalizedInstance(slot.slotTypeSet);
  const itemSet = resolveSlotTypeSet(itemInstance, itemManifest);
  const parentSet = slot.slotTypeSetResolved
    ? {
      name: slot.slotTypeSetName ?? parentInstance,
      slotTypes: slot.slotTypeNames,
      clientOnlyParenting: slot.clientOnlyParenting,
      forceFullFootprintChecks: slot.forceFullFootprintChecks
    }
    : resolveSlotTypeSet(parentInstance, undefined);
  if (!parentSet) {
    return {
      compatible: false,
      reason: 'slot-type-unresolved',
      ...(itemInstance ? { itemSlotTypeSet: itemInstance } : {}),
      parentSlotTypeSet: parentInstance
    };
  }
  if (itemInstance && !itemSet) {
    return {
      compatible: false,
      reason: 'type-set-unresolved',
      itemSlotTypeSet: itemInstance,
      parentSlotTypeSet: parentInstance,
      clientOnlyParenting: parentSet.clientOnlyParenting,
      forceFullFootprintChecks: parentSet.forceFullFootprintChecks
    };
  }

  const parentTypes = new Set(parentSet.slotTypes);
  const explicitMatches = itemSet
    ? itemSet.slotTypes.filter(type => parentTypes.has(type))
    : [];
  if (explicitMatches.length > 0) {
    const generic = explicitMatches.some(type => GENERIC_DECOR_SLOT_TYPES.has(type));
    if (generic && (itemSize <= 0 || slot.slotSize <= 0 || slot.slotSize < itemSize)) {
      return {
        compatible: false,
        reason: 'slot-size-too-small',
        matchedSlotTypes: explicitMatches,
        itemSlotTypeSet: itemInstance,
        parentSlotTypeSet: parentInstance
      };
    }
    return {
      compatible: true,
      mode: 'explicit-type',
      reason: 'explicit-type-match',
      matchedSlotTypes: explicitMatches,
      ...(itemInstance ? { itemSlotTypeSet: itemInstance } : {}),
      parentSlotTypeSet: parentInstance,
      clientOnlyParenting: parentSet.clientOnlyParenting,
      forceFullFootprintChecks: parentSet.forceFullFootprintChecks
    };
  }

  // Items without their own SlotTypeSet can use only the generic decor surface
  // family, and still must fit the numeric slot size from RSLT.
  if (!itemInstance && parentSet.slotTypes.some(type => GENERIC_DECOR_SLOT_TYPES.has(type))) {
    if (slot.slotSize <= 0 || slot.slotSize < itemSize) {
      return { compatible: false, reason: 'slot-size-too-small', parentSlotTypeSet: parentInstance };
    }
    return {
      compatible: true,
      mode: 'generic-deco-size',
      reason: 'generic-size-match',
      parentSlotTypeSet: parentInstance,
      clientOnlyParenting: parentSet.clientOnlyParenting,
      forceFullFootprintChecks: parentSet.forceFullFootprintChecks
    };
  }

  return {
    compatible: false,
    reason: itemSet ? 'type-set-mismatch' : 'slot-type-unresolved',
    ...(itemInstance ? { itemSlotTypeSet: itemInstance } : {}),
    parentSlotTypeSet: parentInstance
  };
}

export function getPlacementFootprint(manifest?: CcAssetManifest): CcFootprintPolygon | undefined {
  const definitions = manifest?.objectDefinitions ?? [];
  const resources = manifest?.footprintResources ?? [];
  let hasObjectFootprintReference = false;
  for (const object of definitions) {
    for (const key of object.definition.footprints ?? []) {
      hasObjectFootprintReference = true;
      const seen = new Set<string>();
      let current: CcResourceKey | undefined = key;
      for (let depth = 0; current && depth < 8; depth += 1) {
        const signature = current.type + ':' + current.group + ':' + current.instance;
        if (seen.has(signature)) break;
        seen.add(signature);
        const resource = resources.find(item => sameResourceKey(item.resourceKey, current!));
        if (!resource) break;
        const polygon = selectPlacementPolygon(resource.placement);
        if (polygon) return polygon;
        current = resource.templateKey ?? undefined;
      }
    }
  }
  // Do not silently substitute a different object's footprint when the OBJD
  // points to a template in the base game that is not present in this package.
  return hasObjectFootprintReference ? undefined : selectPlacementPolygon(manifest?.footprint);
}
