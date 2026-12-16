import { erLoyst } from './siger';
import { utforTrekk } from './trekk';
import type { Level, Stilling, Trekk } from './typar';

/** Tilstanden i eit pågåande spel. Uhellometeret kjem i steg 4. */
export interface Spel {
  level: Level;
  stilling: Stilling;
  trekk: number;
  loyst: boolean;
}

export function startSpel(level: Level): Spel {
  const stilling = level.brikker.map((p) => ({ ...p }));
  return { level, stilling, trekk: 0, loyst: erLoyst(level, stilling) };
}

/** Gjer eitt trekk. Kastar feil om trekket er ulovleg eller brettet alt er løyst. */
export function gjerTrekk(spel: Spel, trekk: Trekk): Spel {
  if (spel.loyst) throw new Error('Brettet er alt løyst');
  const stilling = utforTrekk(spel.level.brett, spel.stilling, trekk);
  return { ...spel, stilling, trekk: spel.trekk + 1, loyst: erLoyst(spel.level, stilling) };
}

/** «Start på nytt»: tilbake til startstillinga, trekkteljaren på null. */
export function startPaNytt(spel: Spel): Spel {
  return startSpel(spel.level);
}
