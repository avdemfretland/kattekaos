// Reine funksjonar for level-editoren: lage, endre, eksportere og importere eigne brett.
// Kvar endring gjev eit nytt objekt og nullstiller sjekken, sidan løysinga kan ha endra seg.

import { opningsbreidd, sidelengd } from '../engine/siger';
import { MAKS_BRETTSIDE, type Brikke, type Dor, type DorSide, type Level } from '../engine/typar';
import { validerLevel } from '../engine/validering';
import type { MittBrett, Sjekkstatus } from '../storage/modell';

/** Minste brettside i editoren: hunden er 2×2 og treng plass til å flytte seg. */
export const MIN_BRETTSIDE = 3;
export const MAKS_BRETTNAMN = 30;

export interface Brikkemal {
  type: 'hund' | 'katt';
  b: number;
  h: number;
}

/** Paletten: hunden og kattane i dei storleikane spelet har figurar til. */
export const BRIKKEMALAR: readonly Brikkemal[] = [
  { type: 'hund', b: 2, h: 2 },
  { type: 'katt', b: 1, h: 1 },
  { type: 'katt', b: 2, h: 1 },
  { type: 'katt', b: 1, h: 2 },
  { type: 'katt', b: 2, h: 2 },
];

const STANDARDHUND = { b: 2, h: 2 };

export function nyttBrettId(): string {
  const tilfeldig = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(16).slice(2);
  return 'm-' + tilfeldig.replace(/-/g, '').slice(0, 8);
}

/** Eit nytt, tomt brett med hunden nedst på midten og døra øvst. */
export function nyttUtkast(id = nyttBrettId(), b = 4, h = 5, no = new Date()): MittBrett {
  const x = Math.floor((b - 2) / 2);
  return {
    id,
    namn: 'Mitt brett',
    brett: { b, h },
    dor: { side: 'top', forskyving: x },
    brikker: [{ id: 'hund', type: 'hund', b: 2, h: 2, x, y: h - 2 }],
    minTrekk: null,
    sjekk: 'usjekka',
    endra: no.toISOString(),
  };
}

function hundIBrett(l: Level): Pick<Brikke, 'b' | 'h'> {
  return l.brikker.find((p) => p.type === 'hund') ?? STANDARDHUND;
}

/** Ny versjon av brettet der løysinga må sjekkast på nytt. */
function endra(l: MittBrett, endring: Partial<MittBrett>): MittBrett {
  return { ...l, ...endring, minTrekk: null, sjekk: 'usjekka' };
}

/** Er rektangelet innanfor brettet og fritt for andre brikker (bortsett frå `unntak`)? */
export function ledig(l: Level, x: number, y: number, b: number, h: number, unntak?: string): boolean {
  if (x < 0 || y < 0 || x + b > l.brett.b || y + h > l.brett.h) return false;
  return l.brikker.every(
    (p) => p.id === unntak || x >= p.x + p.b || p.x >= x + b || y >= p.y + p.h || p.y >= y + h,
  );
}

export function harHund(l: Level): boolean {
  return l.brikker.some((p) => p.type === 'hund');
}

/** Legg til ei brikke frå paletten. Gjev null om plassen er oppteken eller det alt finst ein hund. */
export function leggTil(l: MittBrett, mal: Brikkemal, x: number, y: number): MittBrett | null {
  if (mal.type === 'hund' && harHund(l)) return null;
  if (!ledig(l, x, y, mal.b, mal.h)) return null;
  let id = 'hund';
  if (mal.type !== 'hund') {
    const brukte = new Set(l.brikker.map((p) => p.id));
    let n = 1;
    while (brukte.has(`k${n}`)) n++;
    id = `k${n}`;
  }
  const brikker = [...l.brikker, { id, type: mal.type, b: mal.b, h: mal.h, x, y }];
  // Ein ny hund kan ha ein annan storleik enn den døra var tilpassa
  const ny = endra(l, { brikker });
  return mal.type === 'hund' ? { ...ny, dor: klemDor(ny, ny.dor) } : ny;
}

/** Flyttar ei brikke. Gjev null om den nye plassen ikkje er ledig. */
export function flytt(l: MittBrett, id: string, x: number, y: number): MittBrett | null {
  const p = l.brikker.find((q) => q.id === id);
  if (!p) return null;
  if (p.x === x && p.y === y) return l;
  if (!ledig(l, x, y, p.b, p.h, id)) return null;
  return endra(l, { brikker: l.brikker.map((q) => (q.id === id ? { ...q, x, y } : q)) });
}

export function fjern(l: MittBrett, id: string): MittBrett {
  if (!l.brikker.some((p) => p.id === id)) return l;
  return endra(l, { brikker: l.brikker.filter((p) => p.id !== id) });
}

/** Største forskyving døra kan ha på ei side. */
export function maksForskyving(l: Level, side: DorSide): number {
  const dor = { side, forskyving: 0 };
  return Math.max(0, sidelengd(l.brett, dor) - opningsbreidd(dor, hundIBrett(l)));
}

function klemDor(l: Level, dor: Dor): Dor {
  return { side: dor.side, forskyving: Math.min(Math.max(0, dor.forskyving), maksForskyving(l, dor.side)) };
}

