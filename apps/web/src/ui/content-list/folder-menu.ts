// Složky Pohledů v nabídkách ⋯ a + (navrh-obsah OB3, maketa ovladani.js): přesunout do složky, posunout výš a níž,
// nová i prázdná složka, přejmenovat a zrušit. Totéž dělá tažení (folder-drag.ts), vždy stejným příkazem.
import {
  FOLDER_VIEW_KINDS,
  orderedViewFolders,
  viewFolderOf,
  type FolderViewKind,
  type Id,
  type ViewRef,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { listUi, setDivision, setOpen } from './list-state.ts';
import type { MenuEntry } from './menu.tsx';
import type { ListGroup, ListItem } from './types.ts';

/** Sousedé, které uživatel v seznamu vidí (hledání a filtr ostatní schovají). */
export interface Near<T> {
  readonly up?: T | undefined;
  readonly down?: T | undefined;
}

export const nearOf = <T>(list: readonly T[], i: number): Near<T> => ({ up: list[i - 1], down: list[i + 1] });

export const folderKey = (id: Id): string => `folder:${id}`;

/** Řádek jako pohled do složky; podlaží, výkaz a skupina prvků do složky nepatří. */
export const refOf = (x: ListItem): ViewRef | null =>
  (FOLDER_VIEW_KINDS as readonly string[]).includes(x.kind)
    ? { kind: x.kind as FolderViewKind, id: x.id }
    : null;

/** Místo ve složce těsně před pohledem `next` nebo za ním; přesouvané pohledy se nepočítají. */
export function indexBy(s: Session, next: ViewRef, after: boolean, moving: readonly ViewRef[]): number {
  const gone = new Set(moving.map((r) => r.id));
  const rest = (viewFolderOf(s.model, next)?.items ?? []).filter((r) => !gone.has(r.id));
  const i = rest.findIndex((r) => r.id === next.id);
  return i < 0 ? rest.length : i + Number(after);
}

/** Přesune pohledy do složky (null = bez složky); pohled, který by zůstal na místě, krok Zpět nezaloží. */
export function putViews(
  s: Session,
  views: readonly ViewRef[],
  folderId: Id | null,
  index?: number,
): boolean {
  const before = views.map((r) => viewFolderOf(s.model, r)?.id ?? null);
  const items = folderId ? s.model.viewFolders[folderId]?.items : undefined;
  const at = items?.findIndex((r) => r.id === views[0]?.id) ?? -1;
  const same = before.every((id) => id === folderId);
  const still = at === index && views.every((r, i) => items?.[at + i]?.id === r.id);
  if (same && (!folderId || index === undefined || still)) return true;
  if (!s.run('viewFolder.place', { viewFolderId: folderId, views, ...(index !== undefined && { index }) }).ok)
    return false;
  const name = folderId && s.model.viewFolders[folderId]?.name;
  if (!same)
    s.toast(
      name
        ? `Přesunuto do složky ${name}.`
        : `${views.length > 1 ? 'Pohledy jsou' : 'Pohled je'} teď bez složky.`,
    );
  return true;
}

/** Posune složku těsně před `next` nebo za ni. */
export function putFolder(s: Session, viewFolderId: Id, next: Id, after: boolean) {
  const ids = orderedViewFolders(s.model).map((f) => f.id);
  const rest = ids.filter((id) => id !== viewFolderId);
  const index = rest.indexOf(next) + Number(after);
  if (ids.indexOf(viewFolderId) === index) return;
  if (s.run('viewFolder.update', { viewFolderId, index }).ok) s.toast('Pořadí složek změněno.');
}

/** Založí složku (i s pohledy) dole mezi složkami a hned ji nechá pojmenovat. */
export function newFolder(s: Session, rename: (key: string) => void, views?: readonly ViewRef[]) {
  const r = s.run('viewFolder.create', views ? { views } : {});
  const id = r.ok && r.created[0];
  if (!id) return;
  // Název se píše v hlavičce složky, ta je vidět jen při dělení podle složky.
  if (listUi(s).by !== 'folder') setDivision(s, 'folder');
  setOpen(s, 'views.folder', [folderKey(id)], true);
  rename(folderKey(id));
  s.toast(`Nová složka je dole v seznamu${views ? ', přejmenuj ji' : ''}.`);
}

const moveEntry = (up: boolean, run: (() => void) | undefined): MenuEntry => ({
  ...{ label: up ? 'Posunout výš' : 'Posunout níž', testid: up ? 'cl-up' : 'cl-down' },
  ...{ disabled: !run, run: run ?? (() => undefined) },
});

/** Pořadí pohledu ve složce; bez složky pořadí není. */
export function orderEntries(s: Session, x: ListItem, near: Near<ListItem>): MenuEntry[] {
  const ref = refOf(x);
  const folder = ref && viewFolderOf(s.model, ref);
  if (!ref || !folder || listUi(s).by !== 'folder') return [];
  const step = (to: ListItem | undefined, after: boolean) => {
    const next = to && refOf(to);
    return next ? () => putViews(s, [ref], folder.id, indexBy(s, next, after, [ref])) : undefined;
  };
  return [moveEntry(true, step(near.up, false)), moveEntry(false, step(near.down, true))];
}

/** Podnabídka „Přesunout do složky…“. */
export function folderEntries(
  s: Session,
  rows: readonly ListItem[],
  rename: (key: string) => void,
): MenuEntry[] {
  const refs = rows.flatMap((x) => refOf(x) ?? []);
  if (!refs.length) return [];
  const all = (id?: Id) => refs.every((r) => viewFolderOf(s.model, r)?.id === id);
  return [
    ...orderedViewFolders(s.model).map((f) => ({
      ...{ label: f.name, testid: `cl-folder-${f.name}`, on: all(f.id) },
      run: () => void putViews(s, refs, f.id),
    })),
    { label: 'Bez složky', testid: 'cl-folder-none', on: all(), run: () => void putViews(s, refs, null) },
    'line',
    { label: 'Nová složka', testid: 'cl-folder-new', run: () => newFolder(s, rename, refs) },
  ];
}

/** Nabídka složky. */
export function folderMenu(
  s: Session,
  g: ListGroup,
  near: Near<ListGroup>,
  rename: (key: string) => void,
): MenuEntry[] {
  const viewFolderId = g.folder ?? '';
  const step = (to: ListGroup | undefined, after: boolean) =>
    to?.folder ? () => putFolder(s, viewFolderId, to.folder ?? '', after) : undefined;
  const drop = () => {
    if (s.run('viewFolder.delete', { viewFolderId }).ok)
      s.toast(`Složka ${g.title} zrušena${g.items.length ? ', pohledy jsou v Bez složky' : ''}.`);
  };
  return [
    { label: 'Přejmenovat', testid: 'cl-folder-rename', run: () => rename(g.key) },
    moveEntry(true, step(near.up, false)),
    moveEntry(false, step(near.down, true)),
    'line',
    { label: 'Zrušit složku, pohledy nechat', testid: 'cl-folder-drop', danger: true, run: drop },
  ];
}
