// Osa odpadu zařizovacího předmětu v řezu a pohledu (návrh Značky 2D kap. 13, Z3): čerchovaná vodorovná čára
// ve výšce parametru `drain` nad podlahou předmětu, přes šířku průmětu předmětu s přesahem. Kreslí se
// z parametru předmětu, ne ze značky (značka je jen půdorysná); položka grafiky item.axis.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { itemFrame, itemOutline, itemShape, itemTypeOf } from './frame.ts';
import { typeFunction } from './functions.ts';
import { itemSectionCut, itemSectionProjection, sectionItems } from './section.ts';

/** Přesah osy za obrys předmětu na každou stranu (mm). */
export const DRAIN_AXIS_OVERHANG = 100;

export function drawDrainAxes(m: Model, s: Section, f: SectionFrame): Primitive[] {
  return sectionItems(m, s).flatMap(({ it, g }) => {
    const drain = it.params.drain;
    if (typeof drain !== 'number' || typeFunction(itemTypeOf(m, it)) !== 'fixture') return [];
    const stroke = g.item('item.axis')?.stroke;
    if (!stroke) return [];
    if (!itemSectionCut(m, it, f, s).length && !itemSectionProjection(m, it, f, s).length) return [];
    const us = itemOutline(m, it).map((p) => toFrame(f, p).u);
    const z = itemFrame(m, it, itemShape(m, it)?.width ?? 0).z0 + drain;
    const points = [
      { x: Math.min(...us) - DRAIN_AXIS_OVERHANG, y: z },
      { x: Math.max(...us) + DRAIN_AXIS_OVERHANG, y: z },
    ];
    return [
      { kind: 'line', points, closed: false, stroke, source: { elementId: it.id, role: 'osa odpadu' } },
    ];
  });
}
