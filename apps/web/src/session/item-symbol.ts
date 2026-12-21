// Půdorysná značka typu předmětu v okně Editoru 2D (návrh Značky 2D kap. 13, Z3): itemType.editSymbol připraví
// blok s platnou značkou a podkladem těles, Hotovo spustí itemType.applySymbol (editor2d.ts). Jen směr shora.
import { symbolBlockOf, type Id, type SymbolDetail } from '@bim-light/core';
import { openEditor2D } from './editor2d.ts';
import type { Session } from './session.ts';

/** Otevře značku typu pro podrobnost v okně Editoru 2D; false = typ chybí. */
export function editItemSymbol(s: Session, typeId: Id, detail: SymbolDetail): boolean {
  if (!s.run('itemType.editSymbol', { typeId, detail }).ok) return false;
  const b = symbolBlockOf(s.model, { typeId, detail });
  return !!b && openEditor2D(s, b.id);
}
