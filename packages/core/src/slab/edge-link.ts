// Obrys desky z hran a jejich vazeb (návrh deska-sleduje-stěny 3.1, 3.2 body 5 a 9): navázaná hrana leží na
// čáře své stěny, volná hrana drží svou přímku; roh = průsečík sousedních hran nejbližší původnímu rohu
// (vedle volné hrany se navázaná prodlouží / zkrátí po své stěně). Oblouková hrana se znovu rozloží na body.
// Když obrys nejde spočítat (hrany se neprotnou, obrys se přetne, hrana zmizí), vrátí null – deska pak drží
// poslední platný obrys.
import {
  carrierOf,
  dist,
  intersectNearest,
  projectOnCarrier,
  tessellate,
  withEnd,
  type Carrier,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { edgePath, edgeSegmentCount, edgeStarts } from './edge-path.ts';
import { outlineError, signedArea } from './geometry.ts';
import type { Slab, SlabEdge } from './types.ts';

export interface EdgeShape {
  readonly outline: Vec2[];
  readonly edges: SlabEdge[];
}

/** Nejkratší hrana, která ještě je hranou (mm). */
const MIN_EDGE = 1;

interface Solved {
  /** Čára navázané hrany (orientovaná po obrysu), nebo null = volná. */
  readonly path: Path | null;
  readonly carrier: Carrier;
}

/** Konec hrany a a začátek hrany b v jejich rohu; liší se, jen když je mezi nimi schod. */
interface Corner {
  readonly end: Vec2;
  readonly start: Vec2;
}

/** Roh mezi hranami a → b; `old` = dosavadní roh. */
function corner(a: Solved, b: Solved, old: Vec2): Corner {
  const one = (p: Vec2): Corner => ({ end: p, start: p });
  if (!a.path && !b.path) return one(old);
  const x = intersectNearest(a.carrier, b.carrier, old);
  if (x) return one(x);
  // Rovnoběžné: zdi za sebou v jedné přímce. Leží-li jejich čáry jinde (jiná tloušťka), je mezi hranami schod.
  if (a.path && b.path) {
    const step = { end: projectOnCarrier(old, a.carrier), start: projectOnCarrier(old, b.carrier) };
    return dist(step.end, step.start) < MIN_EDGE ? one(step.start) : step;
  }
  // Volná rovnoběžná s navázanou: bod se jen přisune na čáru.
  return one(projectOnCarrier(old, (b.path ? b : a).carrier));
}

/** Body jedné hrany od rohu `start` k rohu `end` (bez koncového bodu). */
function edgePoints(e: Solved, start: Vec2, end: Vec2): Vec2[] {
  if (!e.path || e.path.kind === 'line') return [start];
  return tessellate(withEnd(withEnd(e.path, 'start', start), 'end', end)).slice(0, -1);
}

/** Obrys a hrany (s novým počtem úseček oblouků) z vazeb, nebo null. */
export function shapeFromEdges(
  model: Model,
  outline: readonly Vec2[],
  edges: readonly SlabEdge[],
): EdgeShape | null {
  if (!edges.length || edgeSegmentCount(edges) !== outline.length) return null;
  const n = outline.length;
  const starts = edgeStarts(edges);
  const at = (i: number) => outline[i % n] as Vec2;
  const solved: Solved[] = edges.map((e, i) => {
    const path = e.link ? edgePath(model, e.link) : null;
    if (path) return { path, carrier: carrierOf(path) };
    const k = starts[i] as number;
    return { path: null, carrier: carrierOf({ kind: 'line', start: at(k), end: at(k + 1) }) };
  });
  const m = edges.length;
  // corners[i] = roh na začátku hrany i (mezi hranou i − 1 a i).
  const corners = solved.map((e, i) => corner(solved[(i - 1 + m) % m] as Solved, e, at(starts[i] as number)));
  const out: Vec2[] = [];
  const next: SlabEdge[] = [];
  for (let i = 0; i < m; i++) {
    const { start } = corners[i] as Corner;
    const { end, start: after } = corners[(i + 1) % m] as Corner;
    if (dist(start, end) < MIN_EDGE) {
      // Schod mezi zdmi různé tloušťky na společném líci zmizel; navázaná hrana zmizet nesmí.
      if (solved[i]?.path || edges[i]?.detached) return null;
      continue;
    }
    const pts = edgePoints(solved[i] as Solved, start, end);
    out.push(...pts);
    const { segments: _s, ...e } = edges[i] as SlabEdge;
    next.push(pts.length > 1 ? { ...e, segments: pts.length } : e);
    if (after !== end) {
      out.push(end);
      next.push({});
    }
  }
  if (outlineError(out) || signedArea(out) <= 0) return null;
  return { outline: out, edges: next };
}

/** Stav vazby desky: ok, nebo cannotCompute (obrys z vazeb nejde spočítat – deska drží poslední tvar). */
export function slabLinkState(model: Model, s: Slab): 'ok' | 'cannotCompute' {
  if (s.link || !s.edges?.some((e) => e.link)) return 'ok';
  return shapeFromEdges(model, s.outline, s.edges) ? 'ok' : 'cannotCompute';
}
