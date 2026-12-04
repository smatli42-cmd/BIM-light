// Nevykreslené prvky okna (revize 34-1): data pro hlášku v okně půdorysu a řezu. Seznam jde s kresbou
// z jádra (`Drawing.skipped`) – kresba je v mezipaměti, takže se tu nic nepočítá znovu.
import { kindName, pickKeyOfKind, type Id, type PickKey, type SkippedItem } from '@bim-light/core';
import { sectionDrawing, viewDrawing } from '../render/drawings.ts';
import { NOT_PICKED } from '../session/selection.ts';
import type { Session } from '../session/session.ts';

export interface SkippedRow {
  /** Název druhu („Stěna“, „Kóta“…). */
  readonly what: string;
  readonly id: Id | null;
  readonly reason: string;
  /** Klíč výběru; null = prvek vybrat nejde (spadl celý druh, nebo ho rozhraní vybrat neumí). */
  readonly pickKey: PickKey | null;
}

function row(item: SkippedItem): SkippedRow {
  const key = item.id ? pickKeyOfKind(item.kind) : null;
  return {
    what: item.id ? kindName(item.kind)[0] : `${kindName(item.kind)[0]} – celý druh`,
    id: item.id,
    reason: item.reason,
    pickKey: key && !NOT_PICKED.includes(key) ? key : null,
  };
}

/** Nevykreslené prvky kresby okna; kresba, která spadla celá, hlášku nemá (okno ukáže hranice chyb). */
export function skippedRows(s: Session, target: 'view' | 'section', id: Id): SkippedRow[] {
  try {
    const d = target === 'view' ? viewDrawing(s, s.model, id) : sectionDrawing(s, s.model, id);
    return (d.skipped ?? []).map(row);
  } catch {
    return [];
  }
}

/** „1 prvek“, „2 prvky“, „5 prvků“. */
export const countLabel = (n: number): string =>
  `${n} ${n === 1 ? 'prvek' : n >= 2 && n <= 4 ? 'prvky' : 'prvků'}`;

/** Vybere nevykreslený prvek (info box ho ukáže, Delete ho smaže). */
export function pickSkipped(s: Session, r: SkippedRow) {
  if (!r.pickKey || !r.id) return;
  s.selection.only(r.pickKey, [r.id]);
  s.changed();
}