export function settDor(l: MittBrett, side: DorSide, forskyving: number): MittBrett {
  const dor = klemDor(l, { side, forskyving });
  if (dor.side === l.dor.side && dor.forskyving === l.dor.forskyving) return l;
  return endra(l, { dor });
}

/**
 * Endrar storleiken på brettet. Brikker som ikkje lenger får plass, blir fjerna,
 * og døra blir flytta innanfor kanten.
 */
export function endraStorleik(l: MittBrett, b: number, h: number): MittBrett {
  const nb = Math.min(Math.max(b, MIN_BRETTSIDE), MAKS_BRETTSIDE);
  const nh = Math.min(Math.max(h, MIN_BRETTSIDE), MAKS_BRETTSIDE);
  if (nb === l.brett.b && nh === l.brett.h) return l;
  const brikker = l.brikker.filter((p) => p.x + p.b <= nb && p.y + p.h <= nh);
  const ny = endra(l, { brett: { b: nb, h: nh }, brikker });
  return { ...ny, dor: klemDor(ny, ny.dor) };
}

export function settNamn(l: MittBrett, namn: string): MittBrett {
  const rein = namn.replace(/\s+/g, ' ').trim().slice(0, MAKS_BRETTNAMN) || 'Mitt brett';
  return rein === l.namn ? l : { ...l, namn: rein };
}

/** Lagrar svaret frå løysaren i brettet. */
export function medSjekk(l: MittBrett, sjekk: Exclude<Sjekkstatus, 'usjekka'>, minTrekk: number | null): MittBrett {
  return { ...l, sjekk, minTrekk: sjekk === 'loyst' ? minTrekk : null };
}

/** Feil som gjer at brettet ikkje kan sjekkast eller spelast (tom liste = i orden). */
export function feilIBrett(l: Level): string[] {
  if (!harHund(l)) return ['Brettet treng ein hund.'];
  return validerLevel(l);
}

// --- Eksport og import ------------------------------------------------------

const BRETTFORMAT = 'skyvepuslespel-brett';

export class BrettFeil extends Error {}

export function eksporterBrett(l: MittBrett, no = new Date()): string {
  const { id, namn, brett, dor, brikker, minTrekk } = l;
  return JSON.stringify(
    { format: BRETTFORMAT, eksportert: no.toISOString(), brett: { id, namn, brett, dor, brikker, minTrekk } },
    null,
    2,
  );
}

const erObjekt = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Gjer om eit lagra eller importert brett til eit gyldig MittBrett, eller gjev null.
 * Berre kjende felt blir tekne med. Brettet må sjekkast på nytt om sjekken manglar.
 */
export function reinskBrett(v: unknown, id?: string, no = new Date()): MittBrett | null {
  if (!erObjekt(v) || !erObjekt(v.brett) || !erObjekt(v.dor) || !Array.isArray(v.brikker)) return null;
  const brikker: Brikke[] = [];
  for (const p of v.brikker) {
    if (!erObjekt(p)) return null;
    const { id: pid, type, b, h, x, y } = p;
    if (typeof pid !== 'string' || (type !== 'hund' && type !== 'katt')) return null;
    brikker.push({ id: pid, type, b: b as number, h: h as number, x: x as number, y: y as number });
  }
  const sjekk = ['loyst', 'uloysbar', 'for-stort', 'usjekka'].includes(v.sjekk as string)
    ? (v.sjekk as Sjekkstatus)
    : 'usjekka';
  const brett: MittBrett = {
    id: id ?? (typeof v.id === 'string' ? v.id : nyttBrettId()),
    namn: typeof v.namn === 'string' && v.namn.trim() ? v.namn.trim().slice(0, MAKS_BRETTNAMN) : 'Mitt brett',
    brett: { b: v.brett.b as number, h: v.brett.h as number },
    dor: { side: v.dor.side as DorSide, forskyving: v.dor.forskyving as number },
    brikker,
    minTrekk: sjekk === 'loyst' && Number.isInteger(v.minTrekk) ? (v.minTrekk as number) : null,
    sjekk: sjekk === 'loyst' && !Number.isInteger(v.minTrekk) ? 'usjekka' : sjekk,
    endra: typeof v.endra === 'string' ? v.endra : no.toISOString(),
  };
  return validerLevel(brett).length === 0 ? brett : null;
}

/** Les ei eksportert brettfil. Brettet får ny id og må sjekkast på nytt. */
export function importerBrett(tekst: string, id = nyttBrettId(), no = new Date()): MittBrett {
  let data: unknown;
  try {
    data = JSON.parse(tekst);
  } catch {
    throw new BrettFeil('Fila er ikkje gyldig JSON');
  }
  if (!erObjekt(data) || data.format !== BRETTFORMAT) {
    throw new BrettFeil('Fila er ikkje eit eksportert brett frå dette spelet');
  }
  const brett = reinskBrett({ ...(data.brett as object), sjekk: 'usjekka' }, id, no);
  if (!brett) throw new BrettFeil('Brettet i fila er ikkje gyldig');
  return { ...brett, endra: no.toISOString() };
}

export function brettfilnamn(l: MittBrett): string {
  const namn = l.namn
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `brett-${namn || 'utan-namn'}.json`;
}
