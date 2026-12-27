// Čtení složek Pohledů (navrh-obsah OB3): pořadí složek, složka pohledu a druh pohledu pro dělení seznamu.
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import type { FolderViewKind, ViewFolder, ViewRef } from './types.ts';

export const viewRefKey = (r: ViewRef): string => `${r.kind}:${r.id}`;

/** Složky v pořadí. */
export const orderedViewFolders = (m: Model): ViewFolder[] =>
  Object.values(m.viewFolders).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));

const folderByView = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<string, ViewFolder> =>
    new Map(orderedViewFolders(m).flatMap((f) => f.items.map((r) => [viewRefKey(r), f] as const))),
);

/** Složka pohledu, nebo undefined (bez složky). */
export const viewFolderOf = (m: Model, r: ViewRef): ViewFolder | undefined =>
  folderByView(m).get(viewRefKey(r));

/** Název složky uloženého pohledu, prázdný = bez složky. */
export const viewFolderName = (m: Model, viewId: Id): string =>
  viewFolderOf(m, { kind: 'view', id: viewId })?.name ?? '';

/** Druh pohledu: půdorys, řez, fasáda, pohled kusu nábytku, výkres místnosti, 3D, situace. */
export type ViewSort = 'plan' | 'section' | 'elevation' | 'piece' | 'room' | '3d' | 'site';

export function viewSortOf(m: Model, { kind, id }: ViewRef): ViewSort {
  if (kind === 'view') return m.views[id]?.kind === 'site' ? 'site' : 'plan';
  if (kind === 'section') return m.sections[id]?.piece ? 'piece' : (m.sections[id]?.kind ?? 'section');
  if (kind === 'roomElevation') return 'room';
  return m.views3d[id]?.piece ? 'piece' : '3d';
}

/** Výkres kusu, ke kterému pohled patří. */
export const pieceOfView = (m: Model, { kind, id }: ViewRef): Id | undefined =>
  kind === 'section'
    ? m.sections[id]?.piece?.drawingId
    : kind === 'view3d'
      ? m.views3d[id]?.piece?.drawingId
      : undefined;

/** Části modelu, ve kterých pohledy jsou. */
export const VIEW_PARTS = {
  view: 'views',
  section: 'sections',
  roomElevation: 'roomElevations',
  view3d: 'views3d',
} as const satisfies Readonly<Record<FolderViewKind, keyof Model>>;

/** Všechno, co je mezi Pohledy (uložené pohledy a zařazené řezy, výkresy místností a 3D), v pořadí modelu. */
export function viewsInList(m: Model): ViewRef[] {
  const marked = (kind: 'section' | 'roomElevation' | 'view3d') =>
    Object.values<{ readonly id: Id; readonly inViews?: boolean }>(m[VIEW_PARTS[kind]])
      .filter((x) => x.inViews)
      .map((x) => ({ kind, id: x.id }));
  return [
    ...Object.values(m.views)
      .filter((v) => v.saved)
      .map((v) => ({ kind: 'view' as const, id: v.id })),
    ...marked('section'),
    ...marked('roomElevation'),
    ...marked('view3d'),
  ];
}
