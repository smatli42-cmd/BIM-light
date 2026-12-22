// Klávesy okna editoru šablony: Ctrl+Z / Ctrl+Y krok zpět a znovu, Delete smaže vybraný díl, Esc postupně ukončí
// nástroj Kóta míry, zkoušku rozsahů, výběr dílu. Jen v aktivním okně a mimo pole (pole mají vlastní Enter a Esc).
import type { Id } from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { pickedPart, pickPart, setTemplateUi, templateUi } from '../../session/template-editor.ts';
import { removePart } from './part-actions.ts';

const isField = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

/** Esc: vrátí to, co se dělalo naposled; false = není co. */
function escape(s: Session, id: Id): boolean {
  const u = templateUi(id);
  if (u.dimTool) setTemplateUi(s, id, { dimTool: false });
  else if (u.flex) setTemplateUi(s, id, { flex: false });
  else if (u.draft) setTemplateUi(s, id, { draft: null });
  else if (u.part) pickPart(s, id, null);
  else return false;
  return true;
}

export function useTemplateKeys(s: Session, index: number, id: Id) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isField(e.target) || s.active !== index) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const t = s.model.itemTemplates[id];
      const part = t && pickedPart(t);
      if (ctrl && /^[zy]$/i.test(e.key)) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
        else s.redo();
      } else if (e.key === 'Delete' && !ctrl && t && part) removePart(s, t, part);
      else if (e.key !== 'Escape' || ctrl || !escape(s, id)) return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s, index, id]);
}
