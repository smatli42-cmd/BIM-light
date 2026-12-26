// Vlastní madla v nabídce úchytek (STAV-p2b KOV, Rozhodl Code 6): šablony projektu s uložením „front“,
// šablona úchytky pole čel a pohled na madlo zepředu (obrysy těles v osách x = šířka, y = délka).
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import { templateFor, type TemplateHolder } from '../item/template-for.ts';
import { fullParams } from '../item/templates/spec.ts';
import { shapeFrontOutlines } from './handle-custom.ts';
import type { CabinetHandleSpec, HandleModel } from './handle-type.ts';
import { partTemplateId, partTemplates } from './custom-part.ts';

/** Vlastní šablony projektu, které jdou dát na čelo (uložení „front“), v pořadí podle jména. */
export const frontHandleTemplates = (m: TemplateHolder) => partTemplates(m, 'front');

/** Id vlastní šablony madla pole čel, nebo null (vestavěná úchytka, bez úchytky). */
export const customHandleTemplateId = (m: HandleModel, spec: CabinetHandleSpec | undefined): Id | null =>
  partTemplateId(m, spec?.typeId, 'front');

/** Madlo šablony zepředu ve výchozích mírách (svisle, mm, x doprava, y nahoru): obálka a obrysy těles. */
export function handleFrontView(
  m: TemplateHolder,
  templateId: Id,
): { w: number; h: number; outlines: PlanePolygon[] } {
  const tpl = templateFor(m, { custom: templateId });
  const shape = tpl.build(fullParams(tpl));
  return { w: shape.width, h: shape.depth, outlines: shapeFrontOutlines(shape) };
}
