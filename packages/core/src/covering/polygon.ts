// Mnohoúhelníky v rovině plochy (u, v) a 2D množinové operace (rozdíl, průnik) přes knihovnu
// polygon-clipping (bez DOM, základ 9). Plocha = vnější obrys + díry.
import pc, { type MultiPolygon, type Ring } from 'polygon-clipping';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { clipped } from './clip-memo.ts';
import { plainRect, rectClip } from './rect-clip.ts';
import { snapped, welded, type ClipOp } from './robust-clip.ts';
import { stitched } from './stitch.ts';

export interface PlanePolygon {
  /** Vnější obrys proti směru hodin (u, v v mm). */
  readonly outer: readonly Vec2[];
  /** Díry po směru hodin. */
  readonly holes: readonly (readonly Vec2[])[];
}

export const rect = (u0: number, v0: number, u1: number, v1: number): Vec2[] => [
  { x: u0, y: v0 },
  { x: u1, y: v0 },
  { x: u1, y: v1 },
  { x: u0, y: v1 },
];

const ring = (pts: readonly Vec2[]): Ring => pts.map((p) => [p.x, p.y] as [number, number]);
const toMulti = (polys: readonly PlanePolygon[]): MultiPolygon =>
  polys.map((p) => [ring(p.outer), ...p.holes.map(ring)]);

/** Vypustí uzavírací bod (polygon-clipping opakuje první bod na konci). */
const pts = (r: Ring): Vec2[] => r.slice(0, -1).map(([x, y]) => ({ x, y }));

function fromMulti(m: MultiPolygon): PlanePolygon[] {
  return m
    .map(([outer, ...holes]) => ({ outer: pts(outer ?? []), holes: holes.map(pts) }))
    .filter((p) => p.outer.length >= 3 && Math.abs(signedArea(p.outer)) > 1);
}

/** Mnohoúhelník z obrysu; obrys bez plochy (méně než tři body) žádný nedá. */
export const planePolygon = (outer: readonly Vec2[]): PlanePolygon[] =>
  outer.length < 3 ? [] : (plainRect(outer) ?? fromMulti(clipped(pc.union, toMulti([{ outer, holes: [] }]))));

/** Víc otvorů než MANY se odečítá po dávkách – paměť knihovny roste s druhou mocninou počtu překrytých otvorů. */
const MANY = 300;
const BATCH = 20;

function inBatches(a: readonly PlanePolygon[], cut: readonly (readonly Vec2[])[]): PlanePolygon[] {
  let left = [...a];
  for (let i = 0; i < cut.length && left.length; i += BATCH) left = difference(left, cut.slice(i, i + BATCH));
  return left;
}

/** A minus otvory. Stovky překrytých otvorů (dům plný krokví před stěnou) najednou vyčerpaly paměť (RD-116). */
export function difference(a: readonly PlanePolygon[], cut: readonly (readonly Vec2[])[]): PlanePolygon[] {
  if (!cut.length || !a.length) return [...a];
  if (cut.length > MANY) return inBatches(a, cut);
  return fromMulti(clipped(pc.difference, toMulti(a), ...cut.map((c) => [[ring(c)]] as MultiPolygon)));
}

/** Přichycení souřadnic pro opakovaný rozdíl: 0,01, 0,1 a 1 mm. */
const COARSE = [100, 10, 1];

/** Jako `difference`, ale pro obrysy, které se kryjí až na chybu výpočtu (vrstvy střechy) – knihovna by se zacyklila. */
export function differenceNear(
  a: readonly PlanePolygon[],
  cut: readonly (readonly Vec2[])[],
): PlanePolygon[] {
  if (!cut.length || !a.length) return [...a];
  const [first = [], ...rest] = welded([toMulti(a), ...cut.map((c) => [[ring(c)]] as MultiPolygon)]);
  const whole = fromMulti(clipped(pc.difference, first, ...rest));
  // Na hraně s bodem jen téměř v přímce knihovna odečtený kus někdy naopak přidá: rozdíl je pak větší než plocha.
  const limit = polygonsArea(a) + 1;
  if (polygonsArea(whole) <= limit) return whole;
  const coarse = COARSE.map((k) =>
    fromMulti(clipped(pc.difference, snapped(first, k), ...rest.map((g) => snapped(g, k)))),
  );
  return coarse.find((x) => polygonsArea(x) <= limit) ?? whole;
}

