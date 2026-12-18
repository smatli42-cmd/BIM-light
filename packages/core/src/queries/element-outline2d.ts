// Dotaz element.outline2d (navrh-pdf-podklad 6.2, PM4): obrysy dílů prvků v pohledu ze stejné geometrie jako
// 3D a kresba – pro porovnání s výkresem PDF (pdf_compare) a pro kontrolu tvaru bez obrázku.
import { S, type JsonSchema } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { elementOutlines, OUTLINE_VIEWS, type OutlineView, type PartOutline } from '../outline2d/index.ts';
import { defineQuery } from './types.ts';

const pts = (r: readonly { x: number; y: number }[]) => r.map((p) => [p.x, p.y]);

function partOut(p: PartOutline) {
  return {
    partId: p.partId,
    name: p.name,
    ...(p.hidden ? { hidden: true } : {}),
    area: p.area,
    box: p.box,
    points: pts(p.points),
    ...(p.holes.length ? { holes: p.holes.map(pts) } : {}),
    near: p.near,
  };
}

export const elementOutline2d = defineQuery<{ elementIds: string[]; view?: OutlineView }, unknown>({
  name: 'element.outline2d',
  label: 'Obrysy dílů v pohledu',
  description:
    'Obrysy dílů prvků (skříň / atyp / stůl, předmět, pracovní deska) v pohledu view: plan (x, y), front ' +
    '(x, z od čela), back, left, right; mm v soustavě prvního prvku (x po čele doprava, y dozadu, z od spodku). ' +
    'Každý díl zvlášť (partId = id dílce, name), points = vnější obrys, holes, box, area mm², near = hloubka ' +
    'od pozorovatele; hidden = díl celý zakrytý bližším (bok pod deskou v půdorysu). Pro porovnání s PDF: pdf_compare.',
  group: 'Nábytek',
  params: S.object(
    {
      elementIds: { type: 'array', items: S.id, description: 'prvky (první určuje soustavu)' } as JsonSchema,
      view: S.enumOf(OUTLINE_VIEWS, 'pohled: plan / front / back / left / right (výchozí plan)'),
    },
    ['elementIds'],
  ),
  examples: [{ elementIds: ['<id skříně>'], view: 'front' }],
  run(m: Model, p) {
    const r = elementOutlines(m, p.elementIds, p.view ?? 'plan');
    return { view: r.view, elements: r.elements.map((e) => ({ ...e, parts: e.parts.map(partOut) })) };
  },
});
