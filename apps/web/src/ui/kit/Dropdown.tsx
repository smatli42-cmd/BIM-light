// Tlačítko s nabídkou (revize rozhraní R2 / R4, návrh 5.2): klik na celé tlačítko otevře nabídku (.menu z kitu),
// druhý klik, Esc nebo klik mimo ji zavře. Obsah dostane `close`, aby ji položka po volbě zavřela.
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { shiftInside } from '../keep-inside.ts';
import { useEsc } from './use-esc.ts';

/** Zavře otevřenou nabídku klikem mimo ni nebo Esc. Posluchače se věší hned při vykreslení (layout efekt):
 *  s odloženým efektem se Esc stisknuté těsně po otevření ztratilo. */
function useCloseAway(open: boolean, box: { current: HTMLElement | null }, close: () => void) {
  useLayoutEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);
  useEsc(open, close);
}

/** Otevřená nabídka nepřeteče přes pravý okraj okna; s `tall` zůstane celá v okně i na výšku (paleta: dlouhá
 *  nabídka sbalené skupiny při velkém rozhraní). */
function useFit(open: boolean, tall: boolean) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = menu.current;
    if (!open || !el) return;
    const r = el.getBoundingClientRect();
    const dx = Math.min(0, Math.max(window.innerWidth - r.right, -r.left));
    const dy = tall ? shiftInside(r.top, r.bottom, window.innerHeight) : 0;
    if (dx || dy) el.style.transform = `translate(${dx}px, ${dy}px)`;
  }, [open]);
  return menu;
}

export function Dropdown(p: {
  /** Obsah tlačítka (ikona, text, ▾). */
  button: ComponentChildren;
  testid?: string;
  title?: string;
  class?: string;
  disabled?: boolean;
  pressed?: boolean;
  /** Nabídka zarovnaná k pravému okraji tlačítka (u pravého kraje okna). */
  right?: boolean;
  /** Nabídka se posune, aby byla celá v okně. */
  fit?: boolean;
  /** Při otevření (rodina nástrojů: klik nástroj rovnou zapne a ukáže příbuzné). */
  onOpen?: () => void;
  children: (close: () => void) => ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menu = useFit(open, !!p.fit);
  useCloseAway(open, box, () => setOpen(false));
  const close = () => setOpen(false);
  return (
    <div class="dropdown" ref={box}>
      <button
        type="button"
        class={p.class}
        data-testid={p.testid}
        title={p.title}
        disabled={p.disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-pressed={p.pressed}
        onClick={() => {
          if (!open) p.onOpen?.();
          setOpen(!open);
        }}
      >
        {p.button}
      </button>
      {open && (
        <div ref={menu} class={`menu dropdown-menu${p.right ? ' right' : ''}`} role="menu">
          {p.children(close)}
        </div>
      )}
    </div>
  );
}
