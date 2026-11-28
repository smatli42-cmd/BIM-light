// Stěna oříznutá střechou (střechy S3): půdorys vrstvy (nebo celé stěny) rozdělený podle rovin spodního
// líce střechy na hranoly se svislými boky, rovným spodkem a šikmým vrškem (rovina střechy + odsazení).
// Mimo půdorys střechy má hranol rovný vršek podle výšky stěny. Ze stejných hranolů čte půdorys, řez,
// pohled, 3D, výkazy i IFC – jedna geometrie pro všechny výstupy.
import { clipRect, difference, planePolygon, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import type { TopStop } from './beam-stops.ts';
import { flatPlane, zAt, type RoofFace, type ZPlane } from './underside.ts';

export interface Prism {
  /** Půdorys hranolu (proti směru hodin, bez děr). */
  readonly polygon: readonly Vec2[];
  readonly bottom: number;
  /** Vršek hranolu (u rovného vršku a = b = 0). */
  readonly top: ZPlane;
}

const BIG = 1e7;
const EPS = 1;

/** Polorovina {q : zAt(p, q) ≥ level} jako velký čtyřúhelník; null = celá rovina / nic. */
function halfPlane(p: ZPlane, level: number): Vec2[] | 'all' | 'none' {
  const g = Math.hypot(p.a, p.b);
  if (g < 1e-12) return p.c >= level ? 'all' : 'none';
  const n = { x: p.a / g, y: p.b / g };
  const t = { x: -n.y, y: n.x };
  const k = (level - p.c) / g;
  const o = { x: n.x * k, y: n.y * k };
  const at = (s: number, r: number) => ({ x: o.x + t.x * s + n.x * r, y: o.y + t.y * s + n.y * r });
  return [at(-BIG, 0), at(BIG, 0), at(BIG, BIG), at(-BIG, BIG)];
}

/** Část ploch, kde je rovina nad / pod úrovní. */
export function aboveLevel(polys: readonly PlanePolygon[], p: ZPlane, level: number): PlanePolygon[] {
  const h = halfPlane(p, level);
  if (h === 'all') return [...polys];
  if (h === 'none') return [];
  return clipRect(polys, h);
}

const outer = (polys: readonly PlanePolygon[]) =>
  polys.map((p) => p.outer).filter((o) => o.length >= 3 && Math.abs(signedArea(o)) > EPS);

/**
 * Hranoly z půdorysu `polygons` (spodek `bottom`): pod trámem, který na stěně leží (`stops`), vršek =
 * spodní líc trámu; pod plochami střechy vršek = rovina + `offset`, mimo střechu vršek `flatTop`. Části,
 * kde by vršek byl pod spodkem, vypadnou.
 */
export function roofPrisms(
  faces: readonly RoofFace[],
  polygons: readonly (readonly Vec2[])[],
  bottom: number,
  flatTop: number,
  offset: number,
  stops: readonly TopStop[] = [],
): Prism[] {
  const loops = polygons.filter((p) => p.length >= 3);
  const first = loops[0];
  if (!first) return [];
  let base = union(planePolygon(first), loops.slice(1));
  const out: Prism[] = [];
  for (const st of stops) {
    if (st.z <= bottom + EPS) continue;
    const top = flatPlane(st.z);
    for (const polygon of outer(clipRect(base, st.polygon))) out.push({ polygon, bottom, top });
    base = difference(base, [st.polygon]);
  }
  for (const f of faces) {
    const top = { a: f.a, b: f.b, c: f.c + offset };
    const under = aboveLevel(clipRect(base, f.polygon), top, bottom + EPS);
    for (const polygon of outer(under)) out.push({ polygon, bottom, top });
  }
  if (flatTop > bottom + EPS) {
    const rest = difference(
      base,
      faces.map((f) => f.polygon),
    );
    for (const polygon of outer(rest)) out.push({ polygon, bottom, top: flatPlane(flatTop) });
  }
  return out;
}

/** Nejnižší a nejvyšší bod vršku hranolů (mm). */
export function prismTopRange(prisms: readonly Prism[]): { min: number; max: number } | null {
  if (!prisms.length) return null;
  const zs = prisms.flatMap((p) => p.polygon.map((q) => zAt(p.top, q)));
  return { min: Math.min(...zs), max: Math.max(...zs) };
}

/** Objem hranolu (mm³): plocha × výška v těžišti (vršek je rovina, takže přesně). */
export function prismVolume(p: Prism): number {
  const pts = p.polygon;
  let a = 0;
  let cx = 0;
  let cy = 0;
  pts.forEach((q, i) => {
    const r = pts[(i + 1) % pts.length] as Vec2;
    const k = q.x * r.y - r.x * q.y;
    a += k;
    cx += (q.x + r.x) * k;
    cy += (q.y + r.y) * k;
  });
  if (Math.abs(a) < 1e-9) return 0;
  const c = { x: cx / (3 * a), y: cy / (3 * a) };
  return Math.abs(a / 2) * Math.max(0, zAt(p.top, c) - p.bottom);
}

/** Půdorys hranolů, kde je vršek nad úrovní (proříznuté rovinou řezu), a zbytek pod ní. */
export function prismsAtLevel(prisms: readonly Prism[], level: number): { above: Vec2[][]; below: Vec2[][] } {
  const above: Vec2[][] = [];
  const below: Vec2[][] = [];
  for (const p of prisms) {
    const poly = planePolygon(p.polygon);
    const up = aboveLevel(poly, p.top, level);
    above.push(...outer(up).map((o) => [...o]));
    below.push(
      ...outer(
        difference(
          poly,
          up.map((u) => u.outer),
        ),
      ).map((o) => [...o]),
    );
  }
  return { above, below };
}

/**
 * Hranoly omezené stropem `z1` (pás tělesa s otvory ve 3D): kde je vršek nad z1, zůstane rovný pás do z1
 * (`flat`, půdorysy), jinde šikmý hranol (`sloped`).
 */
export function capPrisms(prisms: readonly Prism[], z1: number): { flat: Vec2[][]; sloped: Prism[] } {
  const flat: Vec2[][] = [];
  const sloped: Prism[] = [];
  for (const p of prisms) {
    const poly = planePolygon(p.polygon);
    const up = aboveLevel(poly, p.top, z1);
    flat.push(...outer(up).map((o) => [...o]));
    const rest = difference(
      poly,
      up.map((u) => u.outer),
    );
    for (const polygon of outer(rest)) sloped.push({ ...p, polygon });
  }
  return { flat, sloped };
}
