// Klávesy okna editoru skříně (i když fokus není na plátně): Ctrl+Z / Ctrl+Y vrátí a zopakuje krok jako
// v půdorysu a řezu, Delete smaže vybrané dílce / vyprázdní vybrané přihrádky. Jen v aktivním okně a mimo pole.
import { fieldKeepsKey } from '../../keys/field.ts';
import type { Session } from '../../session/session.ts';
import { pickBoard, pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { remove } from './editor-actions.ts';
import { editorToolOn, escapeEditorTool } from '../../session/cabinet-tools.ts';
import { backToAssembly, windowAssembly } from '../../session/assembly-editor.ts';
import { boardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { closeMenuPage, menuPageOpen } from '../../session/cabinet-menu.ts';
import { faceToolOf } from '../../session/cabinet-face-tool.ts';
import { placeKey } from '../../interaction/item-placer.ts';

const hasPick = (id: string) =>
  !!pickedDimOf(id) ||
  pickedAutoDimsOf(id).length > 0 ||
  pickedBoardsOf(id).length > 0 ||
  pickedSpacesOf(id).length > 0;

/** Poslední Esc zruší výběr i s fokusem v panelu (menu nábytku; na plátně ho ruší plátno samo). */
function dropPick(s: Session, id: string): boolean {
  if (!hasPick(id)) return false;
  pickBoard(s, id, null);
  return true;
}

export function attachEditorKeys(canvas: HTMLCanvasElement, s: Session, id: string): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (fieldKeepsKey(e) || !canvas.closest('[data-testid="window"]')) return;
    const ctrl = e.ctrlKey || e.metaKey;
    // Umístění rukou: čísla, Tab, C, mezerník, Enter a Esc patří nástroji.
    if (placeKey(s, id, e)) return e.preventDefault();
    // Ctrl+A by v prohlížeči označilo text celého programu.
    if (ctrl && e.key.toLowerCase() === 'a') return e.preventDefault();
    if (ctrl && /^[zy]$/i.test(e.key)) {
      // Ctrl+Shift+Z = Znovu jako v půdorysu (keyboard.ts).
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
      else s.redo();
    } else if (e.key === 'Escape') {
      // Esc kdekoli v okně editoru (i po kliku na ikonu): rozdělaná kóta, nástroj → Vybrat, stránka panelu.
      if (e.defaultPrevented || !(escapeEditorTool(s, id) || closeMenuPage(s, id) || dropPick(s, id))) return;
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
    if (e.key !== 'Escape' || fieldKeepsKey(e) || !canvas.closest('[data-testid="window"]')) return;
    if (hasPick(id) || editorToolOn(id) || boardCutoutPlacing(id) || faceToolOf(id) || menuPageOpen(id))
      return;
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
