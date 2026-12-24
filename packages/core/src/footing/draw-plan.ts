// Kresba půdorysu základů: čáry spojených pasů, patek a patek schodiště, osy pasů a sloupky nad patkami přes
// funkci grafiky; bez výplně a šraf (návrh 3.10).
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { tessellate, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { footingFacts, footingSubject } from './facts.ts';
import { foundation, type FootingSolved } from './foundation.ts';
import { postFoot } from './pads.ts';
import { footingLines, type FootingLineRole } from './plan-lines.ts';
import { groundPads } from './stair-pads.ts';

const ITEM = { outline: 'footing.outline', top: 'footing.top', hidden: 'footing.hidden' } as const;
const ROLE: Record<FootingLineRole, string> = {
  outline: 'obrys základu',
  top: 'horní hrana základu',
  hidden: 'skrytá hrana základu',
};

/** Patky schodiště leží ve vrstvě Patky; samy jsou díly schodiště. */
const STAIR_PAD = { kind: 'footing', category: 'footing', shape: 'pad' } as const;

const line = (id: Id, role: string, points: readonly Vec2[], closed: boolean, stroke: Stroke) =>
  ({ kind: 'line', points, closed, stroke, source: { elementId: id, role } }) as const;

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

function drawOne(m: Model, view: View, s: FootingSolved): Primitive[] {
  const id = s.footing.id;
  if (!subjectState(m.display, view, footingSubject(m, s.footing)).visible) return [];
  const gx = resolveGraphics(m.display, view, footingFacts(m, s.footing));
  if (!gx.effect.visible) return [];
  const axis = s.pad ? null : gx.item('footing.axis')?.stroke;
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

export function drawFootings(m: Model, view: View, log?: SkipLog): Primitive[] {
  const own = foundation(m)
    .filter((s) => s.footing.storeyId === view.storeyId && s.footing.variant.kind === 'main')
    .map((s) => ({ s, id: s.footing.id }));
  return [...own.flatMap(each(log, 'footing', ({ s }) => drawOne(m, view, s))), ...drawStairPads(m, view)];
}
