// Level-generator (utviklarverktøy). Lagar tilfeldige gyldige oppstillingar og
// finn stillingar i dei med ønskt minste tal på trekk.
//
// Metode: frå ei tilfeldig oppstilling blir heile det samanhengande tilstandsrommet
// utforska. Trekk kan alltid gjerast om, så rommet er ein urettar graf. Eit BFS
// baklengs frå alle målstillingane gjev avstanden til mål for kvar stilling, og vi
// vel ei startstilling med avstand innanfor intervallet. Det gjev mykje
// vanskelegare brett enn å sjå på den tilfeldige oppstillinga åleine.

import type { Brett, Brikke, Dor, DorSide, Level } from '../engine/typar';
import { validerLevel } from '../engine/validering';
import { lagRom, Stillingslager } from './rom';

export type Tilfeldig = () => number;

/** Seeda tilfeldig-generator (mulberry32), så same seed gjev same resultat. */
export function lagTilfeldig(seed: number): Tilfeldig {
  let t0 = seed >>> 0;
  return () => {
    t0 = (t0 + 0x6d2b79f5) | 0;
    let t = t0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const heiltal = (r: Tilfeldig, n: number) => Math.floor(r() * n);

export interface GeneratorVal {
  brett: Brett;
  /** Talet på tomme ruter: den viktigaste knappen for vanskegrad */
  tomme: number;
  min: number;
  max: number;
  /** Fast dør; elles blir ho vald tilfeldig */
  dor?: Dor;
  /** Talet på store 2×2-kattar */
  storeKattar?: number;
  /** Vel den vanskelegaste stillinga i intervallet i staden for ein tilfeldig avstand */
  hardast?: boolean;
  /** Største tilstandsrom som blir utforska per oppstilling */
  maksStillingar?: number;
}

export interface Kandidat {
  level: Level;
  minTrekk: number;
  /** Kor mange stillingar det samanhengande rommet har */
  romstorleik: number;
  /**
   * Kjenner att rommet kandidaten ligg i. To kandidatar frå same rom er same
   * puslespel med ulikt startpunkt, så generatoren tek berre éin per rom.
   */
  rom: string;
}

const KATTESTORLEIKAR: { b: number; h: number; vekt: number }[] = [
  { b: 1, h: 1, vekt: 2 },
  { b: 2, h: 1, vekt: 3 },
  { b: 1, h: 2, vekt: 3 },
];

function tilfeldigDor(r: Tilfeldig, brett: Brett): Dor {
  const sider: DorSide[] = ['top', 'bottom', 'left', 'right'];
  const side = sider[heiltal(r, 4)]!;
  const lengd = side === 'top' || side === 'bottom' ? brett.b : brett.h;
  return { side, forskyving: heiltal(r, lengd - 1) };
}

/** Lagar ei tilfeldig gyldig oppstilling med nøyaktig `tomme` tomme ruter, eller null. */
export function tilfeldigOppstilling(r: Tilfeldig, val: GeneratorVal): Level | null {
  const { b: B, h: H } = val.brett;
  const opptatt = new Uint8Array(B * H);
  const brikker: Brikke[] = [];
  let ledige = B * H;

  const passar = (x: number, y: number, b: number, h: number) => {
    if (x + b > B || y + h > H) return false;
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + b; xx++) if (opptatt[yy * B + xx]) return false;
    return true;
  };
  const set = (p: Omit<Brikke, 'id'>, id: string) => {
    for (let yy = p.y; yy < p.y + p.h; yy++) for (let xx = p.x; xx < p.x + p.b; xx++) opptatt[yy * B + xx] = 1;
    brikker.push({ id, ...p });
    ledige -= p.b * p.h;
  };
  const tilfeldigPlass = (b: number, h: number): { x: number; y: number } | null => {
    const plassar: { x: number; y: number }[] = [];
    for (let y = 0; y + h <= H; y++) for (let x = 0; x + b <= B; x++) if (passar(x, y, b, h)) plassar.push({ x, y });
    return plassar.length ? plassar[heiltal(r, plassar.length)]! : null;
  };

  const hundPlass = tilfeldigPlass(2, 2);
  if (!hundPlass) return null;
  set({ type: 'hund', b: 2, h: 2, ...hundPlass }, 'hund');

  let k = 0;
  for (let i = 0; i < (val.storeKattar ?? 0); i++) {
    const plass = tilfeldigPlass(2, 2);
    if (!plass || ledige - 4 < val.tomme) return null;
    set({ type: 'katt', b: 2, h: 2, ...plass }, `k${++k}`);
  }

  while (ledige > val.tomme) {
    const rom = ledige - val.tomme;
    const moglege = KATTESTORLEIKAR.filter((s) => s.b * s.h <= rom);
    // Vel storleik etter vekt, og prøv dei andre om den første ikkje får plass
    const rekkjefolgje: typeof moglege = [];
    const pott = [...moglege];
    while (pott.length) {
      let v = r() * pott.reduce((sum, s) => sum + s.vekt, 0);
      const i = pott.findIndex((s) => (v -= s.vekt) < 0);
      rekkjefolgje.push(...pott.splice(i < 0 ? pott.length - 1 : i, 1));
    }
    let plassert = false;
    for (const s of rekkjefolgje) {
      const plass = tilfeldigPlass(s.b, s.h);
      if (plass) {
        set({ type: 'katt', b: s.b, h: s.h, ...plass }, `k${++k}`);
        plassert = true;
        break;
      }
    }
    if (!plassert) return null;
  }

  const level: Level = {
    id: 'kandidat',
    namn: '',
    brett: { ...val.brett },
    dor: val.dor ?? tilfeldigDor(r, val.brett),
    brikker,
  };
  return validerLevel(level).length === 0 ? level : null;
}

/** Gjev brikkene ID-ar i lesefølgje (hund, k1, k2, …), så levelfilene blir ryddige. */
function ryddIdar(brikker: Brikke[]): Brikke[] {
  const hund = brikker.find((p) => p.type === 'hund')!;
  const kattar = brikker
    .filter((p) => p !== hund)
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((p, i) => ({ ...p, id: `k${i + 1}` }));
  return [{ ...hund, id: 'hund' }, ...kattar];
}

/**
 * Utforskar det samanhengande rommet rundt oppstillinga og vel ei startstilling
 * med avstand til mål i [min, max]. Gjev null om ingen passar.
 */
export function finnKandidat(oppstilling: Level, val: GeneratorVal, r: Tilfeldig): Kandidat | null {
  const rom = lagRom(oppstilling);
  const lager = new Stillingslager(rom.n, val.maksStillingar ?? 400_000);
  lager.leggTil(rom.start, rom.nokkel(rom.start));

  // 1. Finn alle stillingar i rommet
  for (let cur = 0; cur < lager.tal; cur++) {
    const forStort = rom.naboar(lager.hent(cur), (ny) => {
      const k = rom.nokkel(ny);
      return !lager.indeks.has(k) && lager.leggTil(ny, k) < 0;
    });
    if (forStort) return null;
  }

  // 2. BFS baklengs frå alle målstillingane
  const avstand = new Int32Array(lager.tal).fill(-1);
  const ko = new Int32Array(lager.tal);
  let hovud = 0;
  let hale = 0;
  for (let i = 0; i < lager.tal; i++) {
    if (rom.erMal(lager.hent(i))) {
      avstand[i] = 0;
      ko[hale++] = i;
    }
  }
  if (hale === 0) return null;
  while (hovud < hale) {
    const i = ko[hovud++]!;
    rom.naboar(lager.hent(i), (ny) => {
      const j = lager.indeks.get(rom.nokkel(ny))!;
      if (avstand[j]! < 0) {
        avstand[j] = avstand[i]! + 1;
        ko[hale++] = j;
      }
    });
  }

  // 3. Vel ein avstand i intervallet og ei stilling med den avstanden
  const finst = new Set<number>();
  for (const d of avstand) if (d >= val.min && d <= val.max) finst.add(d);
  if (finst.size === 0) return null;
  const avstandar = [...finst].sort((a, b) => a - b);
  const mal = val.hardast ? avstandar[avstandar.length - 1]! : avstandar[heiltal(r, avstandar.length)]!;
  const val_: number[] = [];
  avstand.forEach((d, i) => d === mal && val_.push(i));
  const vald = val_[heiltal(r, val_.length)]!;

  let minsteNokkel = '';
  for (const k of lager.indeks.keys()) if (minsteNokkel === '' || k < minsteNokkel) minsteNokkel = k;
  const { brett, dor } = oppstilling;

  return {
    level: { ...oppstilling, brikker: ryddIdar(rom.tilBrikker(lager.hent(vald))), minTrekk: mal },
    minTrekk: mal,
    romstorleik: lager.tal,
    rom: `${brett.b}x${brett.h}|${dor.side}${dor.forskyving}|${minsteNokkel}`,
  };
}

/**
 * Lagar opptil `antal` ulike kandidatar. Stoppar etter `forsok` oppstillingar.
 * `framdrift` blir kalla etter kvart forsøk.
 */
export function generer(
  val: GeneratorVal,
  r: Tilfeldig,
  antal: number,
  forsok: number,
  framdrift?: (forsok: number, funne: number) => void,
): Kandidat[] {
  const ut: Kandidat[] = [];
  const sett = new Set<string>(); // rom som alt har gjeve ein kandidat
  for (let i = 1; i <= forsok && ut.length < antal; i++) {
    const oppstilling = tilfeldigOppstilling(r, val);
    const k = oppstilling && finnKandidat(oppstilling, val, r);
    if (k && !sett.has(k.rom)) {
      sett.add(k.rom);
      ut.push(k);
    }
    framdrift?.(i, ut.length);
  }
  return ut.sort((a, b) => a.minTrekk - b.minTrekk);
}

/** Teiknar eit level som tekst: H = hund, bokstavar = kattar, opninga i veggen = døra. */
export function teiknTekst(level: Level): string {
  const { b: B, h: H } = level.brett;
  const rutenett = Array.from({ length: H }, () => Array<string>(B).fill('·'));
  let bokstav = 0;
  for (const p of level.brikker) {
    const c = p.type === 'hund' ? 'H' : String.fromCharCode(97 + (bokstav++ % 26));
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.b; x++) rutenett[y]![x] = c;
  }
  const { side, forskyving } = level.dor;
  const hund = level.brikker.find((p) => p.type === 'hund')!;
  const breidd = side === 'top' || side === 'bottom' ? hund.b : hund.h;
  const iDor = (i: number) => i >= forskyving && i < forskyving + breidd;
  const vegg = (s: DorSide) =>
    '+' + Array.from({ length: B }, (_, x) => (side === s && iDor(x) ? '  ' : '--')).join('') + '-+';
  const linjer = [vegg('top')];
  for (let y = 0; y < H; y++) {
    const v = side === 'left' && iDor(y) ? ' ' : '|';
    const h = side === 'right' && iDor(y) ? ' ' : '|';
    linjer.push(v + ' ' + rutenett[y]!.join(' ') + ' ' + h);
  }
  linjer.push(vegg('bottom'));
  return linjer.join('\n');
}
