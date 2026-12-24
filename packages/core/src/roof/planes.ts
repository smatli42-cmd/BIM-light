// Roviny střechy z modelu (rozhodnutí 11, návrh S1): kostra obrysu referenční čáry (skeleton.ts), přesahy
// prodlouží roviny za referenční čáru (obrys a hranice rovin v bounds.ts),
// okap = výška ref. čáry − přesah × tg sklonu. Výsledek čte kresba, řez, 3D, dotaz roof.planes a později krov.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { planeBounds, planeOutline, type RoofBound } from './bounds.ts';
import { faceLoop, loopArea, simplifyLoop, stepLoop } from './faces.ts';
import { straightSkeleton, type Vec3 } from './skeleton.ts';
import { roofEdgeLines, stepLine, type EdgeLine } from './edge-lines.ts';
import { effectiveEdges } from './corners.ts';
import { splitHalfHip } from './halfhip.ts';
import { classifyLines, type RoofLine } from './lines.ts';
import type { Roof } from './types.ts';

export type { RoofBound } from './bounds.ts';

export interface RoofPlane {
  /** Index hrany obrysu, ze které rovina vychází. */
  readonly edge: number;
  readonly slope: number;
  /** Obrys v referenční rovině (absolutní z), proti směru hodin v půdorysu, začíná okapem. */
  readonly polygon: readonly Vec3[];
  /** Hranice: `bounds[k]` = úsečka `polygon[k] → polygon[k+1]`. */
  readonly bounds: readonly RoofBound[];
  /** Jednotková normála nahoru. */
  readonly normal: Vec3;
  /** Výška okapu v referenční rovině (absolutní, mm). */
  readonly eaveZ: number;
  /** Plocha v rovině (mm²). */
  readonly area: number;
}

export interface RoofGable {
  /** Hrana obrysu; index od počtu hran výš = štítek odskoku (`steps`). */
  readonly edge: number;
  /** Svislý trojúhelník (lichoběžník) štítu v referenční čáře, absolutní z. */
  readonly polygon: readonly Vec3[];
}

export interface RoofGeometry {
  /** Absolutní výška referenční čáry. */
  readonly refZ: number;
  readonly planes: readonly RoofPlane[];
  readonly lines: readonly RoofLine[];
  readonly gables: readonly RoofGable[];
  readonly edges: readonly EdgeLine[];
  /** Svislé štítky mezi rovnoběžnými okapy různého sklonu (odskok půdorysu). */
  readonly steps: readonly EdgeLine[];
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Výška referenční roviny hrany i v bodě půdorysu. */
export function planeZ(g: Pick<RoofGeometry, 'refZ' | 'edges'>, i: number, q: Vec2): number {
  const e = g.edges[i] as EdgeLine;
  return g.refZ + e.lift + e.tan * (dot(e.n, q) - e.c);
}

/** Mezipaměť: střecha je neměnný objekt, geometrie závisí jen na ní a výšce podlaží (skeleton je drahý). */
const cache = new WeakMap<Roof, { refZ: number; geo: RoofGeometry }>();

export function roofGeometry(model: Model, roof: Roof): RoofGeometry {
  const refZ = (model.storeys[roof.storeyId]?.elevation ?? 0) + roof.refOffset;
  const hit = cache.get(roof);
  if (hit && hit.refZ === refZ) return hit.geo;
  const geo = computeGeometry(roof, refZ);
  cache.set(roof, { refZ, geo });
  return geo;
}

function computeGeometry(roof: Roof, refZ: number): RoofGeometry {
  const edges = effectiveEdges(roofEdgeLines(roof));
  const pts = roof.outline;
  const sk = straightSkeleton(
    pts,
    edges.map((e) => (e.gable && !e.halfhip ? 0 : 1 / e.tan)),
    edges.map((e) => e.lift),
  );
  const steps = sk.steps.map((s) => stepLine(s.d, s.n, s.c));
  const g = { refZ, edges, steps };
  const loops = [
    ...pts.map((_, i) => faceLoop(sk, pts, i)),
    ...steps.map((_, k) => stepLoop(sk, pts.length + k)),
  ];
  return { ...g, ...facesOf(g, loops) };
}

type Walls = Pick<RoofGeometry, 'refZ' | 'edges' | 'steps'>;

/** Roviny a štíty ze smyček kostry (z = výška nad referenční čárou). */
function facesOf(g: Walls, loops: readonly (Vec3[] | null)[]) {
  const planes: RoofPlane[] = [];
  const gables: RoofGable[] = [];
  const gable = (edge: number, wall: readonly Vec3[]) => {
    if (Math.max(...wall.map((p) => p.z)) > 1)
      gables.push({ edge, polygon: simplifyLoop(wall).map((p) => ({ ...p, z: g.refZ + p.z })) });
  };
  loops.forEach((loop, i) => {
    if (!loop) return;
    const e = g.edges[i];
    const part = e?.halfhip ? splitHalfHip(loop, e.lift) : null;
    if (!e || e.gable) gable(i, part ? part.gable : loop);
    if (!e || (e.gable && !part)) return;
    planes.push(planeOf(g, loops, i, part ? part.hip : loop));
  });
  return { planes, gables, lines: classifyLines(planes, g.edges, g) };
}

function planeOf(g: Walls, loops: readonly (Vec3[] | null)[], i: number, loop: readonly Vec3[]): RoofPlane {
  const e = g.edges[i] as EdgeLine;
  const b = planeBounds(g, loops, i, loop);
  const { pts, bounds } = planeOutline(g, loops, i, b.face, b.bounds);
  const polygon = pts.map((q) => ({ x: q.x, y: q.y, z: planeZ(g, i, q) }));
  const sec = Math.sqrt(1 + e.tan * e.tan);
  const normal = { x: (-e.tan * e.n.x) / sec, y: (-e.tan * e.n.y) / sec, z: 1 / sec };
  const area = Math.abs(loopArea(polygon)) * sec;
  const eaveZ = e.halfhip ? (polygon[0]?.z ?? g.refZ) : g.refZ - e.overhang * e.tan;
  return { edge: i, slope: e.slope, polygon, bounds, normal, eaveZ, area };
}

export { rad };
