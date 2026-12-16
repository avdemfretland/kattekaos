import { describe, expect, it } from 'vitest';
import { erLoyst } from '../../engine/siger';
import { gjerTrekk, startSpel } from '../../engine/spel';
import { alleTrekk, utforTrekk } from '../../engine/trekk';
import type { Brikke, Dor, Level, Stilling } from '../../engine/typar';
import { validerLevel } from '../../engine/validering';
import { dommeLevel } from '../../engine/__tests__/hjelp';
import { loys } from '../loysar';

const katt = (id: string, b: number, h: number, x: number, y: number): Brikke => ({ id, type: 'katt', b, h, x, y });
const hund = (x: number, y: number): Brikke => ({ id: 'hund', type: 'hund', b: 2, h: 2, x, y });
const lag = (b: number, h: number, dor: Dor, brikker: Brikke[]): Level => ({
  id: 't', namn: 't', brett: { b, h }, dor, brikker,
});

/** Spelar løysinga i motoren og sjekkar at ho er lovleg og endar i siger. */
function spelGjennom(level: Level, trekk: Parameters<typeof gjerTrekk>[1][]): void {
  // Stor kapasitet, så Uhellometeret ikkje stoppar lange løysingar
  let spel = startSpel({ ...level, uhellometerKapasitet: 10_000 });
  for (const t of trekk) spel = gjerTrekk(spel, t);
  expect(spel.status).toBe('loyst');
  expect(spel.trekk).toBe(trekk.length);
}

/** Naiv BFS rett på motoren, utan kanonisk nøkkel. Fasit for samanlikning. */
function naivMinTrekk(level: Level): number | null {
  const nokkel = (s: Stilling) => s.map((p) => `${p.x},${p.y}`).join(';');
  let lag: Stilling[] = [level.brikker];
  const sett = new Set([nokkel(level.brikker)]);
  for (let d = 0; lag.length; d++) {
    const neste: Stilling[] = [];
    for (const s of lag) {
      if (erLoyst(level, s)) return d;
      for (const t of alleTrekk(level.brett, s)) {
        const ny = utforTrekk(level.brett, s, t);
        const k = nokkel(ny);
        if (!sett.has(k)) {
          sett.add(k);
          neste.push(ny);
        }
      }
    }
    lag = neste;
  }
  return null;
}

/** Enkel seeda tilfeldig-generator (mulberry32), så testane er like kvar gong. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lagar eit tilfeldig gyldig brett: kvar katt blir sett på ein ledig plass (eller droppa). */
function tilfeldigLevel(r: () => number, b: number, h: number, kattar: number): Level {
  const sider = ['top', 'bottom', 'left', 'right'] as const;
  const side = sider[Math.floor(r() * 4)]!;
  const lengd = side === 'top' || side === 'bottom' ? b : h;
  const dor: Dor = { side, forskyving: Math.floor(r() * (lengd - 1)) };
  const brikker: Brikke[] = [hund(Math.floor(r() * (b - 1)), Math.floor(r() * (h - 1)))];
  const storleikar = [[1, 1], [2, 1], [1, 2], [1, 1]] as const;
  for (let i = 0; i < kattar; i++) {
    const [kb, kh] = storleikar[Math.floor(r() * storleikar.length)]!;
    for (let forsok = 0; forsok < 20; forsok++) {
      const k = katt(`k${i}`, kb, kh, Math.floor(r() * (b - kb + 1)), Math.floor(r() * (h - kh + 1)));
      if (validerLevel(lag(b, h, dor, [...brikker, k])).length === 0) {
        brikker.push(k);
        break;
      }
    }
  }
  return lag(b, h, dor, brikker);
}

describe('loys', () => {
  it('løyser dømelevelet på 2 trekk', () => {
    const r = loys(dommeLevel());
    expect(r.status).toBe('loyst');
    if (r.status !== 'loyst') return;
    expect(r.minTrekk).toBe(2);
    spelGjennom(dommeLevel(), r.trekk);
  });

  it('gjev 0 trekk når brettet alt er løyst', () => {
    const r = loys(lag(4, 4, { side: 'top', forskyving: 1 }, [hund(1, 0)]));
    expect(r).toMatchObject({ status: 'loyst', minTrekk: 0, trekk: [] });
  });

  it('finn uløysbare brett', () => {
    // Hunden er stengd inne av ein katt som fyller heile nedste rad
    const l = lag(2, 3, { side: 'bottom', forskyving: 0 }, [hund(0, 0), katt('k', 2, 1, 0, 2)]);
    expect(loys(l).status).toBe('uloysbar');
  });

  it('fungerer med dør på alle fire sider', () => {
    const k = [katt('a', 1, 1, 0, 0), katt('b', 2, 1, 2, 3), katt('c', 1, 2, 3, 0)];
    for (const side of ['top', 'bottom', 'left', 'right'] as const) {
      const l = lag(4, 4, { side, forskyving: 2 }, [hund(1, 1), ...k]);
      const r = loys(l);
      expect(r.status).toBe('loyst');
      if (r.status === 'loyst') {
        spelGjennom(l, r.trekk);
        expect(r.minTrekk).toBe(naivMinTrekk(l));
      }
    }
  });

  it('svarar «for-stort» når grensa for stillingar blir nådd', () => {
    const r = loys(klassisk(), { maksStillingar: 1000 });
    expect(r).toEqual({ status: 'for-stort', stillingarSokte: 1000 });
  });

  it('løyser den klassiske 4×5-oppstillinga på 90 trekk', () => {
    const r = loys(klassisk());
    expect(r.status).toBe('loyst');
    if (r.status !== 'loyst') return;
    expect(r.minTrekk).toBe(90);
    spelGjennom(klassisk(), r.trekk);
  });

  it('gjev same svar som naiv BFS på tilfeldige brett', () => {
    const r = rng(42);
    let loyste = 0;
    let uloysbare = 0;
    for (let i = 0; i < 120; i++) {
      const [b, h] = ([[4, 4], [4, 5]] as const)[i % 2]!;
      const l = tilfeldigLevel(r, b, h, 6 + (i % 3));
      const svar = loys(l);
      // Naiv BFS er mykje tregare; hopp over dei største romma
      if (svar.stillingarSokte > 3000) continue;
      const fasit = naivMinTrekk(l);
      if (fasit === null) {
        expect(svar.status).toBe('uloysbar');
        uloysbare++;
      } else {
        expect(svar).toMatchObject({ status: 'loyst', minTrekk: fasit });
        if (svar.status === 'loyst') spelGjennom(l, svar.trekk);
        loyste++;
      }
    }
    // sjekkar at testen faktisk dekkjer begge utfalla
    expect(loyste).toBeGreaterThan(10);
    expect(uloysbare).toBeGreaterThan(3);
  });
});

/** Den klassiske oppstillinga: hund øvst i midten, fire ståande, éin liggjande, fire små. */
function klassisk(): Level {
  return lag(4, 5, { side: 'bottom', forskyving: 1 }, [
    katt('a', 1, 2, 0, 0), hund(1, 0), katt('b', 1, 2, 3, 0),
    katt('c', 1, 2, 0, 2), katt('d', 2, 1, 1, 2), katt('e', 1, 2, 3, 2),
    katt('f', 1, 1, 1, 3), katt('g', 1, 1, 2, 3), katt('h', 1, 1, 0, 4), katt('i', 1, 1, 3, 4),
  ]);
}
