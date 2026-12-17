// Velký pohled editoru skříně pro spodní lištu okna (schválená maketa, R7 A): přiblížení, celá skříň a poloha
// kurzoru v mm skříně. Velký pohled (plátno i 3D) se tu při otevření přihlásí, lišta s ním pracuje jako
// s výkresem.
import type { Vec2 } from '@bim-light/core';

export interface MainView {
  readonly zoom: (k: number) => void;
  readonly fit: () => void;
  /** Přiblížení (1 = 100 % měřítka 1 : 20); null = 3D, kde procenta nemají význam. */
  readonly percent: () => number | null;
}

/** Velké pohledy otevřených editorů podle pořadí okna (dvě okna mohou ukazovat i tutéž skříň). */
const views = new Map<number, MainView>();
let at: Vec2 | null = null;

export const mainView = (win: number): MainView | null => views.get(win) ?? null;

/** Kurzor v mm vlastní soustavy skříně; null = mimo kresbu. */
export const cursorAt = (): Vec2 | null => at;
export const setCursorAt = (p: Vec2 | null) => void (at = p);

/** Přihlásí velký pohled; vrací odhlášení. */
export function setMainView(win: number, m: MainView): () => void {
  views.set(win, m);
  return () => {
    if (views.get(win) !== m) return;
    views.delete(win);
    at = null;
  };
}
