// Tlačítko s kartou nebo nabídkou nad obsahem okna: na rozdíl od Dropdown ji neořízne posuvný sloupec okna
// (poloha fixed podle tlačítka, vejde se do obrazovky). Druhý klik, Esc nebo klik mimo ji zavře; Esc nezavře okno.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

const EDGE = 8;
const GAP = 4;

/** Panel pod tlačítkem, když se tam nevejde, nad ním; vždy celý na obrazovce. */
function place(anchor: HTMLElement, panel: HTMLElement, o: { right?: boolean; beside?: string }) {
  const a = anchor.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = panel;
  const column = o.beside ? anchor.closest(o.beside)?.getBoundingClientRect() : undefined;
  const left = column ? column.right + EDGE : o.right ? a.right - w : a.left;
  const under = a.bottom + GAP;
  const top = column ? a.top - h / 3 : under + h + EDGE <= innerHeight ? under : a.top - GAP - h;
  panel.style.left = `${Math.max(EDGE, Math.min(left, innerWidth - w - EDGE))}px`;
  const bottom = (column?.bottom ?? innerHeight) - EDGE;
  panel.style.top = `${Math.max(EDGE, Math.min(top, bottom - h))}px`;
}

export function Popover(p: {
  button: ComponentChildren;
  class?: string;
  testid?: string;
  title?: string;
  disabled?: boolean;
  /** Karta s poli (rozměry a mezery `.pop-card`), jinak nabídka `.menu`. */
  card?: boolean;
  panelClass?: string;
  /** Zarovnat k pravému okraji tlačítka. */
  right?: boolean;
  /** Vedle sloupce s tímto selektorem (panel vlastností zůstane celý vidět), ne pod tlačítkem. */
  beside?: string;
  children: (close: () => void) => ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useLayoutEffect(() => {
    if (open && box.current && panel.current) place(box.current, panel.current, p);
  });
  // Karta, která za běhu vyroste (další podmínka), se znovu vejde do obrazovky.
  useEffect(() => {
    const [anchor, el] = [box.current, panel.current];
    if (!open || !anchor || !el) return;
    const watch = new ResizeObserver(() => place(anchor, el, p));
    watch.observe(el);
    return () => watch.disconnect();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', away, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', away, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);
  return (
    <span
      class="popover"
      ref={box}
      onKeyDown={(e) => {
        if (!open || e.key !== 'Escape') return;
        e.stopPropagation();
        close();
      }}
    >
      <button
        type="button"
        class={p.class}
        data-testid={p.testid}
        title={p.title}
        disabled={p.disabled}
        aria-haspopup={p.card ? 'dialog' : 'menu'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {p.button}
      </button>
      {open && (
        <div
          class={`${p.card ? 'pop-card' : 'menu'} popover-panel${p.panelClass ? ` ${p.panelClass}` : ''}`}
          role={p.card ? 'dialog' : 'menu'}
          ref={panel}
        >
          {p.children(close)}
        </div>
      )}
    </span>
  );
}
