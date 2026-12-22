// Tažení přes sloupec ikon v panelu Vrstvy (docs/maketa-panel-hladin.md, pravidlo 4): stisk na ikoně a tah nahoru
// nebo dolů nastaví stejný stav (nebo zámek) všem řádkům od prvního po ten pod kurzorem. Do puštění je to jen
// náhled, puštění zapíše jeden příkaz (jeden krok Zpět), Esc tažení zruší. Za okrajem se seznam sám posouvá.
import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { setLayerDrag } from './drag-hint.ts';
import type { Column, LayerOps } from './layer-ops.ts';

export interface ColumnDrag {
  readonly column: Column;
  readonly from: number;
  readonly to: number;
}

interface Press extends ColumnDrag {
  readonly pointer: number;
  readonly y: number;
  moved: boolean;
}

/** Od kolika px svisle je stisk tažení, ne klik. */
const START = 4;
/** Posun seznamu za jeden krok časovače, když je kurzor za jeho okrajem (px). */
const STEP = 4;

/** Řádek pod výškou `y`: poslední, který začíná nad ní (nad seznamem první). */
export function rowAt(tops: readonly number[], y: number): number {
  let i = 0;
  for (let k = 0; k < tops.length; k++) if ((tops[k] ?? 0) <= y) i = k;
  return i;
}

/** Posun seznamu při tažení za okraj: −1 nahoru, 1 dolů, 0 nic (na posledním viditelném řádku seznam stojí). */
export const edgeStep = (y: number, top: number, bottom: number): number =>
  y < top ? -1 : y > bottom ? 1 : 0;

/** Řádek pod kurzorem; za okrajem seznamu krajní viditelný. */
function rowUnder(list: HTMLElement, y: number): number {
  const box = list.getBoundingClientRect();
  const tops = [...list.querySelectorAll('[data-row]')].map((r) => r.getBoundingClientRect().top);
  return rowAt(tops, Math.max(box.top, Math.min(box.bottom - 1, y)));
}

export function useColumnDrag(s: Session, list: RefObject<HTMLDivElement | null>, ops: LayerOps) {
  const [drag, setDrag] = useState<ColumnDrag | null>(null);
  const press = useRef<Press | null>(null);
  const live = useRef<ColumnDrag | null>(null);
  const suppress = useRef(false);
  const y = useRef(0);
  const show = (d: ColumnDrag | null) => {
    live.current = d;
    setDrag(d);
    setLayerDrag(s, d !== null);
  };
  const follow = () => {
    const p = press.current;
    const el = list.current;
    if (!p?.moved || !el) return;
    const to = rowUnder(el, y.current);
    if (live.current?.to !== to) show({ column: p.column, from: p.from, to });
  };
  const end = (write: boolean) => {
    const d = live.current;
    press.current = null;
    if (!d) return;
    if (write) ops.write(ops.drag(d.column, d.from, d.to).states);
    // Klik, který prohlížeč pošle po puštění, už nic nepřepne.
    suppress.current = true;
    setTimeout(() => (suppress.current = false), 0);
    show(null);
  };
  useDragExtras(drag !== null, list, y, follow, () => end(false));
  useEffect(() => () => setLayerDrag(s, false), [s]);
  return {
    drag,
    suppressed: () => suppress.current,
    down(e: PointerEvent, column: Column, from: number) {
      if (e.button !== 0 || e.shiftKey || e.altKey || ops.readOnly) return;
      press.current = { column, from, to: from, pointer: e.pointerId, y: e.clientY, moved: false };
    },
    move(e: PointerEvent) {
      const p = press.current;
      if (!p || p.pointer !== e.pointerId) return;
      if (!(e.buttons & 1)) return end(false);
      y.current = e.clientY;
      if (!p.moved && Math.abs(e.clientY - p.y) < START) return;
      if (!p.moved) list.current?.setPointerCapture(e.pointerId);
      p.moved = true;
      follow();
    },
    up: () => end(true),
    cancel: () => end(false),
  };
}

/** Po dobu tažení: Esc ho zruší a za okrajem se seznam posouvá. */
function useDragExtras(
  on: boolean,
  list: RefObject<HTMLDivElement | null>,
  y: RefObject<number>,
  follow: () => void,
  cancel: () => void,
): void {
  const now = useRef({ follow, cancel });
  now.current = { follow, cancel };
  useEffect(() => {
    if (!on) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      now.current.cancel();
    };
    const timer = setInterval(() => {
      const el = list.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const step = edgeStep(y.current ?? 0, r.top, r.bottom);
      if (!step) return;
      el.scrollTop += step * STEP;
      now.current.follow();
    }, 16);
    window.addEventListener('keydown', esc, true);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', esc, true);
    };
  }, [on]);
}
