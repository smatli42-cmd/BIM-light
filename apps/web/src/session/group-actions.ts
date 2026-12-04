// Akce nad skupinami z klávesnice a myši (skupiny-rozbor 8, 9): Del na prvku propojené instance vybraném Tabem
// prvek z instance vyloučí (Revit Exclude), dvojklik na vybranou skupinu otevře Upravit skupinu.
import { instancesOf, leafMembers, topGroupOf, type Id } from '@bim-light/core';
import { groupUi, selectedGroups, selectedIds, startEdit } from './groups.ts';
import type { Session } from './session.ts';

/** Del: vybrané jednotlivé prvky propojených instancí (ne celé skupiny) se vyloučí; false = běžné smazání. */
export function excludeSelected(s: Session): boolean {
  const ui = groupUi(s);
  if (ui.edit || ui.suspended) return false;
  const ids = selectedIds(s);
  const whole = new Set(selectedGroups(s).flatMap((g) => leafMembers(s.model, g)));
  if (!ids.length || ids.some((id) => whole.has(id))) return false;
  const by = new Map<Id, Id[]>();
  for (const id of ids) {
    const top = topGroupOf(s.model, id);
    const g = top ? s.model.groups[top] : undefined;
    if (!g || instancesOf(s.model, g.typeId).length < 2) return false;
    by.set(g.id, [...(by.get(g.id) ?? []), id]);
  }
  for (const [groupId, memberIds] of by) if (!s.run('group.exclude', { groupId, memberIds }).ok) return true;
  s.selection.clear();
  s.toast('Vyloučeno z této instance skupiny (ostatní instance prvek mají). Obnovit: info box Skupina.');
  s.changed();
  return true;
}

/** Dvojklik na prvek vybrané skupiny: režim Upravit skupinu (Revit). */
export function editOnDouble(s: Session, id: Id | null): boolean {
  const top = id ? topGroupOf(s.model, id) : null;
  if (!top || groupUi(s).edit || groupUi(s).suspended || !selectedGroups(s).includes(top)) return false;
  startEdit(s, top);
  return true;
}
