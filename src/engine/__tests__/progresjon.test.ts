import { describe, expect, it } from 'vitest';
import { OPPLASING_KRAV, pakkestatus } from '../progresjon';
import type { LevelPakke } from '../typar';
import { dommeLevel } from './hjelp';

const pakke = (id: string, n: number): LevelPakke => ({
  id,
  namn: id,
  level: Array.from({ length: n }, (_, i) => ({ ...dommeLevel(), id: `${id}-${i}` })),
});
const loyst = (...idar: string[]) => Object.fromEntries(idar.map((id) => [id, { loyst: true, stjerner: 2 }]));
const pakkar = [pakke('a', 10), pakke('b', 10), pakke('c', 10)];

describe('pakkestatus', () => {
  it('opnar berre første pakke i starten', () => {
    const s = pakkestatus(pakkar, {});
    expect(s.map((p) => p.open)).toEqual([true, false, false]);
    expect(s[1]!.manglar).toBe(OPPLASING_KRAV);
    expect(s[0]).toMatchObject({ loyste: 0, stjerner: 0, maksStjerner: 30 });
  });
  it(`opnar neste pakke når ${OPPLASING_KRAV} av 10 er løyste`, () => {
    const seks = loyst('a-0', 'a-1', 'a-2', 'a-3', 'a-4', 'a-5');
    expect(pakkestatus(pakkar, seks)[1]).toMatchObject({ open: false, manglar: 1, loyste: 0 });
    const sju = { ...seks, ...loyst('a-6') };
    const s = pakkestatus(pakkar, sju);
    expect(s.map((p) => p.open)).toEqual([true, true, false]);
    expect(s[0]).toMatchObject({ loyste: 7, stjerner: 14 });
  });
  it('kan ikkje hoppe over ei låst pakke', () => {
    // Alle i b er løyste (t.d. frå ein importert profil), men a har berre 2
    const f = loyst('a-0', 'a-1', ...pakkar[1]!.level.map((l) => l.id));
    expect(pakkestatus(pakkar, f).map((p) => p.open)).toEqual([true, false, false]);
  });
  it('krev ikkje meir enn ei lita pakke har', () => {
    const s = pakkestatus([pakke('a', 3), pakke('b', 10)], loyst('a-0', 'a-1', 'a-2'));
    expect(s[1]!.open).toBe(true);
  });
});
