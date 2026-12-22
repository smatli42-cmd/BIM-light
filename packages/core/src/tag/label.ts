// Značka stěny (docs/navrh-editor-popisek.md 3.1 a P4): kde u stěny sedí a jak vyjde podle typu popisky. Celá popiska
// stojí vedle zvoleného líce, nebo na ose; jde se stěnou, posunout ji jde jen podél ní, proto nemá odkazovou čáru.
// Jedno místo pro kresbu, zásah myší, dotazy pro AI i náhled v Editoru typů.
import { add, mul, norm, offsetPath, pointAt, sub, type Vec2 } from '../geometry/index.ts';
import { composeLines, type LabelLine } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import { layoutLabel, type LabelLayout } from '../label/layout.ts';
import { labelReach } from '../label/reach.ts';
import { labelTypeFor } from '../label/registry.ts';
import type { LabelType } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { findWall } from '../wall/queries.ts';
import type { WallTag } from './types.ts';

export interface WallLabel {
  readonly type: LabelType;
  /** Odkud typ je: vlastní značky, nebo výchozí projektu. */
  readonly from: 'own' | 'default';
  readonly lines: readonly LabelLine[];
  /** Střed popisky na výkrese. */
  readonly at: Vec2;
  readonly layout: LabelLayout;
}

/** Bod líce u značky a směr od stěny. */
function facePoint(m: Model, t: WallTag, side: 'ref' | 'opp'): { on: Vec2; out: Vec2 } | null {
  const w = findWall(m, t.wallId);
  if (!w) return null;
  const g = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
  const away = Math.sign(g.section.faces[side] - g.section.faces.axis) || 1;
  const on = pointAt(g.faces[side], t.position);
  return { on, out: norm(sub(pointAt(offsetPath(g.faces[side], away), t.position), on)) };
}

/** Popiska značky v měřítku výkresu; `trial` = typ na zkoušku. null = stěna v projektu není. */
export function wallLabel(m: Model, t: WallTag, scale: number, trial?: LabelType): WallLabel | null {
  const w = findWall(m, t.wallId);
  const values = w && labelValues(m, 'wall', w.id);
  if (!w || !values) return null;
  const { type, from } = trial
    ? { type: trial, from: 'own' as const }
    : labelTypeFor(m.display, 'wall', t.typeId);
  const lines = composeLines(type, values);
  const put = (at: Vec2) => layoutLabel({ type, lines, at, piece: null, leader: false }, scale);
  if (t.side === 'on') {
    const at = pointAt(wallGeometry(m, w, Number.NEGATIVE_INFINITY).faces.axis, t.position);
    return { type, from, lines, at, layout: put(at) };
  }
  const face = facePoint(m, t, t.side);
  if (!face) return null;
  const gap = m.display.paperSizes.extensionGap * scale;
  const away = gap + labelReach(put(face.on), face.on, mul(face.out, -1));
  const at = add(face.on, mul(face.out, away));
  return { type, from, lines, at, layout: put(at) };
}
