// Dočasné kóty volného zábradlí: kolmo od osy nejdelšího přímého úseku k líci stěny, hraně desky, otvoru v desce nebo
// k rovnoběžnému volnému zábradlí. Posouvá se celá trasa. Hostované zábradlí polohu nemá, drží ho hostitel.
import type { Vec2 } from '../geometry/index.ts';
import { dist } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Railing } from '../railing/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { Obstacle, PieceGap } from '../temp-dims/types.ts';
import { parallelTo } from './axes.ts';
import { slabObstacles } from './drain.ts';
import { wallFaces } from './walls.ts';

/** Zábradlí stojí na desce, jejíž povrch je od jeho paty nejvýš tak daleko (mm). */
const ON_SLAB = 300;

/** Přímé úseky trasy; null = některý úsek má hostitele. */
function freeSegments(r: Railing): [Vec2, Vec2][] | null {
  const out: [Vec2, Vec2][] = [];
  for (const s of r.segments) {
    if (s.kind !== 'free') return null;
    s.points.slice(1).forEach((b, i) => out.push([s.points[i] as Vec2, b]));
  }
  return out;
}

export const isFreeRailing = (r: Railing) => !!freeSegments(r)?.length;

export function railingGaps(m: Model, r: Railing, around: Model): PieceGap[] {
  const segments = freeSegments(r);
  if (!segments?.length) return [];
  const [a, b] = segments.reduce((x, y) => (dist(...y) > dist(...x) + 1 ? y : x));
  const len = dist(a, b);
  if (len < 1) return [];
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const foot = (around.storeys[r.storeyId]?.elevation ?? 0) + r.baseOffset;
  const slabs = allSlabs(around)
    .filter((s) => s.storeyId === r.storeyId && s.variant.kind === 'main')
    .filter((s) => Math.abs(slabLevels(around, s).top - foot) < ON_SLAB)
    .flatMap((s) => slabObstacles(around, s));
  const others = Object.values(around.railings).flatMap((x): Obstacle[] => {
    if (x.id === r.id || x.storeyId !== r.storeyId || x.variant.kind !== 'main') return [];
    const target = { kind: 'railing', id: x.id } as const;
    return (freeSegments(x) ?? []).map((s) => ({ target, edges: facingEdges(s), z: null, near: 0 }));
  });
  const all = [...wallFaces(around, r.storeyId), ...slabs, ...others];
  const piece = {
    storeyId: r.storeyId,
    // Vlevo / vpravo při pohledu po trase, jako u trámu.
    angle: (Math.atan2(u.y, u.x) * 180) / Math.PI - 90,
    parts: [{ outline: [a, b], z0: 0, z1: 0 }],
    own: new Set([r.id]),
    line: true,
  };
  const isParallel = parallelTo(u);
  const main = pieceGaps(
    piece,
    all.map((o) => ({ ...o, edges: o.edges.filter(isParallel) })),
  );
  // Šikmé zábradlí bez rovnoběžného souseda: kolmo k nejbližšímu místu.
  const sides = new Set(main.map((g) => g.side));
  return [...main, ...pieceGaps(piece, all).filter((g) => !sides.has(g.side))];
}
