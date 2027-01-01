// Nabídky ⋯ v seznamech Obsahu (navrh-obsah 2.6, maketa ovladani.js): řádek a výkres kusu (složka Pohledů: folder-menu.ts).
import {
  orderedFolders,
  pieceViewRows,
  sheetName,
  sheetNumber,
  sheetsInFolder,
  type Id,
  type Sheet,
} from '@bim-light/core';
import { openPieceDrawing } from '../../session/piece-drawing.ts';
import { openSheet, windowSheet } from '../../session/section-windows.ts';
import { openRoomNumbers } from '../../session/room-numbers.ts';
import { viewPicked } from '../../session/side-panel.ts';
import type { Session } from '../../session/session.ts';
import { placeGroupType } from './group-types.ts';
import { openStoreySettings } from '../storeys/storey-actions.ts';
import {
  addToViews,
  canDuplicate,
  canRemove,
  duplicateRow,
  openRow,
  placePiece,
  placeRow,
  removeFromViews,
  removeRow,
  sourceOf,
} from './item-actions.ts';
import { folderEntries, orderEntries, type Near } from './folder-menu.ts';
import { canPick } from './list-ctx.ts';
import type { ListTab } from './list-state.ts';
import type { MenuEntry } from './menu.tsx';
import type { ListGroup, ListItem } from './types.ts';

/** Co nabídka potřebuje od seznamu. */
export interface MenuCtx {
  readonly s: Session;
  readonly tab: ListTab;
  /** Otevře podnabídku na místě té, ze které se volá. */
  readonly submenu: (items: readonly MenuEntry[]) => void;
  /** Po otevření pohledu (Organizátor se zavře). */
  readonly opened?: (() => void) | undefined;
  /** Přepis názvu v řádku nebo skupině s daným klíčem. */
  readonly rename: (key: string) => void;
}

/** Řádek navíc umí začít výběr víc řádků. */
export interface RowMenuCtx extends MenuCtx {
  readonly pick: (() => void) | null;
  /** Řádky hned nad a pod ním ve skupině. */
  readonly near: Near<ListItem>;
}

/** Na nový výkres, na otevřený a pak výkresy po složkách; `but` = výkres, na kterém kresba už je. */
export function sheetEntries(s: Session, put: (sheetId?: Id) => void, but?: Id): MenuEntry[] {
  const m = s.model;
  const shown = windowSheet(s, s.active);
  const open = shown?.id === but ? null : shown;
  const inFolder = (id: Id | null) => sheetsInFolder(m, id).filter((sh) => sh.id !== but);
  const label = (sh: Sheet) => [sheetNumber(m, sh), sheetName(m, sh)].filter(Boolean).join(' ');
  const rows = (list: readonly Sheet[]): MenuEntry[] =>
    list.map((sh) => ({ label: label(sh), testid: `cl-to-${label(sh)}`, run: () => put(sh.id) }));
  const loose = inFolder(null);
  return [
    { label: 'Na nový výkres', testid: 'cl-to-new', run: () => put() },
    ...(open ? [{ label: `Na otevřený ${label(open)}`, testid: 'cl-to-open', run: () => put(open.id) }] : []),
    ...orderedFolders(m).flatMap((f): MenuEntry[] => {
      const list = inFolder(f.id);
      return list.length ? [{ head: `${f.prefix} ${f.name}`.trim() }, ...rows(list)] : [];
    }),
    ...(loose.length ? [{ head: 'Výkresy bez složky' }, ...rows(loose)] : []),
  ];
}

function viewsEntry(s: Session, x: ListItem): MenuEntry[] {
  const source = sourceOf(x);
  if (!source || x.kind === 'schedule' || x.kind === 'view') return [];
  if (x.inViews)
    return [
      {
        ...{ label: 'Odebrat z Pohledů', testid: 'cl-from-views' },
        ...{ title: 'V Projektu i na výkresech zůstane', run: () => removeFromViews(s, source) },
      },
    ];
  return [
    {
      ...{ label: 'Zařadit do Pohledů', testid: 'cl-in-views' },
      ...{ title: 'Pohledy se skládají na výkresy', run: () => addToViews(s, source, x.full) },
    },
  ];
}

function sheetsOf({ s, opened }: MenuCtx, x: ListItem): MenuEntry[] {
  return (x.view?.sheets ?? []).map((sh) => ({
    label: `Ukázat výkres ${sh.label}`,
    testid: `cl-show-${sh.label}`,
    run: () => (openSheet(s, sh.id), viewPicked(s), opened?.()),
  }));
}

