// Mnohoúhelníky v rovině plochy (u, v) a 2D množinové operace (rozdíl, průnik) přes knihovnu
// polygon-clipping (bez DOM, základ 9). Plocha = vnější obrys + díry.
import pc, { type MultiPolygon, type Ring } from 'polygon-clipping';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';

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

const snapRing = (r: Ring, k: number): Ring =>
  r.map(([x, y]) => [Math.round(x * k) / k, Math.round(y * k) / k]);
const snapMulti = (m: MultiPolygon, k: number): MultiPolygon =>
  m.map((poly) => poly.map((r) => snapRing(r, k)));

/**
 * Operace knihovny polygon-clipping odolná vůči téměř shodným souřadnicím (299,9999999 × 300 – knihovna pak
 * občas spadne): při chybě zkusí vstupy přichycené na 0,01 mm, pak na 0,1 mm, nakonec 0,001, 0,5 a 1 mm
 * (RD-40: šikmá hrana, která se po přichycení posune přes sousední bod, padala i podruhé).
 */
function robust(
  op: (a: MultiPolygon, ...b: MultiPolygon[]) => MultiPolygon,
  a: MultiPolygon,
  ...b: MultiPolygon[]
) {
  try {
    return op(a, ...b);
  } catch (e) {
    for (const k of [100, 10, 1000, 2, 1])
      try {
        return op(snapMulti(a, k), ...b.map((x) => snapMulti(x, k)));
      } catch {
        // další přesnost
      }
    throw e;
  }
}

export const planePolygon = (outer: readonly Vec2[]): PlanePolygon[] =>
  fromMulti(robust(pc.union, toMulti([{ outer, holes: [] }])));

/** A minus otvory. */
export function difference(a: readonly PlanePolygon[], cut: readonly (readonly Vec2[])[]): PlanePolygon[] {
  if (!cut.length || !a.length) return [...a];
  return fromMulti(robust(pc.difference, toMulti(a), ...cut.map((c) => [[ring(c)]] as MultiPolygon)));
}

/** Průnik s obdélníkem (výšková zóna). */
export function clipRect(a: readonly PlanePolygon[], r: readonly Vec2[]): PlanePolygon[] {
  if (!a.length) return [];
  return fromMulti(robust(pc.intersection, toMulti(a), [[ring(r)]]));
}

/** Průnik dvou sad ploch (i s dírami). */
export function intersectPolys(a: readonly PlanePolygon[], b: readonly PlanePolygon[]): PlanePolygon[] {
  if (!a.length || !b.length) return [];
  return fromMulti(robust(pc.intersection, toMulti(a), toMulti(b)));
}

/** Plocha (mm²) = obrysy minus díry. */
export const polygonsArea = (polys: readonly PlanePolygon[]): number =>
  polys.reduce(
    (s, p) => s + Math.abs(signedArea(p.outer)) - p.holes.reduce((h, x) => h + Math.abs(signedArea(x)), 0),
    0,
  );

/** Sjednocení mnohoúhelníků (obrys + díry) a dalších obrysů. */
export function union(a: readonly PlanePolygon[], add: readonly (readonly Vec2[])[]): PlanePolygon[] {
  if (!add.length) return [...a];
  return fromMulti(robust(pc.union, toMulti(a), ...add.map((c) => [[ring(c)]] as MultiPolygon)));
}

/** Sjednocení dvou sad ploch (i s dírami). */
export function unionAll(a: readonly PlanePolygon[], b: readonly PlanePolygon[]): PlanePolygon[] {
  if (!b.length) return [...a];
  if (!a.length) return [...b];
  return fromMulti(robust(pc.union, toMulti(a), toMulti(b)));
}

type UnionOp = (a: MultiPolygon, ...b: MultiPolygon[]) => MultiPolygon;

/**
 * Sjednocení mnoha obrysů najednou (průměty trojúhelníků tělesa, revize 47-1). Obrysy bez plochy (těleso
 * viděné z boku se promítne do čáry) se vynechají – k ploše nepřidají nic a knihovna na nich padá. Když
 * sjednocení přesto selže, skládá se obrys po jednom; obrys, který nejde přidat, zůstane jako samostatná
 * plocha (horší obrys místo žádné kresby). `op` jen pro test.
 */
export function unionRings(rings: readonly (readonly Vec2[])[], op: UnionOp = pc.union): PlanePolygon[] {
  const solid = rings.filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1);
  const multis = solid.map((r) => [[ring(r)]] as MultiPolygon);
  const [first, ...rest] = multis;
  if (!first) return [];
  try {
    return fromMulti(robust(op, first, ...rest));
  } catch {
    let acc: MultiPolygon = first;
    const alone: MultiPolygon = [];
    for (const m of rest)
      try {
        acc = robust(op, acc, m);
      } catch {
        // Knihovna vrací obrysy uzavřené (první bod i na konci) – samostatný obrys se uzavře stejně.
        alone.push(...m.map((poly) => poly.map((r) => [...r, r[0] as Ring[number]])));
      }
    return fromMulti([...acc, ...alone]);
  }
}
