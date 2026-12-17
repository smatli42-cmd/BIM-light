// Střecha v IFC (rozhodnutí 11, střechy S3): IfcRoof bez vlastního tvaru složená (IfcRelAggregates)
// z IfcSlab ROOF po rovinách. Tělo roviny = IfcFacetedBrep od spodního líce skladby po horní (stejná tělesa
// jako 3D a řez, roof/solids.ts). Skladba typu = IfcMaterialLayerSet (vrstvy odspodu) u IfcRoofType,
// u každé roviny IfcMaterialLayerSetUsage kolmo k rovině (AXIS3) s odsazením referenční roviny.
import {
  roofLayerOffsets,
  roofLayers,
  roofGeometry,
  roofSolids,
  trimOverhang,
  type Id,
  type Model,
  type Roof,
  type RoofType,
  type Status,
} from '@bim-light/core';
import { facetedBrep, type BrepPoint } from './brep.ts';
import { clippedPlaneBody } from './slab-roof.ts';
import { writeEdgeProfiles } from './edge-profiles.ts';
import { writeSoffits } from './soffit.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { LAYER_CATEGORY, material } from './materials.ts';
import { bool, en, str, typed, type Raw } from './step.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };

interface RoofTypeRefs {
  readonly layerSet: Raw;
  readonly type: Raw;
}

const relMaterial = (c: IfcContext, key: string, objects: Raw[], mat: Raw) =>
  c.w.add('IfcRelAssociatesMaterial', [
    str(derivedGlobalId(`${key}/material`)),
    null,
    null,
    null,
    objects,
    mat,
  ]);

function writeRoofType(c: IfcContext, m: Model, t: RoofType, mats: Map<Id, Raw>): RoofTypeRefs {
  const layers = (m.compositions[t.compositionId]?.layers ?? []).map((l) =>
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
  const type = c.w.add('IfcRoofType', [
    str(modelGlobalId(t.id)),
    null,
    str(t.name),
    null,
    null,
    null,
    null,
    str(t.mark),
    null,
    en('NOTDEFINED'),
  ]);
  relMaterial(c, t.id, [type], layerSet);
  return { layerSet, type };
}

/** Pset_RoofCommon: Reference (značka typu) a Status (stav rekonstrukce). */
function writePset(c: IfcContext, r: Roof, entity: Raw, reference: string) {
  const props = [
    c.w.add('IfcPropertySingleValue', [str('Reference'), null, typed('IFCIDENTIFIER', str(reference)), null]),
    c.w.add('IfcPropertyEnumeratedValue', [
      str('Status'),
      null,
      [typed('IFCLABEL', str(STATUS[r.status]))],
      null,
    ]),
  ];
  const pset = c.w.add('IfcPropertySet', [
    str(derivedGlobalId(`${r.id}/pset`)),
    null,
    str('Pset_RoofCommon'),
    null,
    props,
  ]);
  c.w.add('IfcRelDefinesByProperties', [
    str(derivedGlobalId(`${r.id}/pset-rel`)),
    null,
    null,
    null,
    [entity],
    pset,
  ]);
}

function planeShape(c: IfcContext, bottom: BrepPoint[], top: BrepPoint[]): Raw {
  const brep = facetedBrep(c, { bottom, top });
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), [brep]]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Roviny střechy jako IfcSlab ROOF (tělo od spodního po horní líc skladby). */
function writePlanes(c: IfcContext, m: Model, r: Roof, place: Raw, dz: number, t: RoofTypeRefs): Raw[] {
  // Přesah jen z části skladby (roof-overhang/): vrstvy „končí u stěny“ oříznuté v líci zdi.
  const solids = trimOverhang(m, r, roofGeometry(m, r), roofSolids(m, r));
  const last = Math.max(0, ...solids.map((s) => s.layer));
  const offset = roofLayerOffsets(roofLayers(m, r))[0] ?? 0;
  const name = m.roofTypes[r.typeId]?.name ?? 'Střecha';
  const slabs = solids
    .filter((s) => s.layer === 0)
    .map((s) => {
      const top = solids.find((q) => q.plane === s.plane && q.layer === last)?.top ?? s.top;
      const local = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y, z: p.z - dz });
      // Rovina zúžená napojeným stropem (slab-roof.ts): tělesa po vrstvách.
      const shape =
        clippedPlaneBody(c, m, r, s.plane, solids, dz) ?? planeShape(c, s.bottom.map(local), top.map(local));
      return c.w.add('IfcSlab', [
        str(derivedGlobalId(`${r.id}/plane/${s.plane}`)),
        null,
        str(`${name} – rovina ${s.plane + 1}`),
        null,
        str(name),
        placement(c, place, { x: 0, y: 0, z: 0 }),
        shape,
        null,
        en('ROOF'),
      ]);
    });
  if (slabs.length) {
    const usage = c.w.add('IfcMaterialLayerSetUsage', [
      t.layerSet,
      en('AXIS3'),
      en('POSITIVE'),
      offset,
      null,
    ]);
    relMaterial(c, `${r.id}/planes`, slabs, usage);
  }
  return slabs;
}

export interface RoofGroups {
  byStorey: Map<Id, Raw[]>;
  byType: Map<string, { type: Raw; els: Raw[] }>;
  byId: Map<Id, Raw>;
}

/** Zapíše střechy; vrací entity po podlažích a po typech (pro vztahy). */
export function writeRoofs(
  c: IfcContext,
  m: Model,
  roofs: readonly Roof[],
  storeys: ReadonlyMap<Id, { placement: Raw; elevation: number }>,
): RoofGroups {
  const byId = new Map<Id, Raw>();
  const mats = new Map<Id, Raw>();
  const types = new Map<Id, RoofTypeRefs>();
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  for (const r of roofs)
    c.report.attempt('roof', r.id, () => {
      const st = storeys.get(r.storeyId);
      const tt = m.roofTypes[r.typeId];
      if (!st) return `podlaží ${r.storeyId} neexistuje`;
      if (!tt) return `typ střechy ${r.typeId} neexistuje`;
      if (!types.has(tt.id)) types.set(tt.id, writeRoofType(c, m, tt, mats));
      const refs = types.get(tt.id) as RoofTypeRefs;
      const place = placement(c, st.placement, { x: 0, y: 0, z: 0 });
      const entity = c.w.add('IfcRoof', [
        str(modelGlobalId(r.id)),
        null,
        str(tt.name),
        null,
        str(tt.name),
        place,
        null,
        null,
        en('NOTDEFINED'),
      ]);
      const planes = writePlanes(c, m, r, place, st.elevation, refs);
      const args = [c, m, r, place, st.elevation, mats] as const;
      // Podbití přesahu (roof-overhang/soffit.ts), čelní prkno a žlab (STAV-strechy P3) – části střechy.
      const parts = [...planes, ...writeSoffits(...args), ...writeEdgeProfiles(...args)];
      if (parts.length)
        c.w.add('IfcRelAggregates', [
          str(derivedGlobalId(`${r.id}/planes`)),
          null,
          null,
          null,
          entity,
          parts,
        ]);
      writePset(c, r, entity, tt.mark || tt.name);
      byId.set(r.id, entity);
      byStorey.set(r.storeyId, [...(byStorey.get(r.storeyId) ?? []), entity]);
      byType.set(tt.id, { type: refs.type, els: [...(byType.get(tt.id)?.els ?? []), entity] });
    });
  return { byStorey, byType, byId };
}
