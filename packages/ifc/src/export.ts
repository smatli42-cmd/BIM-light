// Export do IFC4 (plán stěn Z3, Z4, Z5, Z7, desky D1, střechy S3, krov S4a, schodiště a zábradlí): projekt, pozemek, budova, podlaží, stěny,
// desky, střechy (IfcRoof z IfcSlab ROOF) a trámy krovu se skladbou, výškou, otvory, stavem a vlastnostmi
// (Pset_WallCommon), předměty a nábytek, základy, terén, parcely a poloha v S-JTSK, skupiny prvků (IfcGroup + IfcRelAssignsToGroup). Výstup je text; zápis do souboru dělá aplikace přes Platform (základ 13).
import {
  allBeams,
  allRailings,
  allStairs,
  allRoofs,
  allSlabs,
  allWalls,
  drawableModel,
  SkipLog,
  isExcluded,
  withoutExcludedParts,
  type Id,
  type Model,
} from '@bim-light/core';
import { createContext, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { writeTypes } from './materials.ts';
import { writeSpatial } from './spatial.ts';
import { writePorts } from './ports.ts';
import { StepWriter, str, type Raw } from './step.ts';
import { writeWall } from './wall.ts';
import { writeCoping } from './coping.ts';
import { writeSlabs } from './slab.ts';
import { writeSlabOpenings } from './slab-opening.ts';
import type { WrittenOpenings } from './opening.ts';
import { writeReveals } from './reveal.ts';
import { writeShading } from './shading.ts';
import { writeWindows } from './window.ts';
import { writeRoofWindows } from './roof-window.ts';
import { writeSpaces } from './space.ts';
import { writeRoofs } from './roof.ts';
import { writeBeams } from './beam.ts';
import { writeRailings } from './railing.ts';
import { writeStairs } from './stair.ts';
import { writeGroups } from './group.ts';
import { writeFurniture } from './furniture.ts';
import { writeCeilingFixtures } from './ceiling-fixtures.ts';
import { writeDrains } from './drain.ts';
import { writeBeamBoxes } from './beam-box.ts';
import { writeCeilingParts, type Rooms } from './ceiling-parts.ts';
import { writeGraphics } from './graphics.ts';
import { connectFootings, writeFootings } from './footing.ts';
import { writeSiteContent } from './site.ts';
import type { IfcExportResult } from './report.ts';

export const IFC_SCHEMA = 'IFC4';

export interface IfcExportOptions {
  /** Název souboru v hlavičce. */
  readonly fileName?: string;
  /** Čas v hlavičce (ISO); pro stejný výstup při opakování ho jde zadat. */
  readonly timestamp?: string;
  /** Vývody zařizovacích předmětů (IfcDistributionPort); výchozí ano. */
  readonly ports?: boolean;
}

/** Jen prvky hlavního modelu (varianty se zatím neexportují) bez prvků vyloučených z instancí skupin. */
const exported = <T extends { id: Id; variant: { kind: string } }>(m: Model, xs: readonly T[]): T[] =>
  xs.filter((x) => x.variant.kind === 'main' && !isExcluded(m, x.id));

type Spatial = ReturnType<typeof writeSpatial>;

/** Stěny se skladbou; vrací entity po podlažích a vztahy k typům (Rel přidá `writeRelations`). */
function writeWalls(c: IfcContext, m: Model, spatial: Spatial) {
  const walls = exported(m, allWalls(m));
  const types = writeTypes(
    c,
    m,
    walls.map((x) => x.typeId),
  );
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const byId = new Map<Id, Raw>();
  const mats = new Map<Id, Raw>();
  const openings: WrittenOpenings = new Map();
  for (const wall of walls)
    c.report.attempt('wall', wall.id, () => {
      const storey = spatial.storeys.get(wall.storeyId);
      const type = types.get(wall.typeId);
      if (!storey) return `podlaží ${wall.storeyId} neexistuje`;
      if (!type) return `typ stěny ${wall.typeId} neexistuje`;
      const entity = writeWall(c, m, wall, storey, type, openings);
      byId.set(wall.id, entity);
      const coping = writeCoping(c, m, wall, entity, storey, mats);
      const reveals = writeReveals(c, m, wall, entity, storey, mats);
      byStorey.set(wall.storeyId, [
        ...(byStorey.get(wall.storeyId) ?? []),
        entity,
        ...(coping ? [coping] : []),
        ...reveals,
      ]);
      const els = [...(byType.get(wall.typeId)?.els ?? []), entity];
      byType.set(wall.typeId, { type: type.wallType, els });
    });
  return { byStorey, byType, byId, openings };
}

type Groups = { byStorey: Map<Id, Raw[]>; byType: Map<string, { type: Raw; els: Raw[] }> };

/** Vztahy: prvky v podlaží (IfcRelContainedInSpatialStructure) a prvky k typu (IfcRelDefinesByType). */
function writeRelations(c: IfcContext, spatial: Spatial, groups: readonly Groups[]) {
  const byStorey = new Map<Id, Raw[]>();
  for (const g of groups)
    for (const [id, els] of g.byStorey) byStorey.set(id, [...(byStorey.get(id) ?? []), ...els]);
  for (const [storeyId, els] of byStorey) {
    const s = spatial.storeys.get(storeyId);
    if (!s) continue;
    c.w.add('IfcRelContainedInSpatialStructure', [
      str(derivedGlobalId(`${storeyId}/contains`)),
      null,
      null,
      null,
      els,
      s.entity,
    ]);
  }
  for (const g of groups)
    for (const [key, { type, els }] of g.byType)
      c.w.add('IfcRelDefinesByType', [str(derivedGlobalId(`${key}/defines`)), null, null, null, els, type]);
}

/** Podhledy a jejich zařízení. */
function writeCeilingContent(c: IfcContext, m: Model, storeys: Spatial['storeys'], rooms: Rooms) {
  const ceilings = writeCeilingParts(c, m, storeys, rooms);
  const devices = writeCeilingFixtures(c, m, storeys, rooms, ceilings.byId);
  for (const [id, { entity }] of rooms) {
    const els = [...(ceilings.bySpace.get(id) ?? []), ...(devices.bySpace.get(id) ?? [])];
    if (!els.length) continue;
    const gid = str(derivedGlobalId(`${id}/contains`));
    c.w.add('IfcRelContainedInSpatialStructure', [gid, null, null, null, els, entity]);
  }
  return { ceilings, devices };
}

/** Zábradlí na schodišti: IfcRelConnectsElements schodiště → zábradlí (katalog-schodiste 38). */
function connectRailings(c: IfcContext, m: Model, stairs: Map<Id, Raw>, railings: Map<Id, Raw>) {
  for (const r of Object.values(m.railings ?? {}))
    for (const seg of r.segments) {
      if (seg.kind !== 'stair') continue;
      const [a, b] = [stairs.get(seg.stairId), railings.get(r.id)];
      if (!a || !b) continue;
      const gid = str(derivedGlobalId(`${r.id}/${seg.stairId}/connects`));
      c.w.add('IfcRelConnectsElements', [gid, null, null, null, null, a, b]);
    }
}

/** Vytvoří obsah souboru IFC z modelu (jen text; zprávu o vynechaných prvcích dá `exportIfcReport`). */
export const exportIfc = (model: Model, opts: IfcExportOptions = {}): string =>
  exportIfcReport(model, opts).text;

/**
 * Export se zprávou (revize 48-1): text souboru, počet zapsaných prvků a prvky, které se zapsat nepodařilo
 * (chybí podlaží nebo typ, chyba geometrie). Vadný prvek export nezastaví.
 */
export function exportIfcReport(model: Model, opts: IfcExportOptions = {}): IfcExportResult {
  // Prvky vyloučené z instancí skupin se neexportují, sousedé s nimi ale zůstanou napojení (skupiny-rozbor 8). Stěny, které nejde spočítat (chybí
  // typ, nečíslo v souřadnicích), se vyřadí předem – jinak by s sebou vzaly i sousedy (společné napojení).
  const unusable = new SkipLog();
  const m = drawableModel(withoutExcludedParts(model), unusable);
  const w = new StepWriter();
  const c = createContext(w, m.project.georef);
  for (const s of unusable.items) if (s.id) c.report.skipped.push({ ...s, id: s.id });
  const spatial = writeSpatial(c, m);
  const walls = writeWalls(c, m, spatial);
  const footings = writeFootings(c, m, spatial.storeys);
  const rooms = new Map<Id, { entity: Raw; placement: Raw }>();
  // Podhledy patří do místností, ty proto musí být zapsané dřív.
  const spaces = writeSpaces(c, m, spatial.storeys, rooms);
  const { ceilings, devices } = writeCeilingContent(c, m, spatial.storeys, rooms);
  const beamBoxes = writeBeamBoxes(c, m, spatial.storeys);
  const slabs = writeSlabs(c, m, exported(m, allSlabs(m)), spatial.storeys);
  writeSlabOpenings(c, m, slabs.byId);
  const roofs = writeRoofs(c, m, exported(m, allRoofs(m)), spatial.storeys);
  const beams = writeBeams(c, m, exported(m, allBeams(m)), spatial.storeys);
  connectFootings(c, m, new Map([...walls.byId, ...beams.byId]), footings.byId);
  const windows = writeWindows(c, m, walls.openings);
  const shading = writeShading(c, m, walls.openings, spatial.storeys);
  const roofWindows = writeRoofWindows(c, m, roofs.byId, spatial.storeys);
  const railings = writeRailings(c, m, exported(m, allRailings(m)), spatial.storeys);
  const stairs = writeStairs(c, m, exported(m, allStairs(m)), spatial.storeys);
  const furniture = writeFurniture(c, m, spatial.storeys);
  if (opts.ports !== false) writePorts(c, m, furniture.byId, spatial.storeys);
  const drains = writeDrains(c, m, exported(m, Object.values(m.drains)), spatial.storeys);
  const graphics = writeGraphics(c, m, furniture.byId, spatial.storeys);
  const products = [walls, roofs, beams, railings, stairs, furniture];
  writeRelations(c, spatial, [
    ...products,
    slabs,
    windows,
    roofWindows,
    shading,
    footings,
    ceilings,
    beamBoxes,
    devices,
    drains,
    graphics,
  ]);
  writeSiteContent(c, m, spatial.site);
  connectRailings(c, m, stairs.byId, railings.byId);
  writeGroups(
    c,
    m,
    new Map<Id, Raw>([
      ...[...products, ceilings, beamBoxes, devices, drains].flatMap((g) => [...g.byId]),
      ...[...slabs.byId].map(([id, s]) => [id, s.entity] as const),
      // Otvor s výplní zastupuje okno / dveře, proto výplně až po otvorech (fronta 48-2).
      ...[...walls.openings].map(([id, o]) => [id, o.entity] as const),
      ...windows.byId,
      ...roofWindows.byId,
      ...spaces,
    ]),
  );
  const text = w.toText({
    name: opts.fileName ?? `${m.project.name}.ifc`,
    stamp: opts.timestamp ?? '2000-01-01T00:00:00',
    schema: IFC_SCHEMA,
  });
  const { written, skipped, omitted } = c.report;
  return { text, written, skipped, omitted };
}
