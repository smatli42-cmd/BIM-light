import type { Session } from '../../../session/session.ts';

/** Ctrl+Z / Ctrl+Y v okně s kostrou (docs/maketa-editor-typu.md, pravidlo 8); `keep` = co s typem, který tím zmizel. */
export function undoKey(s: Session, e: KeyboardEvent, keep: (s: Session) => void) {
  const k = e.key.toLowerCase();
  if (k !== 'z' && k !== 'y') return;
  // Rozepsaný text vrací pole samo (prohlížeč), příkaz až když je pole beze změny.
  const el = e.target;
  if (el instanceof HTMLInputElement && el.type !== 'checkbox' && el.dataset['typing'] !== undefined) return;
  e.preventDefault();
  if (k === 'y' || e.shiftKey) s.redo();
  else s.undo();
  keep(s);
  s.changed();
}
