// Pás přes ikony při tažení sloupcem a bublina „Skrytá · 4 vrstvy“ u kurzoru (maketa A4).
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { TipBubble } from './LayerTip.tsx';
import { MODES } from './texts.ts';
import type { ColumnDrag } from './use-column-drag.ts';

/** Buňka sloupce v řádku. */
function cell(list: HTMLElement, drag: ColumnDrag, row: number): HTMLElement | null {
  const el = list.querySelectorAll<HTMLElement>('[data-row]')[row];
  const i = drag.column === 'lock' ? 3 : MODES.indexOf(drag.column);
  return (el?.children[i] as HTMLElement | undefined) ?? null;
}

export function DragBand(p: { list: RefObject<HTMLDivElement | null>; drag: ColumnDrag; label: string }) {
  const { list, drag, label } = p;
  const band = useRef<HTMLSpanElement>(null);
  const [tip, setTip] = useState({ x: 0, y: 0, above: 0 });
  useLayoutEffect(() => {
    const box = list.current;
    const el = band.current;
    const a = box && cell(box, drag, Math.min(drag.from, drag.to))?.getBoundingClientRect();
    const b = box && cell(box, drag, Math.max(drag.from, drag.to))?.getBoundingClientRect();
    const end = box && cell(box, drag, drag.to)?.getBoundingClientRect();
    const home = el?.offsetParent?.getBoundingClientRect();
    if (!el || !a || !b || !end || !home) return;
    el.style.left = `${a.left - home.left}px`;
    el.style.width = `${a.width}px`;
    el.style.top = `${a.top - home.top + 2}px`;
    el.style.height = `${b.bottom - a.top - 4}px`;
    setTip({ x: end.right + 12, y: end.top + 2, above: end.bottom });
  }, [drag.from, drag.to, drag.column]);
  return (
    <>
      <span ref={band} class="lc-band" data-testid="layers-drag-band" />
      <TipBubble at={{ tip: { text: label }, ...tip }} testid="layers-drag-tip" />
    </>
  );
}
