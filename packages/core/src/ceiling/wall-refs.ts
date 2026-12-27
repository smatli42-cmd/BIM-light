// Ukončení podhledu u stěny drží, i když se stěna rozdělí nebo sloučí (základ 4): volba přejde na novou stěnu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Ceiling, CeilingWallUse } from './types.ts';

function mapUses(m: Model, map: (uses: readonly CeilingWallUse[]) => readonly CeilingWallUse[]): Model {
  const changed = Object.values(m.ceilings).flatMap((c): [Id, Ceiling][] => {
    const wallEdges = c.wallEdges && map(c.wallEdges);
    return wallEdges && wallEdges !== c.wallEdges ? [[c.id, { ...c, wallEdges }]] : [];
  });
  return changed.length ? { ...m, ceilings: { ...m.ceilings, ...Object.fromEntries(changed) } } : m;
}

/** Rozdělená stěna: druhá část má totéž ukončení jako první, volba koncového čela patří jen jí. */
export const splitWallUses = (m: Model, wallId: Id, partId: Id): Model =>
  mapUses(m, (uses) =>
    uses.some((u) => u.wallId === wallId)
      ? uses.flatMap((u) => {
          if (u.wallId !== wallId || u.side === 'start') return [u];
          const part = { ...u, wallId: partId };
          return u.side === 'end' ? [part] : [u, part];
        })
      : uses,
  );

const FLIP = { ref: 'opp', opp: 'ref', start: 'end', end: 'start' } as const;

/** Sloučená stěna: volba zaniklé stěny přejde na zbylou, pokud ta vlastní nemá. */
export const mergeWallUses = (m: Model, lostId: Id, keptId: Id, sameDirection: boolean): Model =>
  mapUses(m, (uses) => {
    if (!uses.some((u) => u.wallId === lostId)) return uses;
    if (uses.some((u) => u.wallId === keptId)) return uses.filter((u) => u.wallId !== lostId);
    return uses.map((u) => {
      if (u.wallId !== lostId) return u;
      return { ...u, wallId: keptId, ...(u.side && !sameDirection && { side: FLIP[u.side] }) };
    });
  });
