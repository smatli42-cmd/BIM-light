// Velký pohled editoru sestavy podle schválené makety A5d: kresba (čelo / řez / půdorys) vepsaná do okna s okraji
// makety, kóty a štítky; klik vybere kus nebo společný díl, Ctrl / Shift přidá, tah okno (stage-box.tsx), dvojklik
// kus otevře v jeho editoru. V půdorysu má vybraný společný díl úchopy konců (u soklu i zapuštění) a dočasné kóty –
// vše v stage-grips.tsx; při víc vybraných kusech se úchopy neukazují.
import { assemblyView, type AssemblyView, type FurnitureAssembly, type Id, type Item } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { assemblyPick, assemblyPicks, openAssemblyPiece } from '../../session/assembly-editor.ts';
import { asmDimClick, asmDimToolOn, pickAsmDim } from '../../session/assembly-dim-tool.ts';
import { cutoutClick } from '../../session/assembly-cutout.ts';
import { pickSoft, softItem } from '../../session/assembly-soft.ts';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { FrontDims, FrontTags, PlanDims } from './assembly-dims.tsx';
import {
  FrontPic,
  PlanPic,
  SharedOver,
  SectionPic,
  viewRect,
  type AssemblyViewKind,
} from './assembly-pics.tsx';
import { UserDimLines, UserDimValues, dimView } from './assembly-user-dims.tsx';
import { useDimPick } from './assembly-dim-hover.ts';
import { CutoutGhost, snapReach, useCutoutPick } from './assembly-cutout-hover.tsx';
import type { PlaneDragStep } from '../../interaction/plane-drag.ts';
import type { PlanePick } from '../../interaction/plane-pick.ts';
import { TempDimValues } from './shared-temp-dims.tsx';
import { useDragEvents, type Mm } from './shared-end-drag.ts';
import { StageGrips, Trackers, gripDrag, stageGrips, type Drag, type Grips } from './stage-grips.tsx';

import { AppliancePics } from './appliance-pics.tsx';
import { DeckCutouts } from './deck-pics.tsx';
import { EditorJunctionMarks } from './EditorJunctionMarks.tsx';
import { editorWorktops, WorktopPic } from './worktop-pics.tsx';
import { softAt, softShapes, SoftPic, withSoft, type SoftShape } from './soft-pics.tsx';
import { hit } from './stage-hit.ts';
import { useStageZoom, zoomed } from './stage-zoom.ts';
import { usePicBox } from './use-pic-box.ts';
import { BoxRect, useStageBox } from './stage-box.tsx';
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
  soft: readonly SoftShape[] = [],
): Place | null {
  const b = withSoft(viewRect(v, kind, cut), soft, kind, cut);
  if (!b) return null;
  const [t, r0, d, l] = main ? PAD_MAIN : PAD_THUMB;
  // Vpravo v půdorysu dvě svislé kóty hloubek řad (maketa s3).
  const r = main && kind === 'plan' ? 110 : r0;
  const [bw, bh] = [Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0)];
  const [aw, ah] = [Math.max(1, w - l - r), Math.max(1, h - t - d)];
  const k = Math.min(aw / bw, ah / bh);
  return { k, x: l + (aw - bw * k) / 2 - b.x0 * k, y: h - d - (ah - bh * k) / 2 + b.z0 * k };
}

/** Poloha řezu po ose: střed vybraného kusu, jinak (i s vybraným společným dílem) prvního kusu v řadě. */
export function cutOf(v: AssemblyView, sel: Id | null): number | null {
  const q =
    v.pieces.find((x) => x.id === sel && !x.shared) ??
    v.pieces.find((x) => !x.shared && x.along) ??
    v.pieces[0];
  return q ? (q.box.x0 + q.box.x1) / 2 : null;
}

/** Kresba pohledu (velký i malý). */
export function ViewPic(p: {
  s: Session;
  a: FurnitureAssembly;
  v: AssemblyView;
  kind: AssemblyViewKind;
  at: Place;
  sel: readonly Id[];
  main: boolean;
  cut: number | null;
}) {
  const { s, v, kind, at, sel, main } = p;
  const soft = softShapes(s.model, p.a, v);
  const picked = softItem(s, p.a)?.id;
  const softs = (under: boolean) => (
    <SoftPic list={soft} kind={kind} at={at} sel={picked} cut={p.cut} under={under} />
  );
  const wt = <WorktopPic list={editorWorktops(s.model, p.a)} kind={kind} at={at} sel={sel} cut={p.cut} />;
  if (kind === 'plan')
    return (
      <>
        {softs(true)}
        <PlanPic v={v} at={at} sel={sel} marks={main} />
        {wt}
        <DeckCutouts m={s.model} a={p.a} at={at} />
        {editorWorktops(s.model, p.a).length > 0 && <SharedOver v={v} at={at} sel={sel} />}
        {softs(false)}
      </>
    );
  if (kind === 'section')
    return p.cut === null ? null : (
      <>
        {softs(true)}
        <SectionPic m={s.model} v={v} at={at} sel={sel} cutX={p.cut} />
        <AppliancePics m={s.model} a={p.a} at={at} kind="section" cut={p.cut} />
        {wt}
        {softs(false)}
      </>
    );
  return (
    <>
      {softs(true)}
      <FrontPic m={s.model} v={v} at={at} sel={sel} full={main}>
        <AppliancePics m={s.model} a={p.a} at={at} kind="front" cut={null} full={main} />
      </FrontPic>
      {wt}
      {softs(false)}
    </>
  );
}

