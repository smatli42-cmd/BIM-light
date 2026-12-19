// Velký pohled editoru sestavy podle schválené makety A5d: kresba (čelo / řez / půdorys) vepsaná do okna s okraji
// makety, kóty a štítky; klik vybere kus nebo společný díl, dvojklik kus otevře v jeho editoru. V půdorysu má
// vybraný společný díl úchopy konců; tah jde službou tahu (shared-end-drag.ts) a ukáže ducha původního konce,
// dočasnou kótu odsazení, přichycení s popiskem a okénko s čísly (Odsazení / Délka).
import {
  assemblyView,
  plinthSetbackGrip,
  sharedEndGrips,
  type AssemblyView,
  type AxisBox,
  type FurnitureAssembly,
  type Id,
  type SharedEndGrip,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { assemblyPick, openAssemblyPiece, setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { FrontDims, FrontTags, PlanDims } from './assembly-dims.tsx';
import {
  FrontPic,
  PlanPic,
  SectionPic,
  flat,
  shown,
  viewRect,
  type AssemblyViewKind,
} from './assembly-pics.tsx';
import { EndDragView, Tracker } from './EndDragView.tsx';
import { SetbackTracker, SetbackView, startSetbackDrag, type SetbackDragState } from './setback-drag.tsx';
import { startEndDrag, useDragEvents, type EndDragState, type Mm } from './shared-end-drag.ts';

type Drag = EndDragState | SetbackDragState;
/** Úchop zapuštění na čele soklu (soustava sestavy) s rozsahem čela po ose. */
type SetbackGrip = { x: number; y: number; x0: number; x1: number };
import { useStageZoom, zoomed } from './stage-zoom.ts';
import { usePicBox } from './use-pic-box.ts';

/** Okraje velkého pohledu z makety (nahoře, vpravo, dole, vlevo) v bodech. */
const PAD_MAIN = [44, 36, 72, 92] as const;
const PAD_THUMB = [10, 10, 10, 10] as const;
const GRIP_PT = 9;

/** Místo kresby: obálka pohledu vepsaná do okna. */
export function fitPlace(
  v: AssemblyView,
  kind: AssemblyViewKind,
  cut: number | null,
  w: number,
  h: number,
  main: boolean,
): Place | null {
  const b = viewRect(v, kind, cut);
  if (!b) return null;
  const [t, r0, d, l] = main ? PAD_MAIN : PAD_THUMB;
  // Vpravo v půdorysu dvě svislé kóty hloubek řad (maketa s3).
  const r = main && kind === 'plan' ? 110 : r0;
  const [bw, bh] = [Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0)];
  const [aw, ah] = [Math.max(1, w - l - r), Math.max(1, h - t - d)];
  const k = Math.min(aw / bw, ah / bh);
  return { k, x: l + (aw - bw * k) / 2 - b.x0 * k, y: h - d - (ah - bh * k) / 2 + b.z0 * k };
}

/** Poloha řezu po ose: střed vybraného kusu, jinak prvního kusu v řadě. */
export function cutOf(v: AssemblyView, sel: Id | null): number | null {
  const q = v.pieces.find((x) => x.id === sel) ?? v.pieces.find((x) => !x.shared && x.along) ?? v.pieces[0];
  return q ? (q.box.x0 + q.box.x1) / 2 : null;
}

/** Kresba pohledu (velký i malý). */
export function ViewPic(p: {
  s: Session;
  v: AssemblyView;
  kind: AssemblyViewKind;
  at: Place;
  sel: Id | null;
  main: boolean;
  cut: number | null;
}) {
  const { s, v, kind, at, sel, main } = p;
  if (kind === 'plan') return <PlanPic v={v} at={at} sel={sel} marks={main} />;
  if (kind === 'section') return p.cut === null ? null : <SectionPic v={v} at={at} sel={sel} cutX={p.cut} />;
  return <FrontPic m={s.model} v={v} at={at} sel={sel} full={main} />;
}

/** Kus / díl pod bodem (mm v rovině pohledu); nejmenší obálka vyhrává (tenký díl přes kusy). */
function hit(v: AssemblyView, kind: AssemblyViewKind, cut: number | null, x: number, z: number): Id | null {
  let best: { id: Id; area: number } | null = null;
  for (const q of shown(v, kind, cut)) {
    const r = flat(q.box, kind);
    if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
    const area = (r.x1 - r.x0) * (r.z1 - r.z0);
    if (!best || area < best.area) best = { id: q.id, area };
  }
  return best?.id ?? null;
}

/** Kresba velkého pohledu: obrys podlahy, kus, kóty, štítky, úchopy a náhled tahu. */
function StagePic(p: {
  s: Session;
  v: AssemblyView;
  kind: AssemblyViewKind;
  at: Place;
  box: { w: number; h: number };
  sel: Id | null;
  cut: number | null;
  grips: readonly SharedEndGrip[];
  gripY: number;
  setback: SetbackGrip | null;
  drag: Drag | null;
}) {
  const { v, kind, at, sel, gripY, drag, setback } = p;
  const endDrag = drag?.kind === 'end' ? drag : null;
  const floor = at.y - (v.box?.z0 ?? 0) * at.k;
  return (
    <svg class="cp-dr cab-pic asm-pic" viewBox={`0 0 ${p.box.w} ${p.box.h}`} aria-hidden="true">
      {kind !== 'plan' && <line x1={0} x2={p.box.w} y1={floor} y2={floor} class="d-flr" />}
      <ViewPic s={p.s} v={v} kind={kind} at={at} sel={sel} main cut={p.cut} />
      {kind === 'front' && <FrontTags v={v} at={at} sel={sel} />}
      {kind === 'front' && <FrontDims v={v} at={at} />}
      {kind === 'plan' && <PlanDims v={v} at={at} />}
      {p.grips.map((g) => (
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
      {endDrag && <EndDragView st={endDrag} at={at} y={gripY} />}
      {drag?.kind === 'setback' && <SetbackView st={drag} at={at} />}
    </svg>
  );
}

/** Bod pod myší: body plochy (px, py) a mm v rovině pohledu (x po ose, y nahoru / dozadu). */
function mmAt(el: HTMLElement | null, at: Place | null, scale: number, e: MouseEvent): Mm | null {
  if (!el || !at) return null;
  const r = el.getBoundingClientRect();
  const [px, py] = [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale];
  return { x: (px - at.x) / at.k, y: (at.y - py) / at.k, px, py };
}

const midY = (v: AssemblyView, id: Id | null) => {
  // Úchop leží na desce dílu (u soklu na čelní desce, maketa s3), ne uprostřed jeho obálky.
  const q = v.pieces.find((x) => x.id === id);
  if (!q) return 0;
  // Nejdelší deska po ose (u soklu čelní, ne boční vratky).
  const b = q.boards.reduce<AxisBox>((w, x) => (x.x1 - x.x0 > w.x1 - w.x0 ? x : w), q.boards[0] ?? q.box);
  return (b.y0 + b.y1) / 2;
};

/** Úchop zapuštění vybraného soklu: střed čela soklu, rozsah čela podle nejdelší desky (čelní). */
function setbackGrip(v: AssemblyView, s: Session, id: Id): SetbackGrip | null {
  const g = plinthSetbackGrip(s.model, id);
  const q = v.pieces.find((x) => x.id === id);
  return g && q ? { x: g.x, y: g.y, x0: q.box.x0, x1: q.box.x1 } : null;
}

/** Tah z úchopu pod myší (konec dílu, nebo zapuštění soklu); mimo úchop nic. */
function gripDrag(c: {
  s: Session;
  sel: Id;
  at: Place;
  m: Mm;
  grips: readonly SharedEndGrip[];
  gripY: number;
  setback: SetbackGrip | null;
  e: PointerEvent;
  end: () => void;
}): Drag | null {
  const { at, m } = c;
  const near = (x: number, y: number) => Math.hypot(at.x + x * at.k - m.px, at.y - y * at.k - m.py) <= GRIP_PT;
  const g = c.grips.find((x) => near(x.x, c.gripY));
  const px = { x: c.e.clientX, y: c.e.clientY };
  if (g) return startEndDrag(c.s, c.sel, g.end, g.x, { x: g.x, y: c.gripY }, px, 8 / at.k, c.end);
  const sb = c.setback;
  return sb && near(sb.x, sb.y) ? startSetbackDrag(c.s, c.sel, sb, px, 8 / at.k) : null;
}

/** Okénko k běžícímu tahu (konec dílu, nebo zapuštění soklu). */
function Trackers(p: { drag: Drag | null; at: Place; y: number; scale: number }) {
  const { drag, at, scale } = p;
  if (drag?.kind === 'end') return <Tracker st={drag} at={at} y={p.y} scale={scale} />;
  return drag ? <SetbackTracker st={drag} at={at} scale={scale} /> : null;
}

export function AssemblyStage(p: { s: Session; a: FurnitureAssembly; kind: AssemblyViewKind }) {
  const { s, a, kind } = p;
  const { ref, box, scale } = usePicBox();
  const [drag, setDrag] = useState<Drag | null>(null);
  const v = assemblyView(s.model, a);
  const sel = assemblyPick(a.id);
  const cut = kind === 'section' ? cutOf(v, sel) : null;
  const zoom = useStageZoom(ref.current, scale, kind);
  const fit = box && fitPlace(v, kind, cut, box.w, box.h, true);
  const at = fit && zoomed(fit, zoom);
  const grips = kind === 'plan' && sel ? sharedEndGrips(s.model, sel) : [];
  const gripY = midY(v, sel);
  const setback = kind === 'plan' && sel ? setbackGrip(v, s, sel) : null;
  const toMm = (e: MouseEvent) => mmAt(ref.current, at, scale, e);
  const pieceAt = (m: Mm | null) => m && hit(v, kind, cut, m.x, m.y);
  useDragEvents(s, drag, toMm, () => setDrag(null));
  const down = (e: PointerEvent) => {
    const m = toMm(e);
    // Zvednutý úchop (klik bez tahu): druhý klik dokončí puštění tlačítka v tahu, ne výběr.
    if (drag || !m || !at || e.button !== 0) return;
    const d = sel && gripDrag({ s, sel, at, m, grips, gripY, setback, e, end: () => setDrag(null) });
    if (!d) return setAssemblyPick(s, a.id, pieceAt(m));
    e.preventDefault();
    setDrag(d);
  };
  const dbl = (e: MouseEvent) => {
    const id = pieceAt(toMm(e));
    if (id && !s.model.cabinets?.[id]?.shared) openAssemblyPiece(s, id);
  };
  return (
    <div class="asm-stage" ref={ref} data-testid={`asm-stage-${kind}`} onPointerDown={down} onDblClick={dbl}>
      {box && at && (
        <StagePic
          s={s}
          v={v}
          kind={kind}
          at={at}
          box={box}
          sel={sel}
          cut={cut}
          grips={grips}
          gripY={gripY}
          setback={setback}
          drag={drag}
        />
      )}
      {at && <Trackers drag={drag} at={at} y={gripY} scale={scale} />}
    </div>
  );
}
