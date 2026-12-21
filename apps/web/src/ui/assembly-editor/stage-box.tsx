// Výběr v kresbě editoru sestavy jako v projektu (pravidla-interakce, standard-rucni-kresleni 2.7a): klik vybere
// kus, Ctrl / Shift + klik přidá nebo ubere, tah z místa okno – zleva doprava jen celé uvnitř (plná čára), zprava
// doleva i protnuté (čárkovaná); okno bez klávesy výběr nahradí, Shift přidá, Ctrl odebere. Okno bere kusy a
// společné díly, ne desky (deska se vybírá klikem). Esc rozdělané okno zruší.
import type { AssemblyView, FurnitureAssembly, Id } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { boxOpOf } from '../../interaction/tools/select/box-op.ts';
import { boxAssemblyPick, setAssemblyPick, toggleAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import { flat, shown, type AssemblyViewKind } from './assembly-pics.tsx';
import type { Mm } from './shared-end-drag.ts';

/** Tah kratší než tolik bodů plochy je ještě klik. */
const SLOP = 4;

interface Press {
  from: Mm;
  to: Mm;
  box: boolean;
}

/** Kusy a společné díly v okně mezi body a, b: tah zprava doleva bere i protnuté. */
export function piecesInBox(v: AssemblyView, kind: AssemblyViewKind, cut: number | null, a: Mm, b: Mm): Id[] {
  const cross = b.px < a.px;
  const [x0, x1, z0, z1] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y)];
  return shown(v, kind, cut)
    .filter((q) => {
      const r = flat(q.box, kind);
      if (cross) return r.x0 < x1 && r.x1 > x0 && r.z0 < z1 && r.z1 > z0;
      return r.x0 >= x0 && r.x1 <= x1 && r.z0 >= z0 && r.z1 <= z1;
    })
    .map((q) => q.id);
}

interface BoxArgs {
  s: Session;
  a: FurnitureAssembly;
  v: AssemblyView;
  kind: AssemblyViewKind;
  cut: number | null;
  toMm: (e: MouseEvent) => Mm | null;
  /** Kus pod bodem; `many` = s Ctrl / Shift (v půdorysu přednost kusům před deskou). */
  pieceAt: (m: Mm, many: boolean) => Id | null;
}

/** Puštění tlačítka: okno, nebo klik (s Ctrl / Shift přidá či ubere). */
function release(p: BoxArgs, press: Press, e: PointerEvent) {
  const to = p.toMm(e) ?? press.to;
  if (press.box) {
    const ids = piecesInBox(p.v, p.kind, p.cut, press.from, to);
    return boxAssemblyPick(p.s, p.a.id, ids, boxOpOf(e.shiftKey, e.ctrlKey));
  }
  const many = e.ctrlKey || e.shiftKey;
  const id = p.pieceAt(press.from, many);
  if (many) toggleAssemblyPick(p.s, p.a.id, id);
  else setAssemblyPick(p.s, p.a.id, id);
}

/** Stisk v kresbě začne klik nebo okno; vrací začátek a rozdělané okno pro kresbu. Posluchače se připojí hned
 *  při stisku (ne až po překreslení), jinak by rychlý klik puštění tlačítka minul. */
export function useStageBox(p: BoxArgs) {
  const [box, setBox] = useState<Press | null>(null);
  const args = useRef(p);
  args.current = p;
  const off = useRef<(() => void) | null>(null);
  useEffect(() => () => off.current?.(), []);
  const start = (from: Mm) => {
    off.current?.();
    let press: Press = { from, to: from, box: false };
    const move = (e: PointerEvent) => {
      const m = args.current.toMm(e);
      if (!m || (!press.box && Math.hypot(m.px - from.px, m.py - from.py) <= SLOP)) return;
      press = { from, to: m, box: true };
      setBox(press);
    };
    const up = (e: PointerEvent) => {
      done();
      release(args.current, press, e);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      done();
    };
    const done = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key, true);
      off.current = null;
      setBox(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key, true);
    off.current = done;
  };
  return { start, box };
}

/** Rozdělané okno: zleva plná čára, zprava čárkovaná (bere i protnuté). */
export function BoxRect({ box }: { box: Press | null }) {
  if (!box) return null;
  const { from: a, to: b } = box;
  const cls = b.px < a.px ? 'd-box d-cross' : 'd-box';
  const [x, y] = [Math.min(a.px, b.px), Math.min(a.py, b.py)];
  const [w, h] = [Math.abs(b.px - a.px), Math.abs(b.py - a.py)];
  return <rect class={cls} x={x} y={y} width={w} height={h} data-testid="asm-box" />;
}
