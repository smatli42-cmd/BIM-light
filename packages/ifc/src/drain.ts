// Vpusti plochých střech v IFC (návrhy 12-30, A14): IfcWasteTerminal druhu ROOFDRAIN ve svém podlaží, typ vpusti =
// IfcWasteTerminalType. Tělo = svislý válec o světlosti DN skladbou střechy; počátek prvku leží na povrchu střechy.
import {
  drainDiameter,
  drainLabel,
  layerBoundsAt,
  slabDrains,
  type Drain,
  type DrainType,
  type Id,
  type Model,
} from '@bim-light/core';
import { dir3, placement, placement3, type IfcContext } from './context.ts';
import { modelGlobalId } from './guid.ts';
import { statusProp, textProp, writeProps } from './props.ts';
import { en, str, type Raw } from './step.ts';

type Storeys = ReadonlyMap<Id, { readonly placement: Raw; readonly elevation: number }>;

const ROOF_DRAIN = en('ROOFDRAIN');

const writeType = (c: IfcContext, t: DrainType): Raw =>
  c.w.add('IfcWasteTerminalType', [
    ...[str(modelGlobalId(t.id)), null, str(t.name), null, null, null, null, null, null],
    ROOF_DRAIN,
  ]);

/** Svislý válec vpusti od povrchu střechy dolů o `depth`. */
function body(c: IfcContext, diameter: number, depth: number): Raw {
  const profile = c.w.add('IfcCircleProfileDef', [en('AREA'), null, null, diameter / 2]);
  const solid = c.w.add('IfcExtrudedAreaSolid', [profile, placement3(c, -depth), dir3(c.w, 0, 0, 1), depth]);
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('SweptSolid'), [solid]]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

function writeDrain(c: IfcContext, m: Model, d: Drain, storey: { placement: Raw; elevation: number }) {
  const slab = m.elements[d.hostId];
  if (slab?.category !== 'slab') return `deska ${d.hostId} neexistuje`;
  const levels = layerBoundsAt(m, slab, d.point);
  const [bottom = 0, top = 0] = [levels[0], levels.at(-1)];
  const order = slabDrains(m, slab.id).findIndex((x) => x.id === d.id);
  const type = d.typeId ? m.drainTypes[d.typeId] : undefined;
  const entity = c.w.add('IfcWasteTerminal', [
    ...[
      str(modelGlobalId(d.id)),
      null,
      str(`Vpusť ${drainLabel(m, d, order)}`),
      null,
      type ? str(type.name) : null,
    ],
    placement(c, storey.placement, { ...d.point, z: top - storey.elevation }),
    ...[body(c, drainDiameter(m, d), top - bottom), null, ROOF_DRAIN],
  ]);
  writeProps(c, `${d.id}/pset`, entity, 'Pset_WasteTerminalTypeCommon', [
    ...textProp(c, 'Reference', type?.name, 'IFCIDENTIFIER'),
    statusProp(c, d.status),
  ]);
  return entity;
}

/** Zapíše vpusti a jejich typy; `drains` = jen ty, které do exportu patří (hlavní varianta). */
export function writeDrains(c: IfcContext, m: Model, drains: readonly Drain[], storeys: Storeys) {
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const byId = new Map<Id, Raw>();
  for (const d of drains)
    c.report.attempt('drain', d.id, () => {
      const storey = storeys.get(d.storeyId);
      if (!storey) return `podlaží ${d.storeyId} neexistuje`;
      const entity = writeDrain(c, m, d, storey);
      if (typeof entity === 'string') return entity;
      byId.set(d.id, entity);
      byStorey.set(d.storeyId, [...(byStorey.get(d.storeyId) ?? []), entity]);
      const t = d.typeId ? m.drainTypes[d.typeId] : undefined;
      if (!t) return undefined;
      const group = byType.get(t.id) ?? { type: writeType(c, t), els: [] };
      group.els.push(entity);
      byType.set(t.id, group);
      return undefined;
    });
  return { byStorey, byType, byId };
}
