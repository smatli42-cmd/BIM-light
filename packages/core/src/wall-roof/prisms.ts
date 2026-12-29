// Stěna oříznutá střechou (střechy S3): půdorys vrstvy (nebo celé stěny) rozdělený podle rovin spodního
// líce střechy na hranoly se svislými boky, rovným spodkem a šikmým vrškem (rovina střechy + odsazení).
// Mimo půdorys střechy má hranol rovný vršek podle výšky stěny. Ze stejných hranolů čte půdorys, řez,
// pohled, 3D, výkazy i IFC – jedna geometrie pro všechny výstupy.
import {
  clipRect,
  difference,
  differenceNear,
  planePolygon,
  polygonsArea,
  union,
  type PlanePolygon,
} from '../covering/polygon.ts';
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
  /** Šikmý spodek (stěna stojí na horním líci střechy – vikýř); chybí = rovný spodek `bottom`. */
  readonly base?: ZPlane;
}

/** Výška spodku hranolu v bodě půdorysu. */
export const baseAt = (p: Prism, q: Vec2): number => (p.base ? zAt(p.base, q) : p.bottom);

/** Rovný spodek jako rovina (pro společné výpočty se šikmým spodkem). */
export const basePlane = (p: Prism): ZPlane => p.base ?? flatPlane(p.bottom);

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

/**
 * Díra v půdorysu (trám uprostřed tloušťky stěny) se otevře: plocha se rozdělí přímkou středem díry po její
 * delší straně, protože hranol díru neumí.
 */
function openHoles(p: PlanePolygon): PlanePolygon[] {
  const hole = p.holes[0];
  if (!hole) return [p];
  let [len, dir] = [0, { x: 1, y: 0 }];
  hole.forEach((a, i) => {
    const b = hole[(i + 1) % hole.length] as Vec2;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l > len) [len, dir] = [l, { x: (b.x - a.x) / l, y: (b.y - a.y) / l }];
  });
  const n = hole.length;
  const mid = { x: hole.reduce((s, q) => s + q.x / n, 0), y: hole.reduce((s, q) => s + q.y / n, 0) };
  const side: ZPlane = { a: -dir.y, b: dir.x, c: dir.y * mid.x - dir.x * mid.y };
  const back: ZPlane = { a: -side.a, b: -side.b, c: -side.c };
  return [side, back].flatMap((h) => aboveLevel([p], h, 0)).flatMap(openHoles);
}

const outer = (polys: readonly PlanePolygon[]) =>
  polys
    .flatMap(openHoles)
    .map((p) => p.outer)
    .filter((o) => o.length >= 3 && Math.abs(signedArea(o)) > EPS);

/** Rozdíl rovin a − b (vršek nad spodkem = kladný). */
const minus = (a: ZPlane, b: ZPlane): ZPlane => ({ a: a.a - b.a, b: a.b - b.b, c: a.c - b.c });

/**
 * Spodek na horním líci střechy (`baseFaces` + odsazení): nad plochou střechy dostane hranol šikmý spodek
 * a zůstane jen část, kde je vršek nad spodkem; mimo střechu rovný spodek.
 */
export function onBase(prisms: readonly Prism[], baseFaces: readonly RoofFace[], offset: number): Prism[] {
  if (!baseFaces.length) return [...prisms];
  const out: Prism[] = [];
  for (const p of prisms) {
    let rest = planePolygon(p.polygon);
    for (const f of baseFaces) {
      const base = { a: f.a, b: f.b, c: f.c + offset };
      const part = aboveLevel(clipRect(rest, f.polygon), minus(p.top, base), EPS);
      // Spodek nikdy pod rovným spodkem (pásy 3D od parapetu výš se nepřekryjí).
      const high = aboveLevel(part, base, p.bottom);
      for (const polygon of outer(high)) out.push({ ...p, polygon, base });
      for (const polygon of outer(difference(part, outer(high)))) out.push({ ...p, polygon });
      rest = difference(rest, [f.polygon]);
    }
    for (const polygon of outer(rest)) out.push({ ...p, polygon });
  }
  return out;
}

