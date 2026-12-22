// Nabídka editoru šablon v horní vrstvě okna (popover): panel je úzký a posouvá se, takže nabídka vedle pole by se
// jinak ořízla. Otevírá se levým klikem, zavře ji klik mimo, Esc nebo volba; podnabídka se otevře vpravo.
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

const GAP = 4;

/** Umístí nabídku pod tlačítko (nebo vpravo od položky) tak, aby se vešla do okna. */
function usePlace(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  pop: RefObject<HTMLElement | null>,
  side: boolean | 'panel',
) {
  useLayoutEffect(() => {
    const [a, el] = [anchor.current, pop.current];
    if (!open || !a || !el) return;
    el.showPopover();
    const r = a.getBoundingClientRect();
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    // Podnabídka se s řádkem o kousek překrývá, ať se přejezdem myši nezavře.
    const x =
      side === 'panel'
        ? (a.closest('.tpl-panel')?.getBoundingClientRect() ?? r).right + GAP
        : side
          ? r.right - 2
          : r.left;
    const y = side ? r.top - GAP : r.bottom + GAP;
    const flip = !side && y + h > innerHeight - GAP && r.top - GAP - h > GAP;
    el.style.left = `${Math.max(GAP, Math.min(x, innerWidth - w - GAP))}px`;
    el.style.top = `${Math.max(GAP, flip ? r.top - GAP - h : Math.min(y, innerHeight - h - GAP))}px`;
  }, [open]);
}

function useAway(open: boolean, box: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => void (box.current?.contains(e.target as Node) || close());
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', esc, true);
    };
  }, [open]);
}

export function Pop(p: {
  button: ComponentChildren;
  class?: string;
  menuClass?: string;
  /** Nabídka vedle panelu, ať nezakryje pole, která mění. */
  side?: boolean;
  testid: string;
  title?: string;
  label?: string;
  disabled?: boolean;
  onToggle?: (open: boolean) => void;
  children: (close: () => void) => ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const set = (on: boolean) => (setOpen(on), p.onToggle?.(on));
  usePlace(open, btn, pop, p.side ? 'panel' : false);
  useAway(open, box, () => set(false));
  return (
    <span class="tpl-pop" ref={box}>
      <button
        ref={btn}
        type="button"
        class={p.class}
        data-testid={p.testid}
        title={p.title}
        aria-label={p.label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={p.disabled}
        onClick={() => set(!open)}
      >
        {p.button}
      </button>
      {open && (
        <div ref={pop} popover="manual" role="menu" class={`menu tpl-menu ${p.menuClass ?? ''}`}>
          {p.children(() => set(false))}
        </div>
      )}
    </span>
  );
}

export function PopItem(p: {
  icon: IconName;
  label: string;
  /** Vzorec nebo hodnota vpravo, kterou volba zapíše. */
  note?: string | undefined;
  /** Volba platí právě teď – tučně, ikona v barvě akcentu. */
  current?: boolean;
  disabled?: boolean;
  title?: string | undefined;
  testid: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      class={`tpl-mi${p.current ? ' cur' : ''}`}
      data-testid={p.testid}
      disabled={p.disabled}
      title={p.title}
      onClick={p.onClick}
    >
      <Icon name={p.icon} size={16} />
      <span>{p.label}</span>
      {p.note && <small>{p.note}</small>}
    </button>
  );
}

/** Položka s podnabídkou: otevře ji klik i najetí myší. */
export function PopSub(p: {
  icon: IconName;
  label: string;
  note?: string | undefined;
  current?: boolean;
  testid: string;
  title: string;
  children: ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  usePlace(open, row, pop, true);
  return (
    <span class="tpl-pop" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        ref={row}
        type="button"
        role="menuitem"
        class={`tpl-mi${p.current ? ' cur' : ''}${open ? ' hov' : ''}`}
        data-testid={p.testid}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name={p.icon} size={16} />
        <span>{p.label}</span>
        {p.note && <small>{p.note}</small>}
        <Icon name="chevron-right" size={12} />
      </button>
      {open && (
        <div ref={pop} popover="manual" role="menu" class="menu tpl-menu tpl-sub">
          <h5>{p.title}</h5>
          {p.children}
        </div>
      )}
    </span>
  );
}
