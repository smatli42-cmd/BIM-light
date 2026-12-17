// Velký pohled editoru skříně pro spodní lištu okna (schválená maketa, R7 A): přiblížení, celá skříň a poloha
// kurzoru v mm skříně. Velký pohled (plátno i 3D) se tu při otevření přihlásí, lišta s ním pracuje jako
// s výkresem.
import type { Id, Vec2 } from '@bim-light/core';

export interface MainView {
  readonly zoom: (k: number) => void;
  readonly fit: () => void;
  /** Přiblížení (1 = 100 % měřítka 1 : 20); null = 3D, kde procenta nemají význam. */
  readonly percent: () => number | null;
}

/** Velké pohledy otevřených editorů podle skříně (dvě okna = dvě skříně). */
const views = new Map<Id, MainView>();
let at: Vec2 | null = null;

export const mainView = (id: Id): MainView | null => views.get(id) ?? null;

/** Kurzor v mm vlastní soustavy skříně; null = mimo kresbu. */
export const cursorAt = (): Vec2 | null => at;
export const setCursorAt = (p: Vec2 | null) => void (at = p);

/** Přihlásí velký pohled; vrací odhlášení. */
export function setMainView(id: Id, m: MainView): () => void {
  views.set(id, m);
  return () => {
    if (views.get(id) !== m) return;
    views.delete(id);
    at = null;
  };
}
