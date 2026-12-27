// Hláška pod stránkou panelu zmenší místo pro dlaždice (průchod nábytkem 2026-12-27): dlaždice, na kterou se právě
// kliklo, by v poslední řadě zmizela pod ní. Stránka se proto o kousek posune, ať je celá vidět; jinak se nehne.
import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';

/** O kolik posunout stránku, aby prvek `tile` nebyl pod jejím spodním okrajem. */
export const hiddenBy = (page: { bottom: number }, tile: { bottom: number }) =>
  Math.max(0, tile.bottom - page.bottom);

export function useKeepTile(panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const notes = panel.current?.querySelector('.cm-hlasky');
    if (!notes || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => {
      const page = panel.current?.querySelector('.cm-in');
      const last = document.activeElement;
      if (!page || !last || !page.contains(last)) return;
      // Spolu s dlaždicí i mezera pod ní, ať se rámeček nedotýká hlášky.
      const by = hiddenBy(page.getBoundingClientRect(), last.getBoundingClientRect());
      if (by > 0) page.scrollTop += by + 8;
    });
    watch.observe(notes);
    return () => watch.disconnect();
  }, []);
}
