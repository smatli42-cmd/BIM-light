// Půdorysné průměty dílů vlastní šablony (navrh-p2b-sablony 4.5, PS4): každý díl jako jedna nebo víc
// „jednotek“ s obrysem shora a výškou horní plochy. Válec a obrys s osou z = jejich obrys, zaoblený kvádr =
// obdélník se zaoblenými rohy, vytažení s osou x / y po konvexních kusech (schod boku křesla je pak vidět),
// profil po dráze = sjednocený průmět kusů trubky (bez čar ve spojích), ostatní obdélník.
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { convexHull } from '../outline2d/union.ts';
import type { PartSolid } from './parts.ts';
import type { SolidPiece } from './shapes.ts';

/** Jednotka půdorysu: plocha shora (obrys + otvory) a výška horní / dolní plochy. */
export interface PlanUnit {
  readonly poly: PlanePolygon;
  readonly top: number;
  readonly bottom: number;
  /** Díl výřez (kreslí se jen obrys čárkovaně). */
  readonly cut: boolean;
}

/** Body oblouku rohu zaobleného kvádru na roh. */
const CORNER_SEGMENTS = 6;

const rectRing = (x: number, y: number, dx: number, dy: number): Vec2[] => [
  { x, y },
  { x: x + dx, y },
  { x: x + dx, y: y + dy },
  { x, y: y + dy },
];

/** Obdélník se zaoblenými rohy (proti směru hodin). */
function roundedRing(s: PartSolid): Vec2[] {
  const r = Math.min(s.r, s.dx / 2, s.dy / 2);
  if (r <= 0) return rectRing(s.x, s.y, s.dx, s.dy);
  const corners = [
    { cx: s.x + s.dx - r, cy: s.y + r, a: -90 },
    { cx: s.x + s.dx - r, cy: s.y + s.dy - r, a: 0 },
    { cx: s.x + r, cy: s.y + s.dy - r, a: 90 },
    { cx: s.x + r, cy: s.y + r, a: 180 },
  ];
  return corners.flatMap(({ cx, cy, a }) =>
    Array.from({ length: CORNER_SEGMENTS + 1 }, (_, i) => {
      const t = ((a + (90 * i) / CORNER_SEGMENTS) * Math.PI) / 180;
      return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
    }),
  );
}

const zRange = (pcs: readonly SolidPiece[]) => {
  const zs = pcs.flatMap((p) => [...p.a, ...p.b].map((q) => q.z));
  return { top: Math.max(...zs), bottom: Math.min(...zs) };
};

const hullOf = (pc: SolidPiece): Vec2[] => convexHull([...pc.a, ...pc.b].map((q) => ({ x: q.x, y: q.y })));

const single = (s: PartSolid, ring: readonly Vec2[]): PlanUnit[] => [
  { poly: { outer: ring, holes: [] }, top: s.z + s.dz, bottom: s.z, cut: s.cut },
];

/** Jednotky půdorysu jednoho dílu. */
export function partUnits(s: PartSolid): PlanUnit[] {
  if (s.outline) return single(s, s.outline);
  const pcs = s.pieces ?? [];
  if (s.kind === 'extrusion' && pcs.length)
    return pcs.map((pc) => ({ poly: { outer: hullOf(pc), holes: [] }, ...zRange([pc]), cut: s.cut }));
  if (s.kind === 'pathProfile' && pcs.length) {
    const z = zRange(pcs);
    return unionRings(pcs.map(hullOf)).map((poly) => ({ poly, ...z, cut: s.cut }));
  }
  return single(s, s.r > 0 ? roundedRing(s) : rectRing(s.x, s.y, s.dx, s.dy));
}

/** Všechny obrysy plochy (vnější i otvory). */
export const ringsOf = (p: PlanePolygon): readonly (readonly Vec2[])[] => [p.outer, ...p.holes];
