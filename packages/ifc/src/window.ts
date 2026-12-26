// Okna a dveře v IFC (katalog okna-dveře 26): výplň otvoru = IfcWindow / IfcDoor s IfcRelFillsElement
// k IfcOpeningElement, typ = IfcWindowType / IfcDoorType se značkou, IfcWindowLiningProperties /
// IfcDoorLiningProperties (hloubka a šířka rámu), IfcWindowPanelProperties (otevírání po polích),
// Pset_WindowCommon / Pset_DoorCommon. Tělo = trojúhelníky z jádra (window/solids.ts, kování hardware-solids.ts) jako
// IfcTriangulatedFaceSet v umístění stěny. GlobalId výplně je odvozené z id otvoru.
import {
  fillSolidsWithHardware,
  openingLevels,
  panelsOf,
  wallProperties,
  type Id,
  type Model,
  type Opening,
  type Status,
  type Wall,
  type WindowType,
} from '@bim-light/core';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import type { WrittenOpenings } from './opening.ts';
import { doorOperation, panelOperation, partitioning } from './window-enums.ts';
import { bool, en, int, real, str, typed, type Raw } from './step.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };

const single = (c: IfcContext, name: string, value: Raw) =>
  c.w.add('IfcPropertySingleValue', [str(name), null, value, null]);

/** `external` = vnější výplň podle hostitele; typ ho neuvádí, v každé stěně může být jiný (fronta 49-1). */
function pset(c: IfcContext, key: string, t: WindowType, status?: Status, external?: boolean): Raw {
  const p = t.props;
  const props: Raw[] = [single(c, 'Reference', typed('IFCIDENTIFIER', str(p.reference || t.mark)))];
  if (status)
    props.push(
      c.w.add('IfcPropertyEnumeratedValue', [
        str('Status'),
        null,
        [typed('IFCLABEL', str(STATUS[status]))],
        null,
      ]),
    );
  const label = (name: string, v: string) =>
    v.trim() && props.push(single(c, name, typed('IFCLABEL', str(v))));
  label('FireRating', p.fire);
  label('AcousticRating', p.acoustic);
  label('SecurityRating', p.security);
  const u = Number(p.thermal.replace(',', '.'));
  if (p.thermal.trim() && Number.isFinite(u))
    props.push(single(c, 'ThermalTransmittance', typed('IFCTHERMALTRANSMITTANCEMEASURE', { raw: real(u) })));
  if (external !== undefined) props.push(single(c, 'IsExternal', typed('IFCBOOLEAN', bool(external))));
  const name = t.kind === 'door' ? 'Pset_DoorCommon' : 'Pset_WindowCommon';
  return c.w.add('IfcPropertySet', [str(derivedGlobalId(`${key}/pset`)), null, str(name), null, props]);
}

