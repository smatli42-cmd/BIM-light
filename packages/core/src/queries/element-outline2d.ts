// Dotaz element.outline2d (navrh-pdf-podklad 6.2, PM4): obrysy dílů prvků v pohledu ze stejné geometrie jako
// 3D a kresba – pro porovnání s výkresem PDF (pdf_compare) a pro kontrolu tvaru bez obrázku.
import { S, type JsonSchema } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import {
  elementOutlines,
  OUTLINE_AXES,
  OUTLINE_VIEWS,
  type OutlineAxes,
  type OutlineView,
  type PartOutline,
} from '../outline2d/index.ts';
import type { VisiblePiece } from '../outline2d/visible.ts';
import { defineQuery } from './types.ts';

const pts = (r: readonly { x: number; y: number }[]) => r.map((p) => [p.x, p.y]);
const piece = (v: VisiblePiece) => ({
  points: pts(v.points),
  ...(v.holes.length ? { holes: v.holes.map(pts) } : {}),
  area: v.area,
});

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
    ...(p.visible && {
      visible: {
        ...piece(p.visible),
        ...(p.visible.pieces && { pieces: p.visible.pieces.map(piece) }),
      },
    }),
  };
}

type Params = { elementIds: string[]; view?: OutlineView; axes?: OutlineAxes };

export const elementOutline2d = defineQuery<Params, unknown>({
  name: 'element.outline2d',
  label: 'Obrysy dílů v pohledu',
  description:
    'Obrysy dílů prvků (skříň / atyp / stůl, předmět, pracovní deska) v pohledu view: plan (x, y), front ' +
    '(x, z od čela), back, left, right; mm v soustavě axes: world = osy podlaží (výchozí v půdorysu), element = ' +
    'soustava prvního prvku (x po čele doprava, y dozadu; výchozí v pohledech); z od spodku prvního prvku. ' +
    'Každý díl zvlášť (partId = id dílce, name), points = vnější obrys, holes, box, area mm², near = hloubka ' +
    'od pozorovatele; hidden = díl celý zakrytý bližším (bok pod deskou v půdorysu); visible = viditelná část dílu zakrytého ' +
    'jen zčásti (points, holes, area – tak ho kreslí výkres; pdf_compare porovnává ji; rozpadne-li se na víc kusů, ' +
    'pieces = všechny). Jména dílů podle dílců, ohýbaných desek, lamel, profilů a dílů šablony. Pro PDF: pdf_compare.',
  group: 'Nábytek',
  params: S.object(
    {
      elementIds: { type: 'array', items: S.id, description: 'prvky (první určuje soustavu)' } as JsonSchema,
      view: S.enumOf(OUTLINE_VIEWS, 'pohled: plan / front / back / left / right (výchozí plan)'),
      axes: S.enumOf(OUTLINE_AXES, 'soustava: world (výchozí v půdorysu) / element (výchozí v pohledech)'),
    },
    ['elementIds'],
  ),
  examples: [{ elementIds: ['<id skříně>'], view: 'front' }],
  run(m: Model, p) {
    const r = elementOutlines(m, p.elementIds, p.view ?? 'plan', p.axes);
    return {
      view: r.view,
      axes: r.axes,
      elements: r.elements.map((e) => ({ ...e, parts: e.parts.map(partOut) })),
    };
  },
});
