// Tlačítko s nabídkou (revize rozhraní R2 / R4, návrh 5.2): klik na celé tlačítko otevře nabídku (.menu z kitu),
// druhý klik, Esc nebo klik mimo ji zavře. Obsah dostane `close`, aby ji položka po volbě zavřela.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

/** Zavře otevřenou nabídku klikem mimo ni nebo Esc. */
function useCloseAway(open: boolean, box: { current: HTMLElement | null }, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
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
  /** Při otevření (rodina nástrojů: klik nástroj rovnou zapne a ukáže příbuzné). */
  onOpen?: () => void;
  children: (close: () => void) => ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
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
        <div class={`menu dropdown-menu${p.right ? ' right' : ''}`} role="menu">
          {p.children(close)}
        </div>
      )}
    </div>
  );
}
