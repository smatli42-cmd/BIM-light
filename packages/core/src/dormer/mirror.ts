// Vikýř na střeše zrcadlené na místě (RD-107): generátor vede čelo i bočnice podél okapu, který po zrcadlení
// běží opačně. Bočnice „A“ (na začátku okapu) proto potom stojí na místě bočnice „B“ a okna v přepočtených
// stěnách se měří z druhého konce. Klíče dílů, otvory a rohy se tomu přizpůsobí, aby každý díl i okno zůstaly
// na svém místě v zrcadle.
import { pathLength } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putElements, putOpenings, putRelations } from '../model/update.ts';
import { withMirroredFill } from '../opening/mirror.ts';
import type { Opening } from '../opening/types.ts';
import type { ConnectionSide, WallConnection } from '../relation/types.ts';
import type { Wall } from '../wall/types.ts';
import { dormerElements } from './generate.ts';
import type { Dormer } from './types.ts';

const SWAP: Readonly<Record<string, string>> = { cheekA: 'cheekB', cheekB: 'cheekA' };
const swapped = <T extends string>(key: T): T => (SWAP[key] ?? key) as T;

/** Otvor měřený z druhého konce stěny. */
const fromOtherEnd = (o: Opening, length: number): Opening => ({
  ...o,
  offset: length - o.offset - o.width,
});

const END = { ATSTART: 'ATEND', ATEND: 'ATSTART', ATPATH: 'ATPATH' } as const;

/** Napojení stěn, jejichž čára po přepočtu běží opačně: začátek ↔ konec. */
function turnedJoins(m: Model, walls: ReadonlyMap<Id, number>): WallConnection[] {
  const turn = (s: ConnectionSide) => (walls.has(s.wallId) ? { ...s, at: END[s.at] } : s);
  return Object.values(m.relations).flatMap((r) =>
    r.kind === 'wall-connection' && (walls.has(r.relating.wallId) || walls.has(r.related.wallId))
      ? [{ ...r, relating: turn(r.relating), related: turn(r.related) }]
      : [],
  );
}

function mirroredDormer(m: Model, d: Dormer, done: ReadonlySet<Id>): Model {
  const walls = dormerElements(m, d.id).filter((e): e is Wall => e.category === 'wall');
  const keyed = walls.flatMap((w) =>
    w.generator ? [{ ...w, generator: { ...w.generator, key: swapped(w.generator.key ?? '') } }] : [],
  );
  // Zamčenou (ručně upravenou) stěnu generátor nepřepíše – zrcadlí se jako každá jiná, i s okny.
  const lengths = new Map(walls.flatMap((w) => (w.generator?.locked ? [] : [[w.id, pathLength(w.path)]])));
  const openings = Object.values(m.openings).flatMap((o) => {
    const length = lengths.get(o.hostId);
    if (length === undefined) return [];
    const turned = fromOtherEnd(o, length);
    return [done.has(o.hostId) ? turned : withMirroredFill(turned)];
  });
  const out = putRelations(putOpenings(putElements(m, keyed), openings), turnedJoins(m, lengths));
  return { ...out, dormers: { ...out.dormers, [d.id]: { ...d, removed: d.removed.map(swapped) } } };
}

/** Vikýře střechy `roofId`, která se právě zrcadlila na místě; `walls` = stěny, které se zrcadlily už samy. */
export const mirrorDormers = (m: Model, roofId: Id, walls: ReadonlySet<Id>): Model =>
  Object.values(m.dormers ?? {})
    .filter((d) => d.roofId === roofId)
    .reduce((acc, d) => mirroredDormer(acc, d, walls), m);
