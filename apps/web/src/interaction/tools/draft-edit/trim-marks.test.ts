// Připomínka uživatele 2026-12-16 k TR: náhled zvýrazní jen kus, který zmizí, ne celou čáru.
import type { DraftItem, DraftShape } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { Session } from '../../../session/session.ts';
import { trimMarks, withMarks } from './trim-marks.ts';

const T = 'připomínka uživatele 2026-12-16 / TR náhled';
const piece: DraftShape = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 1, y: 0 } };
const fake = (data: unknown, model: object = {}) =>
  ({
    model,
    editor: { query: (name: string) => ({ ok: true, data: { name, ...(data as object) } }) },
  }) as unknown as Session;

describe(T, () => {
  it(`${T}: Oříznout zvýrazní odstraněný kus, Prodloužit nový kus, jiná úprava nic`, () => {
    const trim = { name: 'element.trim', params: { elementId: 'a', point: { x: 1, y: 2 } } };
    expect(trimMarks(fake({ removed: [piece] }), trim)).toEqual([piece]);
    const ext = { name: 'element.extend', params: { elementId: 'a', point: { x: 3, y: 2 } } };
    expect(trimMarks(fake({ added: piece }), ext)).toEqual([piece]);
    expect(trimMarks(fake({}), { name: 'selection.move', params: {} })).toBeNull();
  });

  it(`${T}: po změně modelu se tentýž bod počítá znovu (oříznutý kus už tam není)`, () => {
    const trim = { name: 'element.trim', params: { elementId: 'a', point: { x: 7, y: 2 } } };
    const model = {};
    expect(trimMarks(fake({ removed: [piece] }, model), trim)).toEqual([piece]);
    expect(trimMarks(fake({ removed: [] }, model), trim)).toEqual([piece]);
    expect(trimMarks(fake({ removed: [] }), trim)).toEqual([]);
  });

  it(`${T}: položka pod kurzorem se nahradí kusy, ostatní zvýraznění zůstane`, () => {
    const item = (id: string) => ({ id, shape: piece, pen: 3 }) as unknown as DraftItem;
    const out = withMarks([item('a'), item('b')], 'a', [piece, piece]);
    expect(out.map((d) => d.id)).toEqual(['b', 'a', 'a']);
    expect(out[1]).toMatchObject({ pen: 3 });
  });
});