/** Kresba velkého pohledu: obrys podlahy, kus, kóty, štítky, úchopy a náhled tahu. */
function StagePic(p: {
  s: Session;
  a: FurnitureAssembly;
  v: AssemblyView;
  kind: AssemblyViewKind;
  at: Place;
  box: { w: number; h: number };
  sel: readonly Id[];
  cut: number | null;
  g: Grips;
  drag: Drag | null;
  hover: PlaneDragStep | null;
  children?: ComponentChildren;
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
      {p.children}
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

type DownCtx = {
  s: Session;
  a: FurnitureAssembly;
  kind: AssemblyViewKind;
  e: PointerEvent;
  m: Mm | null;
  at: Place | null | false;
  drag: Drag | null;
  one: Id | null;
  g: ReturnType<typeof stageGrips>;
  pick: ReturnType<typeof useDimPick>;
  box: ReturnType<typeof useStageBox>;
  setDrag: (d: Drag | null) => void;
  /** Panel nebo díl pod myší. */
  soft: Item | null;
};

/** Klik na panel ho vybere; vrací, jestli pod myší byl. */
const pickSoftAt = (s: Session, a: FurnitureAssembly, it: Item | null) => !!it && (pickSoft(s, a, it), true);

/** Stisk v pohledu: nástroj Kóta, tah úchopu vybraného kusu, jinak klik / okno výběru. */
function stageDown({ s, a, kind, e, m, at, drag, one, g, pick, box, setDrag, soft }: DownCtx) {
  if (drag || !m || !at || e.button !== 0) return; // zvednutý úchop: druhý klik jen dokončí tah
  if (asmDimToolOn(a.id)) return dimClick(s, a.id, kind, pick, m, e.altKey);
  if (cutoutClick(s, a.id, kind, m, snapReach(at, e.altKey))) return;
  pickAsmDim(s, a.id, null);
  const d = one && gripDrag({ s, sel: one, at, m, g, e, end: () => setDrag(null) });
  e.preventDefault(); // bez výběru textu při tahu; pole v panelu ale opustí, ať klávesy editoru (Ctrl+A, Esc) platí
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (!d) return pickSoftAt(s, a, soft) || box.start(m);
  setDrag(d);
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
  const sels = assemblyPicks(a.id);
  const one = sels.length > 1 ? null : sel;
  const cut = kind === 'section' ? cutOf(v, sel) : null;
  const zoom = useStageZoom(ref.current, scale, kind);
  const fit = box && fitPlace(v, kind, cut, box.w, box.h, true, softShapes(s.model, a, v));
  const at = fit && zoomed(fit, zoom);
  const g = stageGrips(s, v, kind, one, drag);
  const toMm = (e: MouseEvent) => mmAt(ref.current, at, scale, e);
  const pieceAt = (m: Mm | null, many = false) =>
    m && hit(v, editorWorktops(s.model, a), kind, cut, m.x, m.y, many);
  useDragEvents(s, drag, toMm, () => setDrag(null));
  const pickBox = useStageBox({ s, a, v, kind, cut, toMm, pieceAt });
  const pick = useDimPick(s, a, kind, ref.current, toMm, at);
  const spot = useCutoutPick(s, a, kind, ref.current, toMm, at);
  /** S Ctrl / Shift se vybírají kusy; panel na stěně za kusem jen tam, kde ho kus nezakrývá. */
  const softUnder = (e: PointerEvent, m: Mm | null) =>
    m && !(e.ctrlKey || e.shiftKey)
      ? softAt(softShapes(s.model, a, v), kind, cut, m.x, m.y, !!pieceAt(m))
      : null;
  const down = (e: PointerEvent) => {
    const m = toMm(e);
    stageDown({ s, a, kind, e, m, at, drag, one, g, pick, box: pickBox, setDrag, soft: softUnder(e, m) });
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
          sel={sels}
          cut={cut}
          g={g}
          drag={drag}
          hover={pick?.view() ?? null}
        >
          <BoxRect box={pickBox.box} />
          <CutoutGhost spot={spot} at={at} />
        </StagePic>
      )}
      {at && one && g.tdims && (
        <TempDimValues
          s={s}
          id={one}
          dims={g.tdims.dims}
          at={at}
          box={g.tdims.box}
          scale={scale}
          pieceUnder={(e) => !!pieceAt(toMm(e), true)}
        />
      )}
      {at && <UserDimValues s={s} a={a} kind={kind} at={at} scale={scale} />}
      {at && kind === 'plan' && <EditorJunctionMarks s={s} a={a} sel={sel} at={at} scale={scale} />}
      {at && <Trackers drag={drag} at={at} scale={scale} />}
    </div>
  );
}
