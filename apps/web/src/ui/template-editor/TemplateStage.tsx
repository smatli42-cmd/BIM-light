// Velký pohled editoru šablony (schválená maketa): kresba dílů, kóty měr, klik vybere díl. Kolečko přibližuje,
// prostřední tlačítko posouvá (jako v editoru sestavy); přiblížení ovládá i spodní lišta.
import { templateDims, templateShapes, type CustomTemplate, type TemplateView } from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import {
  pickPart,
  templateEvaluation,
  templateFlex,
  templateUi,
  trialOf,
} from '../../session/template-editor.ts';
import { insertTarget } from '../../session/template-insert.ts';
import { NO_ZOOM, useZoomControl, zoomAt } from '../assembly-editor/stage-zoom.ts';
import { usePicBox } from '../assembly-editor/use-pic-box.ts';
import { setCursorAt, setMainView } from '../cabinet-editor/main-view.ts';
import { Icon } from '../icons/Icon.tsx';
import { editorCounter } from './counter.ts';
import { CounterShape, withCounter } from './CounterShape.tsx';
import { draftPart } from './draft-of.ts';
import { ShapeMenu } from './ShapeMenu.tsx';
import { layoutDims } from './stage-dims.ts';
import { stageMap, viewBounds } from './stage-place.ts';
import { DimLines, StageDims } from './StageDims.tsx';
import { StageBase, StageShapes } from './StageShapes.tsx';

interface Props {
  readonly s: Session;
  readonly t: CustomTemplate;
  readonly view: TemplateView;
}

/** Díl kreslený červeně: s rozepsanou chybou, nebo ten, kterému v ukázaném případu nevyšla mezera. */
export const badPart = (s: Session, t: CustomTemplate) => draftPart(t) ?? shownGap(s, t)?.low.part ?? null;

/** Nález zkoušky, který kresba právě ukazuje (červená kóta). */
function shownGap(s: Session, t: CustomTemplate) {
  const key = JSON.stringify(trialOf(t));
  if (!templateUi(t.id).flex || key === '{}') return null;
  return templateFlex(s, t).findings.find((f) => JSON.stringify(f.params) === key)?.gap ?? null;
}

/** Přihlásí přiblížení spodní liště okna. */
function useBarZoom(
  win: number,
  z: number,
  set: ReturnType<typeof useZoomControl>[1],
  box: { w: number; h: number } | null,
) {
  const center = { x: (box?.w ?? 0) / 2, y: (box?.h ?? 0) / 2 };
  useEffect(
    () =>
      setMainView(win, {
        fit: () => set(NO_ZOOM),
        percent: () => z,
        zoom: (k) =>
          set((v) => {
            const next = zoomAt(v, center, k > 1);
            const f = (v.z * k) / next.z;
            return {
              z: v.z * k,
              dx: (next.dx - center.x) * f + center.x,
              dy: (next.dy - center.y) * f + center.y,
            };
          }),
      }),
    [win, z, center.x, center.y],
  );
}

export function TemplateStage({ s, t, view, win }: Props & { win: number }) {
  const { ref, box, scale } = usePicBox();
  const [zoom, setZoom] = useZoomControl(ref.current, scale, view);
  useBarZoom(win, zoom.z, setZoom, box);
  // Lišta se přihlásí k odběru až po prvním vykreslení okna.
  useEffect(() => void setTimeout(() => s.changed('cursor')), [zoom.z, box]);
  const u = templateUi(t.id);
  const e = templateEvaluation(s, t);
  const shapes = templateShapes(e.solids, view);
  const counter = editorCounter(s, t);
  const bounds = withCounter(viewBounds(t, e, view, shapes), counter, view);
  const map = box && stageMap(bounds, view, box.w, box.h, true, zoom);
  const gap = shownGap(s, t);
  const dims = templateDims(t, e, view, { part: u.part, all: u.dimTool, gap });
  const frame = map && {
    left: map.x(bounds.x0),
    right: map.x(bounds.x1),
    bottom: Math.max(map.y(bounds.y0), map.y(bounds.y1)),
  };
  const list = map && frame ? layoutDims(dims, map, frame) : [];
  const down = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    // Rozepsaný vzorec se nejdřív potvrdí (blur), klik pak díl vybere hned napoprvé.
    if (insertTarget()) (document.activeElement as HTMLElement | null)?.blur();
    pickPart(s, t.id, (ev.target as Element).getAttribute('data-part'));
  };
  const move = (ev: MouseEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (r && map) setCursorAt(map.mm((ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale));
    s.changed('cursor');
  };
  return (
    <div
      class="tpl-stage"
      ref={ref}
      data-testid={`tpl-stage-${view}`}
      onPointerDown={down}
      onMouseMove={move}
      onMouseLeave={() => (setCursorAt(null), s.changed('cursor'))}
    >
      {box && map && (
        <svg viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
          <StageBase
            {...{ map, bounds, w: box.w, empty: !t.parts.length }}
            floor={view !== 'plan' && !counter}
          />
          <CounterShape counter={counter} view={view} map={map}>
            <StageShapes shapes={shapes} map={map} sel={u.part} bad={badPart(s, t)} />
          </CounterShape>
          <DimLines list={list} />
        </svg>
      )}
      <StageDims s={s} t={t} list={list} scale={scale} />
      <StageNotes s={s} t={t} />
    </div>
  );
}

/** Vzkaz v kresbě: prázdná šablona, nebo díl kreslený podle posledního platného vzorce. */
export function StageNotes({ s, t }: { s: Session; t: CustomTemplate }) {
  const bad = t.parts.find((p) => p.id === draftPart(t));
  if (bad)
    return (
      <div class="tpl-vnote" data-testid="tpl-note">
        <Icon name="tpl-warn" size={16} />
        {`${bad.name} se kreslí podle posledního platného vzorce.`}
      </div>
    );
  if (t.parts.length) return null;
  return (
    <div class="tpl-vempty" data-testid="tpl-empty" onPointerDown={(e) => e.stopPropagation()}>
      <span>Zatím žádný díl. Vyber tvar v paletě vlevo, nebo popiš kus slovy.</span>
      <ShapeMenu s={s} t={t} class="btn btn-sm" testid="tpl-add-first" />
    </div>
  );
}

/** Malý pohled v dlaždici: bez kót, klik ho prohodí s velkým. */
export function SmallView({ s, t, view }: Props) {
  const { ref, box } = usePicBox<HTMLSpanElement>();
  const e = templateEvaluation(s, t);
  const shapes = templateShapes(e.solids, view);
  const counter = editorCounter(s, t);
  const bounds = withCounter(viewBounds(t, e, view, shapes), counter, view);
  const map = box && stageMap(bounds, view, box.w, box.h, false, NO_ZOOM);
  return (
    <span class="tpl-small" ref={ref}>
      {box && map && (
        <svg viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
          <StageBase
            {...{ map, bounds, w: box.w, empty: !t.parts.length }}
            floor={view !== 'plan' && !counter}
          />
          <CounterShape counter={counter} view={view} map={map}>
            <StageShapes shapes={shapes} map={map} sel={templateUi(t.id).part} bad={badPart(s, t)} />
          </CounterShape>
        </svg>
      )}
    </span>
  );
}
