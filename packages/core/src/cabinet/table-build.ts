// Přestavba stolu (atyp A4): dílce z generátoru table.ts dostanou id dílce se stejným klíčem `table:…`,
// zamčené (ručně upravené) zůstanou, jak jsou, smazané (`removed`) nevzniknou, ruční dílce zůstanou.
// Výřezy doplňků (předmětů na desce, J3) do desky dopisuje cutout/follow.ts.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { withoutGoneBoards } from './board-gone.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import { nextBoardId } from './spaces.ts';
import { levelTable } from './custom-base.ts';
import { isTableGen, tableShapes, type TableParams } from './table.ts';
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
  kept: (was: T, now: Omit<T, 'id'>) => Partial<T>,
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
      out.push({ ...g, ...(was && kept(was, g)), id } as T);
    }
  }
  const made = new Set(fresh.map((g) => g.gen));
  for (const b of old) if (!isTableGen(b.gen) || (b.locked && !made.has(b.gen))) out.push(b);
  return out;
}

/** Co dílci zůstane po přestavbě: název a vlastní materiál. */
const look = (was: { readonly name: string; readonly materialId?: Id | null }) => ({
  name: was.name,
  ...(was.materialId !== undefined && { materialId: was.materialId }),
});

/** Desce navíc výřezy a při stejném tvaru i profily hran. */
const keptBoard = (was: Board, now: Omit<Board, 'id'>): Partial<Board> => ({
  ...look(was),
  ...(was.cutouts?.length && { cutouts: was.cutouts }),
  ...(was.edgeProfiles && !was.outline === !now.outline && { edgeProfiles: was.edgeProfiles }),
});

const nextPartId = (taken: readonly Keyed[]) => {
  const used = new Set(taken.map((p) => p.id));
  let i = 1;
  while (used.has(`p${i}`)) i++;
  return `p${i}`;
};

/** Stůl s parametry `p` a přestavěnou deskou a podnoží. */
export function rebuildTable(model: Model, c: Cabinet, given: TableParams): Cabinet {
  // Vlastní podnož s pevnou výškou určí výšku stolu – deska na ní leží.
  const p = levelTable(model, c.roles, given);
  const shapes = tableShapes(model, c.roles, p);
  const removed = new Set(c.removed ?? []);
  const boards = merge<Board>(c.boards, shapes.boards, removed, nextBoardId, keptBoard);
  const parts = merge<CabinetProfilePart>(c.profileParts ?? [], shapes.parts, removed, nextPartId, look);
  const { profileParts: _p, ...rest } = c;
  const built: Cabinet = { ...rest, kind: 'table', table: p, boards };
  return withoutGoneBoards(c, parts.length ? { ...built, profileParts: parts } : built);
}
