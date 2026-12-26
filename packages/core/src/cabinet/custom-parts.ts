// Všechny vlastní díly skříně nebo stolu z 3D šablon (STAV-tvary-3d D): podnože, podpěry polic a čalounění. Úchytky čel mají
// polohu v handles.ts. Odsud je bere kresba, 3D, výpis, kolize i export.
import type { Model } from '../model/types.ts';
import { tableBases } from './custom-base.ts';
import { feetParts, feetProblem, tableLegParts } from './custom-feet.ts';
import { partTypeIds } from './materials.ts';
import { placedPartSolids, type PlacedPart } from './custom-part.ts';
import { supportParts, supportProblem } from './custom-support.ts';
import { fittingBox, fittingBoxes, FITTING_PREFIX, itemBox, type CabinetFitting } from './fittings.ts';
import { cabinetFrame, type CabinetFrame, type LocalBox } from './frame.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';
import { upholsteryRows, type UpholsteryRow } from './upholstery-rows.ts';
import { upholsteryParts, upholsteryProblem } from './upholstery.ts';

const isFeet = (x: CabinetFitting) => x.kind === 'foot' || x.kind === 'base';

/** Usazené kusy jednoho kování s vlastním tvarem: pole čalounění nebo podpěry. */
export const fittingParts = (m: Model, c: Cabinet, f: CabinetFrame, x: CabinetFitting): PlacedPart[] =>
  x.kind === 'upholstery'
    ? upholsteryParts(m, c, f, x)
    : isFeet(x)
      ? feetParts(m, c, f, x)
      : supportParts(m, c, f, x);

/** Proč kování s vlastním tvarem na dílec nejde; null = v pořádku. */
export const fittingProblem = (m: Model, c: Cabinet, x: CabinetFitting): string | null =>
  x.kind === 'upholstery'
    ? upholsteryProblem(m, c, x)
    : isFeet(x)
      ? feetProblem(m, c, x)
      : supportProblem(m, c, x);

export function cabinetCustomParts(m: Model, c: Cabinet): PlacedPart[] {
  if (!partTypeIds(c).length) return [];
  const f = cabinetFrame(m, c);
  return [
    ...tableBases(m, c, f),
    ...tableLegParts(m, c, f),
    ...(c.fittings ?? []).flatMap((x) => fittingParts(m, c, f, x)),
  ];
}

/** Obálka vybraného kování `fit:<id>` i s vlastním tvarem konzole (výběr v editoru). */
export function pickedFittingBox(m: Model, c: Cabinet, pickId: string): LocalBox | null {
  const x = c.fittings?.find((k) => FITTING_PREFIX + k.id === pickId);
  if (!x?.typeId) return fittingBox(c, pickId);
  const parts = fittingParts(m, c, cabinetFrame(m, c), x);
  return parts.length ? itemBox(parts.map((p) => p.box)) : null;
}

/** Kvádry položek kování v soustavě skříně; u vlastní podpěry obálky usazených dílů. */
export const fittingItemBoxes = (m: Model, c: Cabinet, x: CabinetFitting): LocalBox[][] =>
  x.typeId ? fittingParts(m, c, cabinetFrame(m, c), x).map((p) => [p.box]) : fittingBoxes(c, x);

/** Tělesa vlastních dílů; role bez materiálu má kov podnože nábytku. */
export const customPartSolids = (m: Model, c: Cabinet): CabinetSolid[] =>
  cabinetCustomParts(m, c).flatMap((p) => placedPartSolids(p, c.roles.base?.materialId ?? null));

interface PlainPartRow {
  readonly name: string;
  readonly kind: 'bracket' | 'base' | 'leg';
  readonly length: number;
  readonly count: number;
  readonly material: string;
  readonly typeId: string;
}

export type CustomPartRow = PlainPartRow | UpholsteryRow;

/** Řádky kování vlastních dílů podle klíče: po typech název, počet, materiály rolí; čalounění po polích. */
export function customPartRows(m: Model | undefined, c: Cabinet): Map<string, CustomPartRow> {
  const all = m ? cabinetCustomParts(m, c) : [];
  const rows = new Map<string, CustomPartRow>(m && upholsteryRows(m, all));
  for (const p of all) {
    if (p.mount === 'upholstery') continue;
    const key = p.materialId ? `${p.type.id}|${p.materialId}` : p.type.id;
    const have = rows.get(key);
    const ids = p.shape.boxes.map(
      (b) => p.materialId ?? p.type.materials[b.role] ?? c.roles.base?.materialId ?? null,
    );
    const names = ids.map((id) => (id && m?.materials[id]?.name) || '').filter(Boolean);
    rows.set(key, {
      name: p.type.name,
      kind: p.mount === 'tableBase' ? 'base' : p.mount === 'leg' ? 'leg' : 'bracket',
      length: 0,
      count: (have?.count ?? 0) + 1,
      material: [...new Set(names)].join(', '),
      typeId: p.type.id,
    });
  }
  return rows;
}
