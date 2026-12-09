// Čára stěny pro navázanou hranu desky (návrh deska-sleduje-stěny 3.1): reference (vnitřní líc, hranice
// jádra, osa, vnější líc – vždy vůči straně desky) + odsazení do desky. Čára je orientovaná po obrysu desky
// (proti směru hodin, deska vlevo), takže sousední hrany se dají rovnou protnout. Přímá i oblouková stěna
// (základ 23); lichoběžníková stěna dá šikmou čáru (`wallLine`).
import { arcData, cross, dist, norm, reversePath, sub, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CrossSection } from '../wall/layers.ts';
import { findWall } from '../wall/queries.ts';
import { wallLine } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import type { Slab, SlabEdge, SlabEdgeLink, SlabEdgeReference } from './types.ts';

/** Offset čáry `ref` od referenční čáry stěny (kladně doleva), když deska leží na straně `side`. */
export function referenceOffset(sec: CrossSection, side: 1 | -1, ref: SlabEdgeReference): number {
  const faces = [sec.faces.ref, sec.faces.opp];
  const core = sec.layers.filter((l) => l.layer.function === 'core').flatMap((l) => [l.from, l.to]);
  const near = (xs: number[]) => xs.reduce((a, b) => (side * b > side * a ? b : a));
  const far = (xs: number[]) => xs.reduce((a, b) => (side * b < side * a ? b : a));
  if (ref === 'axis') return sec.faces.axis;
  if (ref === 'face') return near(faces);
  if (ref === 'outerFace') return far(faces);
  return ref === 'core' ? near(core.length ? core : faces) : far(core.length ? core : faces);
}

/** Čára hrany na stěně `wall` (celá délka stěny), orientovaná po obrysu desky. */
export function wallEdgePath(
  model: Model,
  wall: Wall,
  link: Pick<SlabEdgeLink, 'reference' | 'offset' | 'side'>,
): Path {
  const line = wallLine(
    model,
    wall,
    (sec) => referenceOffset(sec, link.side, link.reference) + link.side * link.offset,
  );
  return link.side === 1 ? line : reversePath(line);
}

/** Čára navázané hrany podle první živé stěny vazby, nebo null (žádná stěna už není). */
export function edgePath(model: Model, link: SlabEdgeLink): Path | null {
  for (const id of link.wallIds) {
    const w = findWall(model, id);
    if (w) return wallEdgePath(model, w, link);
  }
  return null;
}

/** Vzdálenost bodu od čáry se znaménkem: kladně doleva od jejího směru (u oblouku i ke středu / od středu). */
export function leftDistance(path: Path, p: Vec2): number {
  if (path.kind === 'line' || Math.abs(path.bulge) < 1e-9) {
    const d = norm(sub(path.end, path.start));
    return cross(d, sub(p, path.start));
  }
  const a = arcData(path);
  const r = dist(p, a.center);
  return a.sweep > 0 ? a.radius - r : r - a.radius;
}

/** Index prvního bodu obrysu každé hrany (hrana i má úsečky od starts[i] dál). */
export function edgeStarts(edges: readonly SlabEdge[]): number[] {
  let at = 0;
  return edges.map((e) => {
    const s = at;
    at += e.segments ?? 1;
    return s;
  });
}

/** Počet úseček obrysu, které hrany pokrývají (musí být rovný počtu bodů obrysu). */
export const edgeSegmentCount = (edges: readonly SlabEdge[]): number =>
  edges.reduce((n, e) => n + (e.segments ?? 1), 0);

/** Úsečky obrysu, které uživatel odpojil (zámek) – po úpravě tvaru se podle nich odpojení zachová. */
export function detachedSegments(s: Slab): [Vec2, Vec2][] {
  const edges = s.edges ?? [];
  if (edgeSegmentCount(edges) !== s.outline.length) return [];
  const starts = edgeStarts(edges);
  const n = s.outline.length;
  return edges.flatMap((e, i) => {
    if (!e.detached) return [];
    const k = starts[i] as number;
    return Array.from({ length: e.segments ?? 1 }, (_, j): [Vec2, Vec2] => [
      s.outline[(k + j) % n] as Vec2,
      s.outline[(k + j + 1) % n] as Vec2,
    ]);
  });
}

/**
 * Jde deska ve výběru za stěnami, místo aby se posunula sama (návrh deska-sleduje-stěny 3.2 bod 7)? Ano,
 * když je vázaná na místnost, nebo když některá navázaná hrana visí na stěně, která ve výběru není.
 */
export function followsWalls(s: Slab, selectedWalls: ReadonlySet<Id>): boolean {
  if (s.link) return true;
  return (s.edges ?? []).some((e) => e.link?.wallIds.some((id) => !selectedWalls.has(id)));
}

/** Body každé hrany po obrysu včetně koncového (oblouková hrana má víc úseček). */
export function edgePolylines(s: Slab): Vec2[][] {
  const edges = s.edges ?? [];
  if (edgeSegmentCount(edges) !== s.outline.length) return [];
  const starts = edgeStarts(edges);
  const n = s.outline.length;
  return edges.map((e, i) => {
    const k = starts[i] as number;
    return Array.from({ length: (e.segments ?? 1) + 1 }, (_, j) => s.outline[(k + j) % n] as Vec2);
  });
}
