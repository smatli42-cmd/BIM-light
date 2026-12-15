// Klávesy okna editoru skříně (i když fokus není na plátně): Ctrl+Z / Ctrl+Y vrátí a zopakuje krok jako
// v půdorysu a řezu, Delete smaže vybrané dílce / vyprázdní vybrané přihrádky. Jen v aktivním okně a mimo pole.
import type { Session } from '../../session/session.ts';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { remove } from './editor-actions.ts';
import { flag } from '../../flags.ts';
import { escapeEditorTool } from '../../session/cabinet-tools.ts';

const hasPick = (id: string) =>
  !!pickedDimOf(id) ||
  pickedAutoDimsOf(id).length > 0 ||
  pickedBoardsOf(id).length > 0 ||
  pickedSpacesOf(id).length > 0;

const isField = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

export function attachEditorKeys(canvas: HTMLCanvasElement, s: Session, id: string): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (isField(e.target) || !canvas.closest('[data-testid="window"]')) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && /^[zy]$/i.test(e.key)) {
      // Ctrl+Shift+Z = Znovu jako v půdorysu (keyboard.ts).
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
      else s.redo();
    } else if (e.key === 'Escape' && flag('atyp-a1')) {
      // Esc kdekoli v okně editoru (i po kliku na ikonu): rozdělaná kóta, pak nástroj → Vybrat.
      if (e.defaultPrevented || !escapeEditorTool(s, id)) return;
    } else if (e.key === 'Delete' && !ctrl) {
      const c = s.model.cabinets?.[id];
      // Klávesa bez výběru nemaže nic (ikona koše bez výběru vyprázdní celou skříň).
      if (!c || !hasPick(id)) return;
      remove(s, c);
    } else return;
    e.preventDefault();
    s.changed();
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
