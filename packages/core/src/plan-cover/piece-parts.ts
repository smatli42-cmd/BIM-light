// Díly skříně, předmětu a pracovní desky pro zakrývání, s pamětí podle kusu: při posunu jednoho kusu se díly
// ostatních nepočítají znovu.
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { cutoutHoles } from '../cutout/outline.ts';
import { difference } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape, itemTemplateOf, itemToPlan, itemTypeOf } from '../item/frame.ts';
import { itemSolids } from '../item/solids.ts';
import { itemPlanShapes, symbolSound } from '../item/symbol.ts';
import type { Item, SymbolDetail } from '../item/types.ts';
import { materialOpacity } from '../material/opacity.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import type { Worktop } from '../worktop/types.ts';
import { partOf } from './areas.ts';
import { remember } from './remember.ts';
import { solidParts } from './solid-parts.ts';
import { symbolAreas, symbolParts } from './symbol-parts.ts';
import type { CoverPart, PieceParts } from './types.ts';

const glassIn = (m: Model) => (id: Id | null) => !!id && materialOpacity(m.materials[id]) < 1;

/** Kus bez vlastní značky: zakrývá i leží ve výšce svých dílů. */
const same = (parts: readonly CoverPart[]): PieceParts => ({ covers: parts, own: parts });

export const cabinetParts = remember('roof', (m, c: Cabinet) =>
  same(solidParts(cabinetSolids(m, c), glassIn(m))),
);

/** Výška značky předmětu bez tělesa nad jeho spodkem: u sezení výška sedu, jinak výška předmětu. */
export function symbolHeight(m: Model, it: Item, height: number): number {
  const spec = itemTemplateOf(m, it)?.params.find(
    (x) => x.key === 'seat' || (/výška/i.test(x.label) && /sed/i.test(x.label)),
  );
  const seat = spec && Number(it.params[spec.key] ?? spec.default);
  return seat && Number.isFinite(seat) ? seat : height;
}

/** Vlastní značka zakrývá svým obrysem, výšku má podle těles předmětu pod ní. */
function ownSymbolParts(m: Model, it: Item, detail: SymbolDetail): PieceParts {
  const s = itemShape(m, it);
  if (!s) return same([]);
  const f = itemFrame(m, it, s.width);
  const at = (r: readonly Vec2[]) => r.map((p) => itemToPlan(f, p.x, p.y));
  const shapes = itemPlanShapes(m, it, detail, s).map((x) => ({
    points: at(x.points),
    ...(x.kind === 'fill' && x.holes && { holes: x.holes.map(at) }),
    closed: x.kind === 'fill' || (x.closed && x.role !== 'hidden'),
  }));
  const body = solidParts(itemSolids(m, it), glassIn(m));
  return symbolParts(symbolAreas(shapes), body, f, f.z0 + symbolHeight(m, it, s.height));
}

/** Spodek předmětu nad ±0 (závěsné svítidlo z vlastní šablony má tělesa až pod stropem). */
export const itemBottom = remember('own', (m, it: Item): number => {
  const s = itemShape(m, it);
  const z = (s?.boxes ?? []).filter((b) => !b.inside).map((b) => b.z);
  return itemFrame(m, it, s?.width ?? 0).z0 + (z.length ? Math.min(...z) : 0);
});

const itemPartsIn = remember('own', (m, it: Item, detail) => {
  const own = itemTypeOf(m, it)?.planSymbols?.[detail as SymbolDetail];
  return own && symbolSound(own)
    ? ownSymbolParts(m, it, detail as SymbolDetail)
    : same(solidParts(itemSolids(m, it), glassIn(m)));
});
export const itemParts = (m: Model, it: Item, detail: SymbolDetail) => itemPartsIn(m, it, detail);

/** Pracovní deska: její obrys bez výřezů (otvorem je vidět dřez); tvar závisí na skříňkách, proto bez paměti. */
export function worktopParts(m: Model, w: Worktop): PieceParts {
  const g = worktopGeometry(m, w);
  if (!g) return same([]);
  const glass = glassIn(m)(w.materialId);
  const parts = difference(g.outline, cutoutHoles(w.cutouts)).map((p) =>
    partOf(p, { top: g.z1, ...(glass && { glass: true as const }) }),
  );
  return same(parts);
}
