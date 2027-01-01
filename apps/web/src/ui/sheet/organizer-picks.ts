// Výběr řádků v Organizátoru (navrh-obsah OB5): oba sloupce najednou, umístění jedním příkazem organizer.placeViews.
import { FOLDER_VIEW_KINDS, VIEW_PARTS, viewsInList, type Id, type Model } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { placeSources } from '../content-list/bulk-actions.ts';
import type { ListTab } from '../content-list/list-state.ts';
import type { PickStore } from '../content-list/use-picking.ts';
import { organizerState, pick, type PlaceSource } from './organizer-actions.ts';

const NONE: ReadonlySet<Id> = new Set();

export function pickStore(s: Session, tab: ListTab): PickStore {
  const now = () => organizerState(s)?.picked ?? { project: NONE, views: NONE };
  return {
    get: () => now()[tab],
    set: (ids) => pick(s, { picked: { ...now(), [tab]: ids } }),
    only: (ids) => pick(s, { picked: { project: NONE, views: NONE, [tab]: new Set(ids) } }),
  };
}

function sourceById(m: Model, id: Id): PlaceSource | null {
  if (m.storeys[id]) return { kind: 'storey', id };
  if (m.schedules[id]) return { kind: 'schedule', id };
  const kind = FOLDER_VIEW_KINDS.find((k) => m[VIEW_PARTS[k]][id]);
  return kind ? { kind, id } : null;
}

/** Vybrané řádky obou sloupců, každý pohled jednou; co mezitím zmizelo (Zpět, odebrání), vypadne. */
export function pickedSources(s: Session): PlaceSource[] {
  const { project, views } = organizerState(s)?.picked ?? { project: NONE, views: NONE };
  const listed = new Set(viewsInList(s.model).map((r) => r.id));
  const ids = new Set([...project, ...[...views].filter((id) => listed.has(id))]);
  return [...ids].flatMap((id) => sourceById(s.model, id) ?? []);
}

/**
 * Na výkres, do složky (nový výkres v ní) nebo do prázdna (nový výkres); výkres se vybere pro další umisťování.
 * Výběr řádků po umístění skončí (jako u hromadných akcí v Obsahu), jinak by šly na další výkres znovu. Vrátí výkres.
 */
export function placeMany(
  s: Session,
  sources: readonly PlaceSource[],
  target: { sheetId?: Id; folderId?: Id | null },
): Id | undefined {
  const sheetId = placeSources(s, sources, target);
  if (sheetId) pick(s, { sheetId, picked: { project: NONE, views: NONE } });
  return sheetId;
}
