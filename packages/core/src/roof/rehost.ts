// Odkazy na rovinu střechy (číslo hrany obrysu) po úpravě obrysu: vikýř, strop napojený na střechu, napojení
// střechy na střechu a střešní okno drží svou rovinu, i když se hrany přečíslují (jiný počáteční bod, vložený
// nebo smazaný bod). Hrana se hledá podle směru okapu a přímky, na které leží. Jen výpočet.
import { dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Element, Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import type { Dormer } from '../dormer/types.ts';
import { findRoof } from './queries.ts';
import type { Roof, RoofJoin } from './types.ts';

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

/** Celý obrys jen posunutý: hrany se nečíslují jinak a odkazy jdou se střechou. */
function onlyMoved(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  const v = a[0] && b[0] ? sub(b[0], a[0]) : null;
  return (
    !!v &&
    a.length === b.length &&
    a.every((p, i) => Math.hypot((b[i] as Vec2).x - p.x - v.x, (b[i] as Vec2).y - p.y - v.y) < 1e-6)
  );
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
export function rehostOnEdge(old: Roof, next: Roof, edge: number, s: number): { edge: number; s: number } {
  const was = lineOf(old.outline, edge);
  if (!was || onlyMoved(old.outline, next.outline)) return { edge, s };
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
export function rehostPlanes(old: Roof, next: Roof, edge: number): number[] {
  const was = lineOf(old.outline, edge);
  if (!was || onlyMoved(old.outline, next.outline)) return [edge];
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

function rehostedJoin(j: RoofJoin, old: Roof, next: Roof, r: Roof): RoofJoin {
  const near = centre(r.outline);
  const plane = rehostPlane(old, next, j.plane, near);
  const under = j.under === undefined ? undefined : rehostPlane(old, next, j.under, near);
  return plane === j.plane && under === j.under ? j : { ...j, plane, ...(under !== undefined && { under }) };
}

type Pair = readonly [Roof, Roof];

/** Deska nebo střecha s přepojenými rovinami; undefined = beze změny. */
function relinked(e: Element, was: Element | undefined, changed: ReadonlyMap<Id, Pair>): Element | undefined {
  if (e.category === 'slab' && e.roofJoin) {
    const pair = changed.get(e.roofJoin.roofId);
    const before = was?.category === 'slab' ? was.roofJoin : undefined;
    if (!pair || before !== e.roofJoin) return undefined;
    const planes = [...new Set(e.roofJoin.planes.flatMap((p) => rehostPlanes(...pair, p)))];
    const same = !planes.length || planes.join() === e.roofJoin.planes.join();
    return same ? undefined : { ...e, roofJoin: { ...e.roofJoin, planes } };
  }
  if (e.category !== 'roof' || !e.joinRoof) return undefined;
  const pair = changed.get(e.joinRoof.roofId);
  const before = was?.category === 'roof' ? was.joinRoof : undefined;
  if (!pair || before !== e.joinRoof) return undefined;
  const joinRoof = rehostedJoin(e.joinRoof, ...pair, e);
  return joinRoof === e.joinRoof ? undefined : { ...e, joinRoof };
}

function rehostedDormers(before: Model, after: Model, changed: ReadonlyMap<Id, Pair>): Dormer[] {
  return Object.values(after.dormers ?? {}).flatMap((d) => {
    const pair = changed.get(d.roofId);
    const was = before.dormers?.[d.id];
    if (!pair || was?.edge !== d.edge || was.along !== d.along) return [];
    const { edge, s } = rehostOnEdge(...pair, d.edge, d.along);
    return edge === d.edge && Math.abs(s - d.along) < 1e-6 ? [] : [{ ...d, edge, along: s }];
  });
}

/** Po příkazu: vikýře, stropy a střechy napojené na střechu, jejíž obrys se změnil, drží svou rovinu. */
export function followRoofPlanes(before: Model, after: Model): Model {
  if (before.elements === after.elements) return after;
  const changed = new Map<Id, Pair>();
  for (const e of Object.values(after.elements)) {
    const old = e.category === 'roof' ? findRoof(before, e.id) : undefined;
    if (old && e.category === 'roof' && old.outline !== e.outline) changed.set(e.id, [old, e]);
  }
  if (!changed.size) return after;
  const els = Object.values(after.elements).flatMap((e) => relinked(e, before.elements[e.id], changed) ?? []);
  const dormers = rehostedDormers(before, after, changed);
  const m = els.length ? putElements(after, els) : after;
  if (!dormers.length) return m;
  return { ...m, dormers: { ...m.dormers, ...Object.fromEntries(dormers.map((d) => [d.id, d])) } };
}
