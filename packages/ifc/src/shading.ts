// Venkovní stínění oken v IFC (docs/navrh-venkovni-zaluzie.md, Výpis a IFC): IfcShadingDevice – žaluzie JALOUSIE, roleta
// SHUTTER, screen USERDEFINED – s tělesy kastlíku, lamel a lišt z jádra a s Pset_ShadingDeviceCommon. Výřez kastlíku
// ve stěně je další IfcOpeningElement, aby izolace v IFC měla stejný objem jako v programu.
import {
  SHADING_CONTROL_NAMES,
  SHADING_KIND_NAMES,
  SHADING_MOUNT_NAMES,
  SHADING_RAIL_NAMES,
  shadingOf,
  shadingSolids,
  shadingVoid,
  type Id,
  type Model,
  type Opening,
  type ShadingBox,
  type ShadingKind,
  type Vec2,
} from '@bim-light/core';
import { meshFaceSet } from './brep.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import type { WrittenOpenings } from './opening.ts';
import { statusProp, textProp, writeProps } from './props.ts';
import { bool, en, str, typed, type Raw } from './step.ts';

const kindOf = (k: ShadingKind) => (k === 'roller' ? 'SHUTTER' : k === 'screen' ? 'USERDEFINED' : 'JALOUSIE');

const shape = (c: IfcContext, items: Raw[]): Raw =>
  c.w.add('IfcProductDefinitionShape', [
    null,
    null,
    [c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Tessellation'), items])],
  ]);

interface WallFrame {
  readonly placement: Raw;
  readonly to: (p: Vec2) => [number, number];
  readonly bottom: number;
}

/** Výřez kastlíku ve stěně; bez kastlíku ve skladbě nic. */
export function writeShadingVoid(c: IfcContext, m: Model, o: Opening, wall: Raw, f: WallFrame): void {
  const mesh = shadingVoid(m, o);
  if (!mesh) return;
  const local = mesh.flatMap((x, i) =>
    i % 3 ? [] : [...f.to({ x, y: mesh[i + 1] ?? 0 }), mesh[i + 2] ?? 0],
  );
  const entity = c.w.add('IfcOpeningElement', [
    ...[str(derivedGlobalId(`${o.id}/shading-void`)), null, str('Kastlík stínění'), null, null],
    placement(c, f.placement, { x: 0, y: 0, z: 0 }),
    shape(c, [meshFaceSet(c, local, f.bottom)]),
    null,
    en('OPENING'),
  ]);
  const gid = str(derivedGlobalId(`${o.id}/shading-voids`));
  c.w.add('IfcRelVoidsElement', [gid, null, null, null, wall, entity]);
}

function writeSets(c: IfcContext, o: Opening, b: ShadingBox, entity: Raw): void {
  const v = b.values;
  const flag = (name: string, on: boolean) =>
    c.w.add('IfcPropertySingleValue', [str(name), null, typed('IFCBOOLEAN', bool(on)), null]);
  writeProps(c, `${o.id}/shading-pset`, entity, 'Pset_ShadingDeviceCommon', [
    ...textProp(c, 'Reference', v.kind, 'IFCIDENTIFIER'),
    statusProp(c, o.status),
    flag('MechanicalOperated', v.control === 'motor'),
    flag('IsExternal', true),
    ...textProp(c, 'SurfaceColour', v.colorRef),
  ]);
  writeProps(c, `${o.id}/shading-own`, entity, 'BIM-light_Stineni', [
    ...textProp(c, 'Druh', SHADING_KIND_NAMES[v.kind]),
    ...textProp(c, 'Rozměr', `${Math.round(b.size.width)} × ${Math.round(b.size.height)}`),
    ...textProp(c, 'Kastlík', `${Math.round(b.height)}, ${SHADING_MOUNT_NAMES[b.mount]}`),
    ...textProp(c, 'Vodicí lišty', SHADING_RAIL_NAMES[v.rails]),
    ...textProp(c, 'Ovládání', SHADING_CONTROL_NAMES[v.control]),
  ]);
}

type Storeys = ReadonlyMap<Id, { readonly placement: Raw; readonly elevation: number }>;

/** Stínění oken ve stěnách zapsaných do souboru. */
export function writeShading(c: IfcContext, m: Model, openings: WrittenOpenings, storeys: Storeys) {
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  for (const id of openings.keys()) {
    const o = m.openings[id];
    const b = o?.fill ? shadingOf(m, o) : null;
    const storey = o && storeys.get(o.storeyId);
    const parts = o && b ? shadingSolids(m, o) : [];
    if (!o || !b || !storey || !parts.length) continue;
    const name = SHADING_KIND_NAMES[b.values.kind];
    const entity = c.w.add('IfcShadingDevice', [
      ...[str(derivedGlobalId(`${id}/shading`)), null, str(name), null, str(name)],
      placement(c, storey.placement, { x: 0, y: 0, z: 0 }),
      shape(
        c,
        parts.map((p) => meshFaceSet(c, p.part.mesh, storey.elevation)),
      ),
      null,
      en(kindOf(b.values.kind)),
    ]);
    writeSets(c, o, b, entity);
    byStorey.set(o.storeyId, [...(byStorey.get(o.storeyId) ?? []), entity]);
  }
  return { byStorey, byType };
}
