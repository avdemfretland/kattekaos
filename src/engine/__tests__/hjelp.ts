import type { Level } from '../typar';

/** Dømelevelet frå spesifikasjonen (del 6). */
export function dommeLevel(): Level {
  return {
    id: 'l-017',
    namn: 'Kattunge-kaos',
    brett: { b: 4, h: 5 },
    dor: { side: 'bottom', forskyving: 1 },
    brikker: [
      { id: 'hund', type: 'hund', b: 2, h: 2, x: 1, y: 0 },
      { id: 'k1', type: 'katt', b: 1, h: 2, x: 0, y: 0 },
      { id: 'k2', type: 'katt', b: 1, h: 1, x: 1, y: 2 },
    ],
    minTrekk: 2,
    uhellometerKapasitet: null,
  };
}
