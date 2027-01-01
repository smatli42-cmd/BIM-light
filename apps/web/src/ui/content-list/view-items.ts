// Seznam Pohledy, varianta A „Složky s čísly výkresů“ (navrh-obsah 1, 2): řádky z dotazu organizerViews, dělení podle
// složky, druhu, kusu nebo místnosti a výkresu, filtr Jen bez výkresu a podle sady. Čistá data z modelu.
import {
  orderedFolders,
  orderedViewFolders,
  organizerViews,
  sheetsBySource,
  placedKey,
  viewFolderOf,
  viewSortOf,
  type Id,
  type Model,
  type OrganizerView,
  type ViewRef,
  type ViewSort,
} from '@bim-light/core';
import type { IconName } from '../icons/paths.ts';
import { sectionIcon } from './project-items.ts';
import { inPiece, itemKey, type ItemKind, type ListGroup, type ListItem } from './types.ts';

export type Division = 'folder' | 'sort' | 'piece' | 'sheet';
export const DIVISIONS: readonly (readonly [Division, string])[] = [
  ['folder', 'Složky'],
  ['sort', 'Druh'],
  ['piece', 'Kus nebo místnost'],
  ['sheet', 'Výkres'],
];

/** Druhy v pořadí skupin. */
const SORTS: readonly { sort: ViewSort; title: string; icon: IconName }[] = [
  { sort: 'plan', title: 'Půdorysy', icon: 'plan' },
  { sort: 'section', title: 'Řezy', icon: 'section' },
  { sort: 'elevation', title: 'Pohledy', icon: 'elevation' },
  { sort: 'piece', title: 'Výkresy kusů', icon: 'cabinet' },
  { sort: 'room', title: 'Výkresy obkladu', icon: 'tile-joints' },
  { sort: '3d', title: '3D', icon: 'cube' },
  { sort: 'site', title: 'Situace', icon: 'site' },
];

interface Look {
  readonly icon: IconName;
  readonly styleId: Id;
  readonly room?: string;
}

function look(m: Model, v: Pick<OrganizerView, 'kind' | 'id'>): Look {
  if (v.kind === 'view') {
    const x = m.views[v.id];
    const icon = x?.kind === 'site' ? 'site' : x?.kind === 'foundation' ? 'footing' : 'plan';
    return { icon, styleId: x?.styleId ?? '' };
  }
  if (v.kind === 'section') {
    const x = m.sections[v.id];
    return { icon: x ? sectionIcon(x) : 'section', styleId: x?.styleId ?? '' };
  }
  if (v.kind === 'roomElevation') {
    const x = m.roomElevations[v.id];
    const r = x && m.rooms[x.roomId];
    const room = r ? [r.number, r.name].filter(Boolean).join(' ') : '';
    return { icon: 'tile-joints', styleId: x?.styleId ?? '', room };
  }
  return { icon: 'cube', styleId: m.views3d[v.id]?.styleId ?? '' };
}

/** Ikona druhu pohledu nebo výkazu, stejná v seznamech i pod výkresem. */
export const viewIcon = (m: Model, v: Pick<OrganizerView, 'kind' | 'id'>): IconName =>
  v.kind === 'schedule' ? 'table' : look(m, v).icon;

export function viewItems(m: Model): ListItem[] {
  const sheets = sheetsBySource(m);
  return organizerViews(m).map((v) => {
    const { icon, styleId, room } = look(m, v);
    const ref = { kind: v.kind, id: v.id } as ViewRef;
    return {
      ...{ key: itemKey(v.kind, v.id), kind: v.kind as ItemKind, id: v.id, name: v.name, full: v.name },
      ...{ icon, testid: v.kind === 'view' ? 'saved-view' : 'view-source', inViews: true },
      ...(v.piece && { piece: v.piece }),
      view: {
        ...{ scale: v.scaleLabel, sheets: sheets.get(placedKey(v)) ?? [], styleId },
        ...{ sort: viewSortOf(m, ref), folder: viewFolderOf(m, ref)?.name ?? '', ...(room && { room }) },
      },
    };
  });
}

export interface ViewFilter {
  /** Jen bez výkresu. */
  readonly free: boolean;
  /** Sada (styl); null = všechny. */
  readonly set: Id | null;
}

