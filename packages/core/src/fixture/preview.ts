// Náhled předmětu při vkládání: čáry jeho půdorysné značky, osa a volný prostor vpředu, který kontrola měří.
import type { Vec2 } from '../geometry/index.ts';
import { itemFrame, itemShape, itemToPlan } from '../item/frame.ts';
import { itemPlanShapes } from '../item/symbol.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { limitKind } from './kind.ts';
import type { FixtureLimits } from './check.ts';

export interface FixturePreview {
  /** Čáry značky (uzavřená se vrací do prvního bodu). */
  readonly symbol: readonly (readonly Vec2[])[];
  readonly outline: readonly Vec2[];
  /** Osa od zad přes předmět do volného prostoru. */
  readonly axis: readonly [Vec2, Vec2];
  readonly front: { readonly ring: readonly Vec2[]; readonly need: number } | null;
}

/** Přesah osy před a za předmět (mm). */
const OVER = 150;

export function fixturePreview(
  m: Model,
  it: Item,
  detail: 'coarse' | 'medium' | 'fine',
  limits: FixtureLimits,
): FixturePreview | null {
  const s = itemShape(m, it);
  if (!s) return null;
  const f = itemFrame(m, it, s.width);
  const at = (x: number, y: number) => itemToPlan(f, x, y);
  const box = (y0: number, y1: number) => [at(0, y0), at(s.width, y0), at(s.width, y1), at(0, y1)];
  const symbol = itemPlanShapes(m, it, detail, s).flatMap((l) => {
    if (l.kind === 'fill') return [];
    const pts = l.points.map((p) => at(p.x, p.y));
    return [l.closed && pts[0] ? [...pts, pts[0]] : pts];
  });
  const kind = limitKind(m, it);
  const need = kind ? limits[kind] : 0;
  return {
    ...{ symbol, outline: box(0, s.depth) },
    axis: [at(s.width / 2, -OVER), at(s.width / 2, s.depth + OVER)],
    front: need > 0 ? { ring: box(s.depth, s.depth + need), need } : null,
  };
}