/** Proužky půdorysu užší než tohle (mm) jsou jen nepřesnost výpočtu (líc trámu v líci stěny nebo vrstvy). */
const SLIVER = 0.5;

const perimeter = (r: readonly Vec2[]): number =>
  r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return s + Math.hypot(q.x - p.x, q.y - p.y);
  }, 0);

const isSliver = (p: PlanePolygon): boolean => (2 * polygonsArea([p])) / perimeter(p.outer) <= SLIVER;

/** Kousky ploch po ořezu trámem bez proužků u jeho líce; vrstva sama tak tenká (fólie) zůstane. */
const pieces = (base: readonly PlanePolygon[], cut: (p: PlanePolygon) => PlanePolygon[]): PlanePolygon[] =>
  base.flatMap((p) => (isSliver(p) ? cut(p) : cut(p).filter((x) => !isSliver(x))));
const withoutStop = (base: readonly PlanePolygon[], stop: readonly Vec2[]): PlanePolygon[] =>
  pieces(base, (p) => difference([p], [stop]));
const underStop = (base: readonly PlanePolygon[], stop: readonly Vec2[]): PlanePolygon[] =>
  pieces(base, (p) => clipRect([p], stop));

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
    // Pás, který začíná až nad spodkem trámu (3D), v místě trámu chybí celý.
    const top = flatPlane(st.z);
    if (st.z > bottom + EPS)
      for (const polygon of outer(underStop(base, st.polygon))) out.push({ polygon, bottom, top });
    base = withoutStop(base, st.polygon);
  }
  for (const f of faces) {
    const top = { a: f.a, b: f.b, c: f.c + offset };
    const under = aboveLevel(clipRect(base, f.polygon), top, bottom + EPS);
    for (const polygon of outer(under)) out.push({ polygon, bottom, top });
  }
  if (flatTop > bottom + EPS) {
    const rest = differenceNear(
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
  return Math.abs(a / 2) * Math.max(0, zAt(p.top, c) - baseAt(p, c));
}

/**
 * Půdorys hranolů, kde je vršek nad úrovní a spodek pod ní (proříznuté rovinou řezu), zbytek pod ní
 * a část celá nad rovinou řezu (šikmý spodek stěny vikýře nad řezem, `over`).
 */
export function prismsAtLevel(
  prisms: readonly Prism[],
  level: number,
): { above: Vec2[][]; below: Vec2[][]; over: Vec2[][] } {
  const above: Vec2[][] = [];
  const below: Vec2[][] = [];
  const over: Vec2[][] = [];
  for (const p of prisms) {
    const poly = planePolygon(p.polygon);
    const all = aboveLevel(poly, p.top, level);
    const high = p.base ? aboveLevel(poly, p.base, level) : p.bottom > level ? all : [];
    const up = high.length ? difference(all, outer(high)) : all;
    over.push(...outer(high).map((o) => [...o]));
    above.push(...outer(up).map((o) => [...o]));
    below.push(
      ...outer(
        difference(
          poly,
          all.map((u) => u.outer),
        ),
      ).map((o) => [...o]),
    );
  }
  return { above, below, over };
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
    // Šikmý spodek (vikýř): nad stropem pásu zůstane hranol se šikmým spodkem a rovným vrškem. Kde je už spodek nad
    // stropem pásu, patří místo pásu nad ním (jinak by těleso zabralo prostor dvakrát).
    if (p.base) {
      const top = flatPlane(z1);
      for (const polygon of outer(aboveLevel(up, minus(top, p.base), EPS)))
        sloped.push({ ...p, polygon, top });
    } else flat.push(...outer(up).map((o) => [...o]));
    const rest = difference(
      poly,
      up.map((u) => u.outer),
    );
    for (const polygon of outer(rest)) sloped.push({ ...p, polygon });
  }
  return { flat, sloped };
}
