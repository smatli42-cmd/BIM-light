// Tmavá bublina panelu Vrstvy (docs/maketa-panel-hladin.md, pravidlo 15 a obrázky A2, A4, A6): hlavní řádek a pod
// ním drobně, co udělá klik. Je v horní vrstvě okna (popover), aby ji seznam s posuvníkem neořízl; text nese prvek
// v atributech data-tip a data-tip2 (tipProps).
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { shiftInside } from '../keep-inside.ts';
import type { Tip } from './texts.ts';

/** Prodleva první bubliny; mezi sousedními ikonami se už nečeká. */
const DELAY = 400;

export const tipProps = (tip: Tip, column = 0) => ({
  'data-tip': tip.text,
  'data-tip2': tip.small,
  'data-tip-col': column,
});

interface Shown {
  readonly tip: Tip;
  readonly x: number;
  readonly y: number;
  /** Výška řádku: když se bublina dolů nevejde, ukáže se nad ním. */
  readonly above: number;
}

/** Bublina v okně na místě `at` (px okna). */
export function TipBubble({ at, testid }: { at: Shown; testid: string }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (!el.matches(':popover-open')) el.showPopover();
    const { width, height } = el.getBoundingClientRect();
    const down = at.y + height <= window.innerHeight - 4;
    el.style.left = `${at.x + shiftInside(at.x, at.x + width, window.innerWidth, 4)}px`;
    el.style.top = `${down ? at.y : at.above - height - 1}px`;
  });
  return (
    <div ref={box} popover="manual" class="lc-tip" role="tooltip" data-testid={testid}>
      {at.tip.text}
      {at.tip.small && <small>{at.tip.small}</small>}
    </div>
  );
}

/** Poloha bubliny ikony: pod řádkem, zleva podle sloupce, aby nezakryla ikony vlevo od kurzoru (maketa A2). */
function place(el: HTMLElement): Shown {
  const row = el.closest<HTMLElement>('.lc-row') ?? el;
  const r = row.getBoundingClientRect();
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const { tip = '', tip2, tipCol } = el.dataset;
  return {
    tip: { text: tip, ...(tip2 && { small: tip2 }) },
    x: r.left + (2.5 + 0.42 * Number(tipCol ?? 0)) * rem,
    y: r.bottom + 1,
    above: r.top,
  };
}

/** Najetí na prvek s data-tip ukáže bublinu; stisk, kolečko nebo odjetí ji schová. */
export function useTips() {
  const [shown, setShown] = useState<Shown | null>(null);
  const over = useRef<HTMLElement | null>(null);
  const timer = useRef(0);
  const hide = () => {
    clearTimeout(timer.current);
    setShown(null);
  };
  useLayoutEffect(() => () => clearTimeout(timer.current), []);
  return {
    shown,
    handlers: {
      onPointerOver(e: PointerEvent) {
        const el = (e.target as Element).closest<HTMLElement>('[data-tip]');
        if (el === over.current) return;
        const warm = shown !== null;
        over.current = el;
        hide();
        if (el && e.buttons === 0)
          timer.current = window.setTimeout(() => setShown(place(el)), warm ? 0 : DELAY);
      },
      onPointerLeave() {
        over.current = null;
        hide();
      },
      onPointerDown: hide,
      onWheel: hide,
    },
  };
}
