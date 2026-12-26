// Díly skříně, předmětu a pracovní desky pro zakrývání, s pamětí podle kusu: při posunu jednoho kusu se díly
// ostatních nepočítají znovu.
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { cutoutHoles } from '../cutout/outline.ts';
import { difference } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemShape, itemToPlan, itemTypeOf } from '../item/frame.ts';
import { itemSolids } from '../item/solids.ts';
import { itemPlanShapes, symbolSound } from '../item/symbol.ts';
import type { Item, SymbolDetail } from '../item/types.ts';
import { materialOpacity } from '../material/opacity.ts';
import type { Model } from '../model/types.ts';
import { convexHull } from '../outline2d/union.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import type { Worktop } from '../worktop/types.ts';
import { remember } from './remember.ts';
import { solidParts } from './solid-parts.ts';
import { boxOf, type CoverPart } from './types.ts';

const glassIn = (m: Model) => (id: Id | null) => !!id && materialOpacity(m.materials[id]) < 1;

export const cabinetParts = remember('roof', (m, c: Cabinet) => solidParts(cabinetSolids(m, c), glassIn(m)));

/** Vlastní značka zakrývá svým obrysem (uzavřené čáry a výplně, jinak obal) ve výšce celého předmětu. */
function symbolParts(m: Model, it: Item, detail: SymbolDetail): CoverPart[] {
  const s = itemShape(m, it);
  if (!s) return [];
  const f = itemFrame(m, it, s.width);
  const shapes = itemPlanShapes(m, it, detail, s);
  const top = f.z0 + Math.max(s.height, ...s.boxes.map((b) => b.z + b.dz));
  const at = (r: readonly Vec2[]) => r.map((p) => itemToPlan(f, p.x, p.y));
  const areas = shapes.flatMap((x) => {
    if (x.points.length < 3) return [];
    if (x.kind === 'fill') return [[x.points, ...(x.holes ?? [])]];
    return x.closed && x.role !== 'hidden' ? [[x.points]] : [];
  });
  const hull = convexHull(shapes.flatMap((x) => x.points));
  const list = areas.length || hull.length < 3 ? areas : [[hull]];
  return list.map((rings) => {
    const placed = rings.map(at);
    return { rings: placed, box: boxOf(placed[0] ?? []), top };
  });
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
    ? symbolParts(m, it, detail as SymbolDetail)
    : solidParts(itemSolids(m, it), glassIn(m));
});
export const itemParts = (m: Model, it: Item, detail: SymbolDetail) => itemPartsIn(m, it, detail);

/** Pracovní deska: její obrys bez výřezů (otvorem je vidět dřez); tvar závisí na skříňkách, proto bez paměti. */
export function worktopParts(m: Model, w: Worktop): readonly CoverPart[] {
  const g = worktopGeometry(m, w);
  if (!g) return [];
  const glass = glassIn(m)(w.materialId);
  return difference(g.outline, cutoutHoles(w.cutouts)).map((p) => ({
    rings: [p.outer, ...p.holes],
    box: boxOf(p.outer),
    top: g.z1,
    ...(glass && { glass: true as const }),
  }));
}
