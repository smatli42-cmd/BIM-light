// Stěna z obrysu v napojení (STAV-steny-tvar, vzor Archicad – průnik prvků podle priority): stěna z obrysu
// se s ostatními stěnami nenapojuje vrstvami, jen se překryv ořízne podle priority materiálu. Vyšší priorita
// vyhraje; při shodě vyhraje obyčejná stěna (její vrstvy jdou dál), mezi dvěma obrysy menší id.
import { difference } from '../covering/polygon.ts';
import { tessellate, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model } from '../model/types.ts';
import { outlinePolygon } from '../wall/outline.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import type { Wall } from '../wall/types.ts';
import { signedArea } from './half-plane.ts';
import type { EndResult } from './types.ts';

type Box = readonly [number, number, number, number];

function boxOf(pts: readonly Vec2[], pad = 0): Box {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}

const overlaps = (a: Box, b: Box) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/** Obálka stěny bez výpočtu napojení (osa rozšířená o dvojnásobek největší tloušťky). */
export function wallBox(model: Model, w: Wall): Box {
  if (w.outline) return boxOf(outlinePolygon(w));
  const t = Math.max(wallSection(model, w).thickness, wallSection(model, w, undefined, 1).thickness);
  return boxOf(tessellate(w.path), 2 * t + 1);
}

/** Priorita materiálu jediné vrstvy stěny z obrysu. */
export const outlinePrio = (model: Model, w: Wall): number =>
  joinRank(model, wallSection(model, w).layers[0]?.layer.materialId ?? '');

/** Stěny z obrysu podlaží, které mohou stěnu `w` překrýt (bez stěn, které ve výšce nejsou). */
export function outlineWallsNear(model: Model, w: Wall, absent: ReadonlySet<Id>): Wall[] {
  const box = wallBox(model, w);
  return allWalls(model).filter(
    (o) =>
      o.outline &&
      o.id !== w.id &&
      o.storeyId === w.storeyId &&
      !absent.has(o.id) &&
      canJoinStatus(o.status, w.status) &&
      overlaps(box, wallBox(model, o)),
  );
}

/** Mnohoúhelníky po odečtení (díry uvnitř se zanedbají – Rozhodl Code). */
function minus(polys: readonly (readonly Vec2[])[], cut: readonly (readonly Vec2[])[]): Vec2[][] {
  if (!cut.length || !polys.length) return polys.map((p) => [...p]);
  const planes = polys.map((p) => ({ outer: signedArea(p) >= 0 ? p : [...p].reverse(), holes: [] }));
  return difference(planes, cut).map((p) => [...p.outer]);
}

/** Vrstvy obyčejné stěny po odečtení stěn z obrysu s vyšší prioritou. */
export function cutByOutlines(
  model: Model,
  wall: Wall,
  layers: readonly (readonly (readonly Vec2[])[])[],
  outs: readonly Wall[],
): Vec2[][][] {
  const spans = wallSection(model, wall).layers;
  return layers.map((polys, i) => {
    const prio = joinRank(model, spans[i]?.layer.materialId ?? '');
    const winners = outs.filter((o) => outlinePrio(model, o) > prio).map((o) => outlinePolygon(o));
    return minus(polys, winners);
  });
}

const FREE: EndResult = { join: 'free', layers: [{ variants: [[]], extend: 0, extras: [] }] };

/**
 * Půdorys stěny z obrysu: obrys minus vrstvy sousedních stěn (ty už ustoupily tam, kde obrys vyhrál) a minus
 * stěny z obrysu s vyšší prioritou. `layersOf` = vrstvy sousední stěny po jejím napojení.
 */
export function outlineShape(
  model: Model,
  wall: Wall,
  absent: ReadonlySet<Id>,
  layersOf: (w: Wall) => readonly (readonly (readonly Vec2[])[])[],
) {
  const own = outlinePolygon(wall);
  const box = boxOf(own);
  const prio = outlinePrio(model, wall);
  const cut: Vec2[][] = [];
  for (const w of allWalls(model)) {
    if (w.id === wall.id || w.storeyId !== wall.storeyId || absent.has(w.id)) continue;
    if (!canJoinStatus(w.status, wall.status) || !overlaps(box, wallBox(model, w))) continue;
    if (!w.outline) cut.push(...layersOf(w).flatMap((l) => l.map((p) => [...p])));
    else {
      const p = outlinePrio(model, w);
      if (p > prio || (p === prio && w.id < wall.id)) cut.push(outlinePolygon(w));
    }
  }
  const polys = minus([own], cut);
  return {
    joins: { start: 'free', end: 'free' } as const,
    ends: { start: FREE, end: FREE },
    layers: [polys],
    outlines: polys,
  };
}
