// Věta ve spodní liště po dobu tažení přes sloupec vrstev (docs/maketa-panel-hladin.md, obrázek A4).
import type { Session } from '../../session/session.ts';

const HINT = 'Tažením přes sloupec se stav nastaví všem řádkům pod kurzorem; je to jeden krok Zpět.';
const dragging = new WeakSet<Session>();

export function setLayerDrag(s: Session, on: boolean): void {
  if (dragging.has(s) === on) return;
  if (on) dragging.add(s);
  else dragging.delete(s);
  s.changed();
}

export const layerDragHint = (s: Session): string | null => (dragging.has(s) ? HINT : null);
