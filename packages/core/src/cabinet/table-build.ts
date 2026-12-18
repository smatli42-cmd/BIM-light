// Přestavba stolu (atyp A4): dílce z generátoru table.ts dostanou id dílce se stejným klíčem `table:…`,
// zamčené (ručně upravené) zůstanou, jak jsou, smazané (`removed`) nevzniknou, ruční dílce zůstanou.
// Deska dostane výřezy doplňků i tehdy, když je zamčená (accessories.ts).
import type { Model } from '../model/types.ts';
import { tableTop, withAccessoryCutouts } from './accessories.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import { nextBoardId } from './spaces.ts';
import { isTableGen, TABLE_TOP, tableShapes, type TableParams } from './table.ts';
import type { Board, Cabinet } from './types.ts';

interface Keyed {
  readonly id: string;
  readonly gen?: string;
  readonly locked?: boolean;
}

/** Sloučí čerstvé dílce se starými podle klíče (vlastní id přidělí `nextId`). */
function merge<T extends Keyed>(
  old: readonly T[],
  fresh: readonly Omit<T, 'id'>[],
  removed: ReadonlySet<string>,
  nextId: (taken: readonly Keyed[]) => string,
): T[] {
  const byGen = new Map(old.filter((b) => isTableGen(b.gen)).map((b) => [b.gen as string, b]));
  const taken: Keyed[] = [...old];
  const out: T[] = [];
  for (const g of fresh) {
    if (removed.has(g.gen as string)) continue;
    const was = byGen.get(g.gen as string);
    if (was?.locked) out.push(was);
    else {
      const id = was?.id ?? nextId(taken);
      if (!was) taken.push({ id });
      out.push({ ...g, id } as T);
    }
  }
  const made = new Set(fresh.map((g) => g.gen));
  for (const b of old) if (!isTableGen(b.gen) || (b.locked && !made.has(b.gen))) out.push(b);
  return out;
}

const nextPartId = (taken: readonly Keyed[]) => {
  const used = new Set(taken.map((p) => p.id));
  let i = 1;
  while (used.has(`p${i}`)) i++;
  return `p${i}`;
};

/** Stůl s parametry `p` a přestavěnou deskou, podnoží a výřezy doplňků. */
export function rebuildTable(model: Model, c: Cabinet, p: TableParams): Cabinet {
  const shapes = tableShapes(model, c.roles, p);
  const removed = new Set(c.removed ?? []);
  const boards = merge<Board>(c.boards, shapes.boards, removed, nextBoardId);
  const parts = merge<CabinetProfilePart>(c.profileParts ?? [], shapes.parts, removed, nextPartId);
  const acc = c.accessories ?? [];
  const top = tableTop({ boards });
  const withCuts = top ? boards.map((b) => (b.gen === TABLE_TOP ? withAccessoryCutouts(b, acc) : b)) : boards;
  const { profileParts: _p, ...rest } = c;
  return { ...rest, kind: 'table', table: p, boards: withCuts, ...(parts.length && { profileParts: parts }) };
}
