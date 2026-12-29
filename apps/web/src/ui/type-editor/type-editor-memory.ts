// Paměť okna Editor typů (hlášení uživatele 2026-12-10; Revit Type Properties / Archicad Správce
// atributů): po návratu z výkresu se okno otevře tam, kde se zavřelo – záložka, vybraný typ a posun
// seznamu i vlastností. Platí pro otevřený projekt (jedna session = jeden projekt). Zmizel-li typ
// (smazání, Zpět), otevře se jeho záložka jako po kliknutí na ni.
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { firstOf, kindOf, type Kind } from './type-kinds.ts';

interface Memory {
  id: string;
  kind: Kind;
  /** Posun posuvných částí okna podle záložky (v pořadí v okně). */
  scroll: Partial<Record<Kind, number[]>>;
}

const memories = new WeakMap<Session, Memory>();
/** Seznam, skupiny seznamu a vlastnosti – posouvá se ta část, která se nevejde. */
const scrollers = (root: Element) => [...root.querySelectorAll('.ts-list-scroll, .ts-sections')];

/** Zapamatuje otevřenou záložku a typ (okno volá při každém vykreslení). */
function noteTypeEditor(s: Session, id: string) {
  const m = memories.get(s);
  memories.set(s, { id, kind: kindOf(s, id), scroll: m?.scroll ?? {} });
}

/** Kam otevřít okno bez určeného typu: poslední místo, nebo null (okno ještě nebylo otevřené). */
export function recallTypeEditor(s: Session): string | null {
  const m = memories.get(s);
  if (!m) return null;
  const alive = kindOf(s, m.id) === m.kind && (m.kind !== 'walls' || !!s.model.wallTypes[m.id]);
  return alive ? m.id : (firstOf(s, m.kind) ?? '');
}

/** Uloží posun posuvných částí okna (při posunu v okně). */
function noteScroll(s: Session, root: Element | null) {
  const m = memories.get(s);
  if (m && root) m.scroll[m.kind] = scrollers(root).map((el) => el.scrollTop);
}

/**
 * Okno si pamatuje otevřené místo (při každém vykreslení) a posun; po otevření posun vrátí.
 * Vrací vlastnosti pro prvek okna (ref, fokus a posun).
 */
export function useTypeEditorMemory(s: Session) {
  const root = useRef<HTMLDivElement>(null);
  const open = s.typeEditor !== null;
  // Jiný typ než naposledy (z info boxu, nový, kopie) může ležet pod okrajem seznamu.
  const moved = s.typeEditor !== null && memories.get(s)?.id !== s.typeEditor;
  // V okně je při vykreslení ještě dosavadní obsah. Událost posunu chodí až s dalším snímkem, takže posun těsně před
  // zavřením nebo přepnutím záložky by se jinak ztratil.
  noteScroll(s, root.current);
  if (s.typeEditor !== null) noteTypeEditor(s, s.typeEditor);
  useLayoutEffect(() => {
    const m = memories.get(s);
    const tops = m ? m.scroll[m.kind] : undefined;
    if (open && tops && root.current)
      scrollers(root.current).forEach((el, i) => (el.scrollTop = tops[i] ?? 0));
    // Fokus do okna (jako kit/Dialog), aby Esc zavřel hned po otevření.
    if (open && root.current && !root.current.contains(document.activeElement)) root.current.focus();
  }, [open]);
  useLayoutEffect(() => {
    if (moved)
      root.current
        ?.querySelector('.ts-list-scroll [aria-current=true]')
        ?.scrollIntoView({ block: 'nearest' });
  }, [s.typeEditor]);
  return { ref: root, tabIndex: -1, onScrollCapture: () => noteScroll(s, root.current) };
}
