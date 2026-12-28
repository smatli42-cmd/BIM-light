// Vybraná zařízení v podhledu (návrh podhledů P7): panel jim patří, jen když ve výběru není nic jiného. Směr řady se drží,
// dokud je vybraná táž řada, ať se její čísla v panelu neprohodí, když je řad víc než kusů v řadě.
import {
  fixtureOf,
  fixturePlace,
  readRow,
  type Fixture,
  type Id,
  type ReadRow,
  type RowSpec,
  type Vec2,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from './session.ts';

export const fixturesOn = (): boolean => flag('podhledy-zarizeni');

export function pickedFixtures(s: Session): Fixture[] | null {
  if (!fixturesOn()) return null;
  const list = s.selection
    .of('electroIds')
    .flatMap((id) => fixtureOf(s.model, s.model.electroElements[id]) ?? []);
  return list.length && list.length === s.selection.ids().length ? list : null;
}

const alongs = new WeakMap<Session, { readonly key: string; readonly along: Vec2 }>();
const keyOf = (ids: readonly Id[]) => [...ids].sort().join();

/** Čísla vybrané řady; null = kusy neleží pravidelně. */
export function pickedRow(s: Session, ids: readonly Id[]): ReadRow | null {
  const known = alongs.get(s);
  return readRow(s.model, ids, known?.key === keyOf(ids) ? known.along : undefined);
}

/** Změna čísel řady; vybraná zůstane celá řada i s novými kusy. */
export function setRow(s: Session, row: ReadRow, p: Partial<RowSpec>): boolean {
  const along = row.frame.u;
  const r = s.run('ceiling.setFixtureRow', { fixtureIds: row.ids, along, ...p });
  if (!r.ok) return false;
  const ids = [...row.ids.filter((id) => s.model.electroElements[id]), ...r.created];
  alongs.set(s, { key: keyOf(ids), along });
  s.selection.only('electroIds', ids);
  return true;
}

/** Podhled, ve kterém kusy leží (návrat na jeho stránku). */
export const ceilingOfFixtures = (s: Session, list: readonly Fixture[]): Id | null =>
  list.map((x) => fixturePlace(s.model, x).ceilingId).find((id) => id) ?? null;

export function showCeiling(s: Session, ceilingId: Id | null) {
  if (ceilingId) s.selection.only('ceilingIds', [ceilingId]);
  else s.selection.clear();
}

export function deleteFixtures(s: Session, list: readonly Fixture[]) {
  const back = ceilingOfFixtures(s, list);
  if (s.run('electro.delete', { elementIds: list.map((x) => x.el.id) }).ok) showCeiling(s, back);
}
