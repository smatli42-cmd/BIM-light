// Skryté čáry konkrétního výkresu: kde jsou uložené, z jaké kresby se vybírá a co se s nimi po změně modelu stalo.
import type { Drawing } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { shared } from '../section/hidden-once.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { fullDrawing } from './apply.ts';
import { CRUMB, drawingEdges, mergeSpans, pathSegs, SAME, spansLength, type Edge } from './edges.ts';
import { lineStops, pathLength, pickLine, type LinePick, type PickOptions } from './pick.ts';
import type { HiddenLine, HiddenLinePart } from './types.ts';

/** Dosah od bodu k čáře, když ho volající neurčí (mm na papíře). */
const REACH = 2;

/** Půdorys nebo řez, ve kterém jde čáry skrývat (situace má jiné souřadnice). */
export function lineViewOf(m: Model, viewId: Id) {
  const v = m.views[viewId];
  if (v) return v.kind === 'site' ? null : ({ kind: 'view', record: v } as const);
  const s = m.sections[viewId];
  return s ? ({ kind: 'section', record: s } as const) : null;
}

export const hiddenLinesOf = (m: Model, viewId: Id): readonly HiddenLine[] =>
  lineViewOf(m, viewId)?.record.hiddenLines ?? [];

const planMemo = modelMemo((viewId: Id) => viewId, drawView, 4);

/** Kresba výkresu; okno podlaží na listy nejde, proto má půdorys vlastní mezipaměť. */
function drawingOf(m: Model, viewId: Id): Drawing | null {
  const v = lineViewOf(m, viewId);
  if (!v) return null;
  return v.kind === 'view' ? planMemo(m, viewId) : drawSection(m, viewId);
}

/** Čára, kterou by klik do výkresu skryl; vybírá se jen z viditelných. `drawn` = hotová kresba okna. */
export function lineAt(
  m: Model,
  viewId: Id,
  at: Vec2,
  o: Partial<PickOptions> = {},
  drawn?: Drawing,
): LinePick | null {
  const d = drawn ?? drawingOf(m, viewId);
  return d && pickLine(drawingEdges(m, d), at, { ...o, tolerance: o.tolerance ?? REACH * d.scale });
}

/** Body čáry v místě `at`, ke kterým se přichytí výběr úseku (konce a průsečíky). */
export function lineStopsAt(m: Model, at: Vec2, o: PickOptions, drawn: Drawing): Vec2[] {
  return lineStops(drawingEdges(m, drawn), at, o);
}

/**
 * Stav skryté čáry: `hidden` = skrytá; `shown` = po změně modelu se v tom místě čára zase kreslí, nebo ji prvek kreslí
 * jinde; `absent` = prvek ji teď ve výkresu nekreslí (skrytý prvek, vypnutá vrstva, hrubší podrobnost).
 */
export type HiddenLineState = 'hidden' | 'shown' | 'absent';

export interface HiddenLineInfo {
  readonly line: HiddenLine;
  readonly state: HiddenLineState;
  readonly length: number;
}

/** Délka záznamu, na které leží některá z hran; souvislé kusy do `crumb` se nepočítají. */
const covered = (line: HiddenLine, edges: readonly Edge[], own: boolean, crumb = 0): number =>
  Math.max(
    ...line.parts.map((p) =>
      pathSegs(p.points).reduce((n, seg) => {
        const on = edges.filter((e) => !own || e.elementId === p.elementId);
        const spans = mergeSpans(on.flatMap((e) => [shared(seg, e.seg)].filter((s) => s !== null)));
        return n + spansLength(spans.filter(([from, to]) => to - from > crumb));
      }, 0),
    ),
  );

/** Všechny hrany výkresu, i skryté. */
export function fullEdgesOf(m: Model, viewId: Id): readonly Edge[] {
  const d = drawingOf(m, viewId);
  return d ? drawingEdges(m, fullDrawing(d)) : [];
}

/** Kreslí prvek dílu v jeho místě čáru? */
export const drawsPart = (p: HiddenLinePart, edges: readonly Edge[]): boolean =>
  covered({ id: '', parts: [p] }, edges, true) > CRUMB;

function stateOf(line: HiddenLine, all: readonly Edge[], visible: readonly Edge[]): HiddenLineState {
  // Jednotlivé zbytky kolem 1 mm (čelo okapu na konci čáry) nejsou znovu nakreslená čára, ani když jich je víc.
  if (covered(line, visible, false, CRUMB + SAME) > CRUMB) return 'shown';
  if (covered(line, all, true) > 0) return 'hidden';
  const elsewhere = line.parts.some((p) => all.some((e) => e.elementId === p.elementId && e.role === p.role));
  return elsewhere ? 'shown' : 'absent';
}

const known = new WeakMap<Drawing, readonly HiddenLineInfo[]>();

/** Skryté čáry výkresu se stavem v dnešní kresbě. */
export function hiddenLineInfos(m: Model, viewId: Id, drawn?: Drawing): readonly HiddenLineInfo[] {
  const lines = hiddenLinesOf(m, viewId);
  if (!lines.length) return [];
  const d = drawn ?? drawingOf(m, viewId);
  if (!d) return [];
  const hit = known.get(d);
  if (hit) return hit;
  const [all, visible] = [drawingEdges(m, fullDrawing(d)), drawingEdges(m, d)];
  const infos = lines.map((line) => ({
    line,
    state: stateOf(line, all, visible),
    length: Math.max(...line.parts.map((p) => pathLength(p.points))),
  }));
  known.set(d, infos);
  return infos;
}
