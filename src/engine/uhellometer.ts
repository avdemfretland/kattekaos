// Uhellometeret: fyller seg med éi eining per trekk og gjev stjerner.
// Alle tal som skal justerast etter testing, ligg samla her.

import type { Level } from './typar';

/** Kapasitet = max(KAPASITET_FAKTOR × minTrekk, minTrekk + KAPASITET_TILLEGG) */
export const KAPASITET_FAKTOR = 2;
export const KAPASITET_TILLEGG = 6;
/** ★★ når trekk ≤ ceil(TO_STJERNER_FAKTOR × minTrekk) */
export const TO_STJERNER_FAKTOR = 1.5;
/** Kapasitet for brett utan kjend minTrekk (til dømes uprøvde brett i editoren). */
export const KAPASITET_UTAN_MINTREKK = 60;

export type Stjerner = 0 | 1 | 2 | 3;

/** Kor mange trekk målaren toler før hunden får eit uhell. */
export function kapasitet(level: Pick<Level, 'minTrekk' | 'uhellometerKapasitet'>): number {
  if (level.uhellometerKapasitet != null) return level.uhellometerKapasitet;
  const min = level.minTrekk;
  if (min == null) return KAPASITET_UTAN_MINTREKK;
  return Math.max(KAPASITET_FAKTOR * min, min + KAPASITET_TILLEGG);
}

/** Grensene for ★★★ og ★★ i trekk, eller null når minTrekk ikkje er kjend. */
export function stjernegrenser(minTrekk: number | null | undefined): { tre: number; to: number } | null {
  if (minTrekk == null) return null;
  return { tre: minTrekk, to: Math.ceil(TO_STJERNER_FAKTOR * minTrekk) };
}

/** Stjerner for eit løyst brett. Utan kjend minTrekk blir det alltid ★. */
export function stjerner(trekk: number, level: Pick<Level, 'minTrekk' | 'uhellometerKapasitet'>): Stjerner {
  if (trekk > kapasitet(level)) return 0;
  const g = stjernegrenser(level.minTrekk);
  if (g && trekk <= g.tre) return 3;
  if (g && trekk <= g.to) return 2;
  return 1;
}

export type Malarfarge = 'gron' | 'gul' | 'raud';

/**
 * Fargen på målaren følgjer stjernene spelaren står til å få no: grøn = ★★★,
 * gul = ★★, raud = ★. Utan minTrekk går ein etter fyllingsgrad.
 */
export function malarfarge(trekk: number, level: Pick<Level, 'minTrekk' | 'uhellometerKapasitet'>): Malarfarge {
  const g = stjernegrenser(level.minTrekk);
  if (g) return trekk <= g.tre ? 'gron' : trekk <= g.to ? 'gul' : 'raud';
  const del = trekk / kapasitet(level);
  return del < 1 / 3 ? 'gron' : del < 2 / 3 ? 'gul' : 'raud';
}

/** Kor urolig hunden er, 0–3, etter kor full målaren er. Brukt av animasjonane. */
export function uroniva(trekk: number, level: Pick<Level, 'minTrekk' | 'uhellometerKapasitet'>): 0 | 1 | 2 | 3 {
  const del = trekk / kapasitet(level);
  return del < 0.4 ? 0 : del < 0.7 ? 1 : del < 0.9 ? 2 : 3;
}
