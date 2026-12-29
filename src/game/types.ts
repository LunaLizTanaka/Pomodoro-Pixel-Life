export type NeedId = 'hunger' | 'energy' | 'hygiene' | 'fun' | 'social' | 'comfort';
export type SkillId = 'cooking' | 'creativity' | 'logic' | 'gardening' | 'charisma' | 'music' | 'programming';
export interface NeedState { hunger: number; energy: number; hygiene: number; fun: number; social: number; comfort: number; }
export interface SkillState { level: number; xp: number; }
export type SkillsState = Record<SkillId, SkillState>;
export interface CharacterRecord {
  id: string; name: string; createdAt: number; updatedAt: number;
  sourceVroid?: Blob; sourceVroidName?: string; vrmFile?: Blob; vrmFileName?: string;
  needs: NeedState; skills: SkillsState;
}
export interface ActivityProgress { id: string; remainingMinutes: number; totalMinutes: number; }
export type FurnitureInteractionId = 'bed' | 'desk' | 'kitchen' | 'sofa' | 'phone' | 'bathroom' | 'plant';
export type FurnitureAnchor = 'floor' | 'wall' | 'ceiling' | 'surface';
export interface FurniturePlacement {
  id: string; assetId: string; name: string; x: number; z: number; rotation: number;
  scale?: number; interaction?: FurnitureInteractionId; anchor?: FurnitureAnchor; y?: number;
  /** Local attachment to another placed furniture object's RSLT container slot. */
  parentFurnitureId?: string;
  parentSlotResourceKey?: string;
  parentSlotIndex?: number;
  slotRotationRows?: number[];
  parentSlotDirectionLocked?: boolean;
  parentSlotMatchMode?: 'explicit-type' | 'generic-deco-size';
  parentSlotTypeSet?: string;
  parentSlotClientOnlyParenting?: boolean;
  parentSlotForceFullFootprintChecks?: boolean;
  /** Full local/world orientation used after detaching a rotated surface item. */
  worldRotationQuaternion?: number[];
}
export interface WorldState {
  placedFurniture?: FurniturePlacement[];
  hiddenDefaultFurniture?: string[];
  id: 'main'; day: number; minuteOfDay: number; speed: 1 | 2 | 4; paused: boolean;
  activeCharacterId?: string; currentActivity?: ActivityProgress; updatedAt: number;
  /** Pause state to restore after a reload that happened while Build Mode was open. */
  buildModePreviousPaused?: boolean;
  /** Version marker for the persisted pause semantics. */
  pauseStateVersion?: 1;
}
export interface ActivityDefinition {
  id: string; label: string; duration: number; effects: Partial<NeedState>;
  skillRewards?: Partial<Record<SkillId, number>>; feedback: string;
}