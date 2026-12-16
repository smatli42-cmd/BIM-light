// Návrh Editor 2D -2, 4.2 Oříznout / Prodloužit: klik na kus = element.trim / element.extend, Shift přepne,
// výběr předem = hrany (AutoCAD TRIM / EXTEND).
import { describe, expect, it } from 'vitest';
import type { OpView } from './op-types.ts';
import { EXTEND, TRIM } from './ops-trim.ts';

const T = 'navrh-editor-2d-2 / 4.2 Oříznout a Prodloužit';
const view = (o: Partial<OpView> = {}): OpView =>
  ({
    inputs: [],
    opt: new Set(),
    sel: [],
    owned: () => [],
    draft: () => undefined,
    num: () => null,
    typed: () => false,
    create: () => ({}),
    ...o,
  }) as OpView;
const at = { point: { x: 5, y: 1 }, id: 'd1' };

describe(T, () => {
  it(`${T}: klik na kus čáry ořízne, Shift prodlouží`, () => {
    expect(TRIM.command(view(), at)).toEqual({
      name: 'element.trim',
      params: { elementId: 'd1', point: at.point },
    });
    expect(TRIM.command(view({ shift: true }), at)?.name).toBe('element.extend');
    expect(EXTEND.command(view(), at)?.name).toBe('element.extend');
    expect(EXTEND.command(view({ shift: true }), at)?.name).toBe('element.trim');
  });

  it(`${T}: vybrané předem jsou hranice (bez ořezávané čáry), klik mimo kresbu nic`, () => {
    const c = TRIM.command(view({ sel: ['d1', 'd2'] }), at);
    expect(c?.params['boundaryIds']).toEqual(['d2']);
    expect(TRIM.command(view(), { ...at, id: null })).toBeNull();
  });
});
