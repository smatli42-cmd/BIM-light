// Pas nebo patka, které by celé ležely v jiném základu, tvar nemají a nezakládají se (fronta R1225-1). Stejnou hlášku
// dá footing.create i Založit pod stěnami a okno ji ukáže předem.
import { footingCandidate } from '../../footing/candidates.ts';
import { BURIED_WHY, foundation, isBuried } from '../../footing/foundation.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { wallOf } from '../lookup.ts';
import { fail } from '../types.ts';

/** Které stěny pas nedostaly a proč. */
export function buriedNote(m: Model, ids: ReadonlySet<Id>): string {
  const names = [...ids].map((id) => {
    const c = footingCandidate(m, wallOf(m, id));
    return `„${c.place} ${c.thickness}“`;
  });
  const who =
    names.length > 1 ? `Stěny ${names.join(', ')} pas nedostaly` : `Stěna ${names[0]} pas nedostala`;
  return `${who}: ${BURIED_WHY}. Zkontroluj, jestli stěny neleží přes sebe.`;
}

/** Odmítne nový základ `id`, který v modelu `m` nemá vlastní tvar. */
export function refuseBuried(before: Model, m: Model, id: Id): void {
  const s = foundation(m).find((x) => x.footing.id === id);
  if (!s || !isBuried(s)) return;
  if (s.wall) fail('invalid', buriedNote(before, new Set([s.wall.id])));
  fail(
    'invalid',
    s.pad ? 'Patka nevznikla: celá by ležela v jiném základu.' : `Pas nevznikl: ${BURIED_WHY}.`,
  );
}
