// Pomocné kóty editoru razítka (pokyn uživatele 2026-12-13; Revit: kóty v rodině rohového razítka). Kóta se
// váže k bodům čar, obdélníků a textů razítka nebo k jeho okrajům a ukazuje skutečný rozměr v mm papíru;
// změna čísla posune navázané body (block-dim-move.ts). Na výkrese ani v tisku se nekreslí – jen v editoru.
// Kreslí se stejnou funkcí jako kóty v řezu (section-dim/draw.ts), pera z grafiky listu (základy 11, 32).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { shapeVertices } from '../drafting/transform.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import { dimensionDefaults } from '../style/dimension-settings.ts';
import { sheetLook } from './look.ts';
import type { BlockDim, BlockDimRef, TitleBlock } from './types.ts';

/** Osa, kterou kóta měří: vodorovná x, svislá y. */
export const dimAxis = (d: Pick<BlockDim, 'orientation'>): 'x' | 'y' =>
  d.orientation === 'horizontal' ? 'x' : 'y';

/** Okraj razítka patří k ose (levý / pravý k vodorovné kótě, dolní / horní ke svislé). */
export const edgeFitsAxis = (side: string, axis: 'x' | 'y'): boolean =>
  axis === 'x' ? side === 'left' || side === 'right' : side === 'bottom' || side === 'top';

/** Bod 2D kresby razítka, na který odkaz míří; null = položka nebo úchyt už neexistuje. */
export function blockRefPoint(m: Model, b: TitleBlock, r: BlockDimRef): Vec2 | null {
  if (r.kind === 'edge') return null;
  const d = m.drafts[r.draftId];
  if (!d || d.owner.kind !== 'titleBlock' || d.owner.titleBlockId !== b.id) return null;
  return shapeVertices(d.shape)[r.vertex] ?? null;
}

/** Souřadnice odkazu na ose kóty (mm od levého dolního rohu razítka); null = odkaz neplatí. */
export function blockRefCoord(m: Model, b: TitleBlock, r: BlockDimRef, axis: 'x' | 'y'): number | null {
  if (r.kind === 'edge') {
    if (!edgeFitsAxis(r.side, axis)) return null;
    return r.side === 'right' ? b.width : r.side === 'top' ? b.height : 0;
  }
  return blockRefPoint(m, b, r)?.[axis] ?? null;
}

/** Konce kótovací čáry; null = některý odkaz neplatí. */
export function blockDimPoints(m: Model, b: TitleBlock, d: BlockDim): [Vec2, Vec2] | null {
  const axis = dimAxis(d);
  const a = blockRefCoord(m, b, d.a, axis);
  const c = blockRefCoord(m, b, d.b, axis);
  if (a === null || c === null) return null;
  return axis === 'x'
    ? [
        { x: a, y: d.offset },
        { x: c, y: d.offset },
      ]
    : [
        { x: d.offset, y: a },
        { x: d.offset, y: c },
      ];
}

/** Skutečný rozměr kóty (mm papíru); null = odkaz neplatí. */
export function blockDimValue(m: Model, b: TitleBlock, d: BlockDim): number | null {
  const pts = blockDimPoints(m, b, d);
  return pts ? Math.abs(pts[1][dimAxis(d)] - pts[0][dimAxis(d)]) : null;
}

/** Kóty razítka, jejichž odkazy platí (po smazání čáry ostatní zmizí – pruneBlockDims). */
export const validBlockDims = (m: Model, b: TitleBlock): BlockDim[] =>
  Object.values(b.dims ?? {}).filter((d) => blockDimPoints(m, b, d) !== null);

/** Model bez kót razítek, které míří na smazanou nebo změněnou kresbu. */
export function pruneBlockDims(m: Model): Model {
  let changed = false;
  const titleBlocks = Object.fromEntries(
    Object.entries(m.titleBlocks ?? {}).map(([id, b]) => {
      const keep = validBlockDims(m, b);
      if (keep.length === Object.keys(b.dims ?? {}).length) return [id, b];
      changed = true;
      return [id, { ...b, dims: Object.fromEntries(keep.map((d) => [d.id, d])) }];
    }),
  );
  return changed ? { ...m, titleBlocks } : m;
}

/** Kresba jedné kóty razítka (i náhled nové kóty v editoru); neplatný odkaz = nic. */
export function drawBlockDim(m: Model, b: TitleBlock, d: BlockDim): Primitive[] {
  const pts = blockDimPoints(m, b, d);
  if (!pts) return [];
  const look = sheetLook(m.display);
  const g = { ...m.display.baseGraphics, projectionPen: look.g.gridPen };
  return drawSectionDim(d, pts, dimensionDefaults(m.display.paperSizes), 1, g);
}

/** Kresba kót razítka v souřadnicích razítka (jen editor razítka). */
export function drawBlockDims(m: Model, blockId: string): Primitive[] {
  const b = m.titleBlocks?.[blockId];
  return b ? validBlockDims(m, b).flatMap((d) => drawBlockDim(m, b, d)) : [];
}

/** Kóty razítka pro jeho kopii: odkazy na kresbu přes mapu starých id na nová (titleBlock.duplicate). */
export function copyBlockDims(
  dims: TitleBlock['dims'],
  ids: ReadonlyMap<string, string>,
  newId: () => string,
): Record<string, BlockDim> {
  const ref = (r: BlockDimRef): BlockDimRef | null => {
    if (r.kind === 'edge') return r;
    const id = ids.get(r.draftId);
    return id ? { ...r, draftId: id } : null;
  };
  const out: Record<string, BlockDim> = {};
  for (const d of Object.values(dims ?? {})) {
    const [a, b] = [ref(d.a), ref(d.b)];
    if (!a || !b) continue;
    const id = newId();
    out[id] = { ...d, id, a, b };
  }
  return out;
}
