import Dexie, { type EntityTable } from 'dexie';
import type { CharacterRecord, WorldState } from './types';

export interface CcLibraryAssetRecord {
  id: string;
  name: string;
  sourceFileName: string;
  sourcePackageName: string;
  createdAt: number;
  glb: Blob;
  glbSize: number;
}

class PPLDatabase extends Dexie {
  characters!: EntityTable<CharacterRecord, 'id'>;
  world!: EntityTable<WorldState, 'id'>;
  ccAssets!: EntityTable<CcLibraryAssetRecord, 'id'>;
  constructor() {
    super('PomodoroPixelLife');
    this.version(1).stores({
      characters: 'id,name,createdAt,updatedAt',
      world: 'id'
    });
    this.version(2).stores({
      characters: 'id,name,createdAt,updatedAt',
      world: 'id',
      ccAssets: 'id,name,createdAt,sourceFileName'
    });
  }
}
export const database = new PPLDatabase();
