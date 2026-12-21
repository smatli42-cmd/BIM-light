// Dotazy bloků Editoru 2D (ED2): seznam bloků (název, účel, jednotky, počet položek kresby, obrys) a jeden
// blok s kresbou (druh, tloušťka v mm, barva, role) a kótami s hodnotou – AI vidí totéž, co okno Editoru 2D.
import type { Block2D } from '../block/types.ts';
import { profileOfBlock } from '../profile/block.ts';
import { S } from '../commands/schema.ts';
import { shapeVertices } from '../drafting/transform.ts';
import type { DraftItem } from '../drafting/types.ts';
import type { Model } from '../model/types.ts';
import { blockDimValue, validBlockDims } from '../sheet/block-dims.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import { fail } from '../commands/types.ts';
import { defineQuery } from './types.ts';
import { symbolUses } from '../commands/symbol/shared.ts';

/** Obálka kresby bloku (mm bloku); null = prázdný blok. */
export function blockBounds(m: Model, b: Block2D): { x0: number; y0: number; x1: number; y1: number } | null {
  const pts = paperDrafts(m, 'block', b.id).flatMap((d) => shapeVertices(d.shape));
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Tloušťka čáry v mm podle tabulky per (první měřítko; řada ISO je stejná ve všech); null = Podle stylu. */
export function penWidth(m: Model, pen: number | null): number | null {
  if (pen === null) return null;
  return m.display.penTable.pens.find((p) => p.pen === pen)?.widths[0] ?? null;
}

const item = (m: Model, d: DraftItem) => ({
  id: d.id,
  kind: d.shape.kind,
  vertices: shapeVertices(d.shape),
  pen: d.pen,
  widthMm: penWidth(m, d.pen),
  color: d.color,
  lineType: d.lineType,
  annotationLayerId: d.annotationLayerId,
  ...(d.role && { role: d.role }),
});

export const blockList = defineQuery<Record<string, never>, unknown>({
  name: 'block.list',
  label: 'Bloky 2D',
  description:
    'Vrátí bloky Editoru 2D (symboly, kresby profilů): id, název, účel, jednotky, bod vložení, počet položek ' +
    'kresby, obálku kresby (mm bloku) a u profilu profileId (profile.list), u značky typu předmětu itemSymbol {typeId, detail} (itemType.editSymbol). Zápis: block.create / fromSelection / update / duplicate / delete, draft.create › blockId.',
  group: 'Editor 2D',
  params: S.object({}, []),
  run: (m) => ({
    blocks: Object.values(m.blocks ?? {}).map((b) => ({
      id: b.id,
      name: b.name,
      purpose: b.purpose,
      units: b.units,
      base: b.base,
      ...(b.purpose === 'symbol' && {
        category: b.category,
        direction: b.direction,
        uses: symbolUses(m, b.id),
      }),
      items: paperDrafts(m, 'block', b.id).length,
      bounds: blockBounds(m, b),
      ...(b.purpose === 'profile' && { profileId: profileOfBlock(m, b.id)?.id }),
      ...(b.itemSymbol && { itemSymbol: b.itemSymbol }),
    })),
  }),
});

export const blockGet = defineQuery<{ blockId: string }, unknown>({
  name: 'block.get',
  label: 'Blok 2D',
  description:
    'Vrátí jeden blok Editoru 2D: vlastnosti, kresbu (id, druh, vrcholy, pen + widthMm = tloušťka v mm, null ' +
    '= Dle hladiny, color, lineType, annotationLayerId = hladina, role) a kóty (id, orientace, odkazy a / b, value = rozměr v mm).',
  group: 'Editor 2D',
  params: S.object({ blockId: S.id }, ['blockId']),
  run(m, p) {
    const b = m.blocks?.[p.blockId] ?? fail('not-found', `Blok 2D ${p.blockId} neexistuje`);
    const dims = validBlockDims(m, b).map((d) => ({ ...d, value: blockDimValue(m, b, d) }));
    return {
      block: { ...b, dims: undefined },
      items: paperDrafts(m, 'block', b.id).map((d) => item(m, d)),
      dims,
    };
  },
});
