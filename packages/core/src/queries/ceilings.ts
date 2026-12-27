// Dotazy na podhledy (návrh podhledů P1 až P3): seznam, podrobnosti jednoho, kontroly a výšky místnosti. Vše ze
// společného výpočtu ceiling/solve.ts – totéž vidí kresba, řez, 3D i panel.
import { ceilingIssues } from '../ceiling/check.ts';
import { ceilingTypeOptions } from '../ceiling/library.ts';
import { solvedCeiling, solvedCeilings, type CeilingSolved } from '../ceiling/solve.ts';
import { ceilingSummary } from '../ceiling/summary.ts';
import { tablesUnder } from '../ceiling/level-snap.ts';
import { roomHeights } from '../ceiling/zones.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { roomGeometry } from '../room/geometry.ts';
import { areaM2 } from '../room/queries.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const m3 = (v: number) => Math.round(v / 1e6) / 1000;
const ring = (pts: PlanePolygon['outer']) => pts.map((p) => ({ x: r1(p.x), y: r1(p.y) }));

function row(m: Model, s: CeilingSolved) {
  const x = ceilingSummary(m, s);
  return {
    id: s.ceiling.id,
    storeyId: s.ceiling.storeyId,
    status: s.ceiling.status,
    typeId: s.type.id,
    mark: s.type.mark,
    typeName: s.type.name,
    room: s.room && { id: s.room.id, number: s.room.number, name: s.room.name },
    bound: x.bound,
    clearHeight: r1(x.clearHeight),
    drop: r1(x.drop),
    heightFrom: s.ceiling.height.from,
    level: r1(s.bottom),
    area: areaM2(x.area),
    levels: x.levels.length,
    lowShare: x.room && Math.round(x.room.lowShare * 100),
    issues: x.issues.map((i) => `${i.title}: ${i.message}`),
  };
}

const list = defineQuery<{ storeyId?: string; roomId?: string }, unknown>({
  name: 'ceiling.list',
  label: 'Seznam podhledů',
  description:
    'Podhledy: typ (mark, typeName), místnost, bound (drží se obrysu místnosti), clearHeight = světlá výška a ' +
    'drop = snížení pod stropem (mm), heightFrom (floor = zadaná světlá výška, slab = zadané snížení), level = ' +
    'spodní líc nad ±0,000 (mm), area (m²), levels = počet úrovní (výšky v řádku jsou základní úroveň), lowShare = ' +
    'podíl místnosti pod 2 500 mm (%) a issues = upozornění.',
  group: 'Podhledy',
  params: S.object({ storeyId: S.id, roomId: S.id }, []),
  run: (m, p) =>
    solvedCeilings(m)
      .filter((s) => !p.storeyId || s.ceiling.storeyId === p.storeyId)
      .filter((s) => !p.roomId || s.room?.id === p.roomId)
      .map((s) => row(m, s)),
});

const get = defineQuery<{ ceilingId: string }, unknown>({
  name: 'ceiling.get',
  label: 'Podhled podrobně',
  description:
    'Jeden podhled: údaje jako ceiling.list a navíc levelList (úrovně od základní base v pořadí překrytí: id, kind, ' +
    'clearHeight, drop, mark skladby, area m², band = šířka pásu, width, depth a gaps = odstupy od stěn v mm), edges ' +
    '(svislá čela: lower a upper = úrovně, upper null = volný okraj ke stropu, length a height v mm, area m²), ' +
    'faceArea (m²), tables = stoly pod podhledem, regions (plochy: levelId, bottom, area, outline a holes v mm) a ' +
    'type (vrstvy zdola nahoru, rošt, tmelení).',
  group: 'Podhledy',
  params: S.object({ ceilingId: S.id }, ['ceilingId']),
  run(m, p) {
    const s = solvedCeiling(m, p.ceilingId) ?? fail('not-found', `Podhled ${p.ceilingId} neexistuje`);
    const x = ceilingSummary(m, s);
    return {
      ...row(m, s),
      levelList: x.levels.map((l) => ({
        id: l.id,
        name: l.name,
        kind: l.kind,
        clearHeight: r1(l.clearHeight),
        drop: r1(l.drop),
        mark: l.type.mark,
        area: areaM2(l.area),
        ...(l.band !== undefined && { band: r1(l.band) }),
        ...(l.box && {
          width: r1(l.box.width),
          depth: r1(l.box.depth),
          gaps: Object.fromEntries(Object.entries(l.box.gaps).map(([k, v]) => [k, r1(v)])),
        }),
      })),
      edges: x.edges.map((e) => ({ ...e, length: r1(e.length), height: r1(e.height), area: areaM2(e.area) })),
      faceArea: areaM2(x.faceArea),
      tables: tablesUnder(m, s).map((t) => t.id),
      regions: s.regions.map((r) => ({
        levelId: r.levelId,
        bottom: r1(r.bottom),
        area: areaM2(polygonsArea(r.polygons)),
        shapes: r.polygons.map((q) => ({ outline: ring(q.outer), holes: q.holes.map(ring) })),
      })),
      type: s.type,
    };
  },
});

const check = defineQuery<{ storeyId?: string }, unknown>({
  name: 'ceiling.check',
  label: 'Kontrola podhledů',
  description:
    'Upozornění u podhledů: low = nízko (pod 2 200 mm, nebo víc než polovina místnosti pod 2 500 mm), opening = ' +
    'podhled pod nadpražím otvoru, grid = rošt se pod strop nevejde, covered = úroveň nemá v podhledu plochu, noShape = místnost není uzavřená.',
  group: 'Podhledy',
  params: S.object({ storeyId: S.id }, []),
  run: (m, p) =>
    solvedCeilings(m)
      .filter((s) => !p.storeyId || s.ceiling.storeyId === p.storeyId)
      .flatMap((s) => ceilingIssues(m, s)),
});

const types = defineQuery<Record<string, never>, unknown>({
  name: 'ceilingType.list',
  label: 'Skladby podhledů',
  description:
    'Skladby podhledů na výběr: ref (pro typeId v příkazech; id typu projektu, nebo klíč knihovny), mark, name, ' +
    'size; inProject = typ už je v projektu, a type = celá skladba.',
  group: 'Podhledy',
  params: S.object({}, []),
  run: (m) =>
    ceilingTypeOptions(m).map((o) => ({
      ...o,
      inProject: !!m.ceilingTypes[o.ref],
      ...(m.ceilingTypes[o.ref] && { type: m.ceilingTypes[o.ref] }),
    })),
});

const clear = defineQuery<{ roomId: string }, unknown>({
  name: 'room.clearHeight',
  label: 'Světlá výška místnosti',
  description:
    'Výšky místnosti v mm: clearHeight = nejmenší světlá výška (k podhledu, bez něj ke konstrukci), ' +
    'structureHeight = ke konstrukci (spodní líc desky, nebo zadaný vršek), volume = objem pod podhledem (m³), ' +
    'zones = části místnosti se stejnou výškou (ceilingId a levelId, null = holý strop; height mm; area m²).',
  group: 'Podhledy',
  params: S.object({ roomId: S.id }, ['roomId']),
  run(m, p) {
    const room = m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`);
    const h = roomHeights(m, room);
    return {
      clearHeight: r1(h.clear),
      structureHeight: r1(h.structure),
      volume: m3(roomGeometry(m, room).volume),
      zones: h.zones.map((z) => ({
        ceilingId: z.ceilingId,
        levelId: z.levelId,
        height: r1(z.height),
        area: areaM2(polygonsArea(z.polygons)),
      })),
    };
  },
});

export const CEILING_QUERIES = [list, get, check, types, clear] as const;
