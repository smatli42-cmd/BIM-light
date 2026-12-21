// Prvek vybraný uvnitř skupiny (maketa menu skupiny A2): řádek „‹ Skupina <název>“ a Esc vrátí výběr na
// skupinu. Mimo režim úprav se vybere celá skupina, v režimu úprav se výběr zruší (info box = seznam prvků).
import { leafMembers, memberRow, topGroupOf, worktopJunctionMarks, type Id } from '@bim-light/core';
import { flag } from '../flags.ts';
import { groupUi, selectIds, selectedGroups, selectedIds } from './groups.ts';
import type { Session } from './session.ts';

/** Skupina, do které patří samostatně vybraný prvek (jen s přepínačem menu-skupiny), jinak null. */
export function innerGroup(s: Session): Id | null {
  if (!flag('menu-skupiny')) return null;
  const [id, ...more] = selectedIds(s);
  if (!id || more.length || selectedGroups(s).length) return null;
  const edit = groupUi(s).edit;
  if (edit) return leafMembers(s.model, edit.groupId).includes(id) ? edit.groupId : null;
  return topGroupOf(s.model, id);
}

export const groupName = (s: Session, groupId: Id) => {
  const g = s.model.groups[groupId];
  return (g && s.model.groupTypes[g.typeId]?.name) ?? '';
};

/** Vrátí výběr na skupinu; true = bylo co vracet (Esc tím skončí). */
export function backToGroup(s: Session): boolean {
  // Esc nejdřív zavře nabídku a zruší rozdělaný nástroj (pravidla-interakce), až pak vrací výběr na skupinu.
  if (s.menu || s.tool.id !== 'select') return false;
  const g = innerGroup(s);
  if (!g) return false;
  selectIds(s, groupUi(s).edit ? [] : leafMembers(s.model, g));
  s.changed();
  return true;
}

/** Stavový řádek s přepínačem (maketa A): režim úprav a vybraná deska se značkami spojů; jinak null. */
export function groupHint(s: Session): string | null {
  if (!flag('menu-skupiny') || s.tool.id !== 'select') return null;
  const [id, ...more] = selectedIds(s);
  const edit = groupUi(s).edit;
  if (edit) {
    const row = id && !more.length ? memberRow(s.model, id) : null;
    return row
      ? `Úprava skupiny › ${row.label}. Esc vrátí výběr na skupinu.`
      : 'Úprava skupiny: klikni na prvek. Šedé prvky do skupiny nepatří.';
  }
  const w = id && !more.length ? s.model.worktops[id] : undefined;
  return w && worktopJunctionMarks(s.model, w).length
    ? `Pracovní deska ${w.mark}: klikni na značku spoje a vyber druh.`
    : null;
}
