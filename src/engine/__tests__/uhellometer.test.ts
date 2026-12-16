import { describe, expect, it } from 'vitest';
import { kapasitet, malarfarge, stjernegrenser, stjerner, uroniva, KAPASITET_UTAN_MINTREKK } from '../uhellometer';

const lv = (minTrekk: number | null, uhellometerKapasitet: number | null = null) => ({ minTrekk, uhellometerKapasitet });

describe('kapasitet', () => {
  it('er max(2 × minTrekk, minTrekk + 6)', () => {
    expect(kapasitet(lv(3))).toBe(9);
    expect(kapasitet(lv(6))).toBe(12);
    expect(kapasitet(lv(23))).toBe(46);
  });
  it('kan overstyrast i level-fila', () => {
    expect(kapasitet(lv(23, 30))).toBe(30);
  });
  it('har ein standard når minTrekk er ukjend', () => {
    expect(kapasitet(lv(null))).toBe(KAPASITET_UTAN_MINTREKK);
  });
});

describe('stjerner', () => {
  it('følgjer grensene ★★★ ≤ min, ★★ ≤ ceil(1,5 × min), ★ før målaren er full', () => {
    const l = lv(7); // ★★★ ≤ 7, ★★ ≤ 11, kapasitet 14
    expect(stjernegrenser(7)).toEqual({ tre: 7, to: 11 });
    expect(stjerner(7, l)).toBe(3);
    expect(stjerner(8, l)).toBe(2);
    expect(stjerner(11, l)).toBe(2);
    expect(stjerner(12, l)).toBe(1);
    expect(stjerner(14, l)).toBe(1);
    expect(stjerner(15, l)).toBe(0);
  });
  it('gjev ★ når minTrekk er ukjend', () => {
    expect(stjerner(3, lv(null))).toBe(1);
  });
});

describe('malarfarge og uroniva', () => {
  it('går frå grøn til gul til raud i takt med stjernene', () => {
    const l = lv(10); // ★★★ ≤ 10, ★★ ≤ 15
    expect(malarfarge(0, l)).toBe('gron');
    expect(malarfarge(10, l)).toBe('gron');
    expect(malarfarge(11, l)).toBe('gul');
    expect(malarfarge(15, l)).toBe('gul');
    expect(malarfarge(16, l)).toBe('raud');
  });
  it('gjer hunden meir urolig når målaren fyller seg', () => {
    const l = lv(10); // kapasitet 20
    expect([0, 8, 14, 18, 19].map((t) => uroniva(t, l))).toEqual([0, 1, 2, 3, 3]);
  });
});
