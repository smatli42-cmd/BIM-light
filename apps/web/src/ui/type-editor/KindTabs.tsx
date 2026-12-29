// Druhy typů v hlavě okna s kostrou: na jednom řádku, co se nevejde (velikost Velké), je pod „Další ▾“
// (docs/maketa-editor-typu.md, oddíl 1). Otevřený druh je vidět vždy.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import { Popover } from '../kit/Popover.tsx';
import { KINDS, type Kind } from './type-kinds.ts';

/**
 * Kolik druhů se vejde do šířky `room`, když „Další ▾“ zabere `more`; `widths` = šířky tlačítek s mezerou. Otevřený
 * druh `chosen` je vidět vždy a může být širší než ten, který nahradí.
 */
export function fitting(widths: readonly number[], room: number, more: number, chosen = 0): number {
  const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
  if (sum(widths) <= room) return widths.length;
  for (let n = widths.length - 1; n > 1; n--) {
    const head = chosen < n ? widths.slice(0, n) : [...widths.slice(0, n - 1), widths[chosen] ?? 0];
    if (sum(head) + more <= room) return n;
  }
  return 1;
}

/** Vidět je prvních `n` druhů; otevřený z nabídky Další nahradí poslední z nich. */
export function visibleKinds(n: number, kind: Kind): readonly Kind[] {
  const all = KINDS.map(([id]) => id as Kind);
  const head = all.slice(0, n);
  return head.includes(kind) ? head : [...head.slice(0, -1), kind];
}

/** Místo pro „Další ▾“ v násobku písma, s rezervou na tučný název otevřeného druhu a jinou šířku písma. */
const MORE_EM = 7;

/** Místo pro druhy a kolik se jich vejde. */
function useFit(kind: Kind) {
  const box = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<{ widths: number[]; room: number; more: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // Šířky se změří jednou, dokud jsou vidět všechny druhy.
    const widths = [...el.querySelectorAll<HTMLElement>('[role=tab]')].map((b) => b.offsetWidth + 2);
    const more = (parseFloat(getComputedStyle(el).fontSize) || 14) * MORE_EM;
    const read = () => setSize({ widths, room: el.clientWidth, more });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const at = KINDS.findIndex(([id]) => id === kind);
  return { box, n: size ? fitting(size.widths, size.room, size.more, at) : KINDS.length };
}

/** „Další ▾“: druhy, které se nevešly. */
function More({ list, onPick }: { list: typeof KINDS; onPick: (id: Kind) => void }) {
  return (
    <Popover
      class="fp-kind"
      testid="type-kind-more"
      right
      button={
        <>
          Další <Icon name="chevron-down" size={12} />
        </>
      }
    >
      {(close) =>
        list.map(([id, label]) => (
          <button
            key={id}
            type="button"
            class="menu-item"
            role="menuitem"
            data-testid={`type-kind-${id}`}
            onClick={() => (close(), onPick(id as Kind))}
          >
            <span />
            <span>{label}</span>
          </button>
        ))
      }
    </Popover>
  );
}

export function KindTabs({ kind, onPick }: { kind: Kind; onPick: (id: Kind) => void }) {
  const { box, n } = useFit(kind);
  const shown = visibleKinds(n, kind);
  const rest = KINDS.filter(([id]) => !shown.includes(id as Kind));
  return (
    <span class="ts-kinds" role="tablist" ref={box}>
      {KINDS.filter(([id]) => shown.includes(id as Kind)).map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          class="fp-kind"
          data-testid={`type-kind-${id}`}
          aria-selected={id === kind}
          onClick={() => id !== kind && onPick(id as Kind)}
        >
          {label}
        </button>
      ))}
      {rest.length > 0 && <More list={rest} onPick={onPick} />}
    </span>
  );
}
