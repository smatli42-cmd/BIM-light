// Dotazy na podhledy (návrh podhledů P1 až P4): seznam, podrobnosti jednoho, kontroly a výšky místnosti. Vše ze
// společného výpočtu ceiling/solve.ts – totéž vidí kresba, řez, 3D i panel.
import { atticGap } from '../ceiling/attic.ts';
import type { AtticSizes } from '../ceiling/attic-sizes.ts';
import { atticPath } from '../commands/ceiling/attic.ts';
import { frontsDepth } from '../commands/ceiling/attic-fronts.ts';
import { prevailingHeight } from '../ceiling/heights-text.ts';
import { ceilingIssues } from '../ceiling/check.ts';
import {
  CEILING_EDGE_KINDS,
  CEILING_WALL_KINDS,
  EDGE_KINDS,
  isWallKind,
  type CeilingEdgeType,
} from '../ceiling/edge-types.ts';
import { ceilingTypeOptions } from '../ceiling/library.ts';
import { solvedCeiling, solvedCeilings, type CeilingSolved } from '../ceiling/solve.ts';
import { ISLAND_KEYS } from '../ceiling/island.ts';
import { ceilingSummary, type LevelSummary } from '../ceiling/summary.ts';
import { tablesUnder } from '../ceiling/level-snap.ts';
import { presetBody, projectPresets } from '../ceiling/own-presets.ts';
import { presetOf } from '../ceiling/presets.ts';
import { roomHeights } from '../ceiling/zones.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { roomGeometry } from '../room/geometry.ts';
import { areaM2 } from '../room/queries.ts';
import { ceilingContextQuery } from './ceiling-context.ts';
import { ceilingFixturesQuery, ceilingFixtureRowQuery } from './ceiling-fixtures.ts';
import { ceilingQuantitiesQuery } from './ceiling-quantities.ts';
import { ceilingSheetQuery } from './ceiling-sheet.ts';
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
    'drop = snížení pod stropem místnosti (mm; záporné = podhled pod střechou nebo vikýřem je nad úrovní podlaží), heightFrom (floor = zadaná světlá výška, slab = zadané snížení), level = ' +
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

/** Úroveň v ceiling.get. */
const levelRow = (l: LevelSummary) => ({
  id: l.id,
  name: l.name,
  kind: l.kind,
  clearHeight: r1(l.clearHeight),
  drop: r1(l.drop),
  mark: l.type.mark,
  area: areaM2(l.area),
  ...(l.band !== undefined && { band: r1(l.band) }),
  ...(l.radius !== undefined && { radius: r1(l.radius), radiusMax: Math.floor(l.radiusMax ?? 0) }),
  ...(l.tiles && {
    tiles: { ...l.tiles, sides: l.tiles.sides.map(r1), ends: l.tiles.ends.map(r1) },
  }),
  ...(l.island && {
    island: Object.fromEntries(ISLAND_KEYS.map((k) => [k, r1(l.island?.[k] ?? 0)])),
  }),
  ...(l.box && {
    width: r1(l.box.width),
    depth: r1(l.box.depth),
    ...(l.box.gaps && {
      gaps: Object.fromEntries(Object.entries(l.box.gaps).map(([k, v]) => [k, r1(v)])),
    }),
  }),
});

/** Podkroví v ceiling.get: kudy podhled vede, míry ze střechy a výměry. */
const atticRow = (m: Model, s: CeilingSolved, a: AtticSizes) => ({
  path: atticPath(m, s.ceiling.id),
  angles: a.angles,
  kneeHeights: a.kneeHeight?.map(r1) ?? null,
  depth: frontsDepth(m, s.ceiling.id),
  gap: r1(atticGap(s.ceiling.attic ?? {}, s.type)),
  flatJoint: s.ceiling.attic?.flatJoint ?? 'flex',
  kneeJoint: s.ceiling.attic?.kneeJoint ?? 'flex',
  slopeArea: areaM2(a.slope),
  flatArea: areaM2(a.flat),
  kneeArea: areaM2(a.knee),
  frontArea: areaM2(a.front),
  joints: { flat: r1(a.joints.flat), knee: r1(a.joints.knee), ridge: r1(a.joints.ridge) },
});

