// Rein logikk for dra-og-slepp, utan DOM, så ho kan testast.

import type { Akse } from '../engine/trekk';

/** Kor mange skjermpikslar fingeren må flytte seg før aksen blir låst. */
export const AKSELAAS_PX = 10;

/**
 * Vel akse når rørsla er stor nok. `null` så lenge fingeren ikkje har flytta
 * seg langt nok. Ved like store utslag vinn x.
 */
export function velAkse(dxPx: number, dyPx: number, terskel = AKSELAAS_PX): Akse | null {
  if (Math.hypot(dxPx, dyPx) < terskel) return null;
  return Math.abs(dxPx) >= Math.abs(dyPx) ? 'x' : 'y';
}

/** Avgrensar forskyvinga (i ruteeiningar) til det brikka har plass til. */
export function klem(forskyving: number, rekkjevidd: { min: number; max: number }): number {
  return Math.min(rekkjevidd.max, Math.max(rekkjevidd.min, forskyving));
}

/** Smett til næraste heile rute når spelaren slepper. */
export function smett(forskyving: number, rekkjevidd: { min: number; max: number }): number {
  return klem(Math.round(forskyving), rekkjevidd) || 0; // unngå -0
}
