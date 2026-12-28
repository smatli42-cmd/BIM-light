// Stěny mimo rovinu řezu půdorysu (plán stěn Z6): obrys bez toho, co leží uvnitř proříznutých stěn (fronta
// R2812-5) – čáru uvnitř řezané stěny není vidět.
import { difference } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { joinedWalls } from '../junction/joined.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { canJoinStatus } from './auto-connect.ts';
import { drawProjected } from './draw-extras.ts';
import type { WallDrawItem } from './draw.ts';
import type { WallGeometry } from './geometry.ts';
import type { Wall } from './types.ts';

export interface OutsideCut {
  readonly geom: WallGeometry;
  readonly g: ElementGraphics;
  readonly at: 'below' | 'above';
}

const boxOf = (r: readonly Vec2[]) => {
  const [xs, ys] = [r.map((p) => p.x), r.map((p) => p.y)];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

function overlaps(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  const [p, q] = [boxOf(a), boxOf(b)];
  return p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1;
}

/**
 * Pod řezem zakryje čáru každá proříznutá stěna, nad řezem jen ta, se kterou je stěna napojená. Bouraná a nová
 * stěna na témže místě nestojí nikdy najednou, takže se nezakrývají.
 */
function covering(model: Model, { geom, at }: OutsideCut, items: readonly WallDrawItem[]) {
  const wall = model.elements[geom.wallId] as Wall | undefined;
  const joined = new Set(at === 'above' && wall ? joinedWalls(model, wall) : []);
  return items.flatMap(({ geom: g }) => {
    const other = model.elements[g.wallId] as Wall | undefined;
    const together = !wall || !other || canJoinStatus(wall.status, other.status);
    return g.wallId !== geom.wallId && together && (at === 'below' || joined.has(g.wallId)) ? g.outlines : [];
  });
}

function visiblePart(geom: WallGeometry, cut: readonly (readonly Vec2[])[]): WallGeometry {
  const outlines = geom.outlines.flatMap((outer) => {
    const near = cut.filter((c) => overlaps(outer, c));
    return near.length ? difference([{ outer, holes: [] }], near).map((p) => p.outer) : [outer];
  });
  return { ...geom, outlines };
}

/** Obrysy stěn mimo rovinu řezu; `items` = stěny kreslené v řezu. */
export function drawOutsideCut(
  model: Model,
  list: readonly OutsideCut[],
  items: readonly WallDrawItem[],
): Primitive[] {
  return list.flatMap((x) => drawProjected(visiblePart(x.geom, covering(model, x, items)), x.g, x.at));
}
