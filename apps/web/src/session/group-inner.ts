// Prvek vybraný uvnitř skupiny (maketa menu skupiny A2): řádek „‹ Skupina <název>“ a Esc vrátí výběr na
// skupinu; kus sestavy ve skupině se vrací nejdřív na sestavu, celá sestava pak na skupinu (S2). Mimo režim úprav se vybere celá skupina, v režimu úprav se výběr zruší (info box = seznam prvků).
import {
  assemblyOfPart,
  assemblyPickIds,
  leafMembers,
  memberRow,
  topGroupOf,
  worktopJunctionMarks,
  type Id,
} from '@bim-light/core';
import { groupUi, selectIds, selectedGroups, selectedIds } from './groups.ts';
import type { Session } from './session.ts';

/** Celá vybraná sestava (S2: sestava ve skupině se vybírá Tabem nebo řádkem seznamu); jinak null. */
function wholeAssembly(s: Session, ids: readonly Id[]): Id | null {
  const a = ids[0] ? assemblyOfPart(s.model, ids[0]) : null;
  const whole = a ? assemblyPickIds(s.model, a) : [];
  return a && whole.length === ids.length && whole.every((x) => ids.includes(x)) ? a.id : null;
}

/** Skupina, do které patří samostatně vybraný prvek (nebo celá sestava), jinak null. */
export function innerGroup(s: Session): Id | null {
  const ids = selectedIds(s);
  const [id, ...more] = ids;
  if (!id || selectedGroups(s).length) return null;
  const edit = groupUi(s).edit;
  const a = wholeAssembly(s, ids);
  if (a)
    return edit
      ? leafMembers(s.model, edit.groupId).includes(id)
        ? edit.groupId
        : null
      : topGroupOf(s.model, a);
  if (more.length) return null;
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

/** Stavový řádek (maketa A): režim úprav a vybraná deska se značkami spojů; jinak null. */
export function groupHint(s: Session): string | null {
  if (s.tool.id !== 'select') return null;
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
