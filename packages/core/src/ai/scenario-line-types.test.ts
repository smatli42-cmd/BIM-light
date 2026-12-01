// AI scénář typů čar (katalog-typu-car, základy 6, 15, 29): knihovna dotazem lineType.list, typ čáry
// u 2D kresby z knihovny, kresba nese typ čáry a vzor v mm na papíře nezávisí na měřítku.
import { describe, expect, it } from 'vitest';
import { lineDashMm } from '../line-type/fit.ts';
import { must, start } from './scenario-helpers.ts';

interface LineTypeRow {
  id: string;
  name: string;
  iso: string;
  pattern: number[];
  usedFor: string[];
}

describe('AI scénář: typy čar (katalog-typu-car)', () => {
  it('ISO 128-20: lineType.list vrátí knihovnu s čísly ISO, vzorem v mm na papíře a použitím', () => {
    const c = start();
    const list = c.ai.call<LineTypeRow[]>('lineType.list');
    expect(list.map((t) => t.id)).toEqual(
      expect.arrayContaining(['solid', 'dashed', 'dash-dot', 'dash-double-dot', 'dotted']),
    );
    const axis = must(list.find((t) => t.id === 'dash-dot'));
    expect(axis).toMatchObject({ iso: '04', pattern: [12, 1.5, 0.5, 1.5] });
    expect(axis.usedFor).toEqual(expect.arrayContaining(['axis', 'sectionPlane']));
  });

  it('ČSN 01 3420: 2D čára dvojčerchovaně (hranice pozemku) a změna typu příkazem; neznámý typ odmítne', () => {
    const c = start();
    const [id] = c.ai.call<string[]>('draft.create', {
      storeyId: c.storeyId,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 10000, y: 0 } },
      lineType: 'dash-double-dot',
    });
    const get = () =>
      must(c.ai.call<{ id: string; lineType: string }[]>('draft.list').find((d) => d.id === id));
    expect(get().lineType).toBe('dash-double-dot');
    c.ai.call('draft.update', { draftIds: [id], lineType: 'dashed-long' });
    expect(get().lineType).toBe('dashed-long');
    expect(() => c.ai.call('draft.update', { draftIds: [id], lineType: 'vlnovka' })).toThrow();
  });

  it('základ 29: čára 10 m má v 1:50 i 1:200 stejné čárky na papíře, jen jich je 4× víc', () => {
    const d50 = lineDashMm('dashed', 10000 / 50);
    const d200 = lineDashMm('dashed', 10000 / 200);
    const n = (d: number[], L: number) => Math.round((L - (d[0] ?? 0)) / (d[0]! + d[1]!));
    expect(d50[0]).toBeCloseTo(6, 0);
    expect(d200[0]).toBeCloseTo(6, 0);
    expect(n(d50, 200) / n(d200, 50)).toBeCloseTo(4, 0);
  });
});
