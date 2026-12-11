// Plochy s povrchovou šrafou ve výkresu (navrh-povrchove-srafy 5–6, P2–P3, P5): plocha prvku (u, v)
// z surface-pattern/faces.ts se do pohledu, řezu nebo půdorysu převádí afinně: bod = o + u · a + v · b.
// Šikmá rovina je zkrácená. Tady i roviny střechy v prostoru (počátek okapu, osy u a v po spádu).
import type { Vec3 } from '../covering/frame.ts';
import { dot, norm, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import type { ElementFace } from '../surface-pattern/faces.ts';
import { toFrame, type SectionFrame } from './frame.ts';

/** Převod roviny plochy (u, v) do výkresu: bod = o + u · a + v · b. */
export interface ViewFace {
  readonly o: Vec2;
  readonly a: Vec2;
  readonly b: Vec2;
}

/** Pod tímto zkrácením je plocha skoro z boku – vzor se nekreslí. */
const EDGE_ON = 0.05;

const xy = (p: Vec3): Vec2 => ({ x: p.x, y: p.y });

/** Plocha prvku v pohledu / řezu: jen natočená k divákovi a ne z boku, jinak null. */
export function sectionViewFace(face: ElementFace, f: SectionFrame): ViewFace | null {
  if (dot(xy(face.n), f.look) > -EDGE_ON) return null;
  const a = { x: dot(xy(face.eu), f.right), y: face.eu.z };
  const b = { x: dot(xy(face.ev), f.right), y: face.ev.z };
  if (Math.abs(a.x * b.y - a.y * b.x) < EDGE_ON) return null;
  return { o: { x: toFrame(f, xy(face.origin)).u, y: face.origin.z }, a, b };
}

/** Plocha prvku v půdorysu (promítnutá shora). */
export const planViewFace = (face: ElementFace): ViewFace => ({
  o: xy(face.origin),
  a: xy(face.eu),
  b: xy(face.ev),
});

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
