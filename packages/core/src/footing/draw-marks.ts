// Zemnicí pásek v půdorysu základů i v řezu a sklopený řez v půdorysu základů (návrh 3.10, maketa V1): pásek čárkovaně
// v ose pasu s kroužky vývodů, sklopený řez se šrafou materiálů a tenkým obrysem na podkladu v barvě papíru. Vše přes funkci grafiky.
import type { PlanePolygon } from '../covering/polygon.ts';
import { rect } from '../covering/polygon.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { offsetPath, tessellate, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt } from '../opening/along.ts';
import { cropToRange } from '../section/cut.ts';
import { atFrame, lineIntervals, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { subjectState } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';
import { materialHatch, type DrawLookup } from '../wall/draw-hatch.ts';
import { soleAt } from './along.ts';
import { earthStripOf } from './earth.ts';
import { footingFacts, footingSubject } from './facts.ts';
import { foldedDrawings } from './folded.ts';
import { stripExtentOf, type FootingSolved } from './foundation.ts';

/** Poloměr kroužku vývodu (mm na papíře). */
const OUTLET = 1.1;
const SIDES = 24;

const circle = (c: Vec2, r: number): Vec2[] =>
  Array.from({ length: SIDES }, (_, i) => {
    const a = (2 * Math.PI * i) / SIDES;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  });

const line = (
  id: string,
  role: string,
  points: readonly Vec2[],
  closed: boolean,
  stroke: Stroke,
): Primitive => ({
  kind: 'line',
  points,
  closed,
  stroke,
  source: { elementId: id, role },
});

const mask = (id: string, polygon: readonly Vec2[], color: string = MASK_COLOR): Primitive => ({
  kind: 'fill',
  polygon,
  color,
  transparency: 0,
  source: { elementId: id, role: SYMBOL_MASK_ROLE },
});

/** Čára zemnicího pásku v pohledu; null = vypnutá položka, vrstva Zemnič nebo typ bez pásku. */
export function earthStroke(
  m: Model,
  view: GraphicView,
  s: FootingSolved,
  item: 'footing.earth' | 'footing.earthOutlet' | 'footing.earthCut' = 'footing.earth',
): Stroke | null {
  if (!s.type.earthStrip || s.pad) return null;
  const layer = { ...footingSubject(m, s.footing), shape: 'earth' };
  if (!subjectState(m.display, view, layer).visible) return null;
  const gx = resolveGraphics(m.display, view, { ...footingFacts(m, s.footing), layer });
  return (gx.effect.visible && gx.item(item)?.stroke) || null;
}

export function drawEarthStrip(
  m: Model,
  view: GraphicView & { readonly scale: number },
  s: FootingSolved,
): Primitive[] {
  const stroke = earthStroke(m, view, s);
  const earth = stroke && earthStripOf(m, s);
  if (!stroke || !earth) return [];
  const id = s.footing.id;
  const outlet = earthStroke(m, view, s, 'footing.earthOutlet');
  return [
    line(id, 'zemnicí pásek', tessellate(earth.path), false, stroke),
    ...(outlet ? earth.outlets : []).flatMap((p) => {
      const ring = circle(p, OUTLET * view.scale);
      return [mask(id, ring), ...(outlet ? [line(id, 'vývod zemnicího pásku', ring, true, outlet)] : [])];
    }),
  ];
}

export function drawFoldedSections(
  m: Model,
  s: FootingSolved,
  gx: ElementGraphics,
  look: DrawLookup,
): Primitive[] {
  const stroke = gx.item('footing.folded')?.stroke;
  if (!stroke) return [];
  const id = s.footing.id;
  return foldedDrawings(m, s).flatMap((d) => [
    ...d.parts.flatMap((p) => [
      mask(id, p.outline),
      ...materialHatch(p.materialId, p.outline, gx.effect, look, id),
      line(id, 'sklopený řez', p.outline, true, stroke),
      ...p.rows.map((r) => line(id, 'sklopený řez', r, false, stroke)),
    ]),
  ]);
}

/** Nejmenší kresba tloušťky pásku na papíře (mm), aby byl v detailu vidět. */
const MIN_CUT = 0.6;

/** Plochy pásku v řezu: na výšku nad základovou spárou úseku, kterým řez prochází. */
export function earthCutShapes(
  m: Model,
  view: Pick<Section, 'range' | 'scale'>,
  s: FootingSolved,
  f: SectionFrame,
): PlanePolygon[] {
  const earth = earthStripOf(m, s);
  if (!earth) return [];
  const half = Math.max(earth.strip.thickness, MIN_CUT * view.scale) / 2;
  const side = (o: number) => tessellate(offsetPath(earth.path, o));
  const ring = [...side(half), ...side(-half).reverse()];
  const start = stripExtentOf(m, s)?.start ?? 0;
  return lineIntervals(f, [ring]).flatMap(([u0, u1]) => {
    const at = lengthAt(s.base, atFrame(f, (u0 + u1) / 2, f.parts[0]?.d0 ?? 0)) - start;
    const z0 = soleAt(s, at) + earth.strip.cover;
    return cropToRange([{ outer: rect(u0, z0, u1, z0 + earth.strip.width), holes: [] }], view.range);
  });
}

/** Zemnicí pásek v řezu. */
export function drawEarthCut(m: Model, view: Section, s: FootingSolved, f: SectionFrame): Primitive[] {
  const stroke = view.kind === 'section' && earthStroke(m, view, s, 'footing.earthCut');
  if (!stroke) return [];
  // Role masky: plná ploška musí ležet nad šrafou betonu, ne pod ní (drawing/paint-order.ts).
  return earthCutShapes(m, view, s, f).flatMap((x) => [
    mask(s.footing.id, x.outer, stroke.color),
    line(s.footing.id, 'zemnicí pásek', x.outer, true, stroke),
  ]);
}
