// Velký pohled editoru sestavy podle schválené makety A5d: kresba (čelo / řez / půdorys) vepsaná do okna s okraji
// makety, kóty a štítky; klik vybere kus nebo společný díl, dvojklik kus otevře v jeho editoru. V půdorysu má
// vybraný společný díl úchopy konců (u soklu i zapuštění) a dočasné kóty – vše v stage-grips.tsx.
import {
  assemblyView,
  type AssemblyView,
  type AssemblyWorktop,
  type FurnitureAssembly,
  type Id,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import {
  assemblyPick,
  openAssemblyPiece,
  setAssemblyPick,
  toggleAssemblyPick,
} from '../../session/assembly-editor.ts';
import { asmDimClick, asmDimToolOn, pickAsmDim } from '../../session/assembly-dim-tool.ts';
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
import { UserDimLines, UserDimValues, dimView } from './assembly-user-dims.tsx';
import { useDimPick } from './assembly-dim-hover.ts';
import type { PlaneDragStep } from '../../interaction/plane-drag.ts';
import type { PlanePick } from '../../interaction/plane-pick.ts';
import { TempDimValues } from './shared-temp-dims.tsx';
import { useDragEvents, type Mm } from './shared-end-drag.ts';
import { StageGrips, Trackers, gripDrag, stageGrips, type Drag, type Grips } from './stage-grips.tsx';

import { EditorJunctionMarks } from './EditorJunctionMarks.tsx';
import { editorWorktops, worktopAt, WorktopPic } from './worktop-pics.tsx';
import { useStageZoom, zoomed } from './stage-zoom.ts';
import { usePicBox } from './use-pic-box.ts';

/** Okraje velkého pohledu z makety (nahoře, vpravo, dole, vlevo) v bodech. */
const PAD_MAIN = [44, 36, 72, 92] as const;
const PAD_THUMB = [10, 10, 10, 10] as const;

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
  a: FurnitureAssembly;
  v: AssemblyView;
  kind: AssemblyViewKind;
  at: Place;
  sel: Id | null;
  main: boolean;
  cut: number | null;
}) {
  const { s, v, kind, at, sel, main } = p;
  const wt = <WorktopPic list={editorWorktops(s.model, p.a)} kind={kind} at={at} sel={sel} cut={p.cut} />;
  if (kind === 'plan')
    return (
      <>
        <PlanPic v={v} at={at} sel={sel} marks={main} />
        {wt}
      </>
    );
  if (kind === 'section')
    return p.cut === null ? null : (
      <>
        <SectionPic v={v} at={at} sel={sel} cutX={p.cut} />
        {wt}
      </>
    );
  return (
    <>
      <FrontPic m={s.model} v={v} at={at} sel={sel} full={main} />
      {wt}
    </>
  );
}

