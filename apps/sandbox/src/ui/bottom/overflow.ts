// Přetečení spodní lišty do „Zobrazení ⋯“ (koncepce rozhraní, část 2 G: „na úzké obrazovce se položky
// schovají do …“). Lišta se nikdy nezalomí: položky se drží v pořadí důležitosti, co se nevejde (spolu se
// vším méně důležitým), přejde do nabídky. Šířky položek se měří, když jsou v liště, a pamatují se.
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

/** Které položky se vejdou: `widths` v pořadí důležitosti, `avail` volné místo, `gap` mezera. */
export function fitting(widths: readonly number[], avail: number, gap: number): number {
  let left = avail;
  for (let i = 0; i < widths.length; i++) {
    left -= (widths[i] ?? 0) + gap;
    if (left < 0) return i;
  }
  return widths.length;
}

const px = (v: string) => parseFloat(v) || 0;

/**
 * `prio` – id položek od nejdůležitější. Vrací skryté id a `measure(id)` pro obal položky v liště.
 * Pevné části lišty (nabídka, souřadnice) mají `data-fixed`, nápověda `data-flex` (drží si min. šířku).
 */
export function useOverflow(bar: RefObject<HTMLElement | null>, prio: readonly string[]) {
  const widths = useRef(new Map<string, number>());
  const nodes = useRef(new Map<string, HTMLElement>());
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const recompute = () => {
    const el = bar.current;
    if (!el) return;
    for (const [id, n] of nodes.current) if (n.isConnected) widths.current.set(id, n.offsetWidth);
    const cs = getComputedStyle(el);
    const gap = px(cs.columnGap);
    let avail = el.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
    for (const f of el.querySelectorAll<HTMLElement>(':scope > [data-fixed]')) avail -= f.offsetWidth + gap;
    for (const f of el.querySelectorAll<HTMLElement>(':scope > [data-flex]'))
      avail -= px(getComputedStyle(f).minWidth) + gap;
    const n = fitting(
      prio.map((id) => widths.current.get(id) ?? 120),
      avail,
      gap,
    );
    const next = prio.slice(n);
    setHidden((prev) => (prev.join() === next.join() ? prev : next));
  };
  useLayoutEffect(recompute);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const measure = (id: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(id, el);
    else nodes.current.delete(id);
  };
  return { hidden, measure };
}
