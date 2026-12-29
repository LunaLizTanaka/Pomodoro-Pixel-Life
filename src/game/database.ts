import Dexie, { type EntityTable } from 'dexie';
import type { CharacterRecord, WorldState } from './types';

class PPLDatabase extends Dexie {
  characters!: EntityTable<CharacterRecord, 'id'>;
  world!: EntityTable<WorldState, 'id'>;
  constructor() {
    super('PomodoroPixelLife');
    this.version(1).stores({
      characters: 'id,name,createdAt,updatedAt',
      world: 'id'
    });
  }
}
export const database = new PPLDatabase();