// Tažení hrany sloupce nebo řádku v tabulce na papíře a dvojklik, který sloupec přizpůsobí textu. Výběr k němu není
// potřeba: tažený sloupec se jen ukáže vlevo s přesnou šířkou.
import type { SchedulePreview } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { dragSize, dragTip, type Edge } from './places.ts';
import type { Look, LookChange } from './use-look.ts';

const MIN_PX = 3;
const DOUBLE_MS = 380;

interface Drag {
  readonly edge: Edge;
  readonly x: number;
  readonly y: number;
  /** mm papíru na px v okamžiku uchopení. */
  readonly mm: number;
  value?: number;
}

const changeOf = (e: Edge, v: number): LookChange =>
  e.kind === 'col' ? { columns: { [e.key]: { width: v } } } : { heights: { [e.key]: v } };

/**
 * Tah hrany: půl milimetru na krok, sloupec se přichytí na nejdelší slovo (Alt = ne). Zapíše se až puštěním; Esc nebo
 * přerušení ho zruší.
 */
export function useEdgeDrag(l: Look, box: SchedulePreview['box']) {
  const drag = useRef<Drag | null>(null);
  const tap = useRef({ key: '', at: 0 });
  const mmOf = (el: Element) => box.w / el.getBoundingClientRect().width;
  const start = (e: PointerEvent, edge: Edge) => {
    const el = e.currentTarget as Element;
    const again = tap.current.key === edge.key && e.timeStamp - tap.current.at < DOUBLE_MS;
    tap.current = { key: again ? '' : edge.key, at: e.timeStamp };
    if (edge.kind === 'col') {
      if (again) return l.set({ columns: { [edge.key]: { width: null } } });
      l.choose({ col: edge.key });
    }
    el.setPointerCapture(e.pointerId);
    drag.current = { edge, x: e.clientX, y: e.clientY, mm: mmOf(el) };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const px = d.edge.kind === 'col' ? e.clientX - d.x : e.clientY - d.y;
    if (d.value === undefined && Math.abs(px) < MIN_PX) return;
    const v = dragSize(d.edge, px * d.mm, d.mm, e.altKey);
    if (v === d.value) return;
    // Dvojklik jsou dvě klepnutí bez tahu.
    tap.current.key = '';
    d.value = v;
    l.show(changeOf(d.edge, v), dragTip(d.edge, v));
  };
  /** Vrátí hranu, na kterou se jen kliklo. */
  const end = (write: boolean): Edge | null => {
    const d = drag.current;
    drag.current = null;
    if (!d) return null;
    if (d.value === undefined) return d.edge;
    if (write) l.set(changeOf(d.edge, d.value));
    else l.show(null);
    return null;
  };
  const cancel = useRef(end);
  cancel.current = end;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !drag.current) return;
      e.stopImmediatePropagation();
      cancel.current(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return { drag, start, move, end };
}
