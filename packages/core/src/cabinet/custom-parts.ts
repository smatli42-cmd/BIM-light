// Všechny vlastní díly skříně nebo stolu z 3D šablon (STAV-tvary-3d D): podnože a podpěry polic. Úchytky čel mají
// polohu v handles.ts. Odsud je bere kresba, 3D, výpis, kolize i export.
import type { Model } from '../model/types.ts';
import { tableBases } from './custom-base.ts';
import { placedPartSolids, type PlacedPart } from './custom-part.ts';
import { supportParts } from './custom-support.ts';
import { fittingBox, fittingBoxes, FITTING_PREFIX, itemBox, type CabinetFitting } from './fittings.ts';
import { cabinetFrame, type LocalBox } from './frame.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

export function cabinetCustomParts(m: Model, c: Cabinet): PlacedPart[] {
  if (!c.table?.baseTypeId && !c.fittings?.some((x) => x.typeId)) return [];
  const f = cabinetFrame(m, c);
  return [...tableBases(m, c, f), ...(c.fittings ?? []).flatMap((x) => supportParts(m, c, f, x))];
}

/** Obálka vybraného kování `fit:<id>` i s vlastním tvarem konzole (výběr v editoru). */
export function pickedFittingBox(m: Model, c: Cabinet, pickId: string): LocalBox | null {
  const x = c.fittings?.find((k) => FITTING_PREFIX + k.id === pickId);
  if (!x?.typeId) return fittingBox(c, pickId);
  const parts = supportParts(m, c, cabinetFrame(m, c), x);
  return parts.length ? itemBox(parts.map((p) => p.box)) : null;
}

/** Kvádry položek kování v soustavě skříně; u vlastní podpěry obálky usazených dílů. */
export const fittingItemBoxes = (m: Model, c: Cabinet, x: CabinetFitting): LocalBox[][] =>
  x.typeId ? supportParts(m, c, cabinetFrame(m, c), x).map((p) => [p.box]) : fittingBoxes(c, x);

/** Tělesa vlastních dílů; role bez materiálu má kov podnože nábytku. */
export const customPartSolids = (m: Model, c: Cabinet): CabinetSolid[] =>
  cabinetCustomParts(m, c).flatMap((p) => placedPartSolids(p, c.roles.base?.materialId ?? null));

export interface CustomPartRow {
  readonly name: string;
  readonly kind: 'bracket' | 'base';
  readonly length: number;
  readonly count: number;
  readonly material: string;
  readonly typeId: string;
}

/** Řádky kování vlastních dílů po typech: název, počet, materiály rolí. */
export function customPartRows(m: Model | undefined, c: Cabinet): CustomPartRow[] {
  const rows = new Map<string, CustomPartRow>();
  for (const p of m ? cabinetCustomParts(m, c) : []) {
    const have = rows.get(p.type.id);
    const ids = p.shape.boxes.map((b) => p.type.materials[b.role] ?? c.roles.base?.materialId ?? null);
    const names = ids.map((id) => (id && m?.materials[id]?.name) || '').filter(Boolean);
    rows.set(p.type.id, {
      name: p.type.name,
      kind: p.mount === 'tableBase' ? 'base' : 'bracket',
      length: 0,
      count: (have?.count ?? 0) + 1,
      material: [...new Set(names)].join(', '),
      typeId: p.type.id,
    });
  }
  return [...rows.values()];
}
