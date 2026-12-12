// Kde je atika (STAV-plocha-strecha P2, Rozhodl Code 1): hrana desky s funkcí Střecha navázaná na stěnu
// (uložený vztah SlabEdgeLink, základ 24), jejíž vršek je nad povrchem střechy. Odtud vytažení hydroizolace,
// strana „dovnitř“ oplechování a kontrola výšky atiky.
import { dist, mid, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabTopAt, slabLayerStack } from '../flat-roof/slab.ts';
import { edgeStarts } from '../slab/edge-path.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { findWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { DEFAULT_UPTURN } from './types.ts';

/** Úsek obrysu střechy u atiky (obrys proti směru hodin: střecha leží vlevo od a → b). */
export interface ParapetEdge {
  readonly slab: Slab;
  readonly wall: Wall;
  /** Strana stěny (vůči směru její referenční čáry), na které leží střecha. */
  readonly side: 1 | -1;
  readonly a: Vec2;
  readonly b: Vec2;
  /** Vršek atiky nad ±0,000 (mm). */
  readonly wallTop: number;
  /** Nejvyšší bod povrchu střechy na hraně nad ±0,000 (mm). */
  readonly surfaceTop: number;
}

/** Úsečky obrysu desky, které patří hraně `i` (hrana u obloukové stěny jich má víc). */
function edgeSegments(slab: Slab, i: number): [Vec2, Vec2][] {
  const edges = slab.edges ?? [];
  const start = edgeStarts(edges)[i] ?? 0;
  const n = edges[i]?.segments ?? 1;
  const o = slab.outline;
  return Array.from({ length: n }, (_, k) => {
    const j = (start + k) % o.length;
    return [o[j] as Vec2, o[(j + 1) % o.length] as Vec2];
  });
}

/** Hrany střechy u atik (stěny navázané hranou, s vrškem nad povrchem). Jen deska s funkcí Střecha. */
export function parapetEdges(model: Model, slab: Slab): ParapetEdge[] {
  if (slab.slabFunction !== 'roof') return [];
  return (slab.edges ?? []).flatMap((e, i) => {
    const link = e.link;
    const wall = link?.wallIds.map((id) => findWall(model, id)).find((w) => w);
    if (!link || !wall) return [];
    const wallTop = wallHeight(model, wall).top;
    return edgeSegments(slab, i).flatMap(([a, b]) => {
      if (dist(a, b) < 1) return [];
      const surfaceTop = Math.max(...[a, mid(a, b), b].map((p) => slabTopAt(model, slab, p)));
      if (wallTop <= surfaceTop + 1) return [];
      return [{ slab, wall, side: link.side, a, b, wallTop, surfaceTop }];
    });
  });
}

/** Hrany střech u dané stěny (stěna je atikou těchto střech). */
export function wallParapetEdges(model: Model, wallId: Id): ParapetEdge[] {
  return allSlabs(model)
    .filter((s) => s.slabFunction === 'roof' && s.edges?.some((e) => e.link?.wallIds.includes(wallId)))
    .flatMap((s) => parapetEdges(model, s))
    .filter((p) => p.wall.id === wallId);
}

/** Je materiál hydroizolace? (šrafa „izolace proti vodě“ nebo priorita spojování hydroizolace) */
function isMembrane(model: Model, materialId: Id): boolean {
  const m = model.materials[materialId];
  return !!m && (m.hatchId === 'hatch.izolace-voda' || m.joinLevelId === 'join-membrane');
}

/** Index vrstvy hydroizolace ve skladbě desky (nejvyšší taková vrstva), −1 = skladba ji nemá. */
export function membraneLayer(model: Model, slab: Slab): number {
  const { layers } = slabLayerStack(model, slab);
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (l && isMembrane(model, l.materialId)) return i;
  }
  return -1;
}

/** Výška vytažení hydroizolace nad povrch střechy z typu desky (mm). */
export function slabUpturn(model: Model, slab: Slab): number {
  return model.slabTypes[slab.typeId]?.upturn ?? DEFAULT_UPTURN;
}

/** Pochozí střecha (příznak typu desky). */
export function slabWalkable(model: Model, slab: Slab): boolean {
  return model.slabTypes[slab.typeId]?.walkable === true;
}
