// Nabídka seznamů Obsahu (navrh-obsah, maketa #menu): jedna pro celý panel, u tlačítka, které ji otevřelo. Šipky
// chodí po položkách, Esc a klik mimo ji zavřou; podnabídka nahradí obsah na stejném místě.
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { useEsc } from '../kit/use-esc.ts';

export type MenuEntry =
  | {
      readonly label: string;
      readonly testid: string;
      readonly run: () => void;
      readonly title?: string | undefined;
      /** Volba z několika: zaškrtnutá, nebo ne. */
      readonly on?: boolean;
      readonly shortcut?: string;
      readonly danger?: boolean;
      /** Šedá: teď není co udělat (první složka nejde posunout výš). */
      readonly disabled?: boolean;
    }
  | { readonly head: string }
  | 'line';

export interface OpenMenu {
  readonly anchor: HTMLElement;
  readonly label: string;
  readonly items: readonly MenuEntry[];
}

const EDGE = 8;

/** Pod tlačítkem, a když se tam nevejde, nad ním; pravým okrajem k jeho pravému okraji. */
function place(anchor: HTMLElement, menu: HTMLElement) {
  menu.style.maxHeight = '';
  const a = anchor.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = menu;
  const below = innerHeight - a.bottom - EDGE;
  const above = a.top - EDGE;
  const up = h > below && above > below;
  menu.style.maxHeight = `${up ? above : below}px`;
  menu.style.top = `${up ? Math.max(EDGE, a.top - Math.min(h, above) - 2) : a.bottom + 2}px`;
  menu.style.left = `${Math.max(EDGE, Math.min(innerWidth - w - EDGE, a.right - w))}px`;
}

/** Šipka nahoru a dolů po tlačítkách uvnitř `root`. */
export function stepFocus(e: KeyboardEvent, root: Element | null, selector: string) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const all = [...(root?.querySelectorAll<HTMLElement>(selector) ?? [])];
  const at = all.indexOf(e.target as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  e.stopPropagation();
  all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
}

function Entry({ e, close }: { e: MenuEntry; close: (focus: boolean) => void }) {
  if (e === 'line') return <hr class="cl-menu-line" />;
  if ('head' in e) return <div class="cl-menu-head">{e.head}</div>;
  return (
    <button
      role={e.on === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={e.on}
      class={`cl-menu-item${e.danger ? ' danger' : ''}`}
      data-testid={e.testid}
      title={e.title}
      disabled={e.disabled}
      onClick={() => {
        close(true);
        e.run();
      }}
    >
      <span>{e.label}</span>
      {e.shortcut && <kbd>{e.shortcut}</kbd>}
    </button>
  );
}

export function ListMenu({ menu, onClose }: { menu: OpenMenu; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { anchor } = menu;
  useLayoutEffect(() => {
    if (!ref.current) return;
    place(anchor, ref.current);
    ref.current.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [menu]);
  useEffect(() => {
    const off = (e: Event) => {
      const at = e.target as Node | null;
      // Klik na totéž tlačítko nabídku zavře sám (přepínač), posun uvnitř nabídky ji nezavírá.
      if (!ref.current?.contains(at) && !(e.type === 'mousedown' && anchor.contains(at))) onClose();
    };
    const events = [
      [document, 'mousedown'],
      [document, 'scroll'],
      [window, 'resize'],
    ] as const;
    for (const [on, name] of events) on.addEventListener(name, off, true);
    return () => {
      for (const [on, name] of events) on.removeEventListener(name, off, true);
    };
  }, [menu]);
  const shut = (focus: boolean) => {
    onClose();
    if (focus) anchor.focus({ preventScroll: true });
  };
  useEsc(true, () => shut(true));
  return (
    <div
      ref={ref}
      class="cl-menu"
      role="menu"
      data-testid="cl-menu"
      aria-label={menu.label}
      onKeyDown={(e) => stepFocus(e, ref.current, 'button:not(:disabled)')}
    >
      {menu.items.map((e, i) => (
        <Entry key={i} e={e} close={shut} />
      ))}
    </div>
  );
}
