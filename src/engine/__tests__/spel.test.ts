import { describe, expect, it } from 'vitest';
import { gjerTrekk, haldFram, startPaNytt, startSpel, type Spel } from '../spel';
import type { Trekk } from '../typar';
import { dommeLevel } from './hjelp';

const k2venstre: Trekk = { brikkeId: 'k2', retning: 'venstre', steg: 1 };
const k2hogre: Trekk = { brikkeId: 'k2', retning: 'hogre', steg: 1 };
const hundNed: Trekk = { brikkeId: 'hund', retning: 'ned', steg: 3 };

/** Flyttar k2 fram og tilbake n gonger utan å løyse brettet. */
function trakk(spel: Spel, n: number): Spel {
  for (let i = 0; i < n; i++) spel = gjerTrekk(spel, i % 2 ? k2venstre : k2hogre);
  return spel;
}

describe('spel', () => {
  it('løyser dømelevelet på to trekk og gjev tre stjerner', () => {
    let spel = startSpel(dommeLevel());
    expect(spel).toMatchObject({ trekk: 0, status: 'spelar', kapasitet: 8, stjerner: 0 });
    spel = gjerTrekk(spel, k2venstre);
    expect(spel).toMatchObject({ trekk: 1, status: 'spelar' });
    spel = gjerTrekk(spel, hundNed);
    expect(spel).toMatchObject({ trekk: 2, status: 'loyst', stjerner: 3 });
  });
  it('eitt trekk er éi glidning, same kor mange ruter', () => {
    const spel = gjerTrekk(startSpel(dommeLevel()), { brikkeId: 'k1', retning: 'ned', steg: 3 });
    expect(spel.trekk).toBe(1);
  });
  it('tek ikkje imot trekk etter siger', () => {
    const spel = gjerTrekk(gjerTrekk(startSpel(dommeLevel()), k2venstre), hundNed);
    expect(() => gjerTrekk(spel, { brikkeId: 'k1', retning: 'ned', steg: 1 })).toThrow();
  });
  it('ulovleg trekk endrar ikkje teljaren', () => {
    const spel = startSpel(dommeLevel());
    expect(() => gjerTrekk(spel, { brikkeId: 'hund', retning: 'ned', steg: 1 })).toThrow();
    expect(spel.trekk).toBe(0);
  });
  it('gjev færre stjerner for fleire trekk', () => {
    // minTrekk 2: ★★★ ≤ 2, ★★ ≤ 3, ★ ≤ 8
    const loys = (omvegar: number) => gjerTrekk(gjerTrekk(trakk(startSpel(dommeLevel()), omvegar), k2venstre), hundNed);
    // trakk med partal tal endar med k2 på startplassen
    expect(loys(0)).toMatchObject({ trekk: 2, stjerner: 3 });
    expect(loys(2)).toMatchObject({ trekk: 4, stjerner: 1 });
    expect(loys(6)).toMatchObject({ trekk: 8, stjerner: 1, status: 'loyst' });
  });
  it('gjev uhell når målaren blir full', () => {
    let spel = trakk(startSpel(dommeLevel()), 7);
    expect(spel.status).toBe('spelar');
    spel = gjerTrekk(spel, k2hogre);
    expect(spel).toMatchObject({ trekk: 8, status: 'uhell', stjerner: 0 });
    expect(() => gjerTrekk(spel, k2venstre)).toThrow();
  });
  it('trekket som løyser brettet vinn, sjølv om det fyller målaren', () => {
    // 6 trekk fram og tilbake, k2 til venstre (7), hunden ned (8 = kapasiteten)
    const spel = gjerTrekk(gjerTrekk(trakk(startSpel(dommeLevel()), 6), k2venstre), hundNed);
    expect(spel).toMatchObject({ trekk: 8, status: 'loyst', stjerner: 1 });
  });
  it('«Start på nytt» set alt tilbake, også etter uhell, og endrar ikkje levelet', () => {
    const level = dommeLevel();
    let spel = trakk(startSpel(level), 8);
    expect(spel.status).toBe('uhell');
    spel = startPaNytt(spel);
    expect(spel).toMatchObject({ trekk: 0, status: 'spelar' });
    expect(spel.stilling).toEqual(level.brikker);
    expect(level.brikker[2]).toMatchObject({ x: 1, y: 2 });
  });
  it('kan halde fram eit lagra spel', () => {
    const lagra = gjerTrekk(startSpel(dommeLevel()), k2venstre);
    const spel = haldFram(dommeLevel(), lagra.stilling, lagra.trekk);
    expect(gjerTrekk(spel, hundNed)).toMatchObject({ trekk: 2, status: 'loyst' });
  });
});
