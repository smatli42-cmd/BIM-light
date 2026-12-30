// Kolečko a touchpad (standard-rucni-kresleni: přiblížení ke kurzoru; zkouška na cizím počítači 2026-12-30).
import { describe, expect, it } from 'vitest';
import { wheelPart, wheelZoomPlan, wheelZoomStep } from './wheel.ts';

const T = 'revize 2026-12-30 / jiný počítač: touchpad';
const twenty = (f: (e: { deltaY: number; ctrlKey?: boolean }) => number, deltaY: number, ctrlKey = false) =>
  Array.from({ length: 20 }).reduce<number>((z) => z * f({ deltaY, ctrlKey }), 1);

describe(T, () => {
  it(`${T}: zoubek kolečka přibližuje jako dřív – výkres a editory o krok 1,15, půdorys podle posunu`, () => {
    for (const d of [100, 120, 80, 66.7]) {
      expect(wheelZoomStep({ deltaY: -d })).toBeCloseTo(1.15);
      expect(wheelZoomStep({ deltaY: d })).toBeCloseTo(1 / 1.15);
    }
    expect(wheelZoomPlan({ deltaY: -100 })).toBeCloseTo(Math.exp(0.15));
    expect(wheelPart({ deltaY: -100 })).toBe(1);
  });

  it(`${T}: dvacet drobných posunů prstů je pár zoubků, ne dvacet (dřív výkres poskočil 16×)`, () => {
    expect(twenty(wheelZoomStep, -5)).toBeCloseTo(1.15);
    expect(wheelPart({ deltaY: -5 })).toBeCloseTo(0.05);
  });

  it(`${T}: posun jen do strany nepřibližuje ani neoddaluje`, () => {
    expect(wheelZoomStep({ deltaY: 0 })).toBe(1);
    expect(wheelZoomPlan({ deltaY: 0 })).toBe(1);
    expect(wheelPart({ deltaY: 0 })).toBeCloseTo(0);
  });

  it(`${T}: štípnutí (kolečko s Ctrl a malým posunem) přiblíží všude stejně a znatelně; Ctrl s myší po krocích`, () => {
    for (const f of [wheelZoomPlan, wheelZoomStep]) expect(twenty(f, -5, true)).toBeCloseTo(Math.E);
    expect(wheelZoomStep({ deltaY: -100, ctrlKey: true })).toBeCloseTo(1.15);
    expect(wheelZoomPlan({ deltaY: -100, ctrlKey: true })).toBeCloseTo(Math.exp(0.15));
  });

  it(`${T}: prohlížeč, který hlásí řádky, přibližuje stejně jako body`, () => {
    expect(wheelZoomStep({ deltaY: -3, deltaMode: 1 })).toBeCloseTo(1.15);
  });
});
