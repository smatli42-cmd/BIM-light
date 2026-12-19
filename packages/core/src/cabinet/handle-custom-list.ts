// Vlastní madla v nabídce úchytek (STAV-p2b KOV, Rozhodl Code 6): šablony projektu s uložením „front“,
// šablona úchytky pole čel a pohled na madlo zepředu (obdélníky těles v osách x = šířka, y = délka).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { rectRing } from '../item/solids.ts';
import { convexHull } from './sheet-hull.ts';
import { templateFor, type TemplateHolder } from '../item/template-for.ts';
import { fullParams } from '../item/templates/spec.ts';
import type { CabinetHandleSpec, HandleModel } from './handle-type.ts';
import { isCustomHandle } from './handle-type.ts';

/** Vlastní šablony projektu, které jdou dát na čelo (uložení „front“), v pořadí podle jména. */
export function frontHandleTemplates(m: TemplateHolder): { id: Id; name: string }[] {
  return Object.values(m.itemTemplates ?? {})
    .filter((t) => templateFor(m, { custom: t.id }).front)
    .map((t) => ({ id: t.id, name: t.name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
}

/** Id vlastní šablony madla pole čel, nebo null (vestavěná úchytka, bez úchytky). */
export function customHandleTemplateId(m: HandleModel, spec: CabinetHandleSpec | undefined): Id | null {
  const t = spec?.typeId ? m.itemTypes[spec.typeId] : undefined;
  return t && isCustomHandle(m, t) && 'custom' in t.source ? t.source.custom : null;
}

/** Madlo šablony zepředu ve výchozích mírách (svisle, mm, x doprava, y nahoru): obálka a obrysy těles. */
export function handleFrontView(
  m: TemplateHolder,
  templateId: Id,
): { w: number; h: number; outlines: Vec2[][] } {
  const tpl = templateFor(m, { custom: templateId });
  const shape = tpl.build(fullParams(tpl));
  const outlines = shape.boxes.flatMap((b) =>
    (b.pieces ?? [{ a: rectRing(b).map((q) => ({ ...q, z: 0 })), b: [] }]).map((pc) =>
      convexHull([...pc.a, ...pc.b].map((q) => ({ x: q.x, y: q.y }))),
    ),
  );
  return { w: shape.width, h: shape.depth, outlines };
}
