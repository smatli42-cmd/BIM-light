// Kresba spádu ploché střechy v půdorysu (plocha-strecha P1, akceptační list 5; návrh 4 – výkres střechy):
// hřbety a úžlabí tenkou čárkovanou čarou, v každé rovinné ploše šipka spádu dolů s hodnotou „2 %“, vpusti
// kroužkem s křížkem a značkou typu, přepady chrličem (P3). Odvozená kresba desky (nic se neukládá, základ 4); pero, barvu a typ čáry dávají položky
// slab.drainageLines / slab.drainageArrows / slab.drains (funkce grafiky, základ 11). Velikosti na papíře
// z velikostí textu stylu (popis), v modelu × měřítko.
import type { Primitive, PrimitiveSource, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { creases, slopeArrows, type SlopeArrow } from './creases.ts';
import { drainLabel } from './check.ts';
import { drawEdgeStrip } from './draw-edge-strip.ts';
import { drawScuppers } from './draw-scupper.ts';
import { drainMarkRadius } from './mark.ts';
import { slabDrainSurface, slabDrains } from './slab.ts';

const fmt = (v: number) => `${(Math.round(v * 10) / 10).toString().replace('.', ',')} %`;

/** Šipka spádu: dřík, dvě čárky hrotu a text nad dříkem (čitelný zdola nebo zprava). */
/** `size` = výška písma v mm modelu, `textMm` na papíře. */
function arrow(
  a: SlopeArrow,
  size: number,
  textMm: number,
  stroke: Stroke,
  source: PrimitiveSource,
): Primitive[] {
  const half = 4 * size;
  const tail = { x: a.at.x - a.dir.x * half, y: a.at.y - a.dir.y * half };
  const tip = { x: a.at.x + a.dir.x * half, y: a.at.y + a.dir.y * half };
  const n = { x: -a.dir.y, y: a.dir.x };
  const barb = (s: number) => ({
    x: tip.x - a.dir.x * size + n.x * s * size * 0.5,
    y: tip.y - a.dir.y * size + n.y * s * size * 0.5,
  });
  let angle = Math.atan2(a.dir.y, a.dir.x);
  if (angle > Math.PI / 2 + 1e-9) angle -= Math.PI;
  if (angle <= -Math.PI / 2 + 1e-9) angle += Math.PI;
  const up = { x: -Math.sin(angle), y: Math.cos(angle) };
  return [
    { kind: 'line', points: [tail, tip], closed: false, stroke, source },
    { kind: 'line', points: [barb(1), tip, barb(-1)], closed: false, stroke, source },
    {
      kind: 'text',
      at: { x: a.at.x + up.x * size * 0.9, y: a.at.y + up.y * size * 0.9 },
      text: fmt(a.slope),
      heightMm: textMm,
      angle,
      color: stroke.color,
      source,
    },
  ];
}

/** Kroužek s křížkem (vpusť), poloměr v mm modelu. */
function drainMark(p: Vec2, r: number, stroke: Stroke, source: PrimitiveSource): Primitive[] {
  const ring = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 24) * 2 * Math.PI;
    return { x: p.x + r * Math.cos(t), y: p.y + r * Math.sin(t) };
  });
  const d = r * Math.SQRT1_2;
  return [
    { kind: 'line', points: ring, closed: true, stroke, source },
    {
      kind: 'line',
      points: [
        { x: p.x - d, y: p.y - d },
        { x: p.x + d, y: p.y + d },
      ],
      closed: false,
      stroke,
      source,
    },
    {
      kind: 'line',
      points: [
        { x: p.x - d, y: p.y + d },
        { x: p.x + d, y: p.y - d },
      ],
      closed: false,
      stroke,
      source,
    },
  ];
}

/** Spád desky v půdorysu; `scale` = měřítko pohledu, `textMm` = výška popisu na papíře. */
export function drawDrainage(
  model: Model,
  s: Slab,
  g: ElementGraphics,
  scale: number,
  textMm: number,
): Primitive[] {
  const out: Primitive[] = drawEdgeStrip(model, s, g);
  const drains = g.item('slab.drains');
  if (drains) {
    slabDrains(model, s.id).forEach((d, i) => {
      const r = drainMarkRadius(model, d, scale, textMm);
      const source = { elementId: d.id, role: 'vpusť' };
      out.push(...drainMark(d.point, r, drains.stroke, source));
      // Značka typu vpusti (P3) vpravo nahoře u kroužku; vpusť bez typu značku nemá.
      if (d.typeId && model.drainTypes[d.typeId])
        out.push({
          kind: 'text',
          at: { x: d.point.x + r * 1.2, y: d.point.y + r * 1.2 },
          text: drainLabel(model, d, i),
          heightMm: textMm,
          angle: 0,
          color: drains.stroke.color,
          source,
        });
    });
    out.push(...drawScuppers(model, s, drains.stroke, textMm * scale));
  }
  const surface = slabDrainSurface(model, s);
  if (!surface) return out;
  const lines = g.item('slab.drainageLines');
  if (lines)
    for (const c of creases(surface, s.outline))
      out.push({
        kind: 'line',
        points: [c.a, c.b],
        closed: false,
        stroke: lines.stroke,
        source: { elementId: s.id, role: c.kind === 'ridge' ? 'hřbet spádu' : 'úžlabí' },
      });
  const arrows = g.item('slab.drainageArrows');
  if (arrows) {
    const size = textMm * scale;
    const source = { elementId: s.id, role: 'šipka spádu' };
    for (const a of slopeArrows(surface)) out.push(...arrow(a, size, textMm, arrows.stroke, source));
  }
  return out;
}