function groupTypeMenu(c: MenuCtx, x: ListItem): MenuEntry[] {
  return [
    { label: 'Vybrat všechny v modelu', testid: 'cl-open', run: () => (openRow(c.s, x), c.opened?.()) },
    { label: 'Vložit další', testid: 'cl-group-place', run: () => (placeGroupType(c.s, x.id), c.opened?.()) },
    'line',
    { label: 'Přejmenovat', testid: 'cl-rename', shortcut: 'F2', run: () => c.rename(x.key) },
  ];
}

function deleteEntry(c: MenuCtx, x: ListItem): MenuEntry[] {
  if (!canRemove(x)) return [];
  const keep = c.tab === 'views' && x.kind !== 'view';
  return [
    'line',
    {
      ...{ label: keep ? 'Odebrat z Pohledů' : 'Smazat', testid: 'cl-delete', shortcut: 'Delete' },
      ...{ danger: true, run: () => removeRow(c.s, x, c.tab === 'views') },
    },
    ...(keep && x.piece ? [fromViews(c.s, x.piece.drawingId)] : []),
  ];
}

export function rowMenu(c: RowMenuCtx, x: ListItem): MenuEntry[] {
  const { s, tab } = c;
  if (x.kind === 'groupType') return groupTypeMenu(c, x);
  const put = () => c.submenu(sheetEntries(s, (sheetId) => placeRow(s, x, sheetId)));
  return [
    { label: 'Otevřít', testid: 'cl-open', run: () => (openRow(s, x), c.opened?.()) },
    ...(tab === 'project' ? viewsEntry(s, x) : sheetsOf(c, x)),
    { label: 'Umístit na výkres…', testid: 'cl-place', run: put },
    ...(tab === 'views'
      ? [
          {
            ...{ label: 'Přesunout do složky…', testid: 'cl-folder' },
            run: () => c.submenu(folderEntries(s, [x], c.rename)),
          },
          ...orderEntries(s, x, c.near),
        ]
      : []),
    'line',
    ...(canDuplicate(x)
      ? [{ label: 'Duplikovat', testid: 'cl-duplicate', run: () => duplicateRow(s, x, tab === 'views') }]
      : []),
    { label: 'Přejmenovat', testid: 'cl-rename', shortcut: 'F2', run: () => c.rename(x.key) },
    ...(x.kind === 'storey'
      ? [
          {
            label: 'Nastavení podlaží…',
            testid: 'cl-storey',
            run: () => (openStoreySettings(s, x.id), c.opened?.()),
          },
          {
            label: 'Přečíslovat místnosti…',
            testid: 'cl-renumber',
            run: () => (openRoomNumbers(s, x.id), c.opened?.()),
          },
        ]
      : []),
    ...(c.pick && canPick(x) ? [{ label: 'Vybrat víc řádků', testid: 'cl-pick', run: c.pick }] : []),
    ...deleteEntry(c, x),
  ];
}

/** Všechny pohledy kusu z Pohledů pryč najednou. */
const fromViews = (s: Session, drawingId: Id): MenuEntry => ({
  ...{ label: 'Odebrat celý kus z Pohledů', testid: 'cl-piece-from-views' },
  title: 'V Projektu i na výkresech zůstane',
  run: () => removeFromViews(s, { kind: 'pieceDrawing', id: drawingId }),
});

/** Nabídka výkresu kusu: v Projektu celá, v Pohledech (dělení podle kusu) umístění a odebrání. */
export function pieceMenu(c: MenuCtx, g: ListGroup, drawingId: Id): MenuEntry[] {
  const { s } = c;
  const d = s.model.pieceDrawings[drawingId];
  if (!d) return [];
  const source = { kind: 'pieceDrawing' as const, id: drawingId };
  const rows = pieceViewRows(s.model, d);
  return [
    { label: 'Otevřít čelo', testid: 'cl-piece-open', run: () => (openPieceDrawing(s, d), c.opened?.()) },
    ...(rows.every((r) => r.inViews)
      ? []
      : [
          {
            ...{ label: 'Zařadit všechny do Pohledů', testid: 'cl-piece-in-views' },
            run: () => addToViews(s, source, g.title),
          },
        ]),
    ...(rows.some((r) => r.inViews) ? [fromViews(s, drawingId)] : []),
    {
      ...{ label: 'Všechny pohledy na výkres…', testid: 'cl-piece-place' },
      run: () => c.submenu(sheetEntries(s, (sheetId) => placePiece(s, drawingId, sheetId))),
    },
    'line',
    { label: 'Přejmenovat', testid: 'cl-piece-rename', run: () => c.rename(g.key) },
    ...(c.tab === 'project'
      ? [
          {
            ...{ label: 'Smazat výkres kusu', testid: 'cl-piece-delete', danger: true },
            title: 'Smaže pohledy, kóty a texty výkresu; kus v modelu zůstane',
            run: () => s.run('pieceDrawing.delete', { drawingId }),
          },
        ]
      : []),
  ];
}
