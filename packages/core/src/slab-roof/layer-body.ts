// Těleso jedné vrstvy napojeného stropu mezi výškami z0 a z1. Celý strop (bez úžlabí) je jeden hranol oříznutý
// všemi rovinami. Strop rozdělený podle rovin (zones.ts): v každé výšce je líc sjednocením částí; když mají spodní
// a horní líc stejné hrany, je vrstva zase jeden hranol beze spár, jinak se složí z dílků.
import type { Vec3 } from '../covering/frame.ts';
import { insidePolygons } from '../covering/clip-line.ts';
import { intersectPolys, unionRings, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { cleanRing, snapRing } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import { signedArea } from '../slab/geometry.ts';
import { clipPrismExactAll, type LayerPrism } from './clip.ts';
import type { HalfSpace, RoofJoint } from './joint.ts';
import type { CeilingZone } from './zones.ts';

export interface LayerPart extends LayerPrism {
  /** Bok dílku (hrana k → k + 1), za kterým strop pokračuje dalším dílkem; chybí = všechny boky jsou vnější. */
  readonly inner?: readonly boolean[];
}

export interface LayerBody {
  readonly bottom: readonly PlanePolygon[];
  readonly top: readonly PlanePolygon[];
  readonly parts: readonly LayerPart[];
}

/** Poloprostory, které platí pro vrstvu `layer` stropu (společná vrstva jen pokos, horní i líc střechy). */
export function ceilingKeeps(joints: readonly RoofJoint[], layer: number): HalfSpace[] {
  return joints.flatMap((j) => (layer < j.shared ? [j.slabKeep] : [j.slabKeep, j.slabUpperKeep]));
}

const at = (pts: readonly Vec2[], z: number): Vec3[] => pts.map((p) => ({ x: p.x, y: p.y, z }));
const plain = (pts: readonly Vec3[]): PlanePolygon[] => [
  { outer: pts.map((p) => ({ x: p.x, y: p.y })), holes: [] },
];

export function wholeLayer(
  zone: CeilingZone | undefined,
  layer: number,
  z0: number,
  z1: number,
): LayerBody | null {
  const outline = zone?.polygons[0]?.outer;
  if (!zone || !outline) return null;
  const parts = clipPrismExactAll(
    { bottom: at(outline, z0), top: at(outline, z1) },
    ceilingKeeps(zone.joints, layer),
  );
  const [p] = parts;
  // Rovina protne vrstvu po výšce (malý sklon): dílky se složí stejně jako u stropu rozděleného podle rovin.
  if (parts.length > 1) return splitLayer([zone], layer, z0, z1);
  return p ? { bottom: plain(p.bottom), top: plain(p.top), parts: [p] } : null;
}

const FAR = 1e6;

/** Půdorys poloprostoru ve výšce z: velký obdélník na straně, která zůstává. */
function halfPlane(h: HalfSpace, z: number, near: Vec2): Vec2[] {
  const l = Math.hypot(h.n.x, h.n.y);
  const n = { x: h.n.x / l, y: h.n.y / l };
  const d = (h.k - h.n.z * z) / l - (n.x * near.x + n.y * near.y);
  const o = { x: near.x + n.x * d, y: near.y + n.y * d };
  const p = (s: number, t: number) => ({ x: o.x - n.y * s + n.x * t, y: o.y + n.x * s + n.y * t });
  return [p(FAR, 0), p(FAR, FAR), p(-FAR, FAR), p(-FAR, 0)];
}

/** Líc vrstvy ve výšce z: sjednocení částí, každá oříznutá svými rovinami. */
function faceAt(zones: readonly CeilingZone[], layer: number, z: number): PlanePolygon[] {
  const cut = zones.map(({ polygons, joints }) => {
    const near = polygons[0]?.outer[0];
    return near
      ? ceilingKeeps(joints, layer).reduce<PlanePolygon[]>(
          (a, h) => intersectPolys(a, [{ outer: halfPlane(h, z, near), holes: [] }]),
          [...polygons],
        )
      : [];
  });
  const solid = unionRings(cut.flat().flatMap((p) => (p.holes.length ? [] : [snapRing(p.outer)])));
  const holed = cut.flat().filter((p) => p.holes.length);
  return unionAll(solid, holed).map((p) => ({ outer: cleanRing(p.outer), holes: p.holes.map(cleanRing) }));
}

/** Horní obrys pootočený tak, aby hrana k spodního a horního líce byla rovnoběžná; null = líce mají jiný tvar. */
export function matchedRing(bottom: readonly Vec2[], top: readonly Vec2[]): Vec2[] | null {
  const n = bottom.length;
  if (top.length !== n) return null;
  const turned = (s: number) => bottom.map((_, i) => top[(i + s) % n] as Vec2);
  const apart = (r: readonly Vec2[]) =>
    r.reduce((d, p, i) => d + Math.hypot(p.x - (bottom[i] as Vec2).x, p.y - (bottom[i] as Vec2).y), 0);
  const best = bottom.map((_, s) => turned(s)).reduce((a, b) => (apart(b) < apart(a) ? b : a));
  const dir = (r: readonly Vec2[], i: number) => {
    const [a, b] = [r[i] as Vec2, r[(i + 1) % n] as Vec2];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  const parallel = bottom.every((_, i) => {
    const [a, b] = [dir(bottom, i), dir(best, i)];
    return a.x * b.x + a.y * b.y > 0.99999;
  });
  return parallel ? best : null;
}

/** Vrstva stropu rozděleného podle rovin. */
export function splitLayer(zones: readonly CeilingZone[], layer: number, z0: number, z1: number): LayerBody {
  const bottom = faceAt(zones, layer, z0);
  const top = faceAt(zones, layer, z1);
  const simple = bottom.length === top.length && [...bottom, ...top].every((p) => !p.holes.length);
  const left = top.map((p) => p.outer);
  const pairs = simple
    ? bottom.map((b): LayerPart | null => {
        const i = left.findIndex((t) => matchedRing(b.outer, t));
        const t = i < 0 ? null : matchedRing(b.outer, left.splice(i, 1)[0] ?? []);
        return t && { bottom: at(b.outer, z0), top: at(t, z1) };
      })
    : [null];
  if (!pairs.includes(null)) return { bottom, top, parts: pairs as LayerPart[] };
  return { bottom, top, parts: pieces(zones, layer, z0, z1) };
}

/**
 * Dílky vrstvy: trojúhelníky částí přesně oříznuté jejich rovinami (hřeben křídla uvnitř tloušťky stropu rozdělí
 * dílek po výšce). Bok, za kterým strop pokračuje dalším dílkem, je vnitřní.
 */
function pieces(zones: readonly CeilingZone[], layer: number, z0: number, z1: number): LayerPart[] {
  const faces = new Map<number, PlanePolygon[]>();
  const middle = (p: LayerPrism) => {
    const z = ((p.bottom[0]?.z ?? z0) + (p.top[0]?.z ?? z1)) / 2;
    const face = faces.get(z) ?? faceAt(zones, layer, z);
    faces.set(z, face);
    return face;
  };
  return zones.flatMap(({ polygons, joints }) =>
    polygons.flatMap((p) => {
      const pts = [p.outer, ...p.holes].flat();
      return triangulateShape(p.outer, p.holes).flatMap((t) => {
        const cw = t.map((i) => pts[i] as Vec2);
        const tri = signedArea(cw) < 0 ? cw.reverse() : cw;
        const prism = { bottom: at(tri, z0), top: at(tri, z1) };
        return clipPrismExactAll(prism, ceilingKeeps(joints, layer)).map((part) => ({
          ...part,
          inner: innerSides(part, middle(part)),
        }));
      });
    }),
  );
}

/** Boky dílku, které mají v polovině výšky strop po obou stranách (1 mm od boku). */
function innerSides({ bottom, top }: LayerPrism, face: readonly PlanePolygon[]): boolean[] {
  const mid = bottom.map((b, i) => ({
    x: (b.x + (top[i] as Vec3).x) / 2,
    y: (b.y + (top[i] as Vec3).y) / 2,
  }));
  return mid.map((a, i) => {
    const b = mid[(i + 1) % mid.length] as Vec2;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: (b.y - a.y) / l, y: -(b.x - a.x) / l };
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return [1, -1].every((s) => insidePolygons({ x: m.x + n.x * s, y: m.y + n.y * s }, face));
  });
}
