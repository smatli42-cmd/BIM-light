// Řádky skladby v kostře okna (docs/maketa-editor-typu-ostatni.md, část 5: řádek vrstvy / dílu): číslo, kterým se řádek
// vybírá a táhne, tlačítka pořadí a hlavička. Obsah řádku a příkazy dodá druh (vrstvy, díly schodiště).
import type { ComponentChildren } from 'preact';
import { Icon } from '../../icons/Icon.tsx';
import type { FieldRef } from '../../field-picture/parts.tsx';

/** Tažený řádek. */
export interface RowDrag {
  readonly from: number;
  /** Mezera ve výpisu, kam řádek spadne (0 = nad první). */
  readonly slot: number | null;
}

export const RowsHead = ({ title, measure = 'tloušťka' }: { title: string; measure?: string }) => (
  <div class="lt-head">
    <span />
    <span>{title}</span>
    <span>{measure}</span>
  </div>
);

interface OrderRowProps extends FieldRef {
  /** Pořadí ve výpisu od 1. */
  no: number;
  /** Pořadí v datech. */
  index: number;
  on: boolean;
  testid: string;
  /** Text přetahovaného řádku. */
  name: string;
  drag: RowDrag | null;
  onDrag: (d: RowDrag | null) => void;
  onDrop: () => void;
  onSelect: () => void;
  children: ComponentChildren;
}

/** Číslo řádku: klik = podrobnosti, tažení = pořadí. */
const Handle = (p: OrderRowProps) => (
  <button
    type="button"
    class="fp-lt-no"
    draggable
    aria-pressed={p.on}
    title="Klik = podrobnosti, táhnout = změnit pořadí"
    data-testid={`${p.testid}-no-${p.no}`}
    onClick={p.onSelect}
    onDragStart={(e) => {
      e.dataTransfer?.setData('text/plain', p.name);
      p.onDrag({ from: p.index, slot: null });
    }}
    onDragEnd={() => p.onDrag(null)}
  >
    {p.no}
  </button>
);

export function OrderRow(p: OrderRowProps) {
  const { no, drag } = p;
  const slotAt = (e: DragEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return no - 1 + (e.clientY > b.top + b.height / 2 ? 1 : 0);
  };
  const mark = drag?.slot === no - 1 ? ' drop-above' : drag?.slot === no ? ' drop-below' : '';
  return (
    <div
      class={`fp-row lt-row${p.on ? ' on' : ''}${mark}`}
      data-k={p.k}
      data-v={p.v}
      data-testid={`${p.testid}-row-${no}`}
      onDragOver={(e) => {
        if (!drag) return;
        e.preventDefault();
        const slot = slotAt(e);
        if (slot !== drag.slot) p.onDrag({ ...drag, slot });
      }}
      onDrop={(e) => (e.preventDefault(), p.onDrop())}
    >
      <Handle {...p} />
      {p.children}
    </div>
  );
}

/** Tlačítka výš / níž; `no` = pořadí ve výpisu od 1 z `count`. */
export function OrderButtons(p: {
  testid: string;
  titles: readonly [up: string, down: string];
  no: number;
  count: number;
  /** −1 = výš, 1 = níž (ve výpisu). */
  onMove: (by: -1 | 1) => void;
}) {
  const step = (by: -1 | 1, title: string, icon: 'chevron-up' | 'chevron-down', testid: string) => (
    <button
      type="button"
      class="fp-lt-step"
      title={title}
      aria-label={title}
      data-testid={testid}
      disabled={p.no + by < 1 || p.no + by > p.count}
      onClick={() => p.onMove(by)}
    >
      <Icon name={icon} size={16} />
    </button>
  );
  return (
    <>
      {step(-1, p.titles[0], 'chevron-up', `${p.testid}-up`)}
      {step(1, p.titles[1], 'chevron-down', `${p.testid}-down`)}
    </>
  );
}
