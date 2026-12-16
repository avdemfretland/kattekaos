// Breidd-først-søk over spelstillingar. Reine funksjonar, utan DOM.
// Trekkdefinisjonen er den same som i motoren: éi brikke, éi retning, 1–n ruter.

import type { Level, Trekk } from '../engine/typar';
import { lagRom, Stillingslager } from './rom';

/** Standardgrense for kor mange stillingar løysaren søkjer gjennom. */
export const MAKS_STILLINGAR = 2_000_000;

export type Loysing =
  | { status: 'loyst'; minTrekk: number; trekk: Trekk[]; stillingarSokte: number }
  | { status: 'uloysbar'; stillingarSokte: number }
  | { status: 'for-stort'; stillingarSokte: number };

export interface LoysarVal {
  maksStillingar?: number;
}

/**
 * Løyser eit level med BFS. Gjev minste tal på trekk og éi løysing, eller
 * «uloysbar» / «for-stort» (om grensa for stillingar blir nådd).
 *
 * Levelet må vere gyldig (sjå validerLevel).
 */
export function loys(level: Level, val: LoysarVal = {}): Loysing {
  const maks = val.maksStillingar ?? MAKS_STILLINGAR;
  const rom = lagRom(level);
  if (rom.erMal(rom.start)) return { status: 'loyst', minTrekk: 0, trekk: [], stillingarSokte: 1 };

  const lager = new Stillingslager(rom.n, maks);
  let forelder = new Int32Array(1024);
  let trekkKode = new Int32Array(1024);
  lager.leggTil(rom.start, rom.nokkel(rom.start));
  forelder[0] = -1;

  let funne = -1;
  let forStort = false;

  for (let cur = 0; cur < lager.tal && funne < 0 && !forStort; cur++) {
    const s = lager.hent(cur);
    rom.naboar(s, (ny, kode) => {
      const k = rom.nokkel(ny);
      if (lager.indeks.has(k)) return false;
      const idx = lager.leggTil(ny, k);
      if (idx < 0) return (forStort = true);
      if (idx >= forelder.length) {
        const f = new Int32Array(forelder.length * 2);
        f.set(forelder);
        forelder = f;
        const t = new Int32Array(trekkKode.length * 2);
        t.set(trekkKode);
        trekkKode = t;
      }
      forelder[idx] = cur;
      trekkKode[idx] = kode;
      if (rom.erMal(ny)) {
        funne = idx;
        return true;
      }
      return false;
    });
  }

  if (funne >= 0) {
    const trekk: Trekk[] = [];
    for (let i = funne; forelder[i]! >= 0; i = forelder[i]!) trekk.push(rom.dekod(trekkKode[i]!));
    trekk.reverse();
    return { status: 'loyst', minTrekk: trekk.length, trekk, stillingarSokte: lager.tal };
  }
  if (forStort) return { status: 'for-stort', stillingarSokte: lager.tal };
  return { status: 'uloysbar', stillingarSokte: lager.tal };
}
