// Úchopy, dočasné kóty a náhledy tahu ve velkém pohledu editoru sestavy (A5d + připomínky uživatele):
// úchopy konců společného dílu, úchop zapuštění na čele soklu, dočasné kóty vybraného dílu, náhled a okénko
// běžícího tahu. Tah sám jde službou tahu (shared-end-drag.ts, setback-drag.tsx).
import {
  plinthSetbackGrip,
  sharedEndGrips,
  sharedTempDims,
  type AssemblyView,
  type AxisBox,
  type Id,
  type SharedEndGrip,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { AssemblyViewKind } from './assembly-pics.tsx';
import { EndDragView, Tracker } from './EndDragView.tsx';
import { TempDimLines } from './shared-temp-dims.tsx';
import { SetbackTracker, SetbackView, startSetbackDrag, type SetbackDragState } from './setback-drag.tsx';
import { startEndDrag, type EndDragState, type Mm } from './shared-end-drag.ts';

export type Drag = EndDragState | SetbackDragState;
/** Úchop zapuštění na čele soklu (soustava sestavy) s rozsahem čela po ose. */
export type SetbackGrip = { x: number; y: number; x0: number; x1: number };
const GRIP_PT = 9;

/** Úchopy a kóty vybraného dílu ve velkém pohledu (půdorys a čelo; v řezu prázdné). Svislá souřadnice
 *  plochy je v půdorysu y (dozadu), v čele z (nahoru). */
export interface Grips {
  readonly grips: readonly SharedEndGrip[];
  readonly gripY: number;
  readonly setback: SetbackGrip | null;
  readonly tdims: TempDims | null;
}

/** `sel` = vybraný díl. Kóty se během tahu skryjí. Zapuštění soklu jen v půdorysu (v čele není vidět). */
export function stageGrips(
  s: Session,
  v: AssemblyView,
  kind: AssemblyViewKind,
  sel: Id | null,
  drag: Drag | null,
): Grips {
  const id = kind === 'section' ? null : sel;
  const plan = kind === 'plan';
  return {
    grips: id ? sharedEndGrips(s.model, id) : [],
    gripY: midY(v, id, plan),
    setback: id && plan ? setbackGrip(v, s, id) : null,
    tdims: drag ? null : tempDims(s, v, id, plan),
  };
}

export const midY = (v: AssemblyView, id: Id | null, plan = true) => {
  // Úchop leží na desce dílu (u soklu na čelní desce, maketa s3), ne uprostřed jeho obálky.
  const q = v.pieces.find((x) => x.id === id);
  if (!q) return 0;
  // Nejdelší deska po ose (u soklu čelní, ne boční vratky).
  const b = q.boards.reduce<AxisBox>((w, x) => (x.x1 - x.x0 > w.x1 - w.x0 ? x : w), q.boards[0] ?? q.box);
  return plan ? (b.y0 + b.y1) / 2 : (b.z0 + b.z1) / 2;
};

/** Úchop zapuštění vybraného soklu: střed čela soklu, rozsah čela podle nejdelší desky (čelní). */
export function setbackGrip(v: AssemblyView, s: Session, id: Id): SetbackGrip | null {
  const g = plinthSetbackGrip(s.model, id);
  const q = v.pieces.find((x) => x.id === id);
  return g && q ? { x: g.x, y: g.y, x0: q.box.x0, x1: q.box.x1 } : null;
}

/** Tah z úchopu pod myší (konec dílu, nebo zapuštění soklu); mimo úchop nic. */
export function gripDrag(c: {
  s: Session;
  sel: Id;
  at: Place;
  m: Mm;
  g: Grips;
  e: PointerEvent;
  end: () => void;
}): Drag | null {
  const { at, m } = c;
  const near = (x: number, y: number) =>
    Math.hypot(at.x + x * at.k - m.px, at.y - y * at.k - m.py) <= GRIP_PT;
  const g = c.g.grips.find((x) => near(x.x, c.g.gripY));
  const px = { x: c.e.clientX, y: c.e.clientY };
  if (g) return startEndDrag(c.s, c.sel, g.end, g.x, { x: g.x, y: c.g.gripY }, px, 8 / at.k, c.end);
  const sb = c.g.setback;
  return sb && near(sb.x, sb.y) ? startSetbackDrag(c.s, c.sel, sb, px, 8 / at.k) : null;
}

export type TempDims = { dims: ReturnType<typeof sharedTempDims>; box: AxisBox };

/** Dočasné kóty vybraného společného dílu (mimo tah). `box` je v souřadnicích plochy: kóty po ose leží
 *  nad `box.y1` – v půdorysu za zády celé sestavy, v čele nad horní hranou dílu. */
export function tempDims(s: Session, v: AssemblyView, sel: Id | null, plan = true): TempDims | null {
  const q = sel ? v.pieces.find((x) => x.id === sel) : null;
  const all = q ? sharedTempDims(s.model, q.id) : [];
  const dims = plan ? all : all.filter((d) => d.dir === 'x');
  if (!q || !dims.length) return null;
  const b = q.box;
  // Připomínka 3: v půdorysu kóty hned za deskou dílu (u soklu za čelem), ne až za celou sestavou.
  return { dims, box: plan ? { ...b, y1: midY(v, q.id, true) } : { ...b, y0: b.z0, y1: b.z1 } };
}

/** Okénko k běžícímu tahu (konec dílu, nebo zapuštění soklu). */
export function Trackers(p: { drag: Drag | null; at: Place; y: number; scale: number }) {
  const { drag, at, scale } = p;
  if (drag?.kind === 'end') return <Tracker st={drag} at={at} y={p.y} scale={scale} />;
  return drag ? <SetbackTracker st={drag} at={at} scale={scale} /> : null;
}

/** Úchopy, dočasné kóty a náhled tahu (vrstva SVG nad kresbou). */
export function StageGrips(p: { at: Place; g: Grips; drag: Drag | null }) {
  const { at, drag } = p;
  const { gripY, setback, tdims } = p.g;
  const endDrag = drag?.kind === 'end' ? drag : null;
  return (
    <>
      {p.g.grips.map((g) => (
        <rect
          key={g.end}
          x={at.x + g.x * at.k - GRIP_PT / 2}
          y={at.y - gripY * at.k - GRIP_PT / 2}
          width={GRIP_PT}
          height={GRIP_PT}
          class={endDrag?.end === g.end ? 'd-grip on' : 'd-grip'}
          data-testid={`asm-grip-${g.end}`}
        />
      ))}
      {setback && (
        <rect
          x={at.x + setback.x * at.k - GRIP_PT / 2}
          y={at.y - setback.y * at.k - GRIP_PT / 2}
          width={GRIP_PT}
          height={GRIP_PT}
          class={drag?.kind === 'setback' ? 'd-grip on' : 'd-grip'}
          data-testid="asm-grip-setback"
        />
      )}
      {tdims && <TempDimLines dims={tdims.dims} at={at} box={tdims.box} />}
      {endDrag && <EndDragView st={endDrag} at={at} y={gripY} />}
      {drag?.kind === 'setback' && <SetbackView st={drag} at={at} />}
    </>
  );
}
