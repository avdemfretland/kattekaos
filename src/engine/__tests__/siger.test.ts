import { describe, expect, it } from 'vitest';
import { erLoyst, finnHund, opningsbreidd } from '../siger';
import type { Brikke, Dor, Oppsett } from '../typar';

const hund = (x: number, y: number, b = 2, h = 2): Brikke => ({ id: 'hund', type: 'hund', b, h, x, y });
const oppsett = (dor: Dor): Oppsett => ({ brett: { b: 5, h: 6 }, dor });

describe('erLoyst', () => {
  it('bottom: hunden står inntil nedre kant rett framfor opninga', () => {
    const o = oppsett({ side: 'bottom', forskyving: 2 });
    expect(erLoyst(o, [hund(2, 4)])).toBe(true);
    expect(erLoyst(o, [hund(1, 4)])).toBe(false); // feil plass langs kanten
    expect(erLoyst(o, [hund(2, 3)])).toBe(false); // ikkje heilt inntil
  });
  it('top', () => {
    const o = oppsett({ side: 'top', forskyving: 0 });
    expect(erLoyst(o, [hund(0, 0)])).toBe(true);
    expect(erLoyst(o, [hund(0, 1)])).toBe(false);
  });
  it('left', () => {
    const o = oppsett({ side: 'left', forskyving: 3 });
    expect(erLoyst(o, [hund(0, 3)])).toBe(true);
    expect(erLoyst(o, [hund(0, 2)])).toBe(false);
    expect(erLoyst(o, [hund(1, 3)])).toBe(false);
  });
  it('right', () => {
    const o = oppsett({ side: 'right', forskyving: 1 });
    expect(erLoyst(o, [hund(3, 1)])).toBe(true);
    expect(erLoyst(o, [hund(2, 1)])).toBe(false);
  });
  it('bryr seg ikkje om andre brikker', () => {
    const o = oppsett({ side: 'bottom', forskyving: 0 });
    const katt: Brikke = { id: 'k', type: 'katt', b: 2, h: 2, x: 2, y: 4 };
    expect(erLoyst(o, [katt, hund(0, 4)])).toBe(true);
    expect(erLoyst(o, [katt, hund(0, 0)])).toBe(false);
  });
});

describe('opningsbreidd', () => {
  it('følgjer hunden sin storleik langs sida', () => {
    expect(opningsbreidd({ side: 'bottom', forskyving: 0 }, { b: 3, h: 1 })).toBe(3);
    expect(opningsbreidd({ side: 'left', forskyving: 0 }, { b: 3, h: 1 })).toBe(1);
  });
});

describe('finnHund', () => {
  it('krev nøyaktig éin hund', () => {
    expect(() => finnHund([])).toThrow();
    expect(() => finnHund([hund(0, 0), { ...hund(2, 2), id: 'h2' }])).toThrow();
  });
});
