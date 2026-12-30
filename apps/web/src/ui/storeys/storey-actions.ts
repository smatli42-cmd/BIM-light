// Akce okna Nastavení podlaží a nabídky podlaží v Obsahu: otevření okna, vložení nad / pod, duplikace,
// smazání, přejmenování. Model mění jen příkazy jádra (storey.*), stejně jako AI.
import { storeyRows, type Id } from '@bim-light/core';
import { mayDelete } from '../../session/ask-on-sheets.ts';
import type { Session } from '../../session/session.ts';
import { openStorey } from '../../session/sets.ts';

/** Otevřené okno a vybraný řádek (podlaží) pro každou relaci. */
const opened = new WeakMap<Session, { selected: Id }>();

export function openStoreySettings(s: Session, storeyId?: Id) {
  opened.set(s, { selected: storeyId ?? s.storeyId });
  s.changed();
}

export function closeStoreySettings(s: Session) {
  opened.delete(s);
  s.changed();
}

/** Vybraný řádek okna, nebo null = okno je zavřené. */
export function storeySettingsSelected(s: Session): Id | null {
  const st = opened.get(s);
  if (!st) return null;
  return s.model.storeys[st.selected] ? st.selected : s.storeyId;
}

export function selectStoreyRow(s: Session, storeyId: Id) {
  const st = opened.get(s);
  if (st) st.selected = storeyId;
  s.changed();
}

/** Vloží podlaží nad / pod vybrané a vybere ho (pracovní okno se neotvírá, pracuje se dál). */
export function insertStorey(s: Session, storeyId: Id, where: 'above' | 'below') {
  const r = s.run('storey.insert', { storeyId, where });
  const id = r.ok ? r.created[0] : undefined;
  if (id) {
    selectStoreyRow(s, id);
    s.toast(`Vloženo podlaží ${s.model.storeys[id]?.name ?? ''}.`);
  }
}

/** Duplikuje podlaží s prvky (nové nad ním). */
export function duplicateStorey(s: Session, storeyId: Id) {
  const r = s.run('storey.duplicate', { storeyId });
  const id = r.ok ? r.created[0] : undefined;
  if (id) {
    selectStoreyRow(s, id);
    s.toast(`Podlaží zduplikováno jako ${s.model.storeys[id]?.name ?? ''}.`);
  }
}

/** Smaže podlaží (jen prázdné; jinak hláška z jádra); na jeho pohledy na výkresech se zeptá. Vybere se sousední. */
export function deleteStorey(s: Session, storeyId: Id, ask?: (t: string) => boolean) {
  const rows = storeyRows(s.model);
  const i = rows.findIndex((r) => r.id === storeyId);
  const row = rows[i];
  if (!row) return;
  if (row.elements + row.dimensions > 0) {
    s.run('storey.delete', { storeyId }); // odmítne se – hláška z jádra řekne proč
    return;
  }
  // Situace zůstane (přejde na jiné podlaží), ostatní pohledy zmizí s podlažím.
  const views = Object.values(s.model.views).filter((v) => v.storeyId === storeyId && v.kind !== 'site');
  if (
    !mayDelete(
      s,
      views.map((v) => ({ id: v.id, kind: 'view', name: v.name })),
      ask,
    )
  )
    return;
  const next = rows[i + 1] ?? rows[i - 1];
  // Mazané podlaží je otevřené: nejdřív se otevře sousední (okno podlaží zmizí s ním).
  if (next && s.storeyId === storeyId) openStorey(s, next.id);
  if (!s.run('storey.delete', { storeyId }).ok) return;
  if (next) selectStoreyRow(s, next.id);
}

/** Přejmenuje podlaží (prázdný nebo stejný název nic nezmění). */
export function renameStorey(s: Session, storeyId: Id, name: string) {
  const n = name.trim();
  if (n && n !== s.model.storeys[storeyId]?.name) s.run('storey.update', { storeyId, name: n });
}
