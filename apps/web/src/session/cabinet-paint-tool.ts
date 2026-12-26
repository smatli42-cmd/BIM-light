// Obarvit klikáním (menu nábytku, Nastavit › Materiály): vybraný dekor zůstane v ruce a každý klik na dílec ho obarví, dokud
// ho Esc nebo druhý klik na vzorek nevypne. Jen stav rozhraní (neukládá se).
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

let tool: { readonly cabinetId: Id; readonly decor: string } | null = null;

/** Dekor v ruce; null = klik vybírá. */
export const paintToolOf = (id: Id): string | null => (tool?.cabinetId === id ? tool.decor : null);

export function setPaintTool(s: Session, id: Id, decor: string | null) {
  tool = decor ? { cabinetId: id, decor } : null;
  s.changed();
}

/** Obarví dílec pod kurzorem dekorem z ruky; false = nástroj není zapnutý a klik platí jako výběr. */
export function paintClick(s: Session, id: Id, boardId: string | null | undefined): boolean {
  const decor = paintToolOf(id);
  if (!decor) return false;
  if (s.model.cabinets[id]?.boards.some((b) => b.id === boardId))
    s.run('cabinet.paint', { cabinetId: id, decor, target: 'boards', boardIds: [boardId] });
  return true;
}
