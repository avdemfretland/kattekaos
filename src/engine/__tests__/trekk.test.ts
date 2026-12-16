import { describe, expect, it } from 'vitest';
import {
  alleTrekk,
  erGyldigTrekk,
  lagRutenett,
  maksSteg,
  naboarIRetning,
  rekkjevidd,
  trekkFraForskyving,
  utforTrekk,
} from '../trekk';
import type { Brett, Brikke } from '../typar';
import { dommeLevel } from './hjelp';

const { brett, brikker } = dommeLevel();

describe('lagRutenett', () => {
  it('merkjer ruter med brikkeindeks + 1 og tomme ruter med 0', () => {
    const nett = lagRutenett(brett, brikker);
    // rad 0: k1 hund hund tom
    expect(Array.from(nett.slice(0, 4))).toEqual([2, 1, 1, 0]);
    // rad 2: tom k2 tom tom
    expect(Array.from(nett.slice(8, 12))).toEqual([0, 3, 0, 0]);
    expect(nett.filter((v) => v !== 0).length).toBe(4 + 2 + 1);
  });
});

describe('maksSteg', () => {
  it('stoppar mot andre brikker', () => {
    expect(maksSteg(brett, brikker, 'hund', 'ned')).toBe(0);
    expect(maksSteg(brett, brikker, 'hund', 'venstre')).toBe(0);
  });
  it('stoppar mot kanten', () => {
    expect(maksSteg(brett, brikker, 'hund', 'hogre')).toBe(1);
    expect(maksSteg(brett, brikker, 'hund', 'opp')).toBe(0);
    expect(maksSteg(brett, brikker, 'k1', 'ned')).toBe(3);
    expect(maksSteg(brett, brikker, 'k2', 'hogre')).toBe(2);
    expect(maksSteg(brett, brikker, 'k2', 'ned')).toBe(2);
  });
  it('lèt hunden aldri gå ut av brettet, heller ikkje gjennom døra', () => {
    const s = utforTrekk(brett, utforTrekk(brett, brikker, { brikkeId: 'k2', retning: 'venstre', steg: 1 }), {
      brikkeId: 'hund',
      retning: 'ned',
      steg: 3,
    });
    expect(maksSteg(brett, s, 'hund', 'ned')).toBe(0);
  });
  it('kastar feil for ukjend brikke', () => {
    expect(() => maksSteg(brett, brikker, 'finst-ikkje', 'opp')).toThrow();
  });
  it('handterer lange brikker (1×3 og 3×1)', () => {
    const b: Brett = { b: 5, h: 5 };
    const s: Brikke[] = [
      { id: 'lang', type: 'katt', b: 3, h: 1, x: 0, y: 0 },
      { id: 'hoy', type: 'katt', b: 1, h: 3, x: 4, y: 2 },
      { id: 'blokk', type: 'katt', b: 1, h: 1, x: 2, y: 3 },
    ];
    expect(maksSteg(b, s, 'lang', 'hogre')).toBe(2);
    expect(maksSteg(b, s, 'lang', 'ned')).toBe(2); // blokk i (2,3)
    expect(maksSteg(b, s, 'hoy', 'opp')).toBe(2);
    expect(maksSteg(b, s, 'hoy', 'venstre')).toBe(1); // blokk i (2,3)
  });
  it('tolar 8×8-brett', () => {
    const b: Brett = { b: 8, h: 8 };
    const s: Brikke[] = [{ id: 'hund', type: 'hund', b: 2, h: 2, x: 0, y: 0 }];
    expect(maksSteg(b, s, 'hund', 'hogre')).toBe(6);
    expect(maksSteg(b, s, 'hund', 'ned')).toBe(6);
  });
});

describe('rekkjevidd', () => {
  it('gjev min/max-forskyving langs aksen', () => {
    expect(rekkjevidd(brett, brikker, 'k2', 'x')).toEqual({ min: -1, max: 2 });
    expect(rekkjevidd(brett, brikker, 'k2', 'y')).toEqual({ min: 0, max: 2 });
    expect(rekkjevidd(brett, brikker, 'hund', 'y')).toEqual({ min: 0, max: 0 });
  });
});

