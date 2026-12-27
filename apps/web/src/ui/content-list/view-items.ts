// Seznam Pohledy, varianta A „Složky s čísly výkresů“ (navrh-obsah 1, 2): řádky z dotazu organizerViews, dělení podle
// složky, druhu, kusu nebo místnosti a výkresu, filtr Jen bez výkresu a podle sady. Čistá data z modelu.
import {
  orderedFolders,
  organizerViews,
  sheetsBySource,
  placedKey,
  type Id,
  type Model,
  type OrganizerView,
} from '@bim-light/core';
import type { IconName } from '../icons/paths.ts';
import { sectionIcon } from './project-items.ts';
import { inPiece, itemKey, type ItemKind, type ListGroup, type ListItem, type ViewSort } from './types.ts';

export type Division = 'folder' | 'sort' | 'piece' | 'sheet';
export const DIVISIONS: readonly (readonly [Division, string])[] = [
  ['folder', 'Složky'],
  ['sort', 'Druh'],
  ['piece', 'Kus nebo místnost'],
  ['sheet', 'Výkres'],
];

/** Druhy v pořadí skupin; `home` = kam patří ve složkách druh, který složku zatím mít nemůže (jména z makety). */
const SORTS: readonly { sort: ViewSort; title: string; icon: IconName; home: string }[] = [
  { sort: 'plan', title: 'Půdorysy', icon: 'plan', home: '' },
  { sort: 'section', title: 'Řezy', icon: 'section', home: 'Řezy' },
  { sort: 'elevation', title: 'Pohledy', icon: 'elevation', home: 'Pohledy' },
  { sort: 'piece', title: 'Výkresy kusů', icon: 'cabinet', home: 'Nábytek' },
  { sort: 'room', title: 'Výkresy obkladu', icon: 'tile-joints', home: 'Obklady' },
  { sort: '3d', title: '3D', icon: 'cube', home: '3D' },
  { sort: 'site', title: 'Situace', icon: 'site', home: '' },
];

interface Look {
  readonly sort: ViewSort;
  readonly icon: IconName;
  readonly styleId: Id;
  readonly folder?: string;
  readonly room?: string;
}

function look(m: Model, v: OrganizerView): Look {
  if (v.kind === 'view') {
    const x = m.views[v.id];
    const base = { styleId: x?.styleId ?? '', folder: x?.folder ?? '' };
    if (x?.kind === 'site') return { ...base, sort: 'site', icon: 'site' };
    return { ...base, sort: 'plan', icon: x?.kind === 'foundation' ? 'footing' : 'plan' };
  }
  if (v.kind === 'section') {
    const x = m.sections[v.id];
    const sort = v.piece ? 'piece' : (x?.kind ?? 'section');
    return { sort, icon: x ? sectionIcon(x) : 'section', styleId: x?.styleId ?? '' };
  }
  if (v.kind === 'roomElevation') {
    const x = m.roomElevations[v.id];
    const r = x && m.rooms[x.roomId];
    const room = r ? [r.number, r.name].filter(Boolean).join(' ') : '';
    return { sort: 'room', icon: 'tile-joints', styleId: x?.styleId ?? '', room };
  }
  return { sort: v.piece ? 'piece' : '3d', icon: 'cube', styleId: m.views3d[v.id]?.styleId ?? '' };
}

export function viewItems(m: Model): ListItem[] {
  const sheets = sheetsBySource(m);
  return organizerViews(m).map((v) => {
    const { sort, icon, styleId, folder, room } = look(m, v);
    const home = SORTS.find((x) => x.sort === sort)?.home ?? '';
    return {
      ...{ key: itemKey(v.kind, v.id), kind: v.kind as ItemKind, id: v.id, name: v.name, full: v.name },
      ...{ icon, testid: v.kind === 'view' ? 'saved-view' : 'view-source', inViews: true },
      ...(v.piece && { piece: v.piece }),
      view: {
        ...{ scale: v.scaleLabel, sheets: sheets.get(placedKey(v)) ?? [], styleId, sort },
        ...{ folder: folder ?? home, ...(room && { room }) },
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

function folders(items: readonly ListItem[]): ListGroup[] {
  const names = (xs: readonly ListItem[]) => xs.map((x) => x.view?.folder ?? '').filter(Boolean);
  const own = names(items.filter((x) => x.kind === 'view'));
  // Vlastní složky podle abecedy, pod nimi skupiny druhů, které složku zatím nemají, nakonec pohledy bez složky.
  const auto = SORTS.map((x) => x.home).filter((h) => names(items).includes(h));
  return [...new Set([...own.sort(byName), ...auto, ''])].map((f) => ({
    ...{ key: `folder:${f}`, title: f || 'Bez složky', icon: 'folder' as const },
    items: items.filter((x) => (x.view?.folder ?? '') === f),
    // Přejmenovat jde složka, ve které je aspoň jeden uložený půdorys nebo situace.
    ...(f && own.includes(f) && { folder: f }),
  }));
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

/** Pohledy rozdělené do skupin; prázdné skupiny vyřadí hledání (search.ts). */
export function divideViews(m: Model, items: readonly ListItem[], by: Division): ListGroup[] {
  if (by === 'folder') return folders(items);
  if (by === 'piece') return pieces(items);
  if (by === 'sheet') return sheets(m, items);
  return SORTS.map(({ sort, title, icon }) => ({
    ...{ key: `sort:${sort}`, title, icon },
    items: items.filter((x) => x.view?.sort === sort),
  }));
}
