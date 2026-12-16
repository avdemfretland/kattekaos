import { describe, expect, it } from 'vitest';
import { loys } from '../../solver/loysar';
import { migrer } from '../../storage/migrering';
import { kanSpelast } from '../../storage/modell';
import { lagProfil, lagreMittBrett, slettMittBrett } from '../../storage/profil';
import {
  BRIKKEMALAR,
  BrettFeil,
  eksporterBrett,
  endraStorleik,
  feilIBrett,
  fjern,
  flytt,
  importerBrett,
  leggTil,
  ledig,
  maksForskyving,
  medSjekk,
  nyttUtkast,
  reinskBrett,
  settDor,
  settNamn,
} from '../utkast';

const [HUND, LITEN, LIGG, STAA, STOR] = BRIKKEMALAR as [any, any, any, any, any];
const NO = new Date('2026-12-16T20:00:00Z');

describe('nyttUtkast', () => {
  it('lagar eit gyldig brett med hunden nedst og døra rett over', () => {
    const l = nyttUtkast('m-1', 4, 5, NO);
    expect(feilIBrett(l)).toEqual([]);
    expect(l.brikker).toEqual([{ id: 'hund', type: 'hund', b: 2, h: 2, x: 1, y: 3 }]);
    expect(l.dor).toEqual({ side: 'top', forskyving: 1 });
    expect(l.sjekk).toBe('usjekka');
    const r = loys(l);
    expect(r.status === 'loyst' && r.minTrekk).toBe(1);
  });
});

describe('plassering', () => {
  const l = nyttUtkast('m-1', 4, 5, NO);

  it('ledig sjekkar kantar og overlapp', () => {
    expect(ledig(l, 0, 0, 1, 1)).toBe(true);
    expect(ledig(l, 1, 3, 1, 1)).toBe(false); // hunden
    expect(ledig(l, 3, 4, 2, 1)).toBe(false); // utanfor
    expect(ledig(l, 1, 3, 2, 2, 'hund')).toBe(true);
  });

  it('leggTil gjev kattane ledige id-ar og nektar ein hund til', () => {
    const a = leggTil(l, LITEN, 0, 0)!;
    const b = leggTil(a, LIGG, 1, 0)!;
    expect(b.brikker.map((p) => p.id)).toEqual(['hund', 'k1', 'k2']);
    expect(leggTil(b, HUND, 0, 1)).toBeNull();
    expect(leggTil(b, STOR, 0, 0)).toBeNull();
    const c = leggTil(fjern(b, 'k1'), STAA, 0, 0)!;
    expect(c.brikker.at(-1)!.id).toBe('k1');
  });

  it('flytt og fjern nullstiller sjekken', () => {
    const sjekka = medSjekk(l, 'loyst', 1);
    expect(kanSpelast(sjekka)).toBe(true);
    const f = flytt(sjekka, 'hund', 0, 0)!;
    expect(f.brikker[0]).toMatchObject({ x: 0, y: 0 });
    expect(f.sjekk).toBe('usjekka');
    expect(f.minTrekk).toBeNull();
    expect(flytt(sjekka, 'hund', 1, 3)).toBe(sjekka);
    expect(flytt(sjekka, 'hund', 3, 0)).toBeNull();
    const utan = fjern(sjekka, 'hund');
    expect(feilIBrett(utan)).toEqual(['Brettet treng ein hund.']);
  });
});