describe('trekkFraForskyving', () => {
  it('gjer forskyving om til trekk', () => {
    expect(trekkFraForskyving('k2', 'x', 2)).toEqual({ brikkeId: 'k2', retning: 'hogre', steg: 2 });
    expect(trekkFraForskyving('k2', 'x', -1)).toEqual({ brikkeId: 'k2', retning: 'venstre', steg: 1 });
    expect(trekkFraForskyving('k2', 'y', 3)).toEqual({ brikkeId: 'k2', retning: 'ned', steg: 3 });
    expect(trekkFraForskyving('k2', 'y', -2)).toEqual({ brikkeId: 'k2', retning: 'opp', steg: 2 });
  });
  it('forskyving 0 er ikkje eit trekk', () => {
    expect(trekkFraForskyving('k2', 'x', 0)).toBeNull();
  });
});

describe('utforTrekk', () => {
  it('flyttar berre den eine brikka og endrar ikkje originalen', () => {
    const ny = utforTrekk(brett, brikker, { brikkeId: 'k2', retning: 'hogre', steg: 2 });
    expect(ny.find((p) => p.id === 'k2')).toMatchObject({ x: 3, y: 2 });
    expect(brikker.find((p) => p.id === 'k2')).toMatchObject({ x: 1, y: 2 });
    expect(ny.find((p) => p.id === 'hund')).toBe(brikker.find((p) => p.id === 'hund'));
  });
  it('kastar feil for ulovlege trekk', () => {
    expect(() => utforTrekk(brett, brikker, { brikkeId: 'k2', retning: 'hogre', steg: 3 })).toThrow();
    expect(() => utforTrekk(brett, brikker, { brikkeId: 'k2', retning: 'hogre', steg: 0 })).toThrow();
    expect(() => utforTrekk(brett, brikker, { brikkeId: 'hund', retning: 'ned', steg: 1 })).toThrow();
    expect(() => utforTrekk(brett, brikker, { brikkeId: 'x', retning: 'ned', steg: 1 })).toThrow();
    expect(erGyldigTrekk(brett, brikker, { brikkeId: 'k2', retning: 'hogre', steg: 1.5 })).toBe(false);
  });
});

describe('alleTrekk', () => {
  it('listar alle lovlege trekk, og berre dei', () => {
    const trekk = alleTrekk(brett, brikker);
    // hund: høgre 1. k1: ned 1–3. k2: venstre 1, høgre 1–2, ned 1–2.
    expect(trekk).toHaveLength(1 + 3 + 1 + 2 + 2);
    for (const t of trekk) expect(erGyldigTrekk(brett, brikker, t)).toBe(true);
  });
});

describe('naboarIRetning', () => {
  it('finn brikka som blir støytt borti', () => {
    expect(naboarIRetning(brett, brikker, 'hund', 'ned')).toEqual(['k2']);
    expect(naboarIRetning(brett, brikker, 'hund', 'venstre')).toEqual(['k1']);
    expect(naboarIRetning(brett, brikker, 'hund', 'hogre')).toEqual([]); // ledig rute
    expect(naboarIRetning(brett, brikker, 'hund', 'opp')).toEqual([]); // kanten
  });
  it('reknar frå staden brikka har glidd til', () => {
    // k1 glir 3 ned og står då mot botnkanten; k2 glir 2 høgre og står mot kanten
    expect(naboarIRetning(brett, brikker, 'k1', 'ned', 3)).toEqual([]);
    expect(naboarIRetning(brett, brikker, 'k2', 'opp', 0)).toEqual(['hund']);
    expect(naboarIRetning(brett, brikker, 'k2', 'venstre', 0)).toEqual([]);
  });
  it('gjev kvar brikke berre éin gong', () => {
    const s: Brikke[] = [
      { id: 'a', type: 'katt', b: 2, h: 1, x: 0, y: 0 },
      { id: 'b', type: 'katt', b: 2, h: 1, x: 0, y: 1 },
    ];
    expect(naboarIRetning({ b: 2, h: 2 }, s, 'a', 'ned')).toEqual(['b']);
  });
});
