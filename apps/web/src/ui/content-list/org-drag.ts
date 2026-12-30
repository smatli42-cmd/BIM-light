// Tažení řádků ze sloupců Organizátoru (navrh-obsah 2.9, OB5): na výkres a z Projektu do Pohledů, i rovnou do složky.
// Táhne-li se vybraný řádek, jdou všechny vybrané; hlavička kusu veze všechny jeho pohledy. Pořadí uvnitř složek řeší
// folder-drag.ts, výkresy přijímá SheetTree (typ dat SOURCE_MIME).
import type { Session } from '../../session/session.ts';
import { SOURCE_MIME } from '../sheet/organizer-actions.ts';
import { addRows } from './bulk-actions.ts';
import { dragFrom, showDrop } from './folder-drag.ts';
import { sourceOf } from './item-actions.ts';
import type { ListTab } from './list-state.ts';
import { allItems, rowAt, type ListGroup, type ListItem } from './types.ts';

/** Řádky tažené z Projektu. */
let moving: readonly ListItem[] | null = null;

const every = (groups: readonly ListGroup[]): ListGroup[] =>
  groups.flatMap((g) => [g, ...every(g.groups ?? [])]);

function dragged(
  groups: readonly ListGroup[],
  picked: readonly ListItem[],
  from: Element | null,
): readonly ListItem[] {
  const key = from?.closest('.cl-row')?.querySelector<HTMLElement>('[data-key]')?.dataset['key'];
  const all = every(groups);
  if (key) {
    const item = all.flatMap((g) => g.items.filter((x) => rowAt(g.key, x.key) === key))[0];
    if (!item) return [];
    return picked.some((x) => x.key === item.key) ? picked : [item];
  }
  const piece = from?.closest<HTMLElement>('.cl-head')?.dataset['piece'];
  const g = piece && all.find((x) => x.key === piece);
  return g ? allItems(g) : [];
}

export function orgDrag(p: {
  s: Session;
  tab: ListTab;
  groups: readonly ListGroup[];
  picked: readonly ListItem[];
}) {
  /** Složka pod myší, jinak celý sloupec Pohledy. */
  const target = (e: DragEvent) => {
    if (p.tab !== 'views' || !moving || !e.dataTransfer?.types.includes(SOURCE_MIME)) return null;
    const folder = (e.target as HTMLElement).closest<HTMLElement>('[data-folder]');
    return folder ?? (e.currentTarget as HTMLElement).closest<HTMLElement>('.cl-list');
  };
  return {
    onDragStart: (e: DragEvent) => {
      moving = null;
      if (!e.dataTransfer || e.defaultPrevented) return;
      const rows = dragged(p.groups, p.picked, dragFrom(e));
      const sources = rows.flatMap((x) => sourceOf(x) ?? []);
      if (!sources.length) return;
      e.dataTransfer.setData(SOURCE_MIME, JSON.stringify(sources));
      e.dataTransfer.effectAllowed = 'move';
      if (p.tab === 'project') moving = rows;
    },
    onDragOver: (e: DragEvent) => {
      const el = target(e);
      if (!el) return;
      e.preventDefault();
      showDrop(el);
    },
    onDragLeave: (e: DragEvent) => {
      if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) showDrop(null);
    },
    onDrop: (e: DragEvent) => {
      const el = target(e);
      const rows = moving;
      moving = null;
      if (!el || !rows) return;
      e.preventDefault();
      showDrop(null);
      addRows(p.s, rows, el.dataset['folder']);
    },
    onDragEnd: () => {
      showDrop(null);
      moving = null;
    },
  };
}