/** Průnik s obdélníkem (výšková zóna). */
export function clipRect(a: readonly PlanePolygon[], r: readonly Vec2[]): PlanePolygon[] {
  if (!a.length) return [];
  return rectClip(a, r) ?? fromMulti(clipped(pc.intersection, toMulti(a), [[ring(r)]]));
}

/** Průnik dvou sad ploch (i s dírami). */
export function intersectPolys(a: readonly PlanePolygon[], b: readonly PlanePolygon[]): PlanePolygon[] {
  if (!a.length || !b.length) return [];
  return fromMulti(clipped(pc.intersection, toMulti(a), toMulti(b)));
}

/** Plocha (mm²) = obrysy minus díry. */
export const polygonsArea = (polys: readonly PlanePolygon[]): number =>
  polys.reduce(
    (s, p) => s + Math.abs(signedArea(p.outer)) - p.holes.reduce((h, x) => h + Math.abs(signedArea(x)), 0),
    0,
  );

/** Obrysy uzavřené jako výstup knihovny (první bod i na konci). */
const closedRings = (m: MultiPolygon): MultiPolygon =>
  m.map((poly) => poly.map((r) => [...r, r[0] as Ring[number]]));

/**
 * Sjednocení všech najednou; když selže (překryté stěny dvou domů se společným rohem, RD-62), skládá se po
 * jednom a co nejde přidat, zůstane samostatně – horší obrys místo pádu.
 */
function joined(multis: readonly MultiPolygon[], op: ClipOp = pc.union): MultiPolygon {
  const [first = [], ...rest] = multis;
  try {
    return clipped(op, first, ...rest);
  } catch {
    let acc = closedRings(first);
    const alone: MultiPolygon = [];
    for (const m of rest)
      try {
        acc = clipped(op, acc, m);
      } catch {
        alone.push(...closedRings(m));
      }
    return [...acc, ...alone];
  }
}

/** Sjednocení mnohoúhelníků (obrys + díry) a dalších obrysů. */
export function union(a: readonly PlanePolygon[], add: readonly (readonly Vec2[])[]): PlanePolygon[] {
  if (!add.length) return [...a];
  return fromMulti(joined([toMulti(a), ...add.map((c) => [[ring(c)]] as MultiPolygon)]));
}

/**
 * Sjednocení obrysů, které na sebe navazují jen na chybu výpočtu (výseče točitých stupňů, RD-76; cokoli pod obecným
 * úhlem): bez svaření blízkých vrcholů a hran by mezi nimi zůstala neviditelná mezera a plocha by se rozpadla.
 */
export function unionNear(rings: readonly (readonly Vec2[])[]): PlanePolygon[] {
  const solid = stitched(rings).filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1);
  return solid.length ? fromMulti(joined(welded(solid.map((c) => [[ring(c)]] as MultiPolygon)))) : [];
}

/** Sjednocení dvou sad ploch (i s dírami). */
export function unionAll(a: readonly PlanePolygon[], b: readonly PlanePolygon[]): PlanePolygon[] {
  if (!b.length) return [...a];
  if (!a.length) return [...b];
  return fromMulti(joined([toMulti(a), toMulti(b)]));
}

/**
 * Sjednocení mnoha obrysů najednou (průměty trojúhelníků tělesa, revize 47-1). Obrysy bez plochy (těleso
 * viděné z boku se promítne do čáry) se vynechají – k ploše nepřidají nic a knihovna na nich padá. Když
 * sjednocení přesto selže, skládá se obrys po jednom; obrys, který nejde přidat, zůstane jako samostatná
 * plocha (horší obrys místo žádné kresby). `op` jen pro test.
 */
export function unionRings(rings: readonly (readonly Vec2[])[], op: ClipOp = pc.union): PlanePolygon[] {
  const solid = rings.filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1);
  const multis = solid.map((r) => [[ring(r)]] as MultiPolygon);
  return multis.length ? fromMulti(joined(multis, op)) : [];
}

/** Obrys s dírami jako jeden mnohoúhelník „klíčové dírky“ (most z prvního bodu k nejbližšímu bodu díry). */
export function keyhole(p: PlanePolygon): Vec2[] {
  const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
  let poly = [...p.outer];
  for (const h of p.holes) {
    const start = poly[0];
    if (!start || h.length < 3) continue;
    const k = h.reduce((best, q, i) => (near(q, start) < near(h[best] as Vec2, start) ? i : best), 0);
    const ring = [...h.slice(k), ...h.slice(0, k)];
    poly = [start, ...ring, ring[0] as Vec2, ...poly];
  }
  return poly;
}
