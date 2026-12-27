// Výběr víc řádků v Pohledech (navrh-obsah 2.7, maketa prepni()): klik vybírá, Shift dobere řadu od posledního
// vybraného. Jen stav panelu; hromadnou změnu dělá jeden příkaz (ViewBulk).
import type { Id } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import type { Picking } from './list-ctx.ts';
import type { ListItem, PlacedRow } from './types.ts';

const NONE: ReadonlySet<Id> = new Set();

export interface PickState {
  readonly picking: Picking | null;
  readonly ids: readonly Id[];
  readonly start: (x?: ListItem, at?: string) => void;
  readonly end: () => void;
}

/** `rows` = viditelné řádky k výběru v pořadí, v jakém jsou v seznamu (schovaný řádek se Shiftem nevybere). */
export function usePicking(s: Session, rows: readonly PlacedRow[]): PickState {
  const [ids, setIds] = useState<ReadonlySet<Id> | null>(null);
  const last = useRef<string | null>(null);
  const order = useRef(rows);
  order.current = rows;
  const live = ids && new Set([...ids].filter((id) => s.model.views[id]));
  const put = (list: readonly Id[], on: boolean) =>
    setIds((old) => {
      const next = new Set(old ?? NONE);
      for (const id of list)
        if (on) next.add(id);
        else next.delete(id);
      return next;
    });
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
  return {
    picking: live && { ids: live, toggle, toggleAll },
    ids: [...(live ?? NONE)],
    start: (x, at) => {
      last.current = at ?? null;
      setIds(new Set(x ? [x.id] : []));
    },
    end: () => setIds(null),
  };
}
