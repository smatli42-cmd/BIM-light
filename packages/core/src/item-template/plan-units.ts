// Půdorysné průměty dílů vlastní šablony (navrh-p2b-sablony 4.5, PS4): každý díl jako jedna nebo víc
// „jednotek“ s obrysem shora a výškou horní plochy. Válec a obrys s osou z = jejich obrys, zaoblený kvádr =
// obdélník se zaoblenými rohy, vytažení s osou x / y po konvexních kusech (schod boku křesla je pak vidět),
// profil po dráze = sjednocený průmět kusů trubky (bez čar ve spojích), rotace a trubka (síť) = silueta shora
// a viditelné vyznačené hrany (okraj mísy), ostatní obdélník.
import { unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import {
  FULL_DEPTH,
  meshSilhouette,
  rayDepth,
  visibleEdges,
  type MeshView,
  type TriMesh,
} from '../mesh/index.ts';
import { convexHull } from '../outline2d/union.ts';
import type { PartSolid } from './parts.ts';
import type { SolidPiece } from './shapes.ts';

/** Jednotka půdorysu: plocha shora (obrys + otvory) a výška horní / dolní plochy. */
export interface PlanUnit {
  readonly poly: PlanePolygon;
  readonly top: number;
  readonly bottom: number;
  /** Výška povrchu v bodě (jen síť – otevřená mísa nezakrývá, co je v ní); null = mimo povrch. */
  readonly heightAt?: (p: Vec2) => number | null;
  /** Vyznačené hrany sítě vidět shora (lomené čáry, uzavřená končí začátkem). */
  readonly lines?: readonly (readonly Vec2[])[];
  /** Švy vidět shora; zakryté se nekreslí ani čárkovaně. */
  readonly seams?: readonly (readonly Vec2[])[];
  /** Šňůra lemu: nepatří do obrysu předmětu a zakrytá se nekreslí. */
  readonly cord?: true;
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

/** Pohled shora na síť. */
const TOP: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };

/** Těleso shora bez švů. */
function bodyOf(m: TriMesh) {
  const { seams: _, ...plain } = m;
  const shape = meshSilhouette(m, TOP, FULL_DEPTH);
  const ray = rayDepth(m, TOP, FULL_DEPTH.near);
  return { shape, ray, lines: visibleEdges(plain, TOP, ray, FULL_DEPTH, shape) };
}
/** Stejné těleso mají podrobnosti, které se liší jen švy (podle pole trojúhelníků). */
const BODIES = new WeakMap<TriMesh['triangles'], { m: TriMesh; body: ReturnType<typeof bodyOf> }>();
const isSame = (a: TriMesh, b: TriMesh) =>
  a.points === b.points && a.edges === b.edges && a.always === b.always && a.folds === b.folds;

function bodyFromTop(m: TriMesh) {
  const old = BODIES.get(m.triangles);
  if (old && isSame(old.m, m)) return old.body;
  const body = bodyOf(m);
  BODIES.set(m.triangles, { m, body });
  return body;
}

/** Síť shora: silueta (s otvory) a vyznačené hrany; hrany nese první plocha. */
function meshUnits(s: PartSolid, m: TriMesh): PlanUnit[] {
  const { shape, ray, lines } = bodyFromTop(m);
  const { seams: own } = m;
  const seams = own
    ? visibleEdges({ points: [], triangles: [], edges: [], seams: own }, TOP, ray, FULL_DEPTH, shape)
    : [];
  const heightAt = (p: Vec2) => {
    const d = ray(p);
    return d === null ? null : -d;
  };
  const base = {
    ...{ top: s.z + s.dz, bottom: s.z, cut: s.cut, heightAt },
    ...(s.cord && { cord: true as const }),
  };
  const marks = { ...(lines.length && { lines }), ...(seams.length && { seams }) };
  return shape.map((poly, i) => ({ poly, ...base, ...(!i && marks) }));
}

/** Jednotky půdorysu jednoho dílu. */
export function partUnits(s: PartSolid): PlanUnit[] {
  if (s.mesh) return meshUnits(s, s.mesh);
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