describe('døra og storleiken', () => {
  it('settDor held døra innanfor kanten', () => {
    const l = nyttUtkast('m-1', 4, 5, NO);
    expect(maksForskyving(l, 'top')).toBe(2);
    expect(maksForskyving(l, 'left')).toBe(3);
    expect(settDor(l, 'right', 9).dor).toEqual({ side: 'right', forskyving: 3 });
    expect(settDor(l, 'top', 1)).toBe(l);
  });

  it('endraStorleik fjernar brikker som ikkje får plass og flyttar døra', () => {
    let l = nyttUtkast('m-1', 6, 6, NO);
    l = settDor(l, 'top', 4);
    l = leggTil(l, LITEN, 5, 0)!;
    const mindre = endraStorleik(l, 4, 4);
    expect(mindre.brett).toEqual({ b: 4, h: 4 });
    expect(mindre.brikker.map((p) => p.id)).toEqual([]); // hunden stod på (2,4)
    expect(mindre.dor.forskyving).toBe(2);
    expect(endraStorleik(l, 1, 99).brett).toEqual({ b: 3, h: 8 });
  });

  it('settNamn reinskar namnet', () => {
    const l = nyttUtkast('m-1', 4, 5, NO);
    expect(settNamn(l, '  Katte   kaos ').namn).toBe('Katte kaos');
    expect(settNamn(l, '   ').namn).toBe('Mitt brett');
  });
});

describe('eksport og import', () => {
  it('går fram og tilbake, med ny id og ny sjekk', () => {
    const l = medSjekk(leggTil(nyttUtkast('m-1', 4, 5, NO), LITEN, 0, 0)!, 'loyst', 3);
    const inn = importerBrett(eksporterBrett(l, NO), 'm-2', NO);
    expect(inn).toMatchObject({ id: 'm-2', namn: l.namn, brett: l.brett, dor: l.dor, brikker: l.brikker });
    expect(inn.sjekk).toBe('usjekka');
  });

  it('avviser feil filer med forståelege meldingar', () => {
    expect(() => importerBrett('{')).toThrow(BrettFeil);
    expect(() => importerBrett('{"format":"noko anna"}')).toThrow('ikkje eit eksportert brett');
    const l = nyttUtkast('m-1', 4, 5, NO);
    const overlapp = JSON.parse(eksporterBrett(l));
    overlapp.brett.brikker.push({ id: 'k1', type: 'katt', b: 1, h: 1, x: 1, y: 3 });
    expect(() => importerBrett(JSON.stringify(overlapp))).toThrow('ikkje gyldig');
  });

  it('reinskBrett tek ikkje med ukjende felt', () => {
    const l = nyttUtkast('m-1', 4, 5, NO);
    const r = reinskBrett({ ...l, hemmeleg: 1, brikker: [{ ...l.brikker[0], ekstra: true }] })!;
    expect(r).not.toHaveProperty('hemmeleg');
    expect(r.brikker[0]).not.toHaveProperty('ekstra');
  });
});

describe('mine brett i profilen', () => {
  it('lagrar, erstattar og slettar', () => {
    const a = nyttUtkast('m-a', 4, 5, NO);
    const b = nyttUtkast('m-b', 4, 4, NO);
    let p = lagProfil('Saga', 'rev', 'p-1', NO);
    p = lagreMittBrett(p, a, NO);
    p = lagreMittBrett(p, b, NO);
    p = lagreMittBrett(p, settNamn(a, 'Nytt namn'), NO);
    expect(p.mineBrett.map((x) => [x.id, x.namn])).toEqual([
      ['m-a', 'Nytt namn'],
      ['m-b', 'Mitt brett'],
    ]);
    expect(slettMittBrett(p, 'm-a').mineBrett.map((x) => x.id)).toEqual(['m-b']);
  });

  it('migreringa held på gyldige brett og hoppar over øydelagde', () => {
    const p = lagProfil('Saga', 'rev', 'p-1', NO);
    const a = medSjekk(nyttUtkast('m-a', 4, 5, NO), 'loyst', 1);
    const m = migrer({ ...p, mineBrett: [a, { tull: true }, { ...a, id: 'm-c', sjekk: 'rart' }] });
    expect(m.mineBrett.map((x) => [x.id, x.sjekk])).toEqual([
      ['m-a', 'loyst'],
      ['m-c', 'usjekka'],
    ]);
  });
});
