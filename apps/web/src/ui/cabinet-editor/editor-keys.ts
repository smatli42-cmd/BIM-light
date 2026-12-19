// Klávesy okna editoru skříně (i když fokus není na plátně): Ctrl+Z / Ctrl+Y vrátí a zopakuje krok jako
// v půdorysu a řezu, Delete smaže vybrané dílce / vyprázdní vybrané přihrádky. Jen v aktivním okně a mimo pole.
import type { Session } from '../../session/session.ts';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { remove } from './editor-actions.ts';
import { editorToolOn, escapeEditorTool } from '../../session/cabinet-tools.ts';
import { backToAssembly, windowAssembly } from '../../session/assembly-editor.ts';
import { boardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { faceToolOf } from '../../session/cabinet-face-tool.ts';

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
    } else if (e.key === 'Escape') {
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
  // A5d: kus otevřený ze sestavy – Esc bez výběru a bez nástroje vrátí celou sestavu (zachytí se dřív než
  // Esc plátna, které výběr ruší, aby první Esc jen zrušil výběr).
  const onBack = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || isField(e.target) || !canvas.closest('[data-testid="window"]')) return;
    if (hasPick(id) || editorToolOn(id) || boardCutoutPlacing(id) || faceToolOf(id)) return;
    if (!windowAssembly(s, s.active)) return;
    e.preventDefault();
    e.stopPropagation();
    backToAssembly(s);
  };
  window.addEventListener('keydown', onBack, true);
  window.addEventListener('keydown', onKey);
  return () => {
    window.removeEventListener('keydown', onBack, true);
    window.removeEventListener('keydown', onKey);
  };
}
