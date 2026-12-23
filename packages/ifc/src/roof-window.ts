// Střešní okno v IFC (návrh střešních oken E3): IfcOpeningElement kolmo ke střeše (hranol stavebního otvoru
// přes celou skladbu, ostění se nezapisuje) s IfcRelVoidsElement k IfcRoof a výplň IfcWindow SKYLIGHT
// s IfcRelFillsElement; typ IfcWindowType SKYLIGHT (window.ts). Tělo okna = trojúhelníky z jádra
// (roof-window/solids.ts) v umístění podlaží. GlobalId otvoru z id otvoru, výplně odvozené.
import {
  allSlabOpenings,
  openingCorners,
  roofWindowFrame,
  roofWindowSolids,
  type Id,
  type Model,
  type SlabOpening,
  type WindowType,
} from '@bim-light/core';
import { faceSet, meshFaceSet } from './brep.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { en, str, type Raw } from './step.ts';
import { relate, writeType, type WindowGroups } from './window.ts';
import { partitioning } from './window-enums.ts';

type Pt = [number, number, number];

const shape = (c: IfcContext, items: Raw[]): Raw =>
  c.w.add('IfcProductDefinitionShape', [
    null,
    null,
    [c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Tessellation'), items])],
  ]);

/** Hranol otvoru: rohy pod skladbou a nad rámem, 12 trojúhelníků (body 1–8, IFC čísluje od 1). */
function openingBody(c: IfcContext, m: Model, o: SlabOpening, z0: number): Raw | null {
  const f = roofWindowFrame(m, o);
  if (!f || !o.roofPlace) return null;
  const lo = openingCorners(f, o.roofPlace, (f.offsets[0] ?? 0) - 1);
  const hi = openingCorners(f, o.roofPlace, f.wTop + 1);
  const pts = [...lo, ...hi].map((q): Pt => [q.x, q.y, q.z - z0]);
  const quads = [
    [1, 4, 3, 2],
    [5, 6, 7, 8],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 4, 8, 7],
    [4, 1, 5, 8],
  ];
  const tris = quads.flatMap(([a, b, d, e]) => [
    [a, b, d],
    [a, d, e],
  ]) as number[][];
  return shape(c, [faceSet(c, pts, tris)]);
}

function windowBody(c: IfcContext, m: Model, o: SlabOpening, z0: number): Raw | null {
  const items = roofWindowSolids(m, o).map((part) => meshFaceSet(c, part.mesh, z0));
  return items.length ? shape(c, items) : null;
}

interface Host {
  readonly roof: Raw;
  readonly storey: { placement: Raw; elevation: number };
}

function writeOne(c: IfcContext, m: Model, o: SlabOpening, t: WindowType, h: Host): Raw {
  const z0 = h.storey.elevation;
  const opening = c.w.add('IfcOpeningElement', [
    str(modelGlobalId(o.id)),
    null,
    str('Otvor pro střešní okno'),
    null,
    null,
    placement(c, h.storey.placement, { x: 0, y: 0, z: 0 }),
    openingBody(c, m, o, z0),
    null,
    en('OPENING'),
  ]);
  c.w.add('IfcRelVoidsElement', [str(derivedGlobalId(`${o.id}/voids`)), null, null, null, h.roof, opening]);
  const entity = c.w.add('IfcWindow', [
    str(derivedGlobalId(`${o.id}/fill`)),
    null,
    str(`${t.mark} ${t.name}`),
    null,
    str(t.name),
    placement(c, h.storey.placement, { x: 0, y: 0, z: 0 }),
    windowBody(c, m, o, z0),
    str(o.fill?.tag ?? t.mark),
    o.roofPlace?.height ?? null,
    o.roofPlace?.width ?? null,
    en('SKYLIGHT'),
    en(partitioning(t)),
    null,
  ]);
  // Střešní okno je vždy v obálce budovy.
  relate(c, o, opening, entity, t, true);
  return entity;
}

/** Zapíše střešní okna zapsaných střech (střecha musí být zapsaná – writeRoofs). */
export function writeRoofWindows(
  c: IfcContext,
  m: Model,
  roofs: ReadonlyMap<Id, Raw>,
  storeys: ReadonlyMap<Id, { placement: Raw; elevation: number }>,
): WindowGroups {
  const out: WindowGroups = { byStorey: new Map(), byType: new Map(), byId: new Map() };
  const types = new Map<Id, Raw>();
  for (const o of allSlabOpenings(m)) {
    const roof = roofs.get(o.hostIds[0] ?? '');
    if (!o.roofPlace || !o.fill || o.variant.kind !== 'main' || !roof) continue;
    const typeId = o.fill.typeId;
    c.report.attempt('slabOpening', o.id, () => {
      const t = m.windowTypes[typeId];
      const storey = storeys.get(o.storeyId);
      if (!t) return `typ okna ${typeId} neexistuje`;
      if (!storey) return `podlaží ${o.storeyId} neexistuje`;
      if (!types.has(t.id)) types.set(t.id, writeType(c, t));
      const type = types.get(t.id) as Raw;
      const entity = writeOne(c, m, o, t, { roof, storey });
      out.byId.set(o.id, entity);
      out.byStorey.set(o.storeyId, [...(out.byStorey.get(o.storeyId) ?? []), entity]);
      const key = `${t.id}/fill-type`;
      out.byType.set(key, { type, els: [...(out.byType.get(key)?.els ?? []), entity] });
    });
  }
  return out;
}
