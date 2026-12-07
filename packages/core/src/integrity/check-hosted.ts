// Celistvost – místnosti, schodiště, zábradlí, elektro, generátory (krov, vikýř) a skupiny.
import { regionError } from '../covering/regions.ts';
import type { CoveringRegion, CoveringZone } from '../covering/types.ts';
import { memberKind } from '../group/members.ts';
import type { Id } from '../ids/index.ts';
import type { Room } from '../room/types.ts';
import { checkHeight, checkPlaced, checkTop, checkVariant, req } from './check-elements.ts';
import { each, who, type Owner, type Report } from './report.ts';

function checkZones(
  r: Report,
  o: Owner,
  field: string,
  zones: readonly Pick<CoveringZone, 'typeId'>[] | undefined,
): void {
  zones?.forEach((z, i) => r.ref(o, `${field}[${i}].typeId`, 'coveringTypes', z.typeId));
}

/** Plochy na líci: tvar záznamu, jedinečné id a odkaz na typ (krok C, kontrola 2026-12-07). */
function checkRegions(r: Report, o: Owner, face: string, regions: readonly CoveringRegion[]): void {
  const field = `coverings.wallRegions.${face}`;
  if (!Array.isArray(regions)) return r.add('malformed', o, field, `${who(o)}: ${field} není seznam ploch`);
  const ids = new Set<string>();
  regions.forEach((x, i) => {
    const err = regionError(x);
    if (err) return r.add('malformed', o, `${field}[${i}]`, `${who(o)}: plocha ${field}[${i}] – ${err}`);
    if (ids.has(x.id))
      r.add('malformed', o, `${field}[${i}].id`, `${who(o)}: dvě plochy ${x.id} na líci ${face}`);
    ids.add(x.id);
    r.ref(o, `${field}[${i}].typeId`, 'coveringTypes', x.typeId);
  });
}

function checkRoom(r: Report, o: Owner, room: Room): void {
  checkPlaced(r, o, room);
  r.ref(o, 'categoryId', 'roomCategories', room.categoryId);
  checkTop(r, o, 'top', room.top);
  const c = room.coverings;
  if (!c) return;
  checkZones(r, o, 'coverings.wallZones', c.wallZones);
  for (const [face, zones] of Object.entries(c.wallOverrides ?? {}))
    checkZones(r, o, `coverings.wallOverrides.${face}`, zones);
  for (const [face, regions] of Object.entries(c.wallRegions ?? {})) checkRegions(r, o, face, regions);
  r.ref(o, 'coverings.floor', 'coveringTypes', c.floor);
  r.ref(o, 'coverings.ceiling', 'coveringTypes', c.ceiling);
}

const FRAME_TYPES = [
  'rafterTypeId',
  'collarTypeId',
  'purlinTypeId',
  'wallplateTypeId',
  'hipTypeId',
  'postTypeId',
] as const;

function checkGenerators(r: Report): void {
  each(r, 'roofFrames', (f, o) => {
    r.element(o, 'roofId', req(f.roofId), 'roof');
    checkVariant(r, o, f.variant);
    for (const key of FRAME_TYPES) r.ref(o, `settings.${key}`, 'beamTypes', f.settings[key]);
  });
  each(r, 'dormers', (d, o) => {
    r.element(o, 'roofId', req(d.roofId), 'roof');
    checkVariant(r, o, d.variant);
    r.ref(o, 'settings.typeId', 'dormerTypes', req(d.settings.typeId));
  });
}

/** Členové skupin existují, typ skupiny existuje a žádný prvek není ve dvou skupinách. */
function checkGroups(r: Report): void {
  const owner = new Map<Id, Id>();
  each(r, 'groups', (g, o) => {
    r.ref(o, 'typeId', 'groupTypes', req(g.typeId));
    r.ref(o, 'storeyId', 'storeys', req(g.storeyId));
    const missing = (field: string, id: Id) =>
      r.add('dangling-ref', o, field, `${who(o)}: člen ${id} v modelu není (pole ${field})`, {
        part: 'elements',
        id,
      });
    g.memberIds.forEach((id, i) => {
      if (memberKind(r.model, id) === null) missing(`memberIds[${i}]`, id);
      const other = owner.get(id);
      if (other && other !== g.id)
        r.add('duplicate-member', o, `memberIds[${i}]`, `${who(o)}: prvek ${id} je i ve skupině ${other}`, {
          part: 'groups',
          id: other,
        });
      owner.set(id, g.id);
    });
    g.excluded?.forEach((id, i) => {
      if (memberKind(r.model, id) === null) missing(`excluded[${i}]`, id);
    });
  });
}

export function checkHosted(r: Report): void {
  each(r, 'rooms', (room, o) => checkRoom(r, o, room));
  each(r, 'stairs', (s, o) => {
    checkPlaced(r, o, s);
    r.ref(o, 'typeId', 'stairTypes', req(s.typeId));
    checkHeight(r, o, s.height);
    r.element(o, 'wallId', s.wallId, 'wall');
    s.supports.forEach((p, i) => r.ref(o, `supports[${i}].beamTypeId`, 'beamTypes', p.beamTypeId));
  });
  each(r, 'railings', (rail, o) => {
    checkPlaced(r, o, rail);
    r.ref(o, 'typeId', 'railingTypes', req(rail.typeId));
    r.ref(o, 'rulesId', 'railingRules', req(rail.rulesId));
    rail.segments.forEach((s, i) => {
      if (s.kind === 'stair') r.ref(o, `segments[${i}].stairId`, 'stairs', req(s.stairId));
      if (s.kind === 'slab-edge') r.element(o, `segments[${i}].slabId`, req(s.slabId), 'slab');
    });
  });
  each(r, 'electroElements', (e, o) => {
    checkPlaced(r, o, e);
    r.ref(o, 'typeId', 'electroTypes', req(e.typeId));
    if (e.host.kind === 'wall') r.element(o, 'host.wallId', req(e.host.wallId), 'wall');
  });
  checkGenerators(r);
  checkGroups(r);
}
