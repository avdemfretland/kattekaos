import { describe, expect, it } from 'vitest';
import { klem, smett, velAkse } from '../dra';

describe('velAkse', () => {
  it('ventar til rørsla er om lag 10 px', () => {
    expect(velAkse(3, 4)).toBeNull();
    expect(velAkse(6, 7)).toBeNull(); // 9,2 px
    expect(velAkse(7, 8)).toBe('y');
    expect(velAkse(-12, 2)).toBe('x');
    expect(velAkse(0, -10)).toBe('y');
  });
});

describe('klem og smett', () => {
  const r = { min: -1, max: 2 };
  it('stoppar mot hinder', () => {
    expect(klem(3.4, r)).toBe(2);
    expect(klem(-2, r)).toBe(-1);
    expect(klem(0.7, r)).toBe(0.7);
  });
  it('smett til næraste heile rute', () => {
    expect(smett(0.4, r)).toBe(0);
    expect(smett(0.6, r)).toBe(1);
    expect(smett(1.6, r)).toBe(2);
    expect(smett(-0.4, r)).toBe(0);
    expect(Object.is(smett(-0.4, r), -0)).toBe(false);
    expect(smett(-5, r)).toBe(-1);
  });
});
