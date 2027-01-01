// Kresba půdorysu základů: čáry spojených pasů, patek a patek schodiště, osy pasů a sloupky nad patkami přes
// funkci grafiky; bez výplně a šraf (návrh 3.10).
import { each, group, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { tessellate, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { cutGraphics, resolveGraphics } from '../style/graphics.ts';
import type { ItemKey } from '../style/items/catalog.ts';
import type { LayerSubject } from '../style/layer-tree.ts';
import { levelTextSize } from '../level-dim/symbol.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import type { DrawLookup } from '../wall/draw-hatch.ts';
import { footingFacts, footingSubject } from './facts.ts';
import { foundation, type FootingSolved } from './foundation.ts';
import { postFoot } from './pads.ts';
import { footingNotes, type PlanNote } from './plan-notes.ts';
import { openingLines } from './plan-steps.ts';
import { drawEarthStrip, drawFoldedSections, earthStroke } from './draw-marks.ts';
import { footingLines, type FootingLineRole } from './plan-lines.ts';
import { groundPads } from './stair-pads.ts';

const ITEM = {
  outline: 'footing.outline',
  top: 'footing.top',
  hidden: 'footing.hidden',
  step: 'footing.step',
} as const;
const ROLE: Record<FootingLineRole, string> = {
  outline: 'obrys základu',
  top: 'horní hrana základu',
  hidden: 'skrytá hrana základu',
  step: 'odskok základové spáry',
};

/** Patky schodiště leží ve vrstvě Patky; samy jsou díly schodiště. */
const STAIR_PAD = { kind: 'footing', category: 'footing', shape: 'pad' } as const;

const line = (id: Id, role: string, points: readonly Vec2[], closed: boolean, stroke: Stroke) =>
  ({ kind: 'line', points, closed, stroke, source: { elementId: id, role } }) as const;

/** Prostupy leží ve vrstvě Prostupy, ostatní grafiku mají podle svého pasu. */
const openingSubject = (m: Model, s: FootingSolved) => ({
  ...footingSubject(m, s.footing),
  shape: 'opening',
});

function graphicsOf(m: Model, view: View, s: FootingSolved, layer: LayerSubject) {
  if (!subjectState(m.display, view, layer).visible) return null;
  const gx = resolveGraphics(m.display, view, { ...footingFacts(m, s.footing), layer });
  return gx.effect.visible ? gx : null;
}

function drawOpenings(m: Model, view: View, s: FootingSolved): Primitive[] {
  const gx = s.openings.length ? graphicsOf(m, view, s, openingSubject(m, s)) : null;
  if (!gx) return [];
  const id = s.footing.id;
  const lines = (role: string, item: ItemKey, list: readonly (readonly Vec2[])[]) => {
    const stroke = gx.item(item)?.stroke;
    return stroke ? list.map((p) => line(id, role, p, false, stroke)) : [];
  };
  return openingLines(s).flatMap((o) => [
    ...lines('prostup základem', 'footing.opening', o.sides),
    ...lines('úhlopříčky prostupu', 'footing.openingCross', o.cross),
  ]);
}

/** Výška spáry v rámečku a popisek prostupu. */
function drawNote(m: Model, view: View, s: FootingSolved, n: PlanNote, heightMm: number): Primitive[] {
  const level = n.kind === 'level';
  const gx = graphicsOf(m, view, s, level ? footingSubject(m, s.footing) : openingSubject(m, s));
  const stroke = gx?.item(level ? 'footing.level' : 'footing.openingLabel')?.stroke;
  if (!stroke) return [];
  const role = level ? 'výška základové spáry' : 'popisek prostupu';
  const source = { elementId: n.footingId, role };
  return [
    line(n.footingId, role, n.line, n.closed, stroke),
    ...(n.leader ? [line(n.footingId, role, n.leader, false, stroke)] : []),
    ...n.texts.map((t) => ({ kind: 'text', ...t, heightMm, angle: 0, color: stroke.color, source }) as const),
  ];
}

/** Poznámky, které půdorys základů ukazuje (výběr a posun myší); vypnutá položka nebo skrytý základ = žádná. */
export function shownFootingNotes(m: Model, view: View): PlanNote[] {
  if (view.kind !== 'foundation') return [];
  const heightMm = levelTextSize(m.display.paperSizes);
  const list = foundation(m).filter(
    (s) => s.footing.storeyId === view.storeyId && s.footing.variant.kind === 'main',
  );
  const byId = new Map(list.map((s) => [s.footing.id, s]));
  return footingNotes(list, heightMm * view.scale).filter((n) => {
    const s = byId.get(n.footingId);
    return !!s && drawNote(m, view, s, n, heightMm).length > 0;
  });
}

function drawNotes(m: Model, view: View, list: readonly FootingSolved[]): Primitive[] {
  const heightMm = levelTextSize(m.display.paperSizes);
  const byId = new Map(list.map((s) => [s.footing.id, s]));
  return footingNotes(list, heightMm * view.scale).flatMap((n) => {
    const s = byId.get(n.footingId);
    return s ? drawNote(m, view, s, n, heightMm) : [];
  });
}

/** Boky sloupku protažené na trojnásobek průřezu (značka „#“ nad patkou). */
export function postMarks(outline: readonly Vec2[]): [Vec2, Vec2][] {
  return outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length] as Vec2;
    const d = { x: b.x - a.x, y: b.y - a.y };
    return [
      { x: a.x - d.x, y: a.y - d.y },
      { x: b.x + d.x, y: b.y + d.y },
    ];
  });
}

