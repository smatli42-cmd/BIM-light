// Stínění oken v pohledu (návrh venkovních žaluzií, Kresba): spuštěná žaluzie, lišty a přiznaný kastlík jako plochy
// před oknem. Zakrývají okno za sebou a zakryje je, co je blíž; čáry jsou z položek kresby okna (základ 11).
import { planePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { openingReveal } from '../reveal/build.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { getWall } from '../wall/queries.ts';
import type { FillPrefix } from '../window/fill-items.ts';
import { planPoint } from '../window/place.ts';
import { planeInView } from '../window/section-proj.ts';
import { shadingFaces } from '../window/shading/elevation.ts';
import { shadingSetting } from '../window/shading/setting.ts';
import { allInside, clipMarks, clipShapes } from '../window/view-clip.ts';
import type { ViewMark } from '../window/view-marks.ts';
import type { ProjItem } from './draw-fills.ts';
import { toFrame, type SectionFrame } from './frame.ts';

const KEYS = { box: 'shadingBox', blind: 'shadingBlind', rail: 'shadingRails' } as const;

/** Plochy stínění okna viděného zvenku; bez stínění, zevnitř nebo z boku nic. */
export function shadingViewItems(
  m: Model,
  o: Opening,
  f: SectionFrame,
  g: ElementGraphics,
  prefix: FillPrefix,
): ProjItem[] {
  if (!shadingSetting(m, o)) return [];
  const r = openingReveal(m, o, getWall(m, o.hostId));
  const b = r?.shading;
  if (!b || !(b.cuts || b.mount === 'exposed')) return [];
  const { place: p } = r;
  const depth = (v: number) => toFrame(f, planPoint(p, p.width / 2, v)).d;
  if (depth(b.axis) >= depth(p.frameDepth + p.type.frame.depth)) return [];
  return shadingFaces(b).flatMap((x): ProjItem[] => {
    const edge = `${prefix}.${KEYS[x.role]}` as const;
    if (!g.item(edge)) return [];
    const view = planeInView(p, f, x.role === 'box' ? b.depth[0] : b.axis, 0);
    if (!view) return [];
    const { depth: d, front, boxes, map } = view;
    const shape = planePolygon(x.ring.map(map));
    const marks = x.lines.map((l): ViewMark => ({
      role: 'lamela žaluzie',
      points: l.map(map),
      closed: false,
      dashed: false,
    }));
    const whole = allInside(
      shape.flatMap((s) => s.outer),
      boxes,
    );
    const shapes = whole ? shape : clipShapes(shape, boxes);
    if (!shapes.length) return [];
    const own = { elementId: o.id, depth: d, ...(front && { front }), shapes };
    // `sheet`: vůči svému oknu (stejné id) se zakrývá jako jiný prvek.
    return [{ ...own, marks: clipMarks(marks, boxes), g, prefix, edge, sheet: true }];
  });
}
