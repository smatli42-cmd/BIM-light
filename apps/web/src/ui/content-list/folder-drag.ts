// Tažení v Pohledech dělených podle složky (navrh-obsah OB3): pohled na složku nebo na místo mezi pohledy, složka mezi
// složky. Místo puštění ukazuje čára nebo rámeček (atribut data-drop, content-list.css), zápis je ve folder-menu.ts.
import type { Id, ViewRef } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { indexBy, putFolder, putViews, refOf } from './folder-menu.ts';
import { rowAt, type ListGroup, type ListItem } from './types.ts';

/** Vlastní typ dat, ať tažení nepřijme výkres ani jiná plocha programu. */
export const DRAG_MIME = 'application/x-bim-view-list';

type Moving = { readonly views: readonly ViewRef[] } | { readonly folderId: Id };
type Place = 'before' | 'after' | 'into';
interface Target {
  readonly el: HTMLElement;
  readonly place: Place;
  readonly drop: () => void;
}

let moving: Moving | null = null;
let shown: HTMLElement | null = null;

/** Ukáže místo puštění (čára nebo rámeček); null ho schová. */
export function showDrop(el: HTMLElement | null, place: Place = 'into') {
  if (shown && shown !== el) shown.removeAttribute('data-drop');
  shown = el;
  shown?.setAttribute('data-drop', place);
}
const show = (t: Target | null) => showDrop(t?.el ?? null, t?.place);

const lower = (e: DragEvent, el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return e.clientY > (r.top + r.bottom) / 2;
};

/** Kam by pohledy spadly: na řádek složky před něj nebo za něj, jinak na konec složky. */
function viewTarget(
  s: Session,
  g: ListGroup,
  box: HTMLElement,
  e: DragEvent,
  views: readonly ViewRef[],
): Target {
  const folderId = g.folder ?? null;
  const row = (e.target as HTMLElement).closest<HTMLElement>('.cl-row');
  const key = row?.querySelector<HTMLElement>('[data-key]')?.dataset['key'];
  const next = g.items.find((x) => rowAt(g.key, x.key) === key);
  const ref = next && refOf(next);
  if (!row || !ref || !folderId) return { el: box, place: 'into', drop: () => putViews(s, views, folderId) };
  const after = lower(e, row);
  return {
    ...{ el: row, place: after ? 'after' : 'before' },
    drop: () => {
      if (!views.some((r) => r.id === ref.id))
        return putViews(s, views, folderId, indexBy(s, ref, after, views));
    },
  };
}

/** Složka se vkládá mezi složky; pod poslední ji pustí i hlavička „Bez složky“. */
function folderTarget(
  s: Session,
  g: ListGroup,
  last: Id | undefined,
  box: HTMLElement,
  e: DragEvent,
  id: Id,
): Target {
  const head = box.querySelector<HTMLElement>('.cl-head') ?? box;
  const after = g.folder ? lower(e, head) : false;
  const next = g.folder ?? last;
  return {
    ...{ el: box, place: after ? 'after' : 'before' },
    drop: () => next && next !== id && putFolder(s, id, next, g.folder ? after : true),
  };
}

export interface FolderDrag {
  readonly s: Session;
  /** Poslední složka v seznamu. */
  readonly last: Id | undefined;
  /** Vybrané řádky; táhne-li se jeden z nich, jdou všechny. */
  readonly picked: readonly ListItem[];
}

/** Prvek, od kterého tažení začalo: při označeném textu je cílem události samotný text (zkušební stavby 9-3). */
export function dragFrom(e: Pick<DragEvent, 'target'>): Element | null {
  const t = e.target as Element | Text | null;
  return t && 'closest' in t ? t : (t?.parentElement ?? null);
}

/** Obsluha jedné skupiny; řádky a hlavička složky mají `draggable`. */
export function groupDrag({ s, last, picked }: FolderDrag, g: ListGroup) {
  const target = (e: DragEvent): Target | null => {
    const box = e.currentTarget as HTMLElement;
    if (!moving || !e.dataTransfer?.types.includes(DRAG_MIME)) return null;
    return 'views' in moving
      ? viewTarget(s, g, box, e, moving.views)
      : folderTarget(s, g, last, box, e, moving.folderId);
  };
  return {
    onDragStart: (e: DragEvent) => {
      const row = dragFrom(e)?.closest('.cl-row');
      const key = row?.querySelector<HTMLElement>('[data-key]')?.dataset['key'];
      const item = g.items.find((x) => rowAt(g.key, x.key) === key);
      const all = item && picked.some((x) => x.key === item.key) ? picked : item ? [item] : [];
      const views = all.flatMap((x) => refOf(x) ?? []);
      moving = views.length ? { views } : !row && g.folder ? { folderId: g.folder } : null;
      if (!moving || !e.dataTransfer) return e.preventDefault();
      e.dataTransfer.setData(DRAG_MIME, g.key);
      e.dataTransfer.effectAllowed = 'move';
    },
    onDragOver: (e: DragEvent) => {
      const t = target(e);
      if (t) e.preventDefault();
      show(t);
    },
    onDragLeave: (e: DragEvent) => {
      if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) show(null);
    },
    onDrop: (e: DragEvent) => {
      const t = target(e);
      show(null);
      moving = null;
      if (!t) return;
      e.preventDefault();
      t.drop();
    },
    onDragEnd: () => {
      show(null);
      moving = null;
    },
  };
}
