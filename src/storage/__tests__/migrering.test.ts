import { describe, expect, it } from 'vitest';
import { migrer, ProfilFeil, type Migrering } from '../migrering';
import { lagProfil } from '../profil';

const gyldig = () => JSON.parse(JSON.stringify(lagProfil('Saga', 'rev', 'p-1', new Date('2026-12-16T19:00:00Z'))));

describe('migrer', () => {
  it('godtek ein gyldig profil uendra', () => {
    expect(migrer(gyldig())).toEqual(gyldig());
  });
  it('godtek dømet frå spesifikasjonen', () => {
    const p = migrer({
      schemaVersion: 1, id: 'p-8f3a', namn: 'Saga', avatar: 'rev', oppretta: '2026-12-16T19:00:00Z',
      framgang: { 'l-001': { loyst: true, besteTrekk: 7, stjerner: 3, dato: '2026-12-16' } },
      gjeldandeSpel: { levelId: 'l-004', brikker: [{ id: 'hund', x: 1, y: 2 }], trekk: 5 },
      mineBrett: [], statistikk: { uhell: 3, loysteLevel: 12 },
      innstillingar: { lyd: true, animasjonsfart: 'normal' },
    });
    expect(p.framgang['l-001']).toEqual({ loyst: true, besteTrekk: 7, stjerner: 3, dato: '2026-12-16' });
    expect(p.gjeldandeSpel?.trekk).toBe(5);
    expect(p.statistikk).toEqual({ uhell: 3, loysteLevel: 1 }); // blir rekna ut frå framgangen
  });
  it('fyller inn standardverdiar og reinskar rot', () => {
    const p = migrer({ schemaVersion: 1, id: 'p-2', namn: '  Ola  ', avatar: 'drake', framgang: { x: 'tull', y: { loyst: true, stjerner: 9 } }, gjeldandeSpel: { levelId: 1 }, innstillingar: { animasjonsfart: 'lynrask' } });
    expect(p).toMatchObject({
      namn: 'Ola', avatar: 'rev', gjeldandeSpel: null, mineBrett: [],
      statistikk: { uhell: 0, loysteLevel: 1 }, innstillingar: { lyd: true, animasjonsfart: 'normal' },
    });
    expect(p.framgang).toEqual({ y: { loyst: true, besteTrekk: 0, stjerner: 1, dato: '' } });
  });
  it('avviser data som ikkje er ein profil', () => {
    expect(() => migrer(null)).toThrow(ProfilFeil);
    expect(() => migrer([])).toThrow(ProfilFeil);
    expect(() => migrer({ id: 'p', namn: 'x' })).toThrow(/schemaVersion/);
    expect(() => migrer({ schemaVersion: 1, namn: 'x' })).toThrow(/id/);
    expect(() => migrer({ schemaVersion: 1, id: 'p', namn: ' ' })).toThrow(/namn/);
  });
  it('avviser profilar frå ein nyare versjon', () => {
    expect(() => migrer({ ...gyldig(), schemaVersion: 2 })).toThrow(/nyare versjon/);
  });
  it('køyrer migreringar i rekkjefølgje', () => {
    // Tenkt framtid: v1 → v2 gjer namn om til kallenamn, v2 → v3 tilbake
    const logg: number[] = [];
    const m: Record<number, Migrering> = {
      1: (p) => (logg.push(1), { ...p, schemaVersion: 2, kallenamn: p.namn, namn: undefined }),
      2: (p) => (logg.push(2), { ...p, schemaVersion: 3, namn: p.kallenamn }),
    };
    const p = migrer(gyldig(), m, 3);
    expect(logg).toEqual([1, 2]);
    expect(p.namn).toBe('Saga');
  });
  it('feilar om ei migrering manglar eller set feil versjon', () => {
    expect(() => migrer(gyldig(), {}, 2)).toThrow(/Manglar migrering/);
    expect(() => migrer(gyldig(), { 1: (p) => p }, 2)).toThrow(/feil versjon/);
  });
});
