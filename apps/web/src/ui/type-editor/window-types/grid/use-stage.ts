// Napojení GridController na okno: převod události myši na mm typu a klávesy, dokud je členění otevřené.
import type { WindowType } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlaneDragView } from '../../../../interaction/plane-drag.ts';
import type { PicPanel, PicSplit } from '../../../window-picture/parts.ts';
import type { Session } from '../../../../session/session.ts';
import { GridController, type Mouse, type StageInput, type StageView } from './controller.ts';
import type { StageMap } from './stage-map.ts';
import { runGrid, type GridEdit } from './state.ts';

/** Bod události v mm typu, v px obrazovky a měřítko. */
export function mouseAt(svg: SVGSVGElement | null, map: StageMap, e: MouseEvent): Mouse {
  const m = svg?.getScreenCTM();
  const p = m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: 0, y: 0 };
  return {
    at: map.from([p.x, p.y]),
    px: { x: e.clientX, y: e.clientY },
    k: (m?.a ?? 1) * map.s,
    alt: e.altKey,
  };
}

const inField = (t: EventTarget | null) =>
  t instanceof Element &&
  (!!t.closest('input, select, textarea') || !!document.querySelector('.popover-panel'));

interface StageProps {
  readonly s: Session;
  readonly t: WindowType;
  readonly g: GridEdit;
  readonly map: StageMap;
}

const stageInput = ({ s, t, g, map }: StageProps): StageInput => ({
  t,
  g,
  outside: map.outside,
  run: (name, x) => runGrid(s, t, name, x),
  say: (text) => s.toast(text, 'bad'),
});

export function useStage(p: StageProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [, redraw] = useState(0);
  const now = useRef(p);
  now.current = p;
  const input = () => stageInput(now.current);
  const [c] = useState(() => new GridController(input, () => redraw((n) => n + 1)));
  const at = (e: MouseEvent) => mouseAt(svg.current, now.current.map, e);
  useEffect(() => {
    const move = (e: PointerEvent) => c.dragging && c.move(at(e));
    const up = () => c.up();
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey ? !c.dragging : !c.key(e.key, inField(e.target))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('keydown', key, true);
      now.current.g.setDraft(null);
    };
  }, [c]);
  const view: StageView = c.view();
  /** Pomůcky přichycení a psané číslo (společné pro tah i nástroje) a bod myši. */
  const marks: PlaneDragView = view;
  return {
    svg,
    dragging: c.dragging,
    ghost: view.ghost,
    marks,
    cursor: c.cursor,
    onPanel: (q: PicPanel) => ({
      onPointerMove: (e: PointerEvent) => c.over(q, at(e)),
      onPointerLeave: () => c.leave(),
      onClick: (e: MouseEvent) => c.click(q, at(e)),
    }),
    grab: (split: PicSplit, index: number, e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      // Číslice při tahu patří tahu, ne poli, které mělo fokus.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      c.grab({ split, index }, at(e));
    },
  };
}
