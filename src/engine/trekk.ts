import {
  RETNINGAR,
  RETNINGSVEKTOR,
  type Brett,
  type Brikke,
  type Retning,
  type Stilling,
  type Trekk,
} from './typar';

/**
 * Lagar eit rutenett der kvar rute held indeksen til brikka som står der + 1,
 * eller 0 om ruta er tom. Rekna med at stillinga er gyldig (sjå validering).
 */
export function lagRutenett(brett: Brett, stilling: Stilling): Int16Array {
  const nett = new Int16Array(brett.b * brett.h);
  stilling.forEach((p, i) => {
    for (let y = p.y; y < p.y + p.h; y++) {
      for (let x = p.x; x < p.x + p.b; x++) {
        nett[y * brett.b + x] = i + 1;
      }
    }
  });
  return nett;
}

function finnIndeks(stilling: Stilling, brikkeId: string): number {
  const i = stilling.findIndex((p) => p.id === brikkeId);
  if (i < 0) throw new Error(`Fann inga brikke med id «${brikkeId}»`);
  return i;
}

function ledig(brett: Brett, nett: Int16Array, eigen: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= brett.b || y >= brett.h) return false;
  const v = nett[y * brett.b + x]!;
  return v === 0 || v === eigen;
}

/** Kor mange ruter brikka kan gli i retninga før ho støyter i kant eller anna brikke. */
export function maksSteg(
  brett: Brett,
  stilling: Stilling,
  brikkeId: string,
  retning: Retning,
  nett: Int16Array = lagRutenett(brett, stilling),
): number {
  const i = finnIndeks(stilling, brikkeId);
  const p = stilling[i]!;
  const eigen = i + 1;
  const { dx, dy } = RETNINGSVEKTOR[retning];
  let steg = 0;
  for (;;) {
    const n = steg + 1;
    let fritt = true;
    if (dx !== 0) {
      // Kolonna brikka går inn i
      const x = dx > 0 ? p.x + p.b - 1 + n : p.x - n;
      for (let y = p.y; y < p.y + p.h && fritt; y++) fritt = ledig(brett, nett, eigen, x, y);
    } else {
      const y = dy > 0 ? p.y + p.h - 1 + n : p.y - n;
      for (let x = p.x; x < p.x + p.b && fritt; x++) fritt = ledig(brett, nett, eigen, x, y);
    }
    if (!fritt) return steg;
    steg = n;
  }
}

export type Akse = 'x' | 'y';

/**
 * Kor langt brikka kan dragast langs ein akse, som forskyving frå noverande posisjon.
 * `min` er ≤ 0 (venstre/opp), `max` er ≥ 0 (høgre/ned). Nyttig for dra-og-slepp.
 */
export function rekkjevidd(
  brett: Brett,
  stilling: Stilling,
  brikkeId: string,
  akse: Akse,
): { min: number; max: number } {
  const nett = lagRutenett(brett, stilling);
  const [neg, pos]: [Retning, Retning] = akse === 'x' ? ['venstre', 'hogre'] : ['opp', 'ned'];
  return {
    min: 0 - maksSteg(brett, stilling, brikkeId, neg, nett) || 0, // unngå -0
    max: maksSteg(brett, stilling, brikkeId, pos, nett),
  };
}

/**
 * Gjer ei forskyving langs ein akse om til eit trekk. Forskyving 0 gjev `null`:
 * ei brikke som endar der ho starta, tel ikkje som trekk.
 */
export function trekkFraForskyving(brikkeId: string, akse: Akse, delta: number): Trekk | null {
  if (!Number.isInteger(delta)) throw new Error('Forskyvinga må vere eit heiltal');
  if (delta === 0) return null;
  const retning: Retning =
    akse === 'x' ? (delta > 0 ? 'hogre' : 'venstre') : delta > 0 ? 'ned' : 'opp';
  return { brikkeId, retning, steg: Math.abs(delta) };
}

export function erGyldigTrekk(brett: Brett, stilling: Stilling, trekk: Trekk): boolean {
  if (!Number.isInteger(trekk.steg) || trekk.steg < 1) return false;
  if (!stilling.some((p) => p.id === trekk.brikkeId)) return false;
  return trekk.steg <= maksSteg(brett, stilling, trekk.brikkeId, trekk.retning);
}

/** Utfører eit trekk og returnerer ei ny stilling. Kastar feil om trekket ikkje er lov. */
export function utforTrekk(brett: Brett, stilling: Stilling, trekk: Trekk): Brikke[] {
  if (!erGyldigTrekk(brett, stilling, trekk)) {
    throw new Error(
      `Ugyldig trekk: «${trekk.brikkeId}» ${trekk.steg} steg ${trekk.retning}`,
    );
  }
  const { dx, dy } = RETNINGSVEKTOR[trekk.retning];
  return stilling.map((p) =>
    p.id === trekk.brikkeId ? { ...p, x: p.x + dx * trekk.steg, y: p.y + dy * trekk.steg } : p,
  );
}

/** Alle lovlege trekk i stillinga: kvar brikke, kvar retning, 1–n ruter. */
export function alleTrekk(brett: Brett, stilling: Stilling): Trekk[] {
  const nett = lagRutenett(brett, stilling);
  const ut: Trekk[] = [];
  for (const p of stilling) {
    for (const retning of RETNINGAR) {
      const maks = maksSteg(brett, stilling, p.id, retning, nett);
      for (let steg = 1; steg <= maks; steg++) ut.push({ brikkeId: p.id, retning, steg });
    }
  }
  return ut;
}

/**
 * Brikkene som står rett framfor ei brikke i ei retning, etter at ho har glidd
 * `steg` ruter. Brukt til å finne kva katt som blir støytt borti (og fresar).
 * Gjev tom liste når brikka står mot kanten.
 */
export function naboarIRetning(
  brett: Brett,
  stilling: Stilling,
  brikkeId: string,
  retning: Retning,
  steg = 0,
): string[] {
  const nett = lagRutenett(brett, stilling);
  const i = finnIndeks(stilling, brikkeId);
  const p = stilling[i]!;
  const { dx, dy } = RETNINGSVEKTOR[retning];
  const x0 = p.x + dx * steg;
  const y0 = p.y + dy * steg;
  const funne = new Set<number>();
  const sjekk = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= brett.b || y >= brett.h) return;
    const v = nett[y * brett.b + x]!;
    if (v !== 0 && v !== i + 1) funne.add(v - 1);
  };
  if (dx !== 0) {
    const x = dx > 0 ? x0 + p.b : x0 - 1;
    for (let y = y0; y < y0 + p.h; y++) sjekk(x, y);
  } else {
    const y = dy > 0 ? y0 + p.h : y0 - 1;
    for (let x = x0; x < x0 + p.b; x++) sjekk(x, y);
  }
  return [...funne].map((j) => stilling[j]!.id);
}
