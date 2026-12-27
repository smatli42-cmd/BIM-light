// Výběr víc řádků (navrh-obsah 2.7, maketa prepni()): klik vybírá, Shift dobere řadu od posledního vybraného. Jen stav
// panelu; hromadnou změnu dělá jeden příkaz (bulk-actions.ts). Organizátor drží výběr obou sloupců u sebe (`store`).
import type { Id } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Picking } from './list-ctx.ts';
import type { ListTab } from './list-state.ts';
import type { ListItem, PlacedRow } from './types.ts';

const NONE: ReadonlySet<Id> = new Set();

export interface PickState {
  readonly picking: Picking | null;
  readonly ids: readonly Id[];
  readonly start: (x?: ListItem, at?: string) => void;
  readonly end: () => void;
}

/** Výběr uložený mimo seznam; platí stále, i prázdný. */
export interface PickStore {
  readonly get: () => ReadonlySet<Id>;
  readonly set: (ids: ReadonlySet<Id>) => void;
  /** Vybere jen tyto řádky a výběr v druhém sloupci zruší. */
  readonly only: (ids: readonly Id[]) => void;
}

interface PickProps {
  /** Každá záložka má svůj výběr: tentýž řez je v obou a hromadně jde upravit jen to, co je zaškrtnuté tady. */
  readonly tab: ListTab;
  /** Viditelné řádky k výběru v pořadí, v jakém jsou v seznamu (schovaný řádek se Shiftem nevybere). */
  readonly rows: readonly PlacedRow[];
  /** Co v seznamu ještě je (smazaný řádek z výběru vypadne). */
  readonly alive: ReadonlySet<Id>;
  readonly store?: PickStore | undefined;
}

export function usePicking({ tab, rows, alive, store }: PickProps): PickState {
  const [owns, setOwns] = useState<Partial<Record<ListTab, ReadonlySet<Id> | null>>>({});
  const own = owns[tab] ?? null;
  const setOwn = (next: (old: ReadonlySet<Id> | null) => ReadonlySet<Id> | null) =>
    setOwns((old) => ({ ...old, [tab]: next(old[tab] ?? null) }));
  const last = useRef<string | null>(null);
  const order = useRef(rows);
  order.current = rows;
  const ids = store ? store.get() : own;
  const live = ids && new Set([...ids].filter((id) => alive.has(id)));
  const put = (list: readonly Id[], on: boolean) => {
    const next = (old: ReadonlySet<Id> | null) => {
      const out = new Set(old ?? NONE);
      for (const id of list)
        if (on) out.add(id);
        else out.delete(id);
      return out;
    };
    if (store) store.set(next(store.get()));
    else setOwn(next);
  };
  const toggle = (x: ListItem, at: string, range: boolean) => {
    const all = order.current;
    const from = all.findIndex((r) => r.at === last.current);
    const to = all.findIndex((r) => r.at === at);
    last.current = at;
    if (range && from >= 0 && to >= 0)
      return put(
        all.slice(Math.min(from, to), Math.max(from, to) + 1).map((r) => r.item.id),
        true,
      );
    put([x.id], !live?.has(x.id));
  };
  const toggleAll = (items: readonly ListItem[]) =>
    put(
      items.map((x) => x.id),
      !items.every((x) => live?.has(x.id)),
    );
  const only = (x: ListItem, at: string) => {
    last.current = at;
    store?.only([x.id]);
  };
  const onlyAll = (items: readonly ListItem[]) => store?.only(items.map((x) => x.id));
  return {
    picking: live && { ids: live, toggle, toggleAll, only, onlyAll },
    ids: [...(live ?? NONE)],
    start: (x, at) => {
      last.current = at ?? null;
      setOwn(() => new Set(x ? [x.id] : []));
    },
    end: () => (store ? store.set(NONE) : setOwn(() => null)),
  };
}
