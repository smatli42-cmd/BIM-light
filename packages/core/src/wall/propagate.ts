// Přizpůsobení napojených stěn po změně (základy 24, 25).
// Pohne se jen to, co příkaz změnil („řidiči“); stěny s uloženým vztahem se natáhnou, nic dalšího.
import {
  carrierOf,
  dist,
  distanceToCarrier,
  endPoint,
  intersectNearest,
  sameCarrier,
  withEnd,
  type Carrier,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { connectionsOf, findWall, getWall, sidesFor, typeToEnd } from './queries.ts';
import type { Wall } from './types.ts';

/**
 * Jak se pohnul konec stěny:
 * - `none`: nepohnul;
 * - `free`: stěna se posunula / odsadila, konec smí klouzat po své přímce k napojené stěně;
 * - `pinned`: konec byl položen na přesné místo (tažení uzlu), napojené konce jdou za ním.
 */
export type EndMotion = 'none' | 'free' | 'pinned';
export type WallMotion = Readonly<Record<PathEnd, EndMotion>>;

const TOL = 0.5;

/** Konec stěny jako klíč: každý má po příkazu jedno místo. */
const keyOf = (id: Id, end: PathEnd) => `${id} ${end}`;

class Draft {
  readonly walls = new Map<Id, Wall>();
  readonly removedRelations = new Set<Id>();
  /** Místo konců, které už určil roh nebo hostitel; další napojená stěna se dotáhne k němu. */
  readonly placed = new Map<string, Vec2>();
  /** `drivers` = stěny, které změnil příkaz; ty se za jinou stěnou nenatahují. */
  constructor(
    readonly model: Model,
    readonly drivers: ReadonlyMap<Id, WallMotion>,
  ) {}
  wall(id: Id): Wall {
    return this.walls.get(id) ?? getWall(this.model, id);
  }
  end(id: Id, end: PathEnd): Vec2 {
    return endPoint(this.wall(id).path, end);
  }
  setEnd(id: Id, end: PathEnd, p: Vec2) {
    const w = this.wall(id);
    this.walls.set(id, { ...w, path: withEnd(w.path, end, p) });
    this.placed.set(keyOf(id, end), p);
  }
  result(): Model {
    const elements = { ...this.model.elements };
    for (const [id, w] of this.walls) elements[id] = w;
    return { ...this.model, elements, relations: omitIds(this.model.relations, this.removedRelations) };
  }
}

interface Link {
  readonly connId: Id;
  /** Konec této stěny (null = druhá stěna se napojuje uprostřed ní). */
  readonly end: PathEnd | null;
  readonly otherId: Id;
  readonly otherEnd: PathEnd | null;
}

/** Napojení stěny; konec na nepohnuté stěně (T) první – ten mu určí místo a roh se dotáhne za ním. */
function linksOf(d: Draft, id: Id): Link[] {
  const links = connectionsOf(d.model, id).flatMap((conn): Link[] => {
    const { own, other } = sidesFor(conn, id);
    // Visící napojení (vadný soubor) se přeskočí, jako v kresbě uzlů (junction/nodes.ts).
    if (!findWall(d.model, other.wallId)) return [];
    const [end, otherEnd] = [typeToEnd(own.at), typeToEnd(other.at)];
    return [{ connId: conn.id, end, otherId: other.wallId, otherEnd }];
  });
  return [...links.filter((l) => !l.otherEnd), ...links.filter((l) => l.otherEnd)];
}

/** Posune konec stěny po její nosné čáře na cílovou čáru. Vrací true, když se pohnul. */
function slide(d: Draft, id: Id, end: PathEnd, target: Carrier): boolean {
  const from = d.end(id, end);
  const p = intersectNearest(carrierOf(d.wall(id).path), target, from);
  if (!p) return false;
  d.setEnd(id, end, p);
  return true;
}

/** Leží napojená stěna po natažení na stejné čáře jako dřív? Vybraná (řidič) ne – v modelu už je posunutá. */
function stayedOnLine(d: Draft, id: Id): boolean {
  if (d.drivers.has(id)) return false;
  const { path } = d.wall(id);
  const before = carrierOf(getWall(d.model, id).path);
  return sameCarrier(carrierOf(path), before, [path.start, path.end], TOL);
}

/** Konce vybraných stěn, které se stýkají v jednom rohu s koncem `end` stěny `id` (i s ním). */
function cornerOf(d: Draft, id: Id, end: PathEnd): [Id, PathEnd][] {
  const out: [Id, PathEnd][] = [[id, end]];
  const seen = new Set([keyOf(id, end)]);
  for (const [wallId, at] of out)
    for (const l of linksOf(d, wallId)) {
      if (l.end !== at || !l.otherEnd || !d.drivers.has(l.otherId)) continue;
      const key = keyOf(l.otherId, l.otherEnd);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push([l.otherId, l.otherEnd]);
    }
  return out;
}

/**
 * Místo rohu posunuté stěny s nepohnutou `other`: průsečík jejich čar. Stýká-li se v rohu víc vybraných stěn a každá
 * by sklouzla jinam, zůstane roh tam, kam ho příkaz posunul. Místo, které už určilo jiné napojení, se nemění.
 */
function cornerPoint(d: Draft, id: Id, end: PathEnd, other: Id): Vec2 {
  const here = d.end(id, end);
  if (d.placed.has(keyOf(id, end))) return here;
  // Čára sousedky před příkazem: jejím druhým koncem už mohla pohnout jiná vybraná stěna (stěny v jedné přímce).
  const target = carrierOf(getWall(d.model, other).path);
  const corner = cornerOf(d, id, end);
  const hits = corner.map(([w, at]) =>
    d.drivers.get(w)?.[at] === 'free'
      ? intersectNearest(carrierOf(d.wall(w).path), target, d.end(w, at))
      : null,
  );
  const [first] = hits;
  const p = first && hits.every((h) => h && dist(h, first) < TOL) ? first : here;
  for (const [w, at] of corner) d.setEnd(w, at, p);
  return p;
}

/** Zpracuje jedno napojení z pohledu stěny `id`, která se pohnula. Vrací konec druhé stěny, který se změnil. */
function follow(d: Draft, id: Id, motion: WallMotion, l: Link): [Id, PathEnd] | null {
  const { end, otherId, otherEnd } = l;
  if (d.drivers.has(otherId) || (otherEnd && d.placed.has(keyOf(otherId, otherEnd)))) return null;
  if (end === null) {
    // Já jsem hostitel (T): konec druhé stěny se natáhne k mé nové poloze. Když jsem se jen prodloužil po vlastní
    // čáře, zůstane, kde je – příčka končící na líci by jinak skočila na mou referenční čáru.
    if (stayedOnLine(d, id)) return null;
    return otherEnd && slide(d, otherId, otherEnd, carrierOf(d.wall(id).path)) ? [otherId, otherEnd] : null;
  }
  if (motion[end] === 'none') return null;
  if (otherEnd === null) {
    // Můj konec leží na nepohnuté stěně (T): klouže k ní, nebo se při tažení mimo vztah zruší.
    const host = carrierOf(d.wall(otherId).path);
    if (motion[end] === 'free') slide(d, id, end, host);
    else if (distanceToCarrier(d.end(id, end), host) > TOL) d.removedRelations.add(l.connId);
    return null;
  }
  // Roh: společný bod.
  const p = motion[end] === 'free' ? cornerPoint(d, id, end, otherId) : d.end(id, end);
  d.setEnd(otherId, otherEnd, p);
  return [otherId, otherEnd];
}

/**
 * Po změně stěn (řidičů) natáhne napojené stěny podle uložených vztahů.
 * Každý konec navazující stěny se změní nejvýš jednou (stěnu mezi dvěma vybranými natáhnou obě); řidiči se už
 * nehýbou jinak, než určil příkaz (kromě sklouznutí volného konce k nepohnuté stěně). Pořadí výběru nerozhoduje.
 */
export function propagateConnections(model: Model, drivers: ReadonlyMap<Id, WallMotion>): Model {
  const d = new Draft(model, drivers);
  const queue: [Id, WallMotion][] = [...drivers].sort(([a], [b]) => (a < b ? -1 : 1));
  for (const [id, motion] of queue)
    for (const l of linksOf(d, id)) {
      const changed = follow(d, id, motion, l);
      if (!changed) continue;
      const [otherId, end] = changed;
      queue.push([otherId, { start: 'none', end: 'none', [end]: 'pinned' }]);
    }
  return d.result();
}
