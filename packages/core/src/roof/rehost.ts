// Odkazy na rovinu střechy (číslo hrany obrysu) po úpravě obrysu: vikýř, strop napojený na střechu, napojení
// střechy na střechu a střešní okno drží svou rovinu, i když se hrany přečíslují (jiný počáteční bod, vložený
// nebo smazaný bod). Hrana se hledá podle směru okapu a přímky, na které leží. Jen výpočet.
import { dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { putElements, putSlabOpenings } from '../model/update.ts';
import { withSurfaces } from '../surface-pattern/override.ts';
import type { Roof } from './types.ts';

const TOL = 1;

interface Line {
  a: Vec2;
  d: Vec2;
  len: number;
}

function lineOf(outline: readonly Vec2[], i: number): Line | null {
  const a = outline[i];
  const b = outline[(i + 1) % outline.length];
  if (!a || !b) return null;
  const v = sub(b, a);
  return { a, d: norm(v), len: Math.hypot(v.x, v.y) };
}

/** Hrana `l` leží na téže přímce a má stejný směr jako `was`; vrátí začátek a konec `l` podél `was`. */
function spanOn(was: Line, l: Line | null): [number, number] | null {
  if (!l || dot(l.d, was.d) < 1 - 1e-9) return null;
  const r = sub(l.a, was.a);
  if (Math.abs(r.x * was.d.y - r.y * was.d.x) > TOL) return null;
  const s = dot(r, was.d);
  return [s, s + l.len];
}

/** Poloha na hraně obrysu (`edge`, `s` od jejího začátku) v novém obrysu; bez náhrady zůstane. */
function rehostOnEdge(old: Roof, next: Roof, edge: number, s: number): { edge: number; s: number } {
  const was = lineOf(old.outline, edge);
  if (!was) return { edge, s };
  for (let j = 0; j < next.outline.length; j++) {
    const span = spanOn(was, lineOf(next.outline, j));
    if (span && s >= span[0] - TOL && s <= span[1] + TOL) return { edge: j, s: s - span[0] };
  }
  return { edge, s };
}

/**
 * Roviny nového obrysu na místě roviny `edge` (rozdělený okap = víc rovin v jedné ploše). Posunutá hrana si při
 * stejném počtu bodů nechá číslo; hrana, která z obrysu zmizela, nemá žádnou.
 */
function rehostPlanes(old: Roof, next: Roof, edge: number): number[] {
  const was = lineOf(old.outline, edge);
  if (!was) return [edge];
  const hit = next.outline.flatMap((_, j) => {
    const span = spanOn(was, lineOf(next.outline, j));
    return span && Math.min(span[1], was.len) - Math.max(span[0], 0) > TOL ? [j] : [];
  });
  return hit.length || old.outline.length !== next.outline.length ? hit : [edge];
}

/** Rovina `edge` v novém obrysu; z rozděleného okapu ta naproti bodu `near`. */
function rehostPlane(old: Roof, next: Roof, edge: number, near: Vec2): number {
  const was = lineOf(old.outline, edge);
  const all = rehostPlanes(old, next, edge);
  if (!was || all.length < 2) return all[0] ?? edge;
  const s = dot(sub(near, was.a), was.d);
  const inside = all.find((j) => {
    const span = spanOn(was, lineOf(next.outline, j));
    return span && s >= span[0] && s <= span[1];
  });
  return inside ?? (all[0] as number);
}

const centre = (pts: readonly Vec2[]): Vec2 => ({
  x: pts.reduce((s, p) => s + p.x, 0) / (pts.length || 1),
  y: pts.reduce((s, p) => s + p.y, 0) / (pts.length || 1),
});

/** Kam přešly hrany obrysu: roviny místo hrany, jedna rovina naproti bodu a poloha na hraně. */
interface EdgeMove {
  planes(edge: number): number[];
  plane(edge: number, near: Vec2): number;
  place(edge: number, s: number): { edge: number; s: number };
}

/** Deska nebo střecha napojená na střechu `roofId` s přepojenými rovinami; undefined = beze změny. */
function relinked(e: Element, roofId: Id, to: EdgeMove): Element | undefined {
  if (e.category === 'slab' && e.roofJoin?.roofId === roofId) {
    const planes = [...new Set(e.roofJoin.planes.flatMap((p) => to.planes(p)))];
    return planes.length ? { ...e, roofJoin: { ...e.roofJoin, planes } } : undefined;
  }
  if (e.category !== 'roof' || e.joinRoof?.roofId !== roofId) return undefined;
  const j = e.joinRoof;
  const near = centre(e.outline);
  const under = j.under === undefined ? {} : { under: to.plane(j.under, near) };
  return { ...e, joinRoof: { ...j, plane: to.plane(j.plane, near), ...under } };
}

/** Přepisy povrchu rovin (`plane:<hrana>`) po přečíslování hran; rovina, která zanikla, přepis ztratí (PS-1). */
export function movedSurfaces(r: Roof, planes: (edge: number) => readonly number[]): Roof {
  if (!r.surfaces) return r;
  const moved = Object.entries(r.surfaces).flatMap(([key, v]) => {
    const edge = /^plane:(\d+)$/.exec(key)?.[1];
    return edge === undefined ? [[key, v] as const] : planes(+edge).map((e) => [`plane:${e}`, v] as const);
  });
  return withSurfaces(r, Object.fromEntries(moved));
}

/** Střecha `next` v modelu a všechny odkazy na její hrany převedené podle `to`. */
function putRelinked(m: Model, next: Roof, to: EdgeMove): Model {
  const j = next.joinRoof;
  const own = movedSurfaces(
    j ? { ...next, joinRoof: { ...j, edge: to.plane(j.edge, centre(next.outline)) } } : next,
    (e) => to.planes(e),
  );
  const linked = Object.values(m.elements).flatMap((e) => relinked(e, next.id, to) ?? []);
  const windows = Object.values(m.slabOpenings).flatMap((o) => {
    if (!o.roofPlace || o.hostIds[0] !== next.id) return [];
    const at = to.place(o.roofPlace.edge, o.roofPlace.s);
    const same = at.edge === o.roofPlace.edge && Math.abs(at.s - o.roofPlace.s) < 1e-6;
    return same ? [] : [{ ...o, roofPlace: { ...o.roofPlace, ...at } }];
  });
  const dormers = Object.values(m.dormers ?? {}).flatMap((d) => {
    if (d.roofId !== next.id) return [];
    const { edge, s } = to.place(d.edge, d.along);
    return edge === d.edge && Math.abs(s - d.along) < 1e-6 ? [] : [[d.id, { ...d, edge, along: s }] as const];
  });
  const out = putSlabOpenings(putElements(m, [own, ...linked]), windows);
  return dormers.length ? { ...out, dormers: { ...out.dormers, ...Object.fromEntries(dormers) } } : out;
}

/**
 * Střecha s nově zadaným obrysem: vikýře, střešní okna, stropy a střechy na ni napojené drží svou rovinu.
 * Volá ho jen příkaz, který obrys zadává (roof/outline.ts). Posun a otočení hrany nechávají v pořadí a odkazy
 * jdou se střechou – z tvaru samotného se otočení o 180° od přečíslování poznat nedá.
 */
export const putReshapedRoof = (m: Model, old: Roof, next: Roof): Model =>
  putRelinked(m, next, {
    planes: (e) => rehostPlanes(old, next, e),
    plane: (e, near) => rehostPlane(old, next, e, near),
    place: (e, s) => rehostOnEdge(old, next, e, s),
  });

/** Pořadí hrany po zrcadlení obrysu (transform/similar.ts mapEdges). */
export const mirroredEdge = (edge: number, n: number): number => (2 * n - 2 - edge) % n;

/** Poloha na hraně `edge` po zrcadlení: hrana v opačném pořadí, vzdálenost z jejího druhého konce. */
export function mirroredPlace(r: Roof, edge: number, s: number): { edge: number; s: number } {
  return { edge: mirroredEdge(edge, r.outline.length), s: (lineOf(r.outline, edge)?.len ?? 0) - s };
}

/** Zrcadlená střecha na místě: hrany jdou v opačném pořadí, polohy na hraně se měří z druhého konce. */
export function putMirroredRoof(m: Model, next: Roof): Model {
  const at = (e: number) => mirroredEdge(e, next.outline.length);
  return putRelinked(m, next, {
    planes: (e) => [at(e)],
    plane: at,
    place: (e, s) => ({ edge: at(e), s: (lineOf(next.outline, at(e))?.len ?? 0) - s }),
  });
}
