// Místnost v IFC (prvky stavby 9): IfcSpace (Name = číslo, LongName = název) pod podlažím přes
// IfcRelAggregates. Tělo = spočítaný obrys mezi líci stěn (ostrovy jako vnitřní křivky) od podlahy o výšku
// místnosti, v podkroví po šikminu. Pset_SpaceCommon (Reference, IsExternal, NetPlannedArea, Status) a Qto_SpaceBaseQuantities
// (NetFloorArea, GrossPerimeter, Height ke konstrukci, FinishCeilingHeight k podhledu, NetVolume). Neuzavřená místnost se zapíše bez tvaru.
import {
  allRoomGeometry,
  areaM2,
  atticPieces,
  difference,
  frontBodies,
  hasMoreHeights,
  insidePolys,
  roomGeometry,
  roomHeights,
  simplePieces,
  zAt,
  type Id,
  type Model,
  type PlanePolygon,
  type Room,
  type RoomGeometry,
  type RoomZone,
  type Vec2,
} from '@bim-light/core';
import { facetedBreps } from './brep.ts';
import { placement, placement3, point2, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { bool, en, real, str, typed, type Raw } from './step.ts';

const STATUS = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' } as const;
const num = (type: string, v: number) => typed(type, { raw: real(v) });

const loop = (c: IfcContext, pts: readonly Vec2[]): Raw => {
  const ps = pts.map((p) => point2(c.w, p.x, p.y));
  return c.w.add('IfcPolyline', [ps.length ? [...ps, ps[0] as Raw] : ps]);
};

const profile = (c: IfcContext, p: PlanePolygon): Raw =>
  p.holes.length
    ? c.w.add('IfcArbitraryProfileDefWithVoids', [
        en('AREA'),
        null,
        loop(c, p.outer),
        p.holes.map((h) => loop(c, h)),
      ])
    : c.w.add('IfcArbitraryClosedProfileDef', [en('AREA'), null, loop(c, p.outer)]);

interface Part {
  readonly p: PlanePolygon;
  /** Spodek nad podlahou místnosti (vzduch nad nízkou předstěnou začíná na jejím vršku). */
  readonly from: number;
  readonly height: number;
}

/** Hranoly části pod šikminou (vršek podle spodního líce střechy); null = nad částí je rovný strop. */
function atticSolids(c: IfcContext, m: Model, r: Room, { p, from, height }: Part): Raw[] | null {
  const level = m.storeys[r.storeyId]?.elevation ?? 0;
  const lift = r.floorOffset ?? 0;
  const pieces = atticPieces(m, r, { outline: p.outer, holes: p.holes }, level + lift, height);
  if (!pieces) return null;
  const prisms = pieces.flatMap(({ region, plane }) =>
    region.flatMap(simplePieces).map((ring) => ({
      bottom: ring.map((q) => ({ x: q.x, y: q.y, z: lift + from })),
      top: ring.map((q) => ({ x: q.x, y: q.y, z: Math.max(lift + from, zAt(plane, q) - level) })),
    })),
  );
  return facetedBreps(c, prisms);
}

/** Části místnosti se stejnou výškou; nad nízkou předstěnou jen vzduch od jejího vršku (jako ve výměře). */
function partsOf(m: Model, r: Room, g: RoomGeometry, zones: readonly RoomZone[]): Part[] {
  const floor = (m.storeys[r.storeyId]?.elevation ?? 0) + (r.floorOffset ?? 0);
  const zoneAt = (p: Vec2) => zones.find((z) => insidePolys(p, z.polygons));
  const fronts = g.state === 'ok' ? frontBodies(m, r, floor, (p) => !!zoneAt(p)) : [];
  const rings = fronts.map((f) => f.ring);
  const whole: Part[] =
    zones.length > 1
      ? zones.flatMap((z) =>
          (rings.length ? difference(z.polygons, rings) : z.polygons).map((p) => ({
            p,
            from: 0,
            height: z.height,
          })),
        )
      : [{ p: { outer: g.outline, holes: g.holes }, from: 0, height: g.height }];
  const above = fronts.flatMap(({ ring, mid, high }): Part[] => {
    const height = zoneAt(mid)?.height ?? g.height;
    return height - high > 1 ? [{ p: { outer: ring, holes: [] }, from: high, height }] : [];
  });
  return [...whole, ...above];
}

/** Těleso místnosti od podlahy po podhled nebo šikminu; podhledy v různých výškách = těleso na každou část. */
function body(c: IfcContext, m: Model, r: Room, g: RoomGeometry, zones: readonly RoomZone[]): Raw | null {
  if (!g.outline.length || !(g.height > 0)) return null;
  const lift = r.floorOffset ?? 0;
  const parts = partsOf(m, r, g, zones);
  const at = (from: number) => (lift + from ? placement3(c, lift + from) : c.origin);
  const up = c.w.add('IfcDirection', [[0, 0, 1]]);
  const sloped = parts.map((x) => atticSolids(c, m, r, x));
  const flat = parts
    .filter((_, i) => !sloped[i])
    .map((x) => c.w.add('IfcExtrudedAreaSolid', [profile(c, x.p), at(x.from), up, x.height - x.from]));
  const breps = sloped.flatMap((x) => x ?? []);
  const kind = !breps.length ? 'SweptSolid' : flat.length ? 'SolidModel' : 'Brep';
  const items = [...flat, ...breps];
  if (!items.length) return null;
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str(kind), items]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

function defines(c: IfcContext, key: string, entity: Raw, def: Raw) {
  c.w.add('IfcRelDefinesByProperties', [str(derivedGlobalId(`${key}-rel`)), null, null, null, [entity], def]);
}

function writeProps(c: IfcContext, r: Room, g: RoomGeometry, entity: Raw, lowered: boolean) {
  const single = (name: string, v: Raw) => c.w.add('IfcPropertySingleValue', [str(name), null, v, null]);
  const pset = c.w.add('IfcPropertySet', [
    str(derivedGlobalId(`${r.id}/pset`)),
    null,
    str('Pset_SpaceCommon'),
    null,
    [
      single('Reference', typed('IFCIDENTIFIER', str(r.number))),
      single('IsExternal', typed('IFCBOOLEAN', bool(false))),
      single('NetPlannedArea', num('IFCAREAMEASURE', areaM2(g.area))),
      c.w.add('IfcPropertyEnumeratedValue', [
        str('Status'),
        null,
        [typed('IFCLABEL', str(STATUS[r.status]))],
        null,
      ]),
    ],
  ]);
  defines(c, `${r.id}/pset`, entity, pset);
  const q = (cls: string, name: string, v: number) => c.w.add(cls, [str(name), null, null, v, null]);
  const qto = c.w.add('IfcElementQuantity', [
    str(derivedGlobalId(`${r.id}/qto`)),
    null,
    str('Qto_SpaceBaseQuantities'),
    null,
    null,
    [
      q('IfcQuantityArea', 'NetFloorArea', areaM2(g.area)),
      q('IfcQuantityLength', 'GrossPerimeter', g.perimeter),
      // Height = ke stropu bez podhledu, FinishCeilingHeight = k podhledu, u více výšek nejmenší (IFC4 Qto_SpaceBaseQuantities).
      q('IfcQuantityLength', 'Height', g.structureHeight),
      ...(lowered ? [q('IfcQuantityLength', 'FinishCeilingHeight', g.height)] : []),
      q('IfcQuantityVolume', 'NetVolume', Math.round(g.volume / 1e6) / 1000),
    ],
  ]);
  defines(c, `${r.id}/qto`, entity, qto);
}

/** Místnosti podlaží jako jeho části (IfcRelAggregates). */
function aggregate(c: IfcContext, storeyId: Id, storey: Raw | undefined, spaces: Raw[]): void {
  if (storey === undefined) return;
  c.w.add('IfcRelAggregates', [str(derivedGlobalId(`${storeyId}/spaces`)), null, null, null, storey, spaces]);
}

/** Zapíše místnosti hlavního modelu a připojí je k podlažím (IfcRelAggregates). */
export function writeSpaces(
  c: IfcContext,
  m: Model,
  storeys: ReadonlyMap<Id, { entity: Raw; placement: Raw }>,
  /** Zapsané místnosti s umístěním: podhledy a zařízení do nich patří. */
  placed = new Map<Id, { entity: Raw; placement: Raw }>(),
): Map<Id, Raw> {
  const byId = new Map<Id, Raw>();
  let geo: ReturnType<typeof allRoomGeometry>;
  try {
    geo = allRoomGeometry(m);
  } catch (e) {
    // Obrysy místností se počítají společně ze všech stěn: když výpočet spadne, vynechají se všechny místnosti.
    const reason = e instanceof Error ? e.message : String(e);
    for (const r of Object.values(m.rooms)) c.report.skipped.push({ kind: 'room', id: r.id, reason });
    return byId;
  }
  const byStorey = new Map<Id, Raw[]>();
  for (const r of Object.values(m.rooms)) {
    if (r.variant.kind !== 'main') continue;
    c.report.attempt('room', r.id, () => {
      const st = storeys.get(r.storeyId);
      if (!st) return `podlaží ${r.storeyId} neexistuje`;
      const known = geo.get(r.id);
      // Vadná místnost: výpočet zopakuje chybu a ta jde do zprávy jako důvod (K6-3).
      const g = !known || known.state === 'invalid' ? roomGeometry(m, r) : known;
      const heights = roomHeights(m, r);
      const { zones } = heights;
      // ObjectType = kategorie (funkce) místnosti.
      const cat = m.roomCategories[r.categoryId ?? '']?.name;
      const at = placement(c, st.placement, { x: 0, y: 0, z: 0 });
      const entity = c.w.add('IfcSpace', [
        str(modelGlobalId(r.id)),
        null,
        str(r.number),
        null,
        cat ? str(cat) : null,
        at,
        body(c, m, r, g, zones),
        str(r.name),
        en('ELEMENT'),
        en('INTERNAL'),
        null,
      ]);
      writeProps(c, r, g, entity, hasMoreHeights(heights) || zones.some((z) => z.ceilingId));
      byId.set(r.id, entity);
      placed.set(r.id, { entity, placement: at });
      byStorey.set(r.storeyId, [...(byStorey.get(r.storeyId) ?? []), entity]);
    });
  }
  for (const [id, spaces] of byStorey) aggregate(c, id, storeys.get(id)?.entity, spaces);
  return byId;
}
