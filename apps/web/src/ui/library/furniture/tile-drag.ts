// Tažení dlaždice okna Knihovna › Nábytek (maketa docs/maketa-moje-atypy.md bod 5, A5b-2): klik vloží kus,
// tažení na kategorii v levém sloupci kus do ní přesune (manageAtyp move), tažení ven z okna ho vloží
// puštěním ve výkresu (jako u značek).
import { manageAtyp } from '../../../session/atyp-library.ts';
import { chooseFurniture } from '../../../session/furniture-library-state.ts';
import type { Session } from '../../../session/session.ts';

const DRAG_PX = 6;
const HOT = 'drop-hot';

/** Kategorie pod ukazatelem (řádek s data-drop-cat). */
const catAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-cat]') ?? null;

export function startTileDrag(s: Session, id: string, e: PointerEvent) {
  if (e.button !== 0) return;
  const [x0, y0] = [e.clientX, e.clientY];
  const dialog = (e.currentTarget as HTMLElement).closest('[role=dialog]');
  let dragging = false;
  let hot: HTMLElement | null = null;
  const mark = (el: HTMLElement | null) => {
    hot?.classList.remove(HOT);
    hot = el;
    hot?.classList.add(HOT);
  };
  const end = () => {
    mark(null);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  const move = (m: PointerEvent) => {
    if (!dragging && Math.hypot(m.clientX - x0, m.clientY - y0) < DRAG_PX) return;
    dragging = true;
    const under = document.elementFromPoint(m.clientX, m.clientY);
    if (dialog && under && dialog.contains(under)) return mark(catAt(m.clientX, m.clientY));
    end();
    chooseFurniture(s, id, true);
  };
  const up = (u: PointerEvent) => {
    const cat = dragging ? catAt(u.clientX, u.clientY)?.dataset['dropCat'] : undefined;
    end();
    if (cat) void manageAtyp(s, { op: 'move', id, category: cat });
    else if (!dragging) chooseFurniture(s, id);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}
