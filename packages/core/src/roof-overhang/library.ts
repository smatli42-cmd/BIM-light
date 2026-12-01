// Výchozí přesah typů střech z knihovny (pokyn uživatele 2026-12-01, návrh P2): hranice v líci zdi, podbití
// okapu i štítu z prken 20 mm rovnoběžně s krokvemi (materiál Dřevo z projektu). Nový projekt i migrace
// 64 → 65; typ, který přesah už má, zůstane.
import type { Id } from '../ids/index.ts';
import type { Material } from '../material/types.ts';
import { ROOF_LIBRARY_ID } from '../roof/library.ts';
import type { RoofOverhang, RoofType } from '../roof/types.ts';

type Obj = Record<string, unknown>;

export function defaultOverhang(materialId: Id): RoofOverhang {
  const soffit = { materialId, thickness: 20, placement: 'parallel' as const };
  return { offset: 0, eave: soffit, gable: soffit };
}

/** Doplní výchozí přesah a podbití typům střech z knihovny. */
export function withRoofOverhang<T extends Obj>(data: T): T {
  const types = (data['roofTypes'] ?? {}) as Record<Id, RoofType>;
  const mats = Object.values((data['materials'] ?? {}) as Record<Id, Material>);
  const wood = mats.find((m) => m.name === 'Dřevo')?.id;
  if (!wood) return data;
  let changed = false;
  const out = Object.fromEntries(
    Object.entries(types).map(([id, t]) => {
      if (t.overhang || t.source?.libraryId !== ROOF_LIBRARY_ID) return [id, t];
      changed = true;
      return [id, { ...t, overhang: defaultOverhang(wood) }];
    }),
  );
  return changed ? { ...data, roofTypes: out } : data;
}

/** 64 → 65: přesah střechy jen z části skladby a podbití (výchozí pro typy z knihovny). */
export const projectV64toV65 = (data: Obj): Obj => withRoofOverhang(data);
