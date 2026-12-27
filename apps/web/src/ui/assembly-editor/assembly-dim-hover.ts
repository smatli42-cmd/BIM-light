// Nástroj Kóta v editoru sestavy (připomínka uživatele k A5d 4): hostitel společné služby výběru bodu
// (interaction/plane-pick.ts). Pohyb myši nad plochou s nástrojem jde do služby; přichycení k rohům skříněk,
// koncům dílů a hranám počítá jádro (assemblyDimSnap). Značka, popisek a živý náhled kóty jdou z téhož bodu
// jako klik. Dosah 10 px na obrazovce (standard-rucni-kresleni 2.3).
import { assemblyDimSnap, type FurnitureAssembly, type Vec2 } from '@bim-light/core';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { PlanePick } from '../../interaction/plane-pick.ts';
import { asmDimToolOn } from '../../session/assembly-dim-tool.ts';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { dimView } from './assembly-user-dims.tsx';
import type { AssemblyViewKind } from './assembly-pics.tsx';

/** Dosah přichycení v bodech plochy. */
export const SNAP_PX = 10;

/** Služba výběru bodu pro nástroj Kóta (null = nástroj vypnutý nebo pohled bez kót). */
export function useDimPick(
  s: Session,
  a: FurnitureAssembly,
  kind: AssemblyViewKind,
  el: HTMLElement | null,
  toMm: (e: MouseEvent) => Vec2 | null,
  at: Place | null,
): PlanePick | null {
  const [, tick] = useState(0);
  const place = useRef(at);
  place.current = at;
  const conv = useRef(toMm);
  conv.current = toMm;
  const view = dimView(kind);
  const on = asmDimToolOn(a.id) && !!view;
  const pick = useMemo(
    () =>
      on && view
        ? new PlanePick({
            snap: (p, free) =>
              assemblyDimSnap(
                s.model,
                s.model.furnitureAssemblies[a.id] ?? a,
                view,
                p,
                SNAP_PX / (place.current?.k ?? 1),
                free,
              ),
          })
        : null,
    [on, view, a.id],
  );
  usePickEvents(pick, el, conv, tick);
  return pick;
}

/** Pohyb myši nad plochou jde do služby PlanePick; po každém kroku překreslit. Posluchač se připojí hned s
 * vykreslením (layout efekt): v odloženém efektu by se první pohyb po zapnutí nástroje ztratil. */
export function usePickEvents(
  pick: PlanePick | null,
  el: HTMLElement | null,
  conv: { current: (e: MouseEvent) => Vec2 | null },
  bump: (f: (n: number) => number) => void,
) {
  const tick = () => bump((n) => n + 1);
  useLayoutEffect(() => {
    if (!pick || !el) return;
    const move = (e: PointerEvent) => {
      const m = conv.current(e);
      if (m) pick.move({ x: m.x, y: m.y }, e.altKey);
      else pick.leave();
      tick();
    };
    const leave = () => {
      pick.leave();
      tick();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [pick, el]);
}
