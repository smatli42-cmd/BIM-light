// Plochy s povrchovou šrafou v pohledu a řezu (navrh-povrchove-srafy 5–6, etapa P2): líc stěny a rovina
// střechy natočené k divákovi. Rovina plochy (u, v) se do výkresu převádí afinně: bod = o + u · a + v · b.
// Líc stěny: u po líci zleva, v od spodku stěny (počátek levý dolní roh, Rozhodl Code 6). Rovina střechy:
// u podél okapu od jeho začátku, v po spádu nahoru (tabulka počátků, navrh 6) – šikmá rovina je zkrácená.
import type { Vec3 } from '../covering/frame.ts';
import { dot, leftNormal, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { toFrame, type SectionFrame } from './frame.ts';

/** Plocha natočená k divákovi: materiál, převod roviny do výkresu, případně obrys plochy v rovině (u, v). */
export interface ViewFace {
  readonly materialId: Id;
  readonly o: Vec2;
  readonly a: Vec2;
  readonly b: Vec2;
  /** Obrys plochy v rovině (u, v) – u střechy horní líc roviny (silueta obsahuje i čelo a podhled). */
  readonly region?: readonly Vec2[];
}

/** Pod tímto zkrácením je plocha skoro z boku – vzor se nekreslí. */
const EDGE_ON = 0.05;

/** Líc přímé stěny natočený k divákovi (oblouková stěna zatím ne), nebo null; o.x = levý konec ref. čáry. */
export function wallViewFace(model: Model, wall: Wall, f: SectionFrame): ViewFace | null {
  if (wall.path.kind !== 'line') return null;
  const d = norm(sub(wall.path.end, wall.path.start));
  const facing = dot(leftNormal(d), f.look);
  const k = Math.abs(dot(d, f.right));
  if (Math.abs(facing) < EDGE_ON || k < EDGE_ON) return null;
  const { layers } = wallSection(model, wall);
  const first = layers[0];
  const last = layers[layers.length - 1];
  if (!first || !last) return null;
  // Vlevo od směru kreslení je strana s větším odsazením; vidět je ta, jejíž normála míří k divákovi.
  const refOnLeft = first.from > last.to;
  const leftSeen = facing < 0;
  const layer = leftSeen === refOnLeft ? first.layer : last.layer;
  const ua = toFrame(f, wall.path.start).u;
  const ub = toFrame(f, wall.path.end).u;
  const o = { x: Math.min(ua, ub), y: wallHeight(model, wall).bottom };
  return { materialId: layer.materialId, o, a: { x: k, y: 0 }, b: { x: 0, y: 1 } };
}

const v3sub = (p: Vec3, q: Vec3): Vec3 => ({ x: p.x - q.x, y: p.y - q.y, z: p.z - q.z });
const v3dot = (p: Vec3, q: Vec3) => p.x * q.x + p.y * q.y + p.z * q.z;

/** Rovina střechy v prostoru: počátek okapu (horní líc krytiny), osy u (okap) a v (po spádu), obrys v (u, v). */
export interface RoofPlaneBasis {
  readonly materialId: Id;
  readonly origin: Vec3;
  readonly eu: Vec2;
  readonly ev: Vec3;
  /** Jednotková normála nahoru. */
  readonly normal: Vec3;
  readonly region: readonly Vec2[];
}

/** Horní líce rovin střechy (materiál = krytina, poslední vrstva skladby); `edge` = index okapové hrany. */
export function roofPlaneBases(model: Model, roof: Roof): (RoofPlaneBasis & { edge: number })[] {
  const layers = roofLayers(model, roof);
  const materialId = layers[layers.length - 1]?.materialId;
  if (!materialId) return [];
  const offset = roofLayerOffsets(layers).at(-1) ?? 0;
  return roofGeometry(model, roof).planes.flatMap((plane) => {
    const [e0, e1] = plane.polygon;
    const n = plane.normal;
    const h = Math.hypot(n.x, n.y);
    if (!e0 || !e1 || h < 1e-9) return [];
    // Osa u = okap, osa v = po spádu nahoru (v rovině, kolmo k okapu).
    const eu = norm({ x: e1.x - e0.x, y: e1.y - e0.y });
    const ev: Vec3 = { x: (-n.x / h) * n.z, y: (-n.y / h) * n.z, z: h };
    const eu3: Vec3 = { x: eu.x, y: eu.y, z: 0 };
    const region = plane.polygon.map((q) => ({ x: v3dot(v3sub(q, e0), eu3), y: v3dot(v3sub(q, e0), ev) }));
    const origin = { ...e0, z: e0.z + offset / n.z };
    return [{ edge: plane.edge, materialId, origin, eu, ev, normal: n, region }];
  });
}

/** Rovina střechy natočená k divákovi pohledu, nebo null (z boku, odvrácená). */
export function roofViewFace(model: Model, roof: Roof, edge: number, f: SectionFrame): ViewFace | null {
  const r = roofPlaneBases(model, roof).find((p) => p.edge === edge);
  if (!r || r.normal.x * f.look.x + r.normal.y * f.look.y > -EDGE_ON) return null;
  const a = { x: dot(r.eu, f.right), y: 0 };
  const b = { x: r.ev.x * f.right.x + r.ev.y * f.right.y, y: r.ev.z };
  if (Math.abs(a.x * b.y) < EDGE_ON) return null;
  const o = { x: toFrame(f, r.origin).u, y: r.origin.z };
  return { materialId: r.materialId, o, a, b, region: r.region };
}

/** Bod výkresu → rovina plochy (u, v). */
export function toFace(face: ViewFace, p: Vec2): Vec2 {
  const { a, b } = face;
  const det = a.x * b.y - a.y * b.x;
  const x = p.x - face.o.x;
  const y = p.y - face.o.y;
  return { x: (x * b.y - y * b.x) / det, y: (a.x * y - a.y * x) / det };
}

/** Rovina plochy (u, v) → bod výkresu. */
export const toView = (face: ViewFace, p: Vec2): Vec2 => ({
  x: face.o.x + p.x * face.a.x + p.y * face.b.x,
  y: face.o.y + p.x * face.a.y + p.y * face.b.y,
});
