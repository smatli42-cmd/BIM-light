// Výřez výkresu v okně: Home / Z, spodní lišta a procento přiblížení patří listu, ne půdorysu, který je zrovna
// skrytý (zkušební stavby 4-9). Stejně jako plocha situace (interaction/site/surface.ts).
import type { Session } from '../../session/session.ts';
import type { SheetInput } from './sheet-input.ts';
import type { PaperViewport } from './sheet-render.ts';

export interface SheetSurface {
  readonly viewport: PaperViewport;
  /** Celý list, nebo jen vybraná kresba (bez výběru celý list). */
  zoomTo(onlySelection: boolean): void;
}

const attached = new WeakMap<Session, Map<number, SheetSurface>>();

export function sheetSurface(viewport: PaperViewport, input: SheetInput): SheetSurface {
  return {
    viewport,
    zoomTo(onlySelection) {
      const c = input.composed();
      if (!c) return;
      const r = onlySelection && c.drawings.find((d) => d.drawing.id === input.selected)?.rect;
      if (r) viewport.zoomToBox(r.x, r.y, r.x + r.w, r.y + r.h);
      else viewport.zoomToBox(0, 0, c.size.width, c.size.height);
    },
  };
}

/** Přihlásí list v okně `index`; vrací odhlášení. */
export function attachSheet(s: Session, index: number, surface: SheetSurface): () => void {
  const of = attached.get(s) ?? new Map<number, SheetSurface>();
  attached.set(s, of.set(index, surface));
  return () => {
    if (of.get(index) !== surface) return;
    of.delete(index);
    // Lišta ukazuje zase přiblížení toho, co je v okně místo výkresu (stejně jako u řezu).
    s.changed('cursor');
  };
}

/** List v aktivním okně, nebo null. */
export const activeSheet = (s: Session): SheetSurface | null => attached.get(s)?.get(s.active) ?? null;

/** Klávesy přiblížení jako v půdorysu: Home celý list, Z vybraná kresba. */
export function sheetZoomKey(on: SheetSurface, e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  if (e.key !== 'Home' && e.key.toLowerCase() !== 'z') return false;
  on.zoomTo(e.key !== 'Home');
  return true;
}
