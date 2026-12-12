// Kde je atika (STAV-plocha-strecha P2, Rozhodl Code 1): hrana desky s funkcí Střecha navázaná na stěnu
// (uložený vztah SlabEdgeLink, základ 24), jejíž vršek je nad povrchem střechy. Odtud vytažení hydroizolace,
// strana „dovnitř“ oplechování a kontrola výšky atiky.
import { add, dist, dot, mid, mul, sub, type Vec2 } from '../geometry/index.ts';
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

/** Část úsečky a → b podél stěny (průmět její referenční čáry na úsečku); null = stěna u ní neleží. */
function alongWall(a: Vec2, b: Vec2, wall: Wall): [Vec2, Vec2] | null {
  const d = sub(b, a);
  const l2 = dot(d, d);
  const t = (p: Vec2) => dot(sub(p, a), d) / l2;
  const [t0, t1] = [t(wall.path.start), t(wall.path.end)].sort((x, y) => x - y) as [number, number];
  const [s0, s1] = [Math.max(0, t0), Math.min(1, t1)];
  if (s1 - s0 < 1e-6) return null;
  return [add(a, mul(d, s0)), add(a, mul(d, s1))];
}

/** Úseky hrany u jednotlivých stěn vazby (hrana může vést po víc stěnách za sebou). */
function edgeWalls(model: Model, wallIds: readonly Id[], a: Vec2, b: Vec2): [Wall, Vec2, Vec2][] {
  const walls = wallIds.flatMap((id) => findWall(model, id) ?? []);
  if (walls.length === 1) return [[walls[0] as Wall, a, b]];
  return walls.flatMap((w) => {
    const part = alongWall(a, b, w);
    return part ? [[w, ...part] as [Wall, Vec2, Vec2]] : [];
  });
}

/** Hrany střechy u atik (stěny navázané hranou, s vrškem nad povrchem). Jen deska s funkcí Střecha. */
export function parapetEdges(model: Model, slab: Slab): ParapetEdge[] {
  if (slab.slabFunction !== 'roof') return [];
  return (slab.edges ?? []).flatMap((e, i) => {
    const link = e.link;
    if (!link) return [];
    return edgeSegments(slab, i)
      .flatMap(([p, q]) => (dist(p, q) < 1 ? [] : edgeWalls(model, link.wallIds, p, q)))
      .flatMap(([wall, a, b]) => {
        const wallTop = wallHeight(model, wall).top;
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
