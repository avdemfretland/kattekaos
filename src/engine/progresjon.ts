// Opplåsing av pakkar. Talet som skal justerast etter testing, ligg her.

import type { LevelPakke } from './typar';

/** Neste pakke blir opna når så mange level i førre pakke er løyste. */
export const OPPLASING_KRAV = 7;

export interface PakkeStatus {
  pakke: LevelPakke;
  open: boolean;
  loyste: number;
  stjerner: number;
  maksStjerner: number;
  /** Kor mange fleire level i førre pakke som må løysast for å opne denne (0 når open) */
  manglar: number;
}

type Framgang = Readonly<Record<string, { loyst: boolean; stjerner: number } | undefined>>;

export function pakkestatus(pakkar: readonly LevelPakke[], framgang: Framgang): PakkeStatus[] {
  const ut: PakkeStatus[] = [];
  pakkar.forEach((pakke, i) => {
    const loyste = pakke.level.filter((l) => framgang[l.id]?.loyst).length;
    const stjerner = pakke.level.reduce((s, l) => s + (framgang[l.id]?.stjerner ?? 0), 0);
    let manglar = 0;
    if (i > 0) {
      const forrige = ut[i - 1]!;
      // Ei lita pakke kan ikkje krevje meir enn ho har
      const krav = Math.min(OPPLASING_KRAV, forrige.pakke.level.length);
      manglar = forrige.open ? Math.max(0, krav - forrige.loyste) : krav;
      if (!forrige.open) manglar = Math.max(manglar, 1);
    }
    ut.push({ pakke, open: manglar === 0, loyste, stjerner, maksStjerner: pakke.level.length * 3, manglar });
  });
  return ut;
}
