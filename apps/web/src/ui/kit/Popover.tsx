// Tlačítko s kartou nebo nabídkou nad obsahem okna: na rozdíl od Dropdown ji neořízne posuvný sloupec okna
// (poloha fixed podle tlačítka, vejde se do obrazovky). Druhý klik, Esc nebo klik mimo ji zavře; Esc nezavře okno.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

const EDGE = 8;
const GAP = 4;

/** Panel pod tlačítkem, když se tam nevejde, nad ním; vždy celý na obrazovce. */
function place(anchor: HTMLElement, panel: HTMLElement, right: boolean) {
  const a = anchor.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = panel;
  const left = right ? a.right - w : a.left;
  const under = a.bottom + GAP;
  const top = under + h + EDGE <= innerHeight ? under : a.top - GAP - h;
  panel.style.left = `${Math.max(EDGE, Math.min(left, innerWidth - w - EDGE))}px`;
  panel.style.top = `${Math.max(EDGE, Math.min(top, innerHeight - h - EDGE))}px`;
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
  children: (close: () => void) => ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useLayoutEffect(() => {
    if (open && box.current && panel.current) place(box.current, panel.current, !!p.right);
  });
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
