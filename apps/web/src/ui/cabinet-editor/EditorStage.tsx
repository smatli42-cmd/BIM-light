// Velká kresba editoru skříně podle schválené makety okna (R7 A): skříň ve stejné
// kresbě jako v panelu, čára podlahy a kóty; nad ní průhledné plátno se vstupem (stage-look.ts). Vnitřek ukáže
// skříň bez dvířek, ostatní skupiny s čely; modrá je jen vybraná přihrádka a to, co otevřená skupina mění.
import { viewGraphicLines, type Cabinet, type Model } from '@bim-light/core';
import { useMemo, useRef, useState } from 'preact/hooks';
import { pickedSpacesOf } from '../../session/cabinet-board.ts';
import { cutCabinet, cutTitle, pickedLeaves } from '../../session/cabinet-cut.ts';
import type { Session } from '../../session/session.ts';
import { DimH, DimV, Floor, R } from '../cabinet-panel/draw.tsx';
import { ElevationBody, Graphics, polyPx, toPx, type Place } from '../cabinet-panel/elevation-pic.tsx';
import { cabinetElevation } from '../cabinet-panel/elevation.ts';
import { menuStage, perSpace } from '../cabinet-menu/stage.ts';
import { EditorCanvas, type EditorViewKind } from './EditorCanvas.tsx';
import { frontCut, localSolids } from './solid-shapes.ts';
import { flipped, flipPoint, flipRect } from './pic-map.ts';
import { sectionLines, type SectionLine } from './section-lines.ts';
import { stageBox, stageLook, type Stage } from './stage-look.ts';
import { viewDims, type PicDim } from './view-dims.ts';
import { drawnByCore, cutsLeg, legBoxes, planShapes, sectionShapes, type CutRect } from './view-shapes.ts';

/** Skříň zepředu: co je vidět a co je modré, řídí otevřená skupina panelu. */
export function FrontShape({ s, c, at, main }: { s: Session; c: Cabinet; at: Place; main: boolean }) {
  const group = menuStage(c);
  const sel = main ? pickedLeaves(c) : null;
  return (
    <ElevationBody
      e={cabinetElevation(s.model, c)}
      at={at}
      mode={group === 'vnitrek' ? 'in' : 'front'}
      sel={sel}
      hl={perSpace(group) || !!sel?.length}
      mark={main}
      full={main}
      legs
      cut={frontCut(s.model, c)}
      part={group === 'sokl' || group === 'listy' ? group : undefined}
    />
  );
}

const lineD = (at: Place, x: SectionLine) => `M${polyPx(at, x.points)}${x.closed ? 'Z' : ''}`;

/** Co je v řezu za rovinou: tence, zakryté čárkovaně. */
function Behind({ m, c, at }: { m: Model; c: Cabinet; at: Place }) {
  const all = sectionLines(m, c);
  const path = (dash: boolean) =>
    all
      .filter((x) => x.dash === dash)
      .map((x) => lineD(at, x))
      .join('');
  return (
    <>
      <path d={path(false)} class="d-th" data-testid="cut-behind" />
      <path d={path(true)} class="d-hid" />
    </>
  );
}

/** Řezaný tvar zrcadlově (řez, který se dívá doprava). */
const flipShape = (r: CutRect): CutRect => ({
  ...flipRect(r),
  ...(r.poly && { poly: r.poly.map(flipPoint) }),
  ...(r.holes && { holes: r.holes.map((h) => h.map(flipPoint)) }),
});

