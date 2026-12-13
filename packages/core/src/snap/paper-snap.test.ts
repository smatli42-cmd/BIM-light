// Služba přichycení na papíře (připomínka uživatele 2026-12-13 k editoru razítka: „nic se nezarovnává, čáry
// nejsou kolmé, nejsou vodicí linky“ – standard 2D kreslení jako v půdorysu, základ 20): stejná služba
// resolveSnap, jen jemný krok zaokrouhlení v mm papíru a řádky zarovnání textů (účaří, střed, horní hrana).
import { describe, expect, it } from 'vitest';
import { resolveSnap } from './resolve.ts';
import { textAlignRows } from './text-rows.ts';
import type { DraftItem } from '../drafting/types.ts';

const T = 'připomínka uživatele 2026-12-13 / editor razítka – standard 2D kreslení';

const text = (id: string, x: number, y: number, height: number) =>
  ({
    id,
    owner: { kind: 'titleBlock', titleBlockId: 'B' },
    shape: { kind: 'text', at: { x, y }, text: 'Zakázka', height, align: 'left' },
  }) as unknown as DraftItem;

describe('přichycení na papíře', () => {
  it(`${T}: volný bod a délka po 0,5 mm, ne po 10 mm`, () => {
    const free = resolveSnap([], { x: 23.3, y: 7.6 }, { tolerance: 1, roundStep: 0.5 });
    expect(free.point).toEqual({ x: 23.5, y: 7.5 });
    const ray = resolveSnap(
      [],
      { x: 31.7, y: 10.4 },
      { tolerance: 1, roundStep: 0.5, from: { x: 10, y: 10 } },
    );
    expect(ray.point.y).toBe(10);
    expect(ray.point.x).toBeCloseTo(31.5, 9);
    expect(ray.snap?.kind).toBe('angle');
  });

  it(`${T}: čára drží směr – úhlové kroky po 15° a Shift 0/90°`, () => {
    const from = { x: 0, y: 0 };
    const r = resolveSnap([], { x: 20, y: 5.6 }, { tolerance: 1, roundStep: 0.5, from, angleStep: 15 });
    expect(Math.atan2(r.point.y, r.point.x) * (180 / Math.PI)).toBeCloseTo(15, 6);
    const o = resolveSnap([], { x: 20, y: 9 }, { tolerance: 1, roundStep: 0.5, from, orthoOnly: true });
    expect(o.point.y).toBeCloseTo(0, 9);
  });

  it(`${T}: písmo 5 mm se srovná na účaří textu 2,5 mm (i na horní hranu a střed)`, () => {
    const items = [text('a', 10, 20, 2.5)]; // účaří 18,75, střed 20, horní hrana 21,25
    const rows = textAlignRows(items, 5); // vkládaný text 5 mm: vložný bod je o 2,5 mm nad jeho účařím
    const r = resolveSnap([], { x: 60, y: 21.5 }, { tolerance: 0.6, roundStep: 0.5, rows });
    expect(r.point.y).toBeCloseTo(21.25, 9);
    expect(r.snap?.label).toBe('účaří');
    expect(r.guides[0]?.[0].y).toBeCloseTo(18.75, 9);
  });
});

describe('výběr textu', () => {
  it(`${T}: malé písmo jde vybrat i klikem těsně vedle rámečku textu (v toleranci jako čára)`, async () => {
    const { draftHits } = await import('../drafting/pick.ts');
    const d = text('t', 20, 20, 2.5); // rámeček y 18,75 až 21,25
    expect(draftHits([d], { x: 21.7, y: 21.3 }, 2, 1)[0]?.id).toBe('t');
    expect(draftHits([d], { x: 21.7, y: 25 }, 2, 1)).toHaveLength(0);
  });
});
