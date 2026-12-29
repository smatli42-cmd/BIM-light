// Rozbalovací výběr s náhledem v každé položce (ED2b, pokyn uživatele 2026-12-15 „při výběru mít klasicky
// vidět náhled, jak čára vypadá“ – AutoCAD seznam typů a tlouštěk čar). Nativní <select> náhled neumí, proto
// vlastní seznam: tlačítko ukazuje zvolenou položku s náhledem, klik otevře seznam pod ním; Esc a klik mimo
// zavřou. Položka může být odsazená (varianta pod základním typem) a mít oddělovač nad sebou.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { MIXED } from '../kit/mixed.tsx';

export interface PreviewOption<T> {
  readonly value: T;
  readonly label: string;
  readonly preview?: ComponentChildren;
  /** Odsazení (varianta pod základní položkou). */
  readonly indent?: boolean;
  /** Oddělovač nad položkou. */
  readonly sep?: boolean;
  readonly title?: string;
}

/** Klíč hodnoty do data-testid (null = „by-layer“). */
const keyOf = (v: unknown) => (v === null ? 'by-layer' : String(v));

/** Klik mimo seznam nebo Esc ho zavře. */
function useCloseOutside(open: boolean, ref: { current: HTMLElement | null }, close: () => void) {
  useEffect(() => {
    if (!open) return undefined;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), close());
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', esc, true);
    };
  }, [open]);
}

/** Otevřený seznam položek s náhledem. */
function OptionList<T>(props: {
  p: { value: T | undefined; options: readonly PreviewOption<T>[]; testid: string; label: string };
  up: boolean;
  pick: (v: T) => void;
}) {
  const { p } = props;
  return (
    <ul
      class={`pv-list${props.up ? ' up' : ''}`}
      role="listbox"
      aria-label={p.label}
      data-testid={`${p.testid}-list`}
    >
      {p.options.map((o) => (
        <li
          key={keyOf(o.value)}
          role="option"
          aria-selected={o.value === p.value}
          class={`pv-option${o.indent ? ' indent' : ''}${o.sep ? ' sep' : ''}${o.value === p.value ? ' on' : ''}`}
          title={o.title}
          data-testid={`${p.testid}-opt-${keyOf(o.value)}`}
          onClick={() => props.pick(o.value)}
        >
          <span class="pv-preview">{o.preview}</span>
          <span class="pv-label">{o.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function PreviewSelect<T>(p: {
  /** undefined = vybrané kusy se liší. */
  value: T | undefined;
  options: readonly PreviewOption<T>[];
  testid: string;
  label: string;
  disabled?: boolean;
  on: (v: T) => void;
}) {
  const [open, setOpen] = useState(false);
  /** Seznam se otevře nahoru, když pod výběrem není místo (spodek panelu). */
  const [up, setUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useCloseOutside(open, ref, () => setOpen(false));
  const mixed =
    p.value === undefined ? { value: p.value, label: MIXED, preview: null, title: undefined } : null;
  const cur = mixed ?? p.options.find((o) => o.value === p.value) ?? p.options[0];
  return (
    <div class="pv-select" ref={ref}>
      <button
        type="button"
        class="pv-current"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={p.label}
        title={typeof cur?.label === 'string' ? cur.label : undefined}
        data-testid={p.testid}
        data-value={p.value === undefined ? MIXED : keyOf(p.value)}
        disabled={p.disabled}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setUp(window.innerHeight - r.bottom < 320 && r.top > 320);
          setOpen(!open);
        }}
      >
        <span class="pv-preview">{cur?.preview}</span>
        <span class="pv-label">{cur?.label}</span>
      </button>
      {open && <OptionList p={p} up={up} pick={(v) => (setOpen(false), p.on(v))} />}
    </div>
  );
}