/** Kus / díl / deska pod bodem (mm v rovině pohledu); nejmenší obálka vyhrává (tenký díl přes kusy). */
function hit(
  v: AssemblyView,
  wt: readonly AssemblyWorktop[],
  kind: AssemblyViewKind,
  cut: number | null,
  x: number,
  z: number,
): Id | null {
  // Půdorys: deska leží nahoře, klik na ni vybere desku (kusy pod ní z panelu nebo z čela).
  let best: { id: Id; area: number } | null = worktopAt(wt, kind, cut, x, z);
  if (best && kind === 'plan') return best.id;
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
  a: FurnitureAssembly;
  v: AssemblyView;
  kind: AssemblyViewKind;
  at: Place;
  box: { w: number; h: number };
  sel: Id | null;
  cut: number | null;
  g: Grips;
  drag: Drag | null;
  hover: PlaneDragStep | null;
}) {
  const { v, kind, at, sel } = p;
  const floor = at.y - (v.box?.z0 ?? 0) * at.k;
  return (
    <svg class="cp-dr cab-pic asm-pic" viewBox={`0 0 ${p.box.w} ${p.box.h}`} aria-hidden="true">
      {kind !== 'plan' && <line x1={0} x2={p.box.w} y1={floor} y2={floor} class="d-flr" />}
      <ViewPic s={p.s} a={p.a} v={v} kind={kind} at={at} sel={sel} main cut={p.cut} />
      {kind === 'front' && <FrontTags v={v} at={at} sel={sel} />}
      {kind === 'front' && <FrontDims v={v} at={at} />}
      {kind === 'plan' && <PlanDims v={v} at={at} />}
      <UserDimLines s={p.s} a={p.a} kind={kind} at={at} hover={p.hover} />
      <StageGrips at={at} g={p.g} drag={p.drag} />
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

/** Klik nástroje Kóta: bod přichycený službou PlanePick. */
function dimClick(
  s: Session,
  id: string,
  kind: AssemblyViewKind,
  pick: PlanePick | null,
  m: Mm,
  alt: boolean,
) {
  const view = dimView(kind);
  if (pick && view) asmDimClick(s, id, view, pick.click(m, alt));
}

/** Dvojklik na kus otevře jeho editor (společný díl ne). */
function openPiece(s: Session, id: string | null) {
  if (id && !s.model.cabinets?.[id]?.shared) openAssemblyPiece(s, id);
}

export function AssemblyStage({ s, a, kind }: { s: Session; a: FurnitureAssembly; kind: AssemblyViewKind }) {
  const { ref, box, scale } = usePicBox();
  const [drag, setDrag] = useState<Drag | null>(null);
  const v = assemblyView(s.model, a);
  const sel = assemblyPick(a.id);
  const cut = kind === 'section' ? cutOf(v, sel) : null;
  const zoom = useStageZoom(ref.current, scale, kind);
  const fit = box && fitPlace(v, kind, cut, box.w, box.h, true);
  const at = fit && zoomed(fit, zoom);
  const g = stageGrips(s, v, kind, sel, drag);
  const toMm = (e: MouseEvent) => mmAt(ref.current, at, scale, e);
  const pieceAt = (m: Mm | null) => m && hit(v, editorWorktops(s.model, a), kind, cut, m.x, m.y);
  useDragEvents(s, drag, toMm, () => setDrag(null));
  const pick = useDimPick(s, a, kind, ref.current, toMm, at);
  const down = (e: PointerEvent) => {
    const m = toMm(e);
    if (drag || !m || !at || e.button !== 0) return; // zvednutý úchop: druhý klik jen dokončí tah
    if (asmDimToolOn(a.id)) return dimClick(s, a.id, kind, pick, m, e.altKey);
    pickAsmDim(s, a.id, null);
    const d = sel && gripDrag({ s, sel, at, m, g, e, end: () => setDrag(null) });
    if (!d && (e.ctrlKey || e.shiftKey)) return toggleAssemblyPick(s, a.id, pieceAt(m));
    if (!d) return setAssemblyPick(s, a.id, pieceAt(m));
    e.preventDefault();
    setDrag(d);
  };
  const dbl = (e: MouseEvent) => openPiece(s, pieceAt(toMm(e)));
  return (
    <div class="asm-stage" ref={ref} data-testid={`asm-stage-${kind}`} onPointerDown={down} onDblClick={dbl}>
      {box && at && (
        <StagePic
          s={s}
          a={a}
          v={v}
          kind={kind}
          at={at}
          box={box}
          sel={sel}
          cut={cut}
          g={g}
          drag={drag}
          hover={pick?.view() ?? null}
        />
      )}
      {at && sel && g.tdims && (
        <TempDimValues s={s} id={sel} dims={g.tdims.dims} at={at} box={g.tdims.box} scale={scale} />
      )}
      {at && <UserDimValues s={s} a={a} kind={kind} at={at} scale={scale} />}
      {at && kind === 'plan' && <EditorJunctionMarks s={s} a={a} sel={sel} at={at} scale={scale} />}
      {at && <Trackers drag={drag} at={at} y={g.gripY} scale={scale} />}
    </div>
  );
}
