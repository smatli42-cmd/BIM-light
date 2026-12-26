// Nohy a luby stolu v editoru nábytku (připomínka uživatele 2026-12-26): nástroj Přidat nohu / lub (klik do půdorysu
// desky) a volba, jestli Nastavit a tah myší platí pro všechny nohy, nebo jen pro vybranou. Jen stav rozhraní.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

export interface LegTool {
  readonly kind: 'leg' | 'rail';
  /** Lub přes hloubku desky, jinak podél šířky. */
  readonly across: boolean;
}

let tool: { readonly cabinetId: Id; readonly t: LegTool } | null = null;

export const legToolOf = (id: Id): LegTool | null => (tool?.cabinetId === id ? tool.t : null);

/** Zapne přidávání nohy nebo lubu (null = vypne). */
export function setLegTool(s: Session, id: Id, t: LegTool | null) {
  tool = t ? { cabinetId: id, t } : null;
  s.changed();
}

export type LegScope = 'vsechny' | 'jen';
const single = new Set<Id>();

/** Pro koho platí úprava nohy nebo lubu; výchozí všechny. */
export const legScopeOf = (id: Id): LegScope => (single.has(id) ? 'jen' : 'vsechny');

export function setLegScope(s: Session, id: Id, v: LegScope) {
  if (v === 'jen') single.add(id);
  else single.delete(id);
  s.changed();
}
