// Skladba stěn v IFC: materiály, sada vrstev typu (IfcMaterialLayerSet) a typ stěny (IfcWallType).
// Vrstvy jdou ve stejném pořadí jako v modelu: od referenční strany ke straně tloušťky.
// Typ nese Pset_WallCommon s vlastnostmi typu a PredefinedType podle funkce (plán stěn Z7).
import {
  bandAt,
  bandName,
  DEFAULT_CUT_HEIGHT,
  joinRankPercent,
  type Id,
  type LayerFunction,
  type Model,
  typeProperties,
  type WallType,
} from '@bim-light/core';
import type { IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { predefined, wallCommonPset } from './pset.ts';
import { bool, en, int, str, type Raw } from './step.ts';

/** Doporučené kategorie vrstev IFC4 podle funkce vrstvy. */
export const LAYER_CATEGORY: Record<LayerFunction, string> = {
  core: 'LoadBearing',
  insulation: 'Insulation',
  finish: 'Finish',
};

export interface TypeRefs {
  readonly layerSet: Raw;
  readonly wallType: Raw;
  /** Už zapsané materiály. */
  readonly mats: Map<Id, Raw>;
}

/** Vrstvy typu, které se exportují: pás v rovině řezu (jako půdorys). */
export const exportBand = (t: WallType) => bandAt(t, DEFAULT_CUT_HEIGHT);

export function material(c: IfcContext, m: Model, cache: Map<Id, Raw>, id: Id): Raw {
  const hit = cache.get(id);
  if (hit) return hit;
  const mat = m.materials[id];
  const ref = c.w.add('IfcMaterial', [str(mat?.name ?? 'Neznámý materiál'), null, str(mat?.category ?? '')]);
  cache.set(id, ref);
  return ref;
}

function writeType(c: IfcContext, m: Model, t: WallType, mats: Map<Id, Raw>): TypeRefs {
  if (t.bands.length > 1) return { ...writeWallType(c, t, constituents(c, m, t, mats)), mats };
  const band = exportBand(t);
  const layers = band.layers.map((l) => {
    const mat = material(c, m, mats, l.materialId);
    const priority = m.materials[l.materialId] ? joinRankPercent(m, l.materialId) : undefined;
    return c.w.add('IfcMaterialLayer', [
      mat,
      l.thickness,
      bool(false),
      str(m.materials[l.materialId]?.name ?? ''),
      null,
      str(LAYER_CATEGORY[l.function]),
      priority === undefined ? null : int(priority),
    ]);
  });
  const layerSet = c.w.add('IfcMaterialLayerSet', [layers, str(t.name), null]);
  return { ...writeWallType(c, t, layerSet), mats };
}

/**
 * Materiály typu s více výškovými pásy: sada vrstev umí jen stálou skladbu, proto IfcMaterialConstituentSet se
 * složkou pro každou vrstvu každého pásu („Sokl – 3. XPS“). `fractions` = podíly objemu (jen u stěny).
 */
export function constituents(
  c: IfcContext,
  m: Model,
  t: WallType,
  mats: Map<Id, Raw>,
  fractions?: readonly number[],
  /** Materiál věnce zdi: poslední složka sady. */
  ring?: Id,
): Raw {
  const rows = t.bands.flatMap((b, i) => b.layers.map((l, k) => ({ l, k, band: bandName(t, i) })));
  const items = rows.map(({ l, k, band }, i) =>
    c.w.add('IfcMaterialConstituent', [
      str(`${band} – ${k + 1}. ${m.materials[l.materialId]?.name ?? ''}`),
      str(`${l.thickness} mm`),
      material(c, m, mats, l.materialId),
      fractions?.[i] ?? null,
      str(LAYER_CATEGORY[l.function]),
    ]),
  );
  if (ring)
    items.push(
      c.w.add('IfcMaterialConstituent', [
        str('Věnec'),
        null,
        material(c, m, mats, ring),
        fractions?.[rows.length] ?? null,
        str(LAYER_CATEGORY.core),
      ]),
    );
  return c.w.add('IfcMaterialConstituentSet', [str(t.name), null, items]);
}

/** IfcWallType s vlastnostmi a materiálem (sada vrstev, nebo složky). */
function writeWallType(c: IfcContext, t: WallType, layerSet: Raw): Omit<TypeRefs, 'mats'> {
  const props = typeProperties(t);
  const kind = predefined(props);
  const wallType = c.w.add('IfcWallType', [
    str(modelGlobalId(t.id)),
    null,
    str(t.name),
    null,
    null,
    [wallCommonPset(c, t.id, t.name, props)],
    null,
    null,
    kind.userType === null ? null : str(kind.userType),
    en(kind.type),
  ]);
  c.w.add('IfcRelAssociatesMaterial', [
    str(derivedGlobalId(`${t.id}/material`)),
    null,
    null,
    null,
    [wallType],
    layerSet,
  ]);
  return { layerSet, wallType };
}

/** Zapíše typy stěn, které nějaká stěna používá. */
export function writeTypes(c: IfcContext, m: Model, usedTypeIds: Iterable<Id>): Map<Id, TypeRefs> {
  const mats = new Map<Id, Raw>();
  const out = new Map<Id, TypeRefs>();
  for (const id of usedTypeIds) {
    const t = m.wallTypes[id];
    if (t && !out.has(id)) out.set(id, writeType(c, m, t, mats));
  }
  return out;
}
