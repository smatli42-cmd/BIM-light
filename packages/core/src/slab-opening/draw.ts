// Kresba otvoru v desce v půdorysu (D3; rozhodnutí prvky stavby 15, české zvyklosti): obrys otvoru
// a úhlopříčky (křížem, u nekonvexního obrysu jen uvnitř – cross.ts); otvor jen v deskách nad rovinou řezu dvojčerchovaně. Pero, barva a typ čáry z funkce
// grafiky kategorie „opening“ (základ 11); stejné ve všech podrobnostech (základ 5).
import { aboveStroke } from '../line-type/uses.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { slabCutRelation } from '../slab/draw.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { slabOpeningCross } from './cross.ts';
import type { SlabOpening } from './types.ts';

export function slabOpeningFacts(o: SlabOpening): ElementFacts {
  const facts = {
    id: o.id,
    category: o.category,
    discipline: o.discipline,
    status: o.status,
    variant: variantKey(o.variant),
    typeId: '',
    materialIds: [],
  };
  return o.graphicOverride ? { ...facts, graphicOverride: o.graphicOverride } : facts;
}

/** Je otvor jen v deskách nad rovinou řezu? (pak se kreslí čárkovaně) */
export function slabOpeningAbove(model: Model, o: SlabOpening, cutPlane: number): boolean {
  const hosts = o.hostIds.map((id) => model.elements[id]).filter((e) => e?.category === 'slab');
  return hosts.length > 0 && hosts.every((s) => slabCutRelation(model, s, cutPlane) === 'above');
}

export function drawSlabOpening(
  model: Model,
  o: SlabOpening,
  cutPlane: number,
  g: ResolvedEffect,
): Primitive[] {
  if (!g.visible) return [];
  const above = slabOpeningAbove(model, o, cutPlane);
  const stroke: Stroke = above
    ? aboveStroke({ color: g.lineColor })
    : { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
  const source = { elementId: o.id, role: above ? 'otvor v desce nad řezem' : 'otvor v desce' };
  return [
    { kind: 'line', points: o.outline, closed: true, stroke, source },
    // Otvor pro schodiště se kreslí jen obrysem (ČSN 01 3420: úhlopříčky má prostup, ne schodišťový otvor).
    ...(o.generator?.key?.startsWith('stair-hole:') ? [] : slabOpeningCross(o.outline)).map(
      ([a, b]): Primitive => ({
        kind: 'line',
        points: [a, b],
        closed: false,
        stroke,
        source,
      }),
    ),
  ];
}
