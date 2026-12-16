import { describe, expect, it } from 'vitest';
import { validerLevel } from '../../engine/validering';
import { finnKandidat, generer, lagTilfeldig, teiknTekst, tilfeldigOppstilling, type GeneratorVal } from '../generator';
import { loys } from '../loysar';

const val: GeneratorVal = { brett: { b: 4, h: 4 }, tomme: 3, min: 3, max: 8 };

describe('tilfeldigOppstilling', () => {
  it('lagar gyldige brett med nøyaktig så mange tomme ruter som bede om', () => {
    const r = lagTilfeldig(7);
    let laga = 0;
    for (let i = 0; i < 100; i++) {
      for (const v of [val, { ...val, brett: { b: 5, h: 5 }, tomme: 2, storeKattar: 1 }]) {
        const l = tilfeldigOppstilling(r, v);
        if (!l) continue;
        laga++;
        expect(validerLevel(l)).toEqual([]);
        const fylt = l.brikker.reduce((s, p) => s + p.b * p.h, 0);
        expect(v.brett.b * v.brett.h - fylt).toBe(v.tomme);
        expect(l.brikker.filter((p) => p.type === 'hund')).toHaveLength(1);
        expect(l.brikker.filter((p) => p.b === 2 && p.h === 2 && p.type === 'katt')).toHaveLength(v.storeKattar ?? 0);
      }
    }
    expect(laga).toBeGreaterThan(150);
  });
  it('gjev same resultat med same seed', () => {
    expect(tilfeldigOppstilling(lagTilfeldig(3), val)).toEqual(tilfeldigOppstilling(lagTilfeldig(3), val));
  });
});

describe('finnKandidat', () => {
  it('vel ei stilling der minTrekk stemmer med løysaren og ligg i intervallet', () => {
    const r = lagTilfeldig(11);
    let funne = 0;
    for (let i = 0; i < 60 && funne < 15; i++) {
      const o = tilfeldigOppstilling(r, val);
      const k = o && finnKandidat(o, val, r);
      if (!k) continue;
      funne++;
      expect(validerLevel(k.level)).toEqual([]);
      expect(k.minTrekk).toBeGreaterThanOrEqual(3);
      expect(k.minTrekk).toBeLessThanOrEqual(8);
      expect(k.level.minTrekk).toBe(k.minTrekk);
      expect(loys(k.level)).toMatchObject({ status: 'loyst', minTrekk: k.minTrekk });
      expect(k.level.brikker.map((p) => p.id)).toEqual(['hund', ...k.level.brikker.slice(1).map((_, j) => `k${j + 1}`)]);
    }
    expect(funne).toBeGreaterThan(5);
  });
  it('med «hardast» blir det den lengste avstanden i rommet', () => {
    const r = lagTilfeldig(5);
    const o = tilfeldigOppstilling(r, { ...val, tomme: 2 })!;
    const alle = finnKandidat(o, { ...val, tomme: 2, min: 0, max: 999, hardast: true }, r);
    if (!alle) return; // rommet hadde inga målstilling
    const k = finnKandidat(o, { ...val, tomme: 2, min: 0, max: 999 }, lagTilfeldig(9))!;
    expect(k.minTrekk).toBeLessThanOrEqual(alle.minTrekk);
    expect(k.rom).toBe(alle.rom);
  });
});

describe('generer', () => {
  it('lagar ulike kandidatar, éin per rom, sorterte etter vanskegrad', () => {
    const k = generer(val, lagTilfeldig(1), 8, 500);
    expect(k.length).toBe(8);
    expect(new Set(k.map((x) => x.rom)).size).toBe(8);
    expect(k.map((x) => x.minTrekk)).toEqual([...k.map((x) => x.minTrekk)].sort((a, b) => a - b));
  });
});

describe('teiknTekst', () => {
  it('teiknar brettet med døra som opning', () => {
    const l = generer({ ...val, dor: { side: 'bottom', forskyving: 1 } }, lagTilfeldig(2), 1, 200)[0]!.level;
    const linjer = teiknTekst(l).split('\n');
    expect(linjer).toHaveLength(6);
    expect(linjer[5]).toBe('+--    ---+');
    expect(linjer[1]).toHaveLength(linjer[5]!.length);
    expect(teiknTekst(l).match(/H/g)).toHaveLength(4);
  });
});
