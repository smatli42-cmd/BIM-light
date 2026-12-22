// Druhy typů v hlavě okna s kostrou: na jednom řádku, co se nevejde (velikost Velké), je pod „Další ▾“
// (docs/maketa-editor-typu.md, oddíl 1). Otevřený druh je vidět vždy.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import { Popover } from '../kit/Popover.tsx';
import { KINDS, type Kind } from './type-kinds.ts';

/** Kolik druhů se vejde do šířky `room`, když „Další ▾“ zabere `more`; `widths` = šířky tlačítek s mezerou. */
export function fitting(widths: readonly number[], room: number, more: number): number {
  const total = widths.reduce((a, b) => a + b, 0);
  if (total <= room) return widths.length;
  let used = more;
  let n = 0;
  for (const w of widths) {
    if ((used += w) > room) break;
    n++;
  }
  return Math.max(1, n);
}

/** Vidět je prvních `n` druhů; otevřený z nabídky Další nahradí poslední z nich. */
export function visibleKinds(n: number, kind: Kind): readonly Kind[] {
  const all = KINDS.map(([id]) => id as Kind);
  const head = all.slice(0, n);
  return head.includes(kind) ? head : [...head.slice(0, -1), kind];
}

/** Místo pro druhy a kolik se jich vejde. */
function useFit() {
  const box = useRef<HTMLSpanElement>(null);
  const widths = useRef<number[] | null>(null);
  const [n, setN] = useState(KINDS.length);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // Šířky se změří jednou, dokud jsou vidět všechny druhy.
    widths.current ??= [...el.querySelectorAll<HTMLElement>('[role=tab]')].map((b) => b.offsetWidth + 2);
    const em = parseFloat(getComputedStyle(el).fontSize) || 14;
    const read = () => setN(fitting(widths.current ?? [], el.clientWidth, em * 6));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { box, n };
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
  const { box, n } = useFit();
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
