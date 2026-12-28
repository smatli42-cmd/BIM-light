// Přichycení textu účařím v půdorysu (standard ručního kreslení 2.9, RK7).
import { describe, expect, it } from 'vitest';
import type { DraftItem } from '../drafting/types.ts';
import { resolveSnap } from './resolve.ts';
import { baselineRows, textAlignRows } from './text-rows.ts';
import type { SnapOptions } from './types.ts';

const T = 'standard-rucni-kresleni 2.9';
const line = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } } as const;
const drafts = [{ ownerId: 'c', segments: [line], points: [line.start, line.end], centers: [] }];
const text = { shape: { kind: 'text', at: { x: 0, y: 1000 }, text: 'A', height: 5 } } as unknown as DraftItem;
const snap = (x: number, y: number, o: Partial<SnapOptions> = {}) =>
  resolveSnap(
    [],
    { x, y },
    {
      ...{ tolerance: 100, drafts, rowsFirst: true },
      rows: [...textAlignRows([text], 2.5, 100), ...baselineRows([line], x, 100, 2.5, 100)],
      ...o,
    },
  );

describe(T, () => {
  it(`${T}: účaří se chytí na čáru, i když je vložný bod čáře blíž než účaří (1:100)`, () => {
    const r = snap(2003, 80);
    expect(r.point).toEqual({ x: 2000, y: 125 });
    expect(r.snap?.label).toBe('účaří na čáře');
    expect(snap(2003, 80, { rows: [], rowsFirst: false }).point.y).toBe(0);
  });
  it(`${T}: výš se chytí text nad čarou s odsazením výkresu`, () => {
    const r = snap(2003, 240);
    expect(r.point.y).toBeCloseTo(125 + 135, 6);
    expect(r.snap?.label).toBe('nad čarou s odsazením');
  });
  it(`${T}: text jiné velikosti se srovná účařím v měřítku pohledu`, () => {
    // Text 5 mm v 1:100 má účaří 250 pod vložným bodem, vkládaný 2,5 mm jen 125.
    const r = snap(3000, 890);
    expect(r.point.y).toBeCloseTo(1000 - 250 + 125, 6);
    expect(r.snap?.label).toBe('účaří');
  });
  it(`${T}: konec čáry a Shift mají přednost, mimo čáru se účaří nechytá`, () => {
    expect(snap(30, 30).point).toEqual({ x: 0, y: 0 });
    expect(snap(2000, 80, { from: { x: 2000, y: 3000 }, orthoOnly: true }).snap?.label).not.toBe(
      'účaří na čáře',
    );
    expect(snap(6000, 120).point.y).toBe(120);
  });
});