function lining(c: IfcContext, t: WindowType): Raw {
  const id = str(derivedGlobalId(`${t.id}/lining`));
  const f = t.frame;
  if (t.kind === 'door')
    return c.w.add('IfcDoorLiningProperties', [
      id,
      null,
      null,
      null,
      f.depth,
      f.width,
      t.door.threshold ? f.depth : null,
      t.door.threshold || null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  return c.w.add('IfcWindowLiningProperties', [
    id,
    null,
    null,
    null,
    f.depth,
    f.width,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
}

function panels(c: IfcContext, t: WindowType): Raw[] {
  if (t.kind === 'door') return [];
  return panelsOf(t.grid).map((p, i) =>
    c.w.add('IfcWindowPanelProperties', [
      str(derivedGlobalId(`${t.id}/panel/${i}`)),
      null,
      null,
      null,
      en(panelOperation(p)),
      en('NOTDEFINED'),
      t.frame.depth,
      t.frame.sash || null,
      null,
    ]),
  );
}

/** Typ okna / dveří s vlastnostmi (střešní okno = IfcWindowType SKYLIGHT). */
export function writeType(c: IfcContext, t: WindowType): Raw {
  const sets = [pset(c, t.id, t), lining(c, t), ...panels(c, t)];
  const head = [
    str(derivedGlobalId(`${t.id}/type`)),
    null,
    str(t.name),
    null,
    null,
    sets,
    null,
    str(t.mark),
    null,
  ];
  if (t.kind === 'door')
    return c.w.add('IfcDoorType', [...head, en('DOOR'), en(doorOperation(t)), bool(false), null]);
  const kind = t.roof ? 'SKYLIGHT' : 'WINDOW';
  return c.w.add('IfcWindowType', [...head, en(kind), en(partitioning(t)), bool(false), null]);
}

/** Tělo: trojúhelníky částí v místních souřadnicích stěny (z od spodku stěny, jako otvor). */
function body(
  c: IfcContext,
  m: Model,
  o: Opening,
  wall: Wall,
  to: (p: { x: number; y: number }) => [number, number],
): Raw | null {
  const base = openingLevels(m, o, wall).bottom - o.sill;
  const items = fillSolidsWithHardware(m, o).map((part) => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i + 2 < part.mesh.length; i += 3) {
      const [x, y] = to({ x: part.mesh[i] as number, y: part.mesh[i + 1] as number });
      pts.push([x, y, (part.mesh[i + 2] as number) - base]);
    }
    const list = c.w.add('IfcCartesianPointList3D', [pts]);
    const idx = Array.from({ length: pts.length / 3 }, (_, k) => [
      int(3 * k + 1),
      int(3 * k + 2),
      int(3 * k + 3),
    ]);
    return c.w.add('IfcTriangulatedFaceSet', [list, null, bool(true), idx, null]);
  });
  if (!items.length) return null;
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Tessellation'), items]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Vztahy výplně: vyplňuje otvor (IfcRelFillsElement) a nese sadu vlastností. */
export function relate(
  c: IfcContext,
  o: Pick<Opening, 'id' | 'status'>,
  opening: Raw,
  entity: Raw,
  t: WindowType,
  external: boolean,
): void {
  c.w.add('IfcRelFillsElement', [str(derivedGlobalId(`${o.id}/fills`)), null, null, null, opening, entity]);
  c.w.add('IfcRelDefinesByProperties', [
    str(derivedGlobalId(`${o.id}/fill-pset-rel`)),
    null,
    null,
    null,
    [entity],
    pset(c, `${o.id}/fill`, t, o.status, external),
  ]);
}

export interface WindowGroups {
  readonly byStorey: Map<Id, Raw[]>;
  readonly byType: Map<string, { type: Raw; els: Raw[] }>;
  /** Výplň podle id otvoru (skupiny). */
  readonly byId: Map<Id, Raw>;
}

/** Zapíše výplně otvorů zapsaných stěn; `openings` = otvory, které zapsaly stěny (fronta 48-4). */
export function writeWindows(c: IfcContext, m: Model, openings: WrittenOpenings): WindowGroups {
  const out: WindowGroups = { byStorey: new Map(), byType: new Map(), byId: new Map() };
  const types = new Map<Id, Raw>();
  for (const [id, op] of openings) {
    const o = m.openings[id];
    // Otvor bez výplně není okno ani dveře – není co zapsat.
    if (!o?.fill) continue;
    const fillTypeId = o.fill.typeId;
    c.report.attempt('opening', id, () => {
      const t = m.windowTypes[fillTypeId];
      const wall = m.elements[o.hostId];
      if (!t) return `typ okna / dveří ${fillTypeId} neexistuje`;
      if (wall?.category !== 'wall') return `stěna ${o.hostId} neexistuje`;
      if (!types.has(t.id)) types.set(t.id, writeType(c, t));
      const head = [
        str(derivedGlobalId(`${o.id}/fill`)),
        null,
        str(`${t.mark} ${t.name}`),
        null,
        str(t.name),
        placement(c, op.placement, { x: 0, y: 0, z: 0 }),
        body(c, m, o, wall, op.to),
        str(t.mark),
        o.height,
        o.width,
      ];
      const entity =
        t.kind === 'door'
          ? c.w.add('IfcDoor', [...head, en('DOOR'), en(doorOperation(t, o.fill?.mirror)), null])
          : c.w.add('IfcWindow', [...head, en('WINDOW'), en(partitioning(t)), null]);
      relate(c, o, op.entity, entity, t, wallProperties(m, wall).isExternal);
      out.byId.set(id, entity);
      out.byStorey.set(o.storeyId, [...(out.byStorey.get(o.storeyId) ?? []), entity]);
      const key = `${t.id}/fill-type`;
      out.byType.set(key, {
        type: types.get(t.id) as Raw,
        els: [...(out.byType.get(key)?.els ?? []), entity],
      });
    });
  }
  return out;
}
