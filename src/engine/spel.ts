import { erLoyst } from './siger';
import { utforTrekk } from './trekk';
import type { Level, Stilling, Trekk } from './typar';
import { kapasitet, stjerner, type Stjerner } from './uhellometer';

export type Spelstatus = 'spelar' | 'loyst' | 'uhell';

/** Tilstanden i eit pågåande spel. */
export interface Spel {
  level: Level;
  stilling: Stilling;
  /** Trekkteljaren; Uhellometeret viser det same talet mot `kapasitet`. */
  trekk: number;
  kapasitet: number;
  status: Spelstatus;
  /** Stjerner når brettet er løyst, elles 0. */
  stjerner: Stjerner;
}

function medStatus(level: Level, stilling: Stilling, trekk: number, kap: number): Spel {
  // Eit trekk som løyser brettet, vinn over uhellet, sjølv om det fyller målaren.
  const status: Spelstatus = erLoyst(level, stilling) ? 'loyst' : trekk >= kap ? 'uhell' : 'spelar';
  return {
    level,
    stilling,
    trekk,
    kapasitet: kap,
    status,
    stjerner: status === 'loyst' ? stjerner(trekk, level) : 0,
  };
}

export function startSpel(level: Level): Spel {
  return medStatus(level, level.brikker.map((p) => ({ ...p })), 0, kapasitet(level));
}

/**
 * Held fram eit lagra spel. Brikkene i `stilling` er dei same som i levelet,
 * men med nye posisjonar.
 */
export function haldFram(level: Level, stilling: Stilling, trekk: number): Spel {
  return medStatus(level, stilling, trekk, kapasitet(level));
}

/** Gjer eitt trekk. Kastar feil om trekket er ulovleg eller spelet er over. */
export function gjerTrekk(spel: Spel, trekk: Trekk): Spel {
  if (spel.status !== 'spelar') throw new Error(`Spelet er over (${spel.status})`);
  const stilling = utforTrekk(spel.level.brett, spel.stilling, trekk);
  return medStatus(spel.level, stilling, spel.trekk + 1, spel.kapasitet);
}

/** «Start på nytt»: tilbake til startstillinga, trekkteljar og Uhellometer på null. */
export function startPaNytt(spel: Spel): Spel {
  return startSpel(spel.level);
}
