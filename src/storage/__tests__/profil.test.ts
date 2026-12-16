import { describe, expect, it } from 'vitest';
import { gjerTrekk, startSpel, type Spel } from '../../engine/spel';
import type { Trekk } from '../../engine/typar';
import { dommeLevel } from '../../engine/__tests__/hjelp';
import {
  eksportfilnamn, eksporterProfil, endraProfil, importerProfil, lagProfil, lagraStilling,
  lagreGjeldandeSpel, registrerSiger, registrerUhell,
} from '../profil';

const no = new Date('2026-12-16T19:00:00Z');
const ny = () => lagProfil('Saga', 'rev', 'p-1', no);
const k2v: Trekk = { brikkeId: 'k2', retning: 'venstre', steg: 1 };
const k2h: Trekk = { brikkeId: 'k2', retning: 'hogre', steg: 1 };
const hundNed: Trekk = { brikkeId: 'hund', retning: 'ned', steg: 3 };
const spelMed = (...t: Trekk[]): Spel => t.reduce(gjerTrekk, startSpel(dommeLevel()));

describe('lagProfil og endraProfil', () => {
  it('lagar ein tom profil', () => {
    expect(ny()).toMatchObject({ schemaVersion: 1, id: 'p-1', namn: 'Saga', avatar: 'rev', oppretta: '2026-12-16T19:00:00.000Z', framgang: {}, statistikk: { uhell: 0, loysteLevel: 0 } });
    expect(lagProfil('x', 'rev').id).toMatch(/^p-[0-9a-f]{8}$/);
  });
  it('reinskar og krev namn', () => {
    expect(lagProfil('  Ola   Nordmann ', 'ugle').namn).toBe('Ola Nordmann');
    expect(() => lagProfil('   ', 'ugle')).toThrow(/tomt/);
    expect(lagProfil('a'.repeat(50), 'ugle').namn).toHaveLength(30);
  });
  it('kan få nytt namn og ny avatar', () => {
    expect(endraProfil(ny(), { namn: 'Saga F.', avatar: 'ugle' })).toMatchObject({ namn: 'Saga F.', avatar: 'ugle', id: 'p-1' });
  });
});

describe('registrerSiger', () => {
  it('lagrar framgang og tel løyste level', () => {
    const p = registrerSiger(ny(), spelMed(k2v, hundNed), no);
    expect(p.framgang['l-017']).toEqual({ loyst: true, besteTrekk: 2, stjerner: 3, dato: '2026-12-16' });
    expect(p.statistikk.loysteLevel).toBe(1);
  });
  it('tek vare på beste resultat', () => {
    const daarleg = spelMed(k2h, k2v, k2v, hundNed); // 4 trekk, ★
    const god = spelMed(k2v, hundNed); // 2 trekk, ★★★
    let p = registrerSiger(ny(), daarleg, no);
    expect(p.framgang['l-017']).toMatchObject({ besteTrekk: 4, stjerner: 1 });
    p = registrerSiger(p, god, new Date('2026-12-17'));
    expect(p.framgang['l-017']).toMatchObject({ besteTrekk: 2, stjerner: 3, dato: '2026-12-17' });
    p = registrerSiger(p, daarleg, new Date('2026-12-18'));
    expect(p.framgang['l-017']).toMatchObject({ besteTrekk: 2, stjerner: 3, dato: '2026-12-17' });
    expect(p.statistikk.loysteLevel).toBe(1);
  });
  it('fjernar gjeldande spel', () => {
    const p = lagreGjeldandeSpel(ny(), spelMed(k2v));
    expect(registrerSiger(p, spelMed(k2v, hundNed)).gjeldandeSpel).toBeNull();
  });
  it('krev at spelet er løyst', () => {
    expect(() => registrerSiger(ny(), spelMed(k2v))).toThrow();
  });
});

describe('uhell og gjeldande spel', () => {
  it('tel uhell', () => {
    expect(registrerUhell(registrerUhell(ny())).statistikk.uhell).toBe(2);
  });
  it('lagrar og les att eit pågåande spel', () => {
    const p = lagreGjeldandeSpel(ny(), spelMed(k2v));
    expect(p.gjeldandeSpel).toEqual({
      levelId: 'l-017', trekk: 1,
      brikker: [{ id: 'hund', x: 1, y: 0 }, { id: 'k1', x: 0, y: 0 }, { id: 'k2', x: 0, y: 2 }],
    });
    const s = lagraStilling(p, dommeLevel());
    expect(s?.find((b) => b.id === 'k2')).toMatchObject({ x: 0, y: 2, type: 'katt', b: 1, h: 1 });
  });
  it('lagrar ikkje spel utan trekk', () => {
    expect(lagreGjeldandeSpel(ny(), spelMed()).gjeldandeSpel).toBeNull();
  });
  it('forkastar lagra spel som ikkje passar til levelet', () => {
    const p = lagreGjeldandeSpel(ny(), spelMed(k2v));
    const anna = { ...dommeLevel(), id: 'l-999' };
    expect(lagraStilling(p, anna)).toBeNull();
    const endra = dommeLevel();
    endra.brikker[2]!.id = 'k9';
    expect(lagraStilling(p, endra)).toBeNull();
    const overlapp = { ...p, gjeldandeSpel: { ...p.gjeldandeSpel!, brikker: p.gjeldandeSpel!.brikker.map((b) => (b.id === 'k2' ? { ...b, x: 1, y: 0 } : b)) } };
    expect(lagraStilling(overlapp, dommeLevel())).toBeNull();
  });
});

describe('eksport og import', () => {
  it('gjev same profil tilbake', () => {
    const p = registrerUhell(registrerSiger(ny(), spelMed(k2v, hundNed), no));
    expect(importerProfil(eksporterProfil(p, no))).toEqual(p);
  });
  it('avviser feil filer med forståelege meldingar', () => {
    expect(() => importerProfil('ikkje json')).toThrow(/gyldig JSON/);
    expect(() => importerProfil('{"namn":"x"}')).toThrow(/eksportert profil/);
    expect(() => importerProfil('{"format":"skyvepuslespel-profil","profil":{"schemaVersion":99,"id":"p","namn":"x"}}')).toThrow(/nyare versjon/);
  });
  it('lagar eit trygt filnamn', () => {
    expect(eksportfilnamn(lagProfil('Åse Bjørk!', 'rev'), no)).toBe('profil-ase-bjork-2026-12-16.json');
  });
});
