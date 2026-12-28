// Který dosavadní otvor schodiště odpovídá nově spočítanému (nález 24-2). Klíč nese pořadí otvoru na podlaží
// a to se změní, když se otvory spojí nebo jeden zanikne – rozhoduje proto poloha (největší překryv), pořadí
// jen u otvoru, který se žádným dosavadním nepřekrývá (posunuté schodiště).
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { StairHole } from './opening.ts';

export interface HoleMatch {
  readonly hole: StairHole;
  readonly prev?: SlabOpening;
}

const overlap = (o: SlabOpening, h: StairHole) =>
  polygonsArea(intersectPolys(planePolygon(o.outline), planePolygon(h.outline)));

const keyOf = (o: SlabOpening) => o.generator?.key ?? '';

export function matchHoles(old: readonly SlabOpening[], want: readonly StairHole[]): HoleMatch[] {
  const pairs = want.flatMap((hole) => {
    const mine = old.filter((o) => o.storeyId === hole.storeyId);
    // Jeden otvor na podlaží (běžné schodiště) není s čím splést.
    const only = mine.length === 1 && want.filter((x) => x.storeyId === hole.storeyId).length === 1;
    return mine.map((prev) => ({ hole, prev, area: only ? Infinity : overlap(prev, hole) }));
  });
  const found = new Map<StairHole, SlabOpening>();
  const free = (p: { hole: StairHole; prev: SlabOpening }) =>
    !found.has(p.hole) && ![...found.values()].includes(p.prev);
  for (const p of pairs.filter((x) => x.area > 1).sort((a, b) => b.area - a.area))
    if (free(p)) found.set(p.hole, p.prev);
  for (const p of pairs) if (free(p) && keyOf(p.prev) === p.hole.key) found.set(p.hole, p.prev);
  // Klíče zůstanou jedinečné: otvor si nechá svůj, nový dostane první volný.
  const taken = new Set(old.map(keyOf));
  return want.map((hole): HoleMatch => {
    const prev = found.get(hole);
    if (prev) return { prev, hole: { ...hole, key: keyOf(prev) } };
    let key = hole.key;
    for (let i = 0; taken.has(key); i++) key = `stair-hole:${hole.storeyId}:${i}`;
    taken.add(key);
    return { hole: { ...hole, key } };
  });
}
