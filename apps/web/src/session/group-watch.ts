// Hláška o přenosu změny do propojených instancí (skupiny-rozbor 11): úprava prvku skupiny mimo režim Upravit
// skupinu se přenese do všech instancí téhož typu (jeden krok Undo) – stavový řádek / hláška to řekne.
import { instancesOf, type Id, type Model } from '@bim-light/core';
import { groupUi } from './groups.ts';
import type { Session } from './session.ts';

/** Typy skupin, jejichž propojené instance dostaly nový obsah (jiné id členů než před příkazem). */
export function propagatedTypes(before: Model, after: Model): Id[] {
  const out = new Set<Id>();
  for (const g of Object.values(after.groups)) {
    const was = before.groups[g.id];
    if (!was || was.typeId !== g.typeId || was.memberIds === g.memberIds) continue;
    const same =
      was.memberIds.length === g.memberIds.length && was.memberIds.every((id, i) => g.memberIds[i] === id);
    if (!same && instancesOf(after, g.typeId).length > 1) out.add(g.typeId);
  }
  return [...out];
}

/** Sleduje změny modelu (jen kroky vpřed – ne Undo) a ohlásí přenos do instancí. */
export function watchGroups(s: Session): () => void {
  let prev = s.model;
  let depth = s.editor.history.length;
  let seq = s.editor.mark().seq;
  return s.editor.subscribe((m) => {
    // Číslo kroku roste i po limitu historie, kdy délka zůstává stejná (04-5).
    const now = s.editor.mark().seq;
    const forward = now > seq || s.editor.history.length > depth;
    seq = now;
    depth = s.editor.history.length;
    const before = prev;
    prev = m;
    if (!forward || groupUi(s).edit) return;
    for (const typeId of propagatedTypes(before, m)) {
      const n = instancesOf(m, typeId).length;
      const name = m.groupTypes[typeId]?.name ?? 'Skupina';
      s.toast(`Změněno ve všech ${n} instancích skupiny „${name}“ (Ctrl+Z vrátí).`);
    }
  });
}
