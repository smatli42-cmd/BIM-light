// Okna a dveře v řezu a pohledu (katalog okna-dveře 18, 20; pokyn uživatele 2026-11-30): pohledové plochy
// rámu, křídel a skla a značky otevírání a kování podle podprvků kresby stylu (style/parts.ts).
import { LINE_USE } from '../line-type/uses.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { partVisible } from '../style/parts.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { detailOf } from '../view/effective.ts';
import { fillElevation } from '../window/section-proj.ts';
import type { ViewMark } from '../window/view-marks.ts';
import type { SectionFrame } from './frame.ts';
import { visibleParts, type Occluder } from './occlude.ts';
import type { Projected } from './projection.ts';
import type { Section } from './types.ts';

export interface ProjItem extends Projected {
  readonly g: ResolvedEffect;
  /** Značky okna (otevírání, kování) – čáry se zakrytím jako hrany. */
  readonly marks?: readonly ViewMark[];
}

/** Okna a dveře ve zobrazených stěnách jako pohledové plochy (rám, křídla, sklo). */
export function fillItems(
  m: Model,
  s: Section,
  walls: readonly { wall: { id: Id } }[],
  f: SectionFrame,
  log?: SkipLog,
): ProjItem[] {
  const ids = new Set(walls.map((w) => w.wall.id));
  const on = (key: string) => partVisible(m.display, s, key);
  const opt = {
    opening: on('window.viewOpening'),
    hardware: on('window.viewHardware'),
    sills: on('window.sills'),
    detail: detailOf(m.display, s),
  };
  return Object.values(m.openings).flatMap(
    each(log, 'opening', (o): ProjItem[] => {
      if (!o.fill || !ids.has(o.hostId)) return [];
      const g = resolveGraphics(m.display, s, openingFacts(o)).effect;
      const e = g.visible ? fillElevation(m, o, f, opt) : null;
      return e ? [{ elementId: o.id, depth: e.depth, shapes: e.shapes, marks: e.marks, g }] : [];
    }),
  );
}

/** Značky okna (otevírání plně / čárkovaně, kování) perem pohledu se zakrytím bližšími plochami. */
export function drawMarks(p: ProjItem, occ: readonly Occluder[], stroke: Stroke): Primitive[] {
  const out: Primitive[] = [];
  for (const k of p.marks ?? []) {
    const st: Stroke = k.dashed ? { ...stroke, lineType: LINE_USE.hidden } : stroke;
    const pts = k.closed ? [...k.points, k.points[0] as (typeof k.points)[number]] : k.points;
    for (let i = 0; i + 1 < pts.length; i++)
      for (const [a, b] of visibleParts(pts[i] as Vec2, pts[i + 1] as Vec2, p, occ))
        out.push({
          kind: 'line',
          points: [a, b],
          closed: false,
          stroke: st,
          source: { elementId: p.elementId, role: k.role },
        });
  }
  return out;
}
