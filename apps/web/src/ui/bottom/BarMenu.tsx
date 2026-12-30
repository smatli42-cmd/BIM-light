// Rozbalovací volba spodní lišty (koncepce rozhraní, část 2 G): tlačítko „popisek ›“, nad ním nabídka
// v sekcích, zaškrtnutá položka = aktuální stav. Klik mimo nabídku nebo Esc ji zavře.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import type { IconName } from '../icons/paths.ts';
import { useEsc } from '../kit/use-esc.ts';

const EDGE = 8;

export interface MenuItem {
  readonly label: string;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly testid?: string;
  /** Po výběru nechat nabídku otevřenou (zaškrtávání více položek, např. podlaží ve 3D). */
  readonly keepOpen?: boolean;
  readonly onPick: () => void;
}

export interface MenuSection {
  readonly title?: string;
  readonly items: readonly MenuItem[];
}

/** Nabídka roste nahoru: v nízkém okně končí u horního okraje a zbytek se v ní posouvá. */
function useRoomAbove(open: boolean) {
  const pop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = pop.current;
    if (open && el) el.style.maxHeight = `${Math.floor(el.getBoundingClientRect().bottom - EDGE)}px`;
  }, [open]);
  return pop;
}

export function BarMenu(props: {
  label: string;
  title: string;
  testid: string;
  icon?: IconName;
  sections: readonly MenuSection[];
  /** Šipka dolů podle schválené makety okna místo › (lišta editoru skříně, R7). */
  down?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const pop = useRoomAbove(open);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);
  useEsc(open, () => setOpen(false));
  return (
    <span class="bar-menu" ref={box}>
      <button class="bar-btn" data-testid={props.testid} title={props.title} onClick={() => setOpen(!open)}>
        {props.icon && <Icon name={props.icon} size={16} />}
        <span>{props.label}</span>
        {props.down ? <Chevron /> : <span class="muted">›</span>}
      </button>
      {open && (
        <div ref={pop} class="bar-pop bar-list" role="menu" data-testid={`${props.testid}-menu`}>
          {props.sections.map((sec, i) => (
            <div key={i} class="bar-sec">
              {sec.title && <div class="bar-sec-title">{sec.title}</div>}
              {sec.items.map((it) => (
                <button
                  key={it.label}
                  role="menuitem"
                  data-testid={it.testid}
                  disabled={it.disabled}
                  class={it.checked ? 'on' : ''}
                  onClick={() => {
                    it.onPick();
                    if (!it.keepOpen) setOpen(false);
                  }}
                >
                  <span class="check-mark">{it.checked ? '✓' : ''}</span>
                  {it.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </span>
  );
}
