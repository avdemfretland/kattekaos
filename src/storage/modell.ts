// Datamodellen for profilar (spesifikasjonen, del 9). Reine typar og konstantar.

import type { Level } from '../engine/typar';
import type { Stjerner } from '../engine/uhellometer';

export const SCHEMA_VERSJON = 1;

/** Fast utval av avatarar: dyrefigurar. Bileta ligg i src/assets/avatar-*.svg; emojien er reserve. */
export const AVATARAR = {
  rev: { namn: 'Rev', teikn: '🦊' },
  ugle: { namn: 'Ugle', teikn: '🦉' },
  ekorn: { namn: 'Ekorn', teikn: '🐿️' },
  bjorn: { namn: 'Bjørn', teikn: '🐻' },
  hare: { namn: 'Hare', teikn: '🐰' },
  frosk: { namn: 'Frosk', teikn: '🐸' },
  pingvin: { namn: 'Pingvin', teikn: '🐧' },
  skjelpadde: { namn: 'Skjelpadde', teikn: '🐢' },
} as const;
export type AvatarId = keyof typeof AVATARAR;
export const AVATAR_IDAR = Object.keys(AVATARAR) as AvatarId[];

export const ANIMASJONSFARTAR = ['sakte', 'normal', 'rask'] as const;
export type Animasjonsfart = (typeof ANIMASJONSFARTAR)[number];

export const MAKS_NAMNELENGD = 30;

export interface LevelFramgang {
  loyst: boolean;
  besteTrekk: number;
  stjerner: Stjerner;
  /** ÅÅÅÅ-MM-DD for første løysing med beste resultat */
  dato: string;
}

export interface GjeldandeSpel {
  levelId: string;
  brikker: { id: string; x: number; y: number }[];
  trekk: number;
}

/** Kva løysaren sa sist brettet blei sjekka. */
export type Sjekkstatus = 'usjekka' | 'loyst' | 'uloysbar' | 'for-stort';

/** Eit brett laga i editoren. Uløysbare brett kan lagrast som utkast, men ikkje spelast. */
export interface MittBrett extends Level {
  sjekk: Sjekkstatus;
  /** ISO-tidspunkt for siste lagring */
  endra: string;
}

export function kanSpelast(b: MittBrett): boolean {
  return b.sjekk === 'loyst' || b.sjekk === 'for-stort';
}

export interface Profil {
  schemaVersion: number;
  id: string;
  namn: string;
  avatar: AvatarId;
  /** ISO-tidspunkt */
  oppretta: string;
  framgang: Record<string, LevelFramgang>;
  gjeldandeSpel: GjeldandeSpel | null;
  /** Eigne brett frå editoren */
  mineBrett: MittBrett[];
  statistikk: { uhell: number; loysteLevel: number };
  innstillingar: { lyd: boolean; animasjonsfart: Animasjonsfart };
}
