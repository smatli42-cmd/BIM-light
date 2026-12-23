// Kresba popisek oken, dveří a stěn v řezu a pohledu: stejná kresba typu jako v půdorysu, pero a barva z funkce
// grafiky prvku (okno, dveře), u stěny z grafiky Popisek (základy 11, 32).
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { wallLabelPrims } from '../tag/draw.ts';
import { openingLabelPrims } from '../window/plan-tags.ts';
import type { SectionLabel } from './types.ts';

function wallPrims(m: Model, s: Section, l: SectionLabel): Primitive[] {
  const { pen, name } = l.type;
  const g = resolveGraphics(m.display, s, {
    ...annotationFacts(l.elementId, 'label', { kind: 'tag' }),
    ...(pen !== null && { ownDefault: { projectionPen: pen }, ownDefaultSource: `typ popisky ${name}` }),
  }).effect;
  return g.visible ? wallLabelPrims(l.elementId, l, s.scale, g) : [];
}

/**
 * V půdorysu stojí popiska okna mimo kresbu a výplň nepotřebuje, v řezu a pohledu leží přímo na okně: tvar s obrysem
 * tu má vždy podklad v barvě papíru, jinak by text přeškrtl rám a značka otevírání.
 */
const onPaper = (l: SectionLabel): SectionLabel =>
  l.type.shape.fill === null && l.layout.outline
    ? { ...l, type: { ...l.type, shape: { ...l.type.shape, fill: 'paper' } } }
    : l;

export function drawSectionLabel(m: Model, s: Section, l: SectionLabel): Primitive[] {
  if (l.spot === 'wall') return wallPrims(m, s, l);
  const o = m.openings[l.elementId];
  if (!o) return [];
  const g = resolveGraphics(m.display, s, openingFacts(m, o)).effect;
  const thin = { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
  return openingLabelPrims({ id: o.id, thin }, onPaper(l), l.spot, s.scale);
}
