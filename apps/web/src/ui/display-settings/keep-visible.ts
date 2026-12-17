// Vybraná buňka okna Nastavení zobrazení zůstane na obrazovce (připomínka uživatele 2026-12-17, R1):
// po výběru (i při otevření rovnou na buňce) se tabulka posune tak, aby buňka nebyla pod ukotveným
// prvním sloupcem ani pod ukotvenou hlavičkou a nezajela za pravý okraj.
import { useLayoutEffect, useRef } from 'preact/hooks';

/** O kolik posunout, aby úsek [a, b] byl mezi `lo` a `hi` (záporně = zpět). */
export function scrollDelta(a: number, b: number, lo: number, hi: number): number {
  if (a < lo) return a - lo;
  if (b > hi) return Math.min(b - hi, a - lo);
  return 0;
}

function reveal(table: HTMLTableElement) {
  const cell = table.querySelector<HTMLElement>('.ds-cell.on');
  const box = table.closest<HTMLElement>('.ds-center');
  if (!cell || !box) return;
  const c = cell.getBoundingClientRect();
  const v = box.getBoundingClientRect();
  const stickyW = table.querySelector('tbody th')?.getBoundingClientRect().width ?? 0;
  const stickyH = table.querySelector('thead')?.getBoundingClientRect().height ?? 0;
  box.scrollLeft += scrollDelta(c.left, c.right, v.left + stickyW, v.right);
  box.scrollTop += scrollDelta(c.top, c.bottom, v.top + stickyH, v.bottom);
}

/** Ref pro tabulku: při změně klíče vybrané buňky ji ukáže. */
export function useKeepCellVisible(key: string) {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    if (key && ref.current) reveal(ref.current);
  }, [key]);
  return ref;
}