function drawOne(m: Model, view: View, s: FootingSolved, look: DrawLookup): Primitive[] {
  const id = s.footing.id;
  if (!subjectState(m.display, view, footingSubject(m, s.footing)).visible) return [];
  const gx = resolveGraphics(m.display, view, footingFacts(m, s.footing));
  if (!gx.effect.visible) return [];
  // Zemnicí pásek vede v ose pasu, osa by se s ním kryla.
  const axis = s.pad || earthStroke(m, view, s) ? null : gx.item('footing.axis')?.stroke;
  const post = s.post && gx.item('footing.post')?.stroke;
  return [
    ...footingLines(m)
      .filter((l) => l.footingId === id)
      .flatMap((l): Primitive[] => {
        const stroke = gx.item(ITEM[l.role])?.stroke;
        return stroke ? [line(id, ROLE[l.role], l.points, l.closed, stroke)] : [];
      }),
    ...(axis ? [line(id, 'osa základu', tessellate(s.axis), false, axis)] : []),
    ...(post && s.post
      ? postMarks(postFoot(m, s.post).outline).map((p) => line(id, 'sloupek nad patkou', p, false, post))
      : []),
    ...drawOpenings(m, view, s),
    ...drawFoldedSections(m, s, cutGraphics(gx), look),
  ];
}

/** Patky schodiště jsou díly schodiště: obrys stejnou čarou jako základy, výběr a mazání se schodištěm. */
function drawStairPads(m: Model, view: View): Primitive[] {
  if (!subjectState(m.display, view, STAIR_PAD).visible) return [];
  return groundPads(m)
    .filter((p) => p.storeyId === view.storeyId && viewShows(m, view, p.stairId))
    .flatMap((p): Primitive[] => {
      const stair = m.stairs[p.stairId];
      if (!stair) return [];
      const gx = resolveGraphics(m.display, view, {
        id: p.stairId,
        category: 'footing',
        discipline: stair.discipline,
        status: p.status,
        variant: 'main',
        typeId: stair.typeId,
        materialIds: [],
        layer: STAIR_PAD,
      });
      const stroke = gx.effect.visible ? gx.item('footing.outline')?.stroke : null;
      return stroke ? [line(p.stairId, 'patka schodiště', p.outline, true, stroke)] : [];
    });
}

export function drawFootings(m: Model, view: View, look: DrawLookup, log?: SkipLog): Primitive[] {
  const own = foundation(m)
    .filter((s) => s.footing.storeyId === view.storeyId && s.footing.variant.kind === 'main')
    .map((s) => ({ s, id: s.footing.id }));
  return [
    // Pásek pod sklopeným řezem sousedního pasu.
    ...own.flatMap(each(log, 'footing', ({ s }) => drawEarthStrip(m, view, s))),
    ...own.flatMap(each(log, 'footing', ({ s }) => drawOne(m, view, s, look))),
    ...drawStairPads(m, view),
    ...group(log, 'footing', () =>
      drawNotes(
        m,
        view,
        own.map((x) => x.s),
      ),
    ),
  ];
}
