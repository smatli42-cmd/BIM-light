// Deska v IFC (D1): nosná deska i strop podkroví = IfcSlab (FLOOR, základová BASESLAB) + IfcSlabType, skladba podlahy = IfcCovering (FLOORING)
// + IfcCoveringType. Tělo = obrys vytažený nahoru o tloušťku skladby od spodního líce; skladba typu je
// IfcMaterialLayerSet (vrstvy od spodu), instance IfcMaterialLayerSetUsage ve směru AXIS3 (nahoru).
import {
  slabLevels,
  slabPartsOverFootings,
  slopedSlabMeshes,
  type Id,
  type Model,
  type Slab,
  type SlabFunction,
  type SlabType,
  type Status,
} from '@bim-light/core';
import { placement, point2, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { LAYER_CATEGORY, material } from './materials.ts';
import { bool, en, str, typed, type Raw } from './step.ts';
import { profileOf, slabPolygons } from './slab-joint.ts';
import { joinedSlabBody } from './slab-roof.ts';
import { meshFaceSet } from './brep.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };

/** Zapsaná deska: entita, její umístění (spodní líc) a největší tloušťka – pro otvory v desce (D3). */
export interface SlabEntity {
  readonly entity: Raw;
  readonly placement: Raw;
  readonly thickness: number;
}

interface SlabTypeRefs {
  readonly layerSet: Raw;
  readonly type: Raw;
}

const isFloor = (t: { slabFunction: SlabFunction }) => t.slabFunction === 'floor';

/** Druh desky podle funkce: základová deska = BASESLAB (IfcSlabTypeEnum), podlaha je krytina. */
const PREDEFINED: Readonly<Partial<Record<SlabFunction, string>>> = {
  floor: 'FLOORING',
  roof: 'ROOF',
  base: 'BASESLAB',
};
const predefined = (fn: SlabFunction) => en(PREDEFINED[fn] ?? 'FLOOR');

const relMaterial = (c: IfcContext, key: string, objects: Raw[], mat: Raw) =>
  c.w.add('IfcRelAssociatesMaterial', [
    str(derivedGlobalId(`${key}/material`)),
    null,
    null,
    null,
    objects,
    mat,
  ]);

/** Typ desky; třída podle funkce desek, které ho používají (deska typu „podlaha“ jako strop = IfcSlabType). */
function writeSlabType(
  c: IfcContext,
  m: Model,
  t: SlabType,
  fn: SlabFunction,
  mats: Map<Id, Raw>,
): SlabTypeRefs {
  const kind = { slabFunction: fn };
  const key = fn === t.slabFunction ? t.id : `${t.id}/${fn}`;
  const comp = m.compositions[t.compositionId];
  const layers = (comp?.layers ?? []).map((l) =>
    c.w.add('IfcMaterialLayer', [
      material(c, m, mats, l.materialId),
      l.thickness,
      bool(false),
      str(m.materials[l.materialId]?.name ?? ''),
      null,
      str(LAYER_CATEGORY[l.function]),
      null,
    ]),
  );
  const layerSet = c.w.add('IfcMaterialLayerSet', [layers, str(t.name), null]);
  const cls = isFloor(kind) ? 'IfcCoveringType' : 'IfcSlabType';
  const type = c.w.add(cls, [
    str(key === t.id ? modelGlobalId(t.id) : derivedGlobalId(key)),
    null,
    str(t.name),
    null,
    null,
    null,
    null,
    str(t.mark),
    null,
    predefined(fn),
  ]);
  relMaterial(c, key, [type], layerSet);
  return { layerSet, type };
}

/** Pset_SlabCommon / Pset_CoveringCommon instance: Reference, Status, u desky LoadBearing. */
function writePset(c: IfcContext, m: Model, s: Slab, entity: Raw, reference: string) {
  const props: Raw[] = [
    c.w.add('IfcPropertySingleValue', [str('Reference'), null, typed('IFCIDENTIFIER', str(reference)), null]),
    c.w.add('IfcPropertyEnumeratedValue', [
      str('Status'),
      null,
      [typed('IFCLABEL', str(STATUS[s.status]))],
      null,
    ]),
  ];
  if (!isFloor(s)) {
    const lb = m.slabTypes[s.typeId]?.loadBearing ?? false;
    props.push(
      c.w.add('IfcPropertySingleValue', [str('LoadBearing'), null, typed('IFCBOOLEAN', bool(lb)), null]),
    );
  }
  const name = isFloor(s) ? 'Pset_CoveringCommon' : 'Pset_SlabCommon';
  const pset = c.w.add('IfcPropertySet', [
    str(derivedGlobalId(`${s.id}/pset`)),
    null,
    str(name),
    null,
    props,
  ]);
  c.w.add('IfcRelDefinesByProperties', [
    str(derivedGlobalId(`${s.id}/pset-rel`)),
    null,
    null,
    null,
    [entity],
    pset,
  ]);
}

function body(c: IfcContext, m: Model, s: Slab): Raw {
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  // Bez vrstev stěn přes čelo stropu; ostrovy podlahy (sloup v místnosti) = vnitřní křivky profilu.
  // Deska končí u líce základu: tam se rozdělí po výškách (stejný výpočet jako 3D a výkaz).
  const { bottom } = slabLevels(m, s);
  const at = (dz: number) =>
    dz < 0.01
      ? c.origin
      : c.w.add('IfcAxis2Placement3D', [c.w.add('IfcCartesianPoint', [[0, 0, dz]]), null, null]);
  const solids = slabPartsOverFootings(m, s, slabPolygons(m, s)).flatMap(({ z0, z1, polygons }) =>
    polygons.map((p) =>
      c.w.add('IfcExtrudedAreaSolid', [
        profileOf(c, p, (q) => point2(c.w, q.x, q.y)),
        at(z0 - bottom),
        up,
        z1 - z0,
      ]),
    ),
  );
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('SweptSolid'), solids]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Plochá střecha se spádem: vrstvy se skloněným lícem (stejná tělesa jako 3D); null = deska spád nemá. */
function slopedBody(c: IfcContext, m: Model, s: Slab, z0: number): { shape: Raw; height: number } | null {
  const layers = slopedSlabMeshes(m, s);
  if (!layers?.length) return null;
  // Vyrovnávací vrstva se u hřbetu ztratí až na nulu – prázdná tělesa se nezapisují.
  const items = layers.filter((l) => l.mesh.length).map((l) => meshFaceSet(c, l.mesh, z0));
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Tessellation'), items]);
  const height =
    layers.reduce((h, l) => l.mesh.reduce((a, v, i) => (i % 3 === 2 ? Math.max(a, v) : a), h), z0) - z0;
  return { shape: c.w.add('IfcProductDefinitionShape', [null, null, [rep]]), height };
}

function writeSlab(
  c: IfcContext,
  m: Model,
  s: Slab,
  storey: { placement: Raw; elevation: number },
  t: SlabTypeRefs,
): SlabEntity {
  const lv = slabLevels(m, s);
  const name = m.slabTypes[s.typeId]?.name ?? 'Deska';
  const place = placement(c, storey.placement, { x: 0, y: 0, z: lv.bottom - storey.elevation });
  const sloped = slopedBody(c, m, s, lv.bottom);
  const entity = c.w.add(isFloor(s) ? 'IfcCovering' : 'IfcSlab', [
    str(modelGlobalId(s.id)),
    null,
    str(name),
    null,
    str(name),
    place,
    joinedSlabBody(c, m, s, lv.bottom) ?? sloped?.shape ?? body(c, m, s),
    null,
    predefined(s.slabFunction),
  ]);
  const usage = c.w.add('IfcMaterialLayerSetUsage', [t.layerSet, en('AXIS3'), en('POSITIVE'), 0, null]);
  relMaterial(c, s.id, [entity], usage);
  writePset(c, m, s, entity, name);
  // Otvor musí projít i nejvyšším místem spádu.
  return { entity, placement: place, thickness: Math.max(lv.thickness, sloped?.height ?? 0) };
}

/** Zapíše desky; vrací entity po podlažích a po typech (pro vztahy). */
export function writeSlabs(
  c: IfcContext,
  m: Model,
  slabs: readonly Slab[],
  storeys: ReadonlyMap<Id, { placement: Raw; elevation: number }>,
): {
  byStorey: Map<Id, Raw[]>;
  byType: Map<string, { type: Raw; els: Raw[] }>;
  byId: Map<Id, SlabEntity>;
} {
  const mats = new Map<Id, Raw>();
  const types = new Map<Id, SlabTypeRefs>();
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const byId = new Map<Id, SlabEntity>();
  for (const s of slabs)
    c.report.attempt('slab', s.id, () => {
      const st = storeys.get(s.storeyId);
      const tt = m.slabTypes[s.typeId];
      if (!st) return `podlaží ${s.storeyId} neexistuje`;
      if (!tt) return `typ desky ${s.typeId} neexistuje`;
      const key = `${tt.id}/${s.slabFunction}`;
      if (!types.has(key)) types.set(key, writeSlabType(c, m, tt, s.slabFunction, mats));
      const refs = types.get(key) as SlabTypeRefs;
      const written = writeSlab(c, m, s, st, refs);
      const e = written.entity;
      byId.set(s.id, written);
      byStorey.set(s.storeyId, [...(byStorey.get(s.storeyId) ?? []), e]);
      byType.set(key, { type: refs.type, els: [...(byType.get(key)?.els ?? []), e] });
    });
  return { byStorey, byType, byId };
}
