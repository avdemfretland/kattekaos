import { describe, expect, it } from 'vitest';
import { gjerTrekk, startPaNytt, startSpel } from '../spel';
import { dommeLevel } from './hjelp';

describe('spel', () => {
  it('løyser dømelevelet på to trekk', () => {
    let spel = startSpel(dommeLevel());
    expect(spel).toMatchObject({ trekk: 0, loyst: false });
    spel = gjerTrekk(spel, { brikkeId: 'k2', retning: 'venstre', steg: 1 });
    expect(spel).toMatchObject({ trekk: 1, loyst: false });
    spel = gjerTrekk(spel, { brikkeId: 'hund', retning: 'ned', steg: 3 });
    expect(spel).toMatchObject({ trekk: 2, loyst: true });
  });
  it('eitt trekk er éi glidning, same kor mange ruter', () => {
    const spel = gjerTrekk(startSpel(dommeLevel()), { brikkeId: 'k1', retning: 'ned', steg: 3 });
    expect(spel.trekk).toBe(1);
  });
  it('tek ikkje imot trekk etter siger', () => {
    let spel = startSpel(dommeLevel());
    spel = gjerTrekk(spel, { brikkeId: 'k2', retning: 'venstre', steg: 1 });
    spel = gjerTrekk(spel, { brikkeId: 'hund', retning: 'ned', steg: 3 });
    expect(() => gjerTrekk(spel, { brikkeId: 'k1', retning: 'ned', steg: 1 })).toThrow();
  });
  it('ulovleg trekk endrar ikkje teljaren', () => {
    const spel = startSpel(dommeLevel());
    expect(() => gjerTrekk(spel, { brikkeId: 'hund', retning: 'ned', steg: 1 })).toThrow();
    expect(spel.trekk).toBe(0);
  });
  it('«Start på nytt» set alt tilbake og endrar ikkje levelet', () => {
    const level = dommeLevel();
    let spel = startSpel(level);
    spel = gjerTrekk(spel, { brikkeId: 'k2', retning: 'hogre', steg: 2 });
    spel = startPaNytt(spel);
    expect(spel.trekk).toBe(0);
    expect(spel.stilling).toEqual(level.brikker);
    expect(level.brikker[2]).toMatchObject({ x: 1, y: 2 });
  });
});
