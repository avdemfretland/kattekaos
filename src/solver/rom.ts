// Tilstandsrommet for eit level: kompakt koding av stillingar, kanonisk nøkkel
// og generering av nabostillingar. Brukt av både løysaren og generatoren.

import { finnHund } from '../engine/siger';
import { RETNINGAR, RETNINGSVEKTOR, type Brikke, type Level, type Trekk } from '../engine/typar';

export interface Rom {
  /** Talet på brikker. Ei stilling er ein Uint8Array med lengd n: posisjon y*B+x per brikke. */
  n: number;
  /** Brikkene i den rekkjefølgja stillingane brukar: hunden først, så gruppert etter type og storleik. */
  brikker: readonly Brikke[];
  start: Uint8Array;
  /** Kanonisk nøkkel: brikker i same gruppe er utbytelege, så posisjonane deira blir sorterte. */
  nokkel(s: Uint8Array): string;
  erMal(s: Uint8Array): boolean;
  /**
   * Kallar `cb` for kvar nabostilling (eitt lovleg trekk unna). `ny` blir gjenbrukt
   * mellom kalla og må kopierast om han skal takast vare på. Returnerer `cb` true,
   * stoppar genereringa, og naboar() returnerer true.
   */
  naboar(s: Uint8Array, cb: (ny: Uint8Array, kode: number) => boolean | void): boolean;
  /** Gjer ein trekkode frå naboar() om til eit Trekk. */
  dekod(kode: number): Trekk;
  /** Gjer ei stilling om til brikker med posisjonar. */
  tilBrikker(s: Uint8Array): Brikke[];
}

const gruppenamn = (p: Pick<Brikke, 'type' | 'b' | 'h'>) => `${p.type}:${p.b}x${p.h}`;

/** Kvar hunden må stå for at brettet er løyst. */
export function malposisjon(level: Level): { x: number; y: number } {
  const { brett, dor } = level;
  const hund = finnHund(level.brikker);
  switch (dor.side) {
    case 'top':
      return { x: dor.forskyving, y: 0 };
    case 'bottom':
      return { x: dor.forskyving, y: brett.h - hund.h };
    case 'left':
      return { x: 0, y: dor.forskyving };
    case 'right':
      return { x: brett.b - hund.b, y: dor.forskyving };
  }
}

/** Levelet må vere gyldig (sjå validerLevel). */
export function lagRom(level: Level): Rom {
  const B = level.brett.b;
  const H = level.brett.h;
  const hund = finnHund(level.brikker);
  const andre = level.brikker.filter((p) => p !== hund);
  andre.sort((a, b) => (gruppenamn(a) < gruppenamn(b) ? -1 : gruppenamn(a) > gruppenamn(b) ? 1 : 0));
  const brikker = [hund, ...andre];
  const n = brikker.length;
  const pb = Int8Array.from(brikker, (p) => p.b);
  const ph = Int8Array.from(brikker, (p) => p.h);

  // Grupper som [start, slutt) i brikkelista; hunden er alltid aleine
  const grupper: [number, number][] = [[0, 1]];
  for (let i = 1; i < n; i++) {
    const sist = grupper[grupper.length - 1]!;
    if (i > 1 && gruppenamn(brikker[i]!) === gruppenamn(brikker[i - 1]!)) sist[1] = i + 1;
    else grupper.push([i, i + 1]);
  }
  const fleirGrupper = grupper.filter(([a, b]) => b - a > 1);

  const mal = malposisjon(level);
  const malPos = mal.y * B + mal.x;

  const tmp = new Array<number>(n);
  const nett = new Int16Array(B * H);
  const ny = new Uint8Array(n);

  return {
    n,
    brikker,
    start: Uint8Array.from(brikker, (p) => p.y * B + p.x),

    nokkel(s) {
      for (let i = 0; i < n; i++) tmp[i] = s[i]!;
      for (const [a, b] of fleirGrupper) {
        // Innsetjingssortering: gruppene er små
        for (let i = a + 1; i < b; i++) {
          const v = tmp[i]!;
          let j = i - 1;
          while (j >= a && tmp[j]! > v) {
            tmp[j + 1] = tmp[j]!;
            j--;
          }
          tmp[j + 1] = v;
        }
      }
      return String.fromCharCode(...tmp);
    },

    erMal(s) {
      return s[0] === malPos;
    },

    naboar(s, cb) {
      nett.fill(0);
      for (let i = 0; i < n; i++) {
        const pos = s[i]!;
        const x0 = pos % B;
        const y0 = (pos - x0) / B;
        for (let y = y0; y < y0 + ph[i]!; y++) for (let x = x0; x < x0 + pb[i]!; x++) nett[y * B + x] = i + 1;
      }
      for (let i = 0; i < n; i++) {
        const pos = s[i]!;
        const x0 = pos % B;
        const y0 = (pos - x0) / B;
        const w = pb[i]!;
        const h = ph[i]!;
        for (let r = 0; r < 4; r++) {
          const { dx, dy } = RETNINGSVEKTOR[RETNINGAR[r]!];
          for (let steg = 1; ; steg++) {
            // Sjekk den nye raden/kolonna brikka går inn i
            let fritt = true;
            if (dx !== 0) {
              const x = dx > 0 ? x0 + w - 1 + steg : x0 - steg;
              if (x < 0 || x >= B) break;
              for (let y = y0; y < y0 + h && fritt; y++) {
                const v = nett[y * B + x]!;
                fritt = v === 0 || v === i + 1;
              }
            } else {
              const y = dy > 0 ? y0 + h - 1 + steg : y0 - steg;
              if (y < 0 || y >= H) break;
              for (let x = x0; x < x0 + w && fritt; x++) {
                const v = nett[y * B + x]!;
                fritt = v === 0 || v === i + 1;
              }
            }
            if (!fritt) break;
            ny.set(s);
            ny[i] = (y0 + dy * steg) * B + (x0 + dx * steg);
            if (cb(ny, (i << 8) | (r << 4) | steg)) return true;
          }
        }
      }
      return false;
    },

    dekod(kode) {
      return { brikkeId: brikker[kode >> 8]!.id, retning: RETNINGAR[(kode >> 4) & 0xf]!, steg: kode & 0xf };
    },

    tilBrikker(s) {
      return brikker.map((p, i) => ({ ...p, x: s[i]! % B, y: Math.floor(s[i]! / B) }));
    },
  };
}

/** Ei veksande samling av stillingar lagra flatt, med indeks per kanonisk nøkkel. */
export class Stillingslager {
  data: Uint8Array;
  tal = 0;
  readonly indeks = new Map<string, number>();

  constructor(
    readonly n: number,
    private readonly maks: number,
  ) {
    this.data = new Uint8Array(Math.min(maks, 1024) * n);
  }

  /** Legg til ei stilling. Gjev indeksen, eller -1 om grensa er nådd. */
  leggTil(s: Uint8Array, nokkel: string): number {
    if (this.tal >= this.maks) return -1;
    if (this.tal * this.n >= this.data.length) {
      const ny = new Uint8Array(Math.min(this.maks, this.tal * 2) * this.n);
      ny.set(this.data);
      this.data = ny;
    }
    this.data.set(s, this.tal * this.n);
    this.indeks.set(nokkel, this.tal);
    return this.tal++;
  }

  /** Ein kopi av stilling nr. i. */
  hent(i: number): Uint8Array {
    return this.data.slice(i * this.n, (i + 1) * this.n);
  }
}
