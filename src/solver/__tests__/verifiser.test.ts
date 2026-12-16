import { describe, expect, it } from 'vitest';
import type { Level, LevelPakke } from '../../engine/typar';
import { dommeLevel } from '../../engine/__tests__/hjelp';
import { verifiserPakkar } from '../verifiser';

const pakke = (id: string, level = [dommeLevel()]): LevelPakke => ({ id, namn: id, level });
const feil = (pakkar: LevelPakke[]) => verifiserPakkar(pakkar).flatMap((r) => r.feil);

describe('verifiserPakkar', () => {
  it('godtek ei rett pakke', () => {
    const r = verifiserPakkar([pakke('p1')]);
    expect(r).toEqual([{ pakkeId: 'p1', levelId: 'l-017', feil: [], minTrekk: 2, stillingarSokte: expect.any(Number) }]);
  });
  it('feilar når minTrekk ikkje stemmer eller manglar', () => {
    const l = dommeLevel();
    l.minTrekk = 23;
    expect(feil([pakke('p', [l])])).toEqual(['minTrekk er 23, men løysaren fann 2']);
    l.minTrekk = null;
    expect(feil([pakke('p', [l])])).toEqual(['minTrekk manglar']);
  });
  it('feilar på uløysbare level', () => {
    const l: Level = {
      id: 'stengd', namn: 'Stengd', brett: { b: 2, h: 3 }, dor: { side: 'bottom', forskyving: 0 }, minTrekk: 1,
      brikker: [
        { id: 'hund', type: 'hund', b: 2, h: 2, x: 0, y: 0 },
        { id: 'k', type: 'katt', b: 2, h: 1, x: 0, y: 2 },
      ],
    };
    expect(feil([pakke('p', [l])])).toEqual(['Ikkje løysbart']);
  });
  it('feilar på like ID-ar for level og pakkar', () => {
    expect(feil([pakke('p1'), pakke('p2')])).toContain('Level-id-en «l-017» er alt brukt i pakka «p1»');
    expect(feil([pakke('p1', []), pakke('p1', [])])).toContain('Pakke-id-en «p1» er brukt fleire gonger');
  });
  it('feilar på overlappande brikker utan å køyre løysaren', () => {
    const l = dommeLevel();
    l.brikker[2]!.y = 1;
    const [r] = verifiserPakkar([pakke('p', [l])]);
    expect(r!.feil.join()).toMatch(/overlappar/);
    expect(r!.minTrekk).toBeUndefined();
  });
  it('feilar på brett som alt er løyste', () => {
    const l = dommeLevel();
    l.brikker[0]!.y = 3;
    l.brikker[2]!.x = 0;
    l.minTrekk = 0;
    expect(feil([pakke('p', [l])])).toContain('Brettet er alt løyst i startstillinga');
  });
});