const get = defineQuery<{ ceilingId: string }, unknown>({
  name: 'ceiling.get',
  label: 'Podhled podrobně',
  description:
    'Jeden podhled: údaje jako ceiling.list a navíc levelList (úrovně od základní base v pořadí překrytí: id, kind, ' +
    'clearHeight, drop, mark skladby, area m², band = šířka pásu, width, depth a gaps = odstupy od stěn v mm, tiles = rastr kazet: start, columns, rows, whole a cut kusů, sides = krajní sloupce vlevo a vpravo a ends = krajní řady nahoře a dole v mm, island = míry ostrůvku s LED pro ceiling.updateIsland), edges ' +
    '(čela mezi výškami: lower a upper = úrovně, upper null = volný okraj ke stropu, type = tvar, pair = a, b pro ceiling.setEdge, length a height v mm, ' +
    'area rozvinutá m², runs = úseky mezi rohy s bodem at pro ceiling.setEdge), wallEdges (ukončení u stěn: wallId, side, ' +
    'type, facing = světová strana, windows, length), faceArea (m²), ledLength (mm), attic = podkroví (path, angles = sklony °, kneeHeights = nejnižší a nejvyšší kolínko mm, depth = odsazení předstěny, gap, zlomy flatJoint a kneeJoint, slopeArea, flatArea, kneeArea a frontArea = líc předstěny m², joints = délky zlomů mm; jen podhled z ceiling.setAttic), radius = poloměr rohů úrovně, tables = stoly pod podhledem, regions (plochy: levelId, bottom, area, outline a holes v mm) a ' +
    'type (vrstvy zdola nahoru, rošt, tmelení).',
  group: 'Podhledy',
  params: S.object({ ceilingId: S.id }, ['ceilingId']),
  run(m, p) {
    const s = solvedCeiling(m, p.ceilingId) ?? fail('not-found', `Podhled ${p.ceilingId} neexistuje`);
    const x = ceilingSummary(m, s);
    return {
      ...row(m, s),
      levelList: x.levels.map(levelRow),
      edges: x.edges.map((e) => ({
        ...e,
        type: edgeType(e.type),
        length: r1(e.length),
        height: r1(e.height),
        area: areaM2(e.area),
        runs: e.runs.map((q) => ({ at: { x: r1(q.at.x), y: r1(q.at.y) }, length: r1(q.length) })),
      })),
      wallEdges: x.wallEdges.map((e) => ({
        ...e,
        type: edgeType(e.type),
        length: r1(e.length),
        height: r1(e.height),
        area: areaM2(e.area),
      })),
      faceArea: areaM2(x.faceArea),
      ledLength: r1(x.ledLength),
      ...(x.attic && { attic: atticRow(m, s, x.attic) }),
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
    'podhled pod nadpražím otvoru, gap = nad lemem LED kaslíku je málo místa, narrow = kaslík je hlubší než úroveň, grid = rošt se pod strop nevejde, covered = úroveň nemá v podhledu plochu, fixture = zařízení v kaslíku nebo na hraně, noShape = podhled nemá plochu (místnost není uzavřená, nebo leží nad střechou).',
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

/** Druh hrany v řádku podhledu; id jen u druhu, který je v projektu. */
const edgeType = (t: CeilingEdgeType) => ({ id: t.id, kind: t.kind, name: t.name });

const edgeTypes = defineQuery<Record<string, never>, unknown>({
  name: 'ceilingEdgeType.list',
  label: 'Druhy hran podhledů',
  description:
    'Tvary hran podhledu na výběr: kind (pro edge v ceiling.setEdge, u place wall v ceiling.setWallEdge), name, place ' +
    '(between = mezi výškami, wall = u stěny), fields = míry s mezemi, defaults = výchozí hodnoty a types = druhy v ' +
    'projektu s vlastními mírami, LED páskem, kolejnicemi a průřezem.',
  group: 'Podhledy',
  params: S.object({}, []),
  run: (m) =>
    [...CEILING_EDGE_KINDS, ...CEILING_WALL_KINDS].map((kind) => ({
      kind,
      name: EDGE_KINDS[kind].defaults.name,
      place: isWallKind(kind) ? 'wall' : 'between',
      fields: EDGE_KINDS[kind].fields,
      defaults: EDGE_KINDS[kind].defaults,
      types: Object.values(m.ceilingEdgeTypes).filter((t) => t.kind === kind),
    })),
});

const clear = defineQuery<{ roomId: string }, unknown>({
  name: 'room.clearHeight',
  label: 'Světlá výška místnosti',
  description:
    'Výšky místnosti v mm: clearHeight = nejmenší světlá výška (k podhledu, bez něj ke konstrukci), ' +
    'structureHeight = ke konstrukci (spodní líc desky, nebo zadaný vršek), volume = objem pod podhledem (m³), ' +
    'maxHeight = největší, prevailingHeight = výška největší části plochy, ' +
    'zones = části místnosti se stejnou výškou (ceilingId a levelId, null = holý strop; slabId = pod nižší deskou, která kryje jen část; ' +
    'open = bez desky, k vršku místnosti nebo ke střeše; beamBoxId = pod kaslíkem na trám; height mm; area m²).',
  group: 'Podhledy',
  params: S.object({ roomId: S.id }, ['roomId']),
  run(m, p) {
    const room = m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`);
    const h = roomHeights(m, room);
    return {
      clearHeight: r1(h.clear),
      maxHeight: r1(h.highest),
      prevailingHeight: prevailingHeight(h).height,
      structureHeight: r1(h.structure),
      volume: m3(roomGeometry(m, room).volume),
      zones: h.zones.map((z) => ({
        ceilingId: z.ceilingId,
        levelId: z.levelId,
        ...(z.boxId && { beamBoxId: z.boxId }),
        ...(z.slabId && { slabId: z.slabId }),
        ...(z.open && { open: true }),
        height: r1(z.height),
        area: areaM2(polygonsArea(z.polygons)),
      })),
    };
  },
});

const asPreset = defineQuery<{ ceilingId: string; name?: string }, unknown>({
  name: 'ceiling.asPreset',
  label: 'Podhled jako předloha',
  description:
    'Hotový podhled jako předloha pro jinou místnost: úrovně s odstupy od stěn, tvary hran a ukončení u stěn. ' +
    'Výsledek se předá do ceiling.create jako recipe; výšku, skladbu a místnost zadává nový podhled.',
  group: 'Podhledy',
  params: S.object({ ceilingId: S.id, name: { type: 'string' } }, ['ceilingId']),
  run(m, p) {
    const s = solvedCeiling(m, p.ceilingId) ?? fail('not-found', `Podhled ${p.ceilingId} neexistuje`);
    return presetOf(m, s, p.name?.trim() || s.room?.name || 'Předloha');
  },
});

const presetList = defineQuery<object, unknown>({
  name: 'ceilingPreset.list',
  label: 'Vlastní předlohy podhledů',
  description:
    'Vlastní předlohy podhledů uložené v projektu: presetId, název a tvar recipe (úrovně, hrany, ukončení u stěn). ' +
    'Založení: ceiling.create s presetId; uložení a smazání: ceilingPreset.save, ceilingPreset.delete.',
  group: 'Podhledy',
  params: S.object({}, []),
  run: (m) => projectPresets(m).map((p) => ({ presetId: p.id, name: p.name, recipe: presetBody(p) })),
});

export const CEILING_QUERIES = [
  asPreset,
  presetList,
  list,
  get,
  ceilingContextQuery,
  check,
  types,
  edgeTypes,
  clear,
  ceilingQuantitiesQuery,
  ceilingSheetQuery,
  ceilingFixturesQuery,
  ceilingFixtureRowQuery,
] as const;