/** Svislý nebo vodorovný řez: obrys a řezané dílce, ve svislém řezu i vše za rovinou. */
export function CutShape(p: { m: Model; c: Cabinet; at: Place; kind: 'section' | 'plan' }) {
  const { m, c, at, kind } = p;
  const cut = cutCabinet(c);
  const k = c.corpus;
  const plan = kind === 'plan';
  const flip = flipped(c, kind);
  const box = k && {
    x0: 0,
    x1: plan ? k.width : k.depth,
    z0: plan ? 0 : k.plinth,
    z1: plan ? k.depth : k.height,
  };
  const out = box && flip ? flipRect(box) : box;
  const solids = localSolids(m, c);
  const legs = legBoxes(m, c).filter((k) => plan || cutsLeg(cut, k));
  const shapes = plan
    ? planShapes(c, pickedLeaves(c)[0] ?? 0, solids, legs, m)
    : sectionShapes(cut, solids, legs, m);
  const rects = flip ? shapes.map(flipShape) : shapes;
  const rings = viewGraphicLines(m, cut, kind);
  const cls = (r: CutRect) => (r.dash ? 'd-hid' : r.light ? 'd-cut2' : 'd-cut');
  return (
    <>
      {out && !rects.some((r) => r.poly && !r.dash && !r.fitting) && <R {...toPx(at, out)} c="d-out" />}
      {!plan && <Behind m={m} c={c} at={at} />}
      {rects.map((r, i) =>
        r.poly ? (
          <path
            key={i}
            d={[r.poly, ...(r.holes ?? [])].map((ps) => `M${polyPx(at, ps)}Z`).join('')}
            fill-rule="evenodd"
            class={cls(r)}
          />
        ) : (
          <R key={i} {...toPx(at, r)} c={cls(r)} />
        ),
      )}
      <Graphics rings={flip ? rings.map((r) => r.map(flipPoint)) : rings} at={at} />
    </>
  );
}

function Dim({ d, at }: { d: PicDim; at: Place }) {
  const c = d.on ? 'on' : '';
  if (d.dir === 'h') {
    const x = (v: number) => at.x + v * at.k;
    const y = at.y - d.edge * at.k + d.off;
    return <DimH a={x(d.a)} b={x(d.b)} at={y} {...(d.ext && { from: at.y })} text={d.value} c={c} />;
  }
  const y = (v: number) => at.y - v * at.k;
  const x = at.x + d.edge * at.k - d.off;
  return <DimV a={y(d.b)} b={y(d.a)} at={x} from={at.x} text={d.value} c={c} />;
}

const NAMES = { front: 'Čelo', plan: 'Půdorys' } as const;

function Picture({ s, c, kind, st }: { s: Session; c: Cabinet; kind: EditorViewKind; st: Stage }) {
  const { at, w, h } = st;
  const dims = st.dims ? viewDims(s.model, c, kind, stageBox(s.model, c, kind)) : [];
  return (
    <svg
      class="cp-dr cab-pic"
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`${kind === 'section' ? cutTitle(c) : NAMES[kind]} skříně ${c.mark}`}
      data-testid="cab-editor-pic"
      /* Cesty vybraných přihrádek – pro testy, panel je jednotlivě nevypisuje. */
      data-picked={JSON.stringify(pickedSpacesOf(c.id))}
    >
      {kind !== 'plan' && c.elevation <= 0 && <Floor w={w} y={at.y} />}
      {kind === 'front' ? (
        <FrontShape s={s} c={c} at={at} main />
      ) : (
        <CutShape m={s.model} c={c} at={at} kind={kind} />
      )}
      {dims.map((d, i) => (
        <Dim key={i} d={d} at={at} />
      ))}
    </svg>
  );
}

const same = (a: Stage | null, b: Stage) => !!a && JSON.stringify(a) === JSON.stringify(b);

export function EditorStage(p: { s: Session; c: Cabinet; kind: EditorViewKind; win: number }) {
  const { s, c, kind, win } = p;
  const [st, setSt] = useState<Stage | null>(null);
  const last = useRef<Stage | null>(null);
  const look = useMemo(
    () =>
      stageLook(s, c.id, kind, (next) => {
        if (same(last.current, next)) return;
        last.current = next;
        setSt(next);
        s.changed('cursor'); // procento přiblížení ve spodní liště
      }),
    [s, c.id, kind],
  );
  if (drawnByCore(c, kind)) return <EditorCanvas s={s} id={c.id} kind={kind} main win={win} />;
  return (
    <>
      {st && <Picture s={s} c={c} kind={kind} st={st} />}
      <EditorCanvas key={kind} s={s} id={c.id} kind={kind} main look={look} win={win} />
    </>
  );
}
