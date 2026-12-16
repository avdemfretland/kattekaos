import { describe, expect, it } from 'vitest';
import type { Level } from '../typar';
import { validerLevel } from '../validering';
import { dommeLevel } from './hjelp';

function med(endring: (l: Level) => void): Level {
  const l = dommeLevel();
  endring(l);
  return l;
}

describe('validerLevel', () => {
  it('godtek dømelevelet', () => {
    expect(validerLevel(dommeLevel())).toEqual([]);
  });
  it('finn overlappande brikker', () => {
    const f = validerLevel(med((l) => (l.brikker[2]!.y = 1)));
    expect(f.join()).toMatch(/overlappar/);
  });
  it('finn brikker utanfor brettet', () => {
    expect(validerLevel(med((l) => (l.brikker[2]!.x = 4))).join()).toMatch(/utanfor brettet/);
    expect(validerLevel(med((l) => (l.brikker[2]!.y = -1))).join()).toMatch(/utanfor brettet/);
    expect(validerLevel(med((l) => (l.brikker[0]!.x = 3))).join()).toMatch(/utanfor brettet/);
  });
  it('krev nøyaktig éin hund', () => {
    expect(validerLevel(med((l) => l.brikker.shift())).join()).toMatch(/éin hund \(har 0\)/);
    expect(
      validerLevel(med((l) => l.brikker.push({ id: 'h2', type: 'hund', b: 2, h: 2, x: 2, y: 3 }))).join(),
    ).toMatch(/éin hund \(har 2\)/);
  });
  it('krev unike brikke-id-ar', () => {
    expect(validerLevel(med((l) => (l.brikker[2]!.id = 'k1'))).join()).toMatch(/fleire gonger/);
  });
  it('sjekkar døra', () => {
    expect(validerLevel(med((l) => (l.dor.forskyving = 3))).join()).toMatch(/Døropninga/);
    expect(validerLevel(med((l) => (l.dor.forskyving = 2)))).toEqual([]);
    expect(validerLevel(med((l) => (l.dor = { side: 'left', forskyving: 4 }))).join()).toMatch(/Døropninga/);
    expect(validerLevel(med((l) => (l.dor = { side: 'left', forskyving: 3 })))).toEqual([]);
    expect(validerLevel(med((l) => ((l.dor as { side: string }).side = 'midt'))).join()).toMatch(/side/);
  });
  it('sjekkar brettstorleiken (opp til 8×8)', () => {
    expect(validerLevel(med((l) => (l.brett = { b: 9, h: 5 }))).join()).toMatch(/Brettet/);
    expect(validerLevel(med((l) => (l.brett = { b: 0, h: 5 }))).join()).toMatch(/Brettet/);
    expect(validerLevel(med((l) => (l.brett = { b: 8, h: 8 })))).toEqual([]);
  });
  it('sjekkar storleik på brikker og talfelt', () => {
    expect(validerLevel(med((l) => (l.brikker[1]!.b = 0))).join()).toMatch(/ugyldig storleik/);
    expect(validerLevel(med((l) => (l.minTrekk = -1))).join()).toMatch(/minTrekk/);
    expect(validerLevel(med((l) => (l.uhellometerKapasitet = 0))).join()).toMatch(/uhellometer/);
  });
});
