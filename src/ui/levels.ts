import type { LevelPakke } from '../engine/typar';

const filer = import.meta.glob<LevelPakke>('../../levels/*.json', { eager: true, import: 'default' });

/** Alle level-pakkar, sorterte etter filnamn. */
export const pakkar: LevelPakke[] = Object.keys(filer)
  .sort()
  .map((k) => filer[k]!);
