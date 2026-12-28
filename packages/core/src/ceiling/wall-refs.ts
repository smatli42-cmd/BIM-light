// Ukončení podhledu u stěny drží, i když se stěna rozdělí nebo sloučí (základ 4): volba přejde na novou stěnu.
import { TURNED } from '../covering/merge-faces.ts';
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

/** Sloučená stěna: volba zaniklé stěny přejde na zbylou, pokud ta na témže líci vlastní nemá; líc zůstane na místě. */
export const mergeWallUses = (m: Model, lostId: Id, keptId: Id, sameDirection: boolean): Model =>
  mapUses(m, (uses) => {
    if (!uses.some((u) => u.wallId === lostId)) return uses;
    const kept = uses.filter((u) => u.wallId === keptId);
    return uses.flatMap((u) => {
      if (u.wallId !== lostId) return [u];
      const side = u.side && !sameDirection ? TURNED[u.side] : u.side;
      if (kept.some((k) => !k.side || !side || k.side === side)) return [];
      return [{ ...u, wallId: keptId, ...(side && { side }) }];
    });
  });