export const filterViews = (items: readonly ListItem[], f: ViewFilter): ListItem[] =>
  items.filter((x) => (!f.free || !x.view?.sheets.length) && (!f.set || x.view?.styleId === f.set));

const byName = (a: string, b: string) => a.localeCompare(b, 'cs', { numeric: true });

/** Složky v pořadí uživatele, i prázdné (`keep`), a dole pohledy bez složky s mezinadpisy podle druhu. */
function folders(m: Model, items: readonly ListItem[], keep: boolean): ListGroup[] {
  const byKey = new Map(items.map((x) => [x.key, x]));
  const free = items.filter((x) => !x.view?.folder);
  const heads = new Set(free.map((x) => x.view?.sort)).size > 1;
  const loose = SORTS.flatMap(({ sort, title }) =>
    free.filter((x) => x.view?.sort === sort).map((x) => (heads ? { ...x, head: title } : x)),
  );
  return [
    ...orderedViewFolders(m).map((f) => ({
      ...{ key: `folder:${f.id}`, title: f.name, icon: 'folder' as const, folder: f.id, keep },
      items: f.items.flatMap((r) => byKey.get(itemKey(r.kind, r.id)) ?? []),
    })),
    { key: 'folder:', title: 'Bez složky', icon: 'folder', items: loose },
  ];
}

/** Uvnitř kusu se jméno kusu neopakuje: „N01 Linka – čelo“ → „čelo“. */
const short = (x: ListItem): ListItem => (x.piece ? { ...x, name: inPiece(x.piece, x.full) } : x);

function pieces(items: readonly ListItem[]): ListGroup[] {
  const drawings = new Map(items.flatMap((x) => (x.piece ? [[x.piece.drawingId, x.piece.name]] : [])));
  const rooms = [...new Set(items.flatMap((x) => (x.view?.room ? [x.view.room] : [])))].sort(byName);
  return [
    ...[...drawings]
      .sort((a, b) => byName(a[1] as string, b[1] as string))
      .map(([id, name]) => ({
        ...{ key: `piece:${id}`, title: name as string, icon: 'cabinet' as const, drawingId: id as Id },
        items: items.filter((x) => x.piece?.drawingId === id).map(short),
      })),
    ...rooms.map((r) => ({
      ...{ key: `room:${r}`, title: r, icon: 'room' as const },
      items: items.filter((x) => x.view?.room === r),
    })),
    {
      ...{ key: 'house', title: 'Celý dům', icon: 'project-info' },
      items: items.filter((x) => !x.piece && !x.view?.room),
    },
  ];
}

function sheets(m: Model, items: readonly ListItem[]): ListGroup[] {
  const inFolder = (id: Id | null) => {
    const label = (x: ListItem) => x.view?.sheets.find((s) => home(s.folderId) === id)?.label;
    return items.filter((x) => label(x) !== undefined).sort((a, b) => byName(label(a) ?? '', label(b) ?? ''));
  };
  const home = (id: Id | null) => (id && m.sheetFolders[id] ? id : null);
  return [
    {
      ...{ key: 'free', title: 'Ještě není na výkresu', icon: 'sheet-off' },
      items: items.filter((x) => !x.view?.sheets.length),
    },
    ...orderedFolders(m).map((f) => ({
      ...{ key: `sheets:${f.id}`, title: `${f.prefix} ${f.name}`.trim(), icon: 'sheet' as const },
      items: inFolder(f.id),
    })),
    { key: 'sheets:', title: 'Výkresy bez složky', icon: 'sheet', items: inFolder(null) },
  ];
}

/** Pohledy rozdělené do skupin; prázdné skupiny vyřadí hledání (search.ts), prázdnou složku jen při filtru. */
export function divideViews(
  m: Model,
  items: readonly ListItem[],
  by: Division,
  filtered = false,
): ListGroup[] {
  if (by === 'folder') return folders(m, items, !filtered);
  if (by === 'piece') return pieces(items);
  if (by === 'sheet') return sheets(m, items);
  return SORTS.map(({ sort, title, icon }) => ({
    ...{ key: `sort:${sort}`, title, icon },
    items: items.filter((x) => x.view?.sort === sort),
  }));
}
