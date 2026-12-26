// Nabídka řádku v Obsahu a Organizátoru (příručka vzhledu 1.5: volby otevírá levý klik): tlačítko ⋯ na konci
// řádku, pravé tlačítko je zkratka k témuž. Klik mimo nabídku a Esc ji zavřou.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useEsc } from '../kit/use-esc.ts';

export interface RowMenuItem {
  readonly label: ComponentChildren;
  readonly testid: string;
  readonly run: () => void;
  readonly danger?: boolean;
  readonly title?: string;
}

export function RowMenu(p: {
  label: string;
  testid: string;
  items: readonly RowMenuItem[];
  onClose: () => void;
}) {
  const { onClose } = p;
  useEffect(() => {
    const off = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('.view-menu, .view-more')) onClose();
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [onClose]);
  useEsc(true, onClose);
  return (
    <div class="view-menu" role="menu" data-testid={p.testid} aria-label={p.label}>
      {p.items.map((i) => (
        <button
          key={i.testid}
          role="menuitem"
          class={i.danger ? 'danger' : ''}
          data-testid={i.testid}
          title={i.title}
          onClick={() => {
            onClose();
            i.run();
          }}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

/** Tlačítko ⋯ s nabídkou a táž nabídka na pravé tlačítko řádku. */
export function useRowMenu(name: string, items: readonly RowMenuItem[]) {
  const [open, setOpen] = useState(false);
  return {
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      setOpen(true);
    },
    more: (
      <>
        <button
          class="view-more"
          data-testid="row-more"
          aria-label={`Nabídka: ${name}`}
          title="Další volby"
          onClick={() => setOpen(!open)}
        >
          ⋯
        </button>
        {open && <RowMenu label={name} testid="row-menu" items={items} onClose={() => setOpen(false)} />}
      </>
    ),
  };
}
