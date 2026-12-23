// Otvor jde se svou stěnou (plán stěn Z4, základ 25): po každém příkazu se poloha otvoru po stěně
// přepočítá podle toho, jak se změnila referenční čára hostitele.
// - Stěna se posunula / otočila / zrcadlila celá (délka stejná) nebo stojí její začátek: vzdálenost
//   od začátku zůstane, otvor jde se stěnou.
// - Pohnul se jen začátek (prodloužení, zkrácení): otvor zůstane na místě = drží vzdálenost od konce.
// - Jinak (změnila se délka i oba konce, např. odsazení s klouzáním konců): otvor zůstane na místě
//   ve světě – jeho počátek se promítne na novou referenční čáru.
import { findWall } from '../wall/queries.ts';
import { dist, pathLength, pointAt, type Path } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { putOpenings } from '../model/update.ts';
import { offsetOn } from './rehost.ts';
import { lengthAt, stationAt } from './along.ts';
import type { Opening } from './types.ts';

const TOL = 1e-6;

function newOffset(o: Opening, before: Path, after: Path): number {
  const sameStart = dist(before.start, after.start) < TOL;
  const sameEnd = dist(before.end, after.end) < TOL;
  const lb = pathLength(before);
  const la = pathLength(after);
  if (sameStart || Math.abs(la - lb) < TOL) return o.offset;
  if (sameEnd) return la - (lb - o.offset);
  return offsetOn(o, before, after);
}

/**
 * Poloha otvoru, kterou má generátor zapsat, aby po přepočtu followOpenings vyšla `target` na nové čáře
 * (vikýř rozkládá okna v čele poměrně se šířkou).
 */
export function preFollowOffset(target: number, before: Path, after: Path): number {
  const lb = pathLength(before);
  const la = pathLength(after);
  if (dist(before.start, after.start) < TOL || Math.abs(la - lb) < TOL) return target;
  if (dist(before.end, after.end) < TOL) return target - la + lb;
  let s = lengthAt(before, pointAt(after, Math.min(1, Math.max(0, target / (la || 1)))));
  // Oblouky s různým středem: průmět tam a zpět nevyjde přesně, poloha se dotáhne.
  for (let i = 0; i < 20; i++) {
    const err = target - lengthAt(after, stationAt(before, s).point);
    if (Math.abs(err) < 1e-6) break;
    s += err * (lb / (la || 1));
  }
  return s;
}

/** Přepočítá polohu otvorů, jejichž hostitel změnil referenční čáru. */
export function followOpenings(before: Model, after: Model): Model {
  const changed: Opening[] = [];
  for (const o of Object.values(after.openings)) {
    const a = findWall(after, o.hostId);
    const b = findWall(before, o.hostId);
    if (!a || !b || a.path === b.path || before.openings[o.id]?.hostId !== o.hostId) continue;
    const offset = newOffset(o, b.path, a.path);
    if (Math.abs(offset - o.offset) > 1e-9) changed.push({ ...o, offset });
  }
  return changed.length ? putOpenings(after, changed) : after;
}
