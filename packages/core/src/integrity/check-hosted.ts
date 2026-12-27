// Celistvost – místnosti, schodiště, zábradlí, elektro, generátory (krov, vikýř) a skupiny.
import { assetFine } from '../asset/index.ts';
import { isGraphic } from '../cabinet/graphic.ts';
import type { CoveringZone } from '../covering/types.ts';
import { dividerError, partError } from '../division/data.ts';
import type { SurfaceDivision } from '../division/types.ts';
import { groupedAssemblyOf, isMemberId, memberKind } from '../group/members.ts';
import type { Id } from '../ids/index.ts';
import type { Room } from '../room/types.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { checkHeight, checkPlaced, checkTop, checkVariant, req } from './check-elements.ts';
import { each, who, type Owner, type Report } from './report.ts';
import { betweenOf, faceHostIds, faceOf, slotOf } from '../item/mount-types.ts';

function checkZones(
  r: Report,
  o: Owner,
  field: string,
  zones: readonly Pick<CoveringZone, 'typeId'>[] | undefined,
): void {
  zones?.forEach((z, i) => r.ref(o, `${field}[${i}].typeId`, 'coveringTypes', z.typeId));
}

/** Seznam záznamů: tvar (chyba), jedinečné id. */
function checkList<T extends { id: string }>(
  r: Report,
  o: Owner,
  field: string,
  list: readonly T[] | undefined,
  err: (x: T) => string | null,
  each: (x: T, i: number) => void,
): void {
  if (!Array.isArray(list)) return r.add('malformed', o, field, `${who(o)}: ${field} není seznam`);
  const ids = new Set<string>();
  list.forEach((x, i) => {
    const e = err(x);
    if (e) return r.add('malformed', o, `${field}[${i}]`, `${who(o)}: ${field}[${i}] – ${e}`);
    if (ids.has(x.id)) r.add('malformed', o, `${field}[${i}].id`, `${who(o)}: dvakrát ${x.id} v ${field}`);
    ids.add(x.id);
    each(x, i);
  });
}

/** Dělení ploch: tvar čar a dílů, jedinečná id, odkaz dílu na typ (návrh dělení ploch 3.4). */
function checkDivision(r: Report, o: Owner, face: string, d: SurfaceDivision): void {
  const field = `coverings.divisions.${face}`;
  if (typeof d !== 'object' || d === null) return r.add('malformed', o, field, `${who(o)}: ${field} chybí`);
  checkList(r, o, `${field}.dividers`, d.dividers, dividerError, () => undefined);
  checkList(r, o, `${field}.parts`, d.parts, partError, (x, i) =>
    r.ref(o, `${field}.parts[${i}].typeId`, 'coveringTypes', x.typeId),
  );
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
  for (const [face, d] of Object.entries(c.divisions ?? {})) checkDivision(r, o, face, d);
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
      if (!isMemberId(r.model, id)) missing(`memberIds[${i}]`, id);
      const other = owner.get(id);
      if (other && other !== g.id)
        r.add('duplicate-member', o, `memberIds[${i}]`, `${who(o)}: prvek ${id} je i ve skupině ${other}`, {
          part: 'groups',
          id: other,
        });
      owner.set(id, g.id);
      // Kus sestavy, která je ve skupině, už ve skupině je – přímo podruhé ne (S2).
      const unit = r.model.furnitureAssemblies?.[id] ? null : groupedAssemblyOf(r.model, id);
      if (unit)
        r.add('duplicate-member', o, `memberIds[${i}]`, `${who(o)}: prvek ${id} je už v sestavě ${unit}`, {
          part: 'furnitureAssemblies',
          id: unit,
        });
    });
    g.excluded?.forEach((id, i) => {
      if (memberKind(r.model, id) === null) missing(`excluded[${i}]`, id);
    });
  });
}

/** Sestavy nábytku: podlaží, varianta a členové. */
function checkAssemblies(r: Report): void {
  each(r, 'furnitureAssemblies', (a, o) => {
    checkPlaced(r, o, a);
    a.memberIds.forEach((id, i) => r.ref(o, `memberIds[${i}]`, 'cabinets', id));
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
  each(r, 'cabinets', (c, o) => cabinetRefs(r, o, c));
  checkFrontStyles(r);
  checkAssemblies(r);
  each(r, 'worktops', (w, o) => {
    checkPlaced(r, o, w);
    r.ref(o, 'materialId', 'materials', w.materialId ?? undefined);
    w.cabinetIds.forEach((id, i) => r.ref(o, `cabinetIds[${i}]`, 'cabinets', id));
    w.cutouts?.forEach((c, i) => r.ref(o, `cutouts[${i}].source`, 'items', c.source));
    w.junctions?.forEach((j, i) => r.ref(o, `junctions[${i}].cabinetId`, 'cabinets', j.cabinetId));
  });
  each(r, 'footings', (f, o) => {
    checkPlaced(r, o, f);
    r.ref(o, 'typeId', 'footingTypes', req(f.typeId));
    const hosts = Object.values(r.model.relations).filter(
      (x) => x.kind === 'foundation' && x.footingId === f.id,
    ).length;
    if (hosts !== (f.place.on === 'host' ? 1 : 0))
      r.add('dangling-ref', o, 'place', `${who(o)}: vazeb na hostitele ${hosts}, umístění ${f.place.on}`);
  });
  each(r, 'ceilings', (c, o) => {
    checkPlaced(r, o, c);
    r.ref(o, 'typeId', 'ceilingTypes', req(c.typeId));
    c.levels?.forEach((l, i) => l.typeId && r.ref(o, `levels[${i}].typeId`, 'ceilingTypes', l.typeId));
    c.edges?.forEach((e, i) => r.ref(o, `edges[${i}].edgeTypeId`, 'ceilingEdgeTypes', req(e.edgeTypeId)));
    c.wallEdges?.forEach((e, i) => {
      r.ref(o, `wallEdges[${i}].edgeTypeId`, 'ceilingEdgeTypes', req(e.edgeTypeId));
      r.ref(o, `wallEdges[${i}].wallId`, 'elements', e.wallId ?? undefined);
    });
    if (c.outline.kind === 'room') r.ref(o, 'outline.roomId', 'rooms', req(c.outline.roomId));
  });
  each(r, 'items', (it, o) => {
    checkPlaced(r, o, it);
    r.ref(o, 'typeId', 'itemTypes', req(it.typeId));
    // Uložení (S2, J1): skříň nebo deska hostitele musí existovat (smazání vazbu zruší, followMounts).
    const slot = slotOf(it);
    if (slot) r.ref(o, 'mount.cabinetId', 'cabinets', slot.cabinetId);
    const face = faceOf(it);
    const ids = face && faceHostIds(face.host);
    if (ids?.worktop) r.ref(o, 'mount.host.worktop', 'worktops', ids.worktop);
    if (ids?.cabinet) r.ref(o, 'mount.host.board[0]', 'cabinets', ids.cabinet);
    if (ids?.wall) r.element(o, 'mount.host.wall', ids.wall, 'wall');
    betweenOf(it)?.cabinets.forEach((id, i) => id && r.ref(o, `mount.cabinets[${i}]`, 'cabinets', id));
  });
  each(r, 'electroElements', (e, o) => {
    checkPlaced(r, o, e);
    r.ref(o, 'typeId', 'electroTypes', req(e.typeId));
    if (e.host.kind === 'wall') r.element(o, 'host.wallId', req(e.host.wallId), 'wall');
  });
  each(r, 'drains', (d, o) => {
    checkPlaced(r, o, d);
    r.element(o, 'hostId', req(d.hostId), 'slab');
    r.ref(o, 'typeId', 'drainTypes', d.typeId);
  });
  each(r, 'assets', (a, o) => {
    if (!assetFine(a))
      r.add('malformed', o, 'data', `${who(o)} (${a.name}): soubor je poškozený, nahrajte ho znovu`);
  });
  checkGenerators(r);
  checkGroups(r);
}

/** Odkazy skříně: materiály rolí a dílců, výřezy, profily, dílce dráhy, styly čel. */
function cabinetRefs(r: Report, o: Owner, c: Cabinet): void {
  checkPlaced(r, o, c);
  Object.entries(c.roles).forEach(([role, spec]) =>
    r.ref(o, `roles.${role}.materialId`, 'materials', spec.materialId ?? undefined),
  );
  c.boards.forEach((b, i) => {
    r.ref(o, `boards[${i}].materialId`, 'materials', b.materialId ?? undefined);
    b.cutouts?.forEach((x, j) => r.ref(o, `boards[${i}].cutouts[${j}].source`, 'items', x.source));
    // Profil hrany (A3b); blok obrysu ne – je jen pracovní kresba, chybějící se založí znovu.
    for (const [k, id] of Object.entries(b.edgeProfiles ?? {}))
      r.ref(o, `boards[${i}].edgeProfiles.${k}`, 'profiles', id);
  });
  c.profileParts?.forEach((p, i) => {
    r.ref(o, `profileParts[${i}].profileId`, 'profiles', p.profileId);
    r.ref(o, `profileParts[${i}].materialId`, 'materials', p.materialId ?? undefined);
  });
  pathPartRefs(r, o, c);
  frontStyleUses(r, o, c);
  partRefs(r, o, c);
  // Společný díl sestavy (A5c): sestava a krajní kusy rozsahu.
  if (c.shared) {
    r.ref(o, 'shared.assemblyId', 'furnitureAssemblies', c.shared.assemblyId);
    r.ref(o, 'shared.from', 'cabinets', c.shared.from);
    r.ref(o, 'shared.to', 'cabinets', c.shared.to);
  }
}

/** Typy vlastních dílů z 3D šablon: podnož stolu a podpěry polic (i u typu skříně, `at` = `body.`). */
export function partRefs(
  r: Report,
  o: Owner,
  c: Pick<Cabinet, 'table' | 'fittings' | 'profileParts'>,
  at = '',
): void {
  r.ref(o, `${at}table.profileId`, 'profiles', c.table?.profileId);
  r.ref(o, `${at}table.railProfileId`, 'profiles', c.table?.railProfileId);
  c.table?.bars?.forEach((b, i) => r.ref(o, `${at}table.bars[${i}].profileId`, 'profiles', b.profileId));
  r.ref(o, `${at}table.baseTypeId`, 'itemTypes', c.table?.baseTypeId);
  r.ref(o, `${at}table.legTypeId`, 'itemTypes', c.table?.legTypeId);
  c.table?.bars?.forEach((b, i) =>
    r.ref(o, `${at}table.bars[${i}].typeId`, 'itemTypes', b.typeId ?? undefined),
  );
  c.profileParts?.forEach((p, i) => r.ref(o, `${at}profileParts[${i}].typeId`, 'itemTypes', p.typeId));
  c.fittings?.forEach((f, i) => r.ref(o, `${at}fittings[${i}].typeId`, 'itemTypes', f.typeId));
  c.fittings?.forEach((f, i) => {
    if (f.kind === 'graphic' && !isGraphic(f))
      r.add('malformed', o, `${at}fittings[${i}].graphic`, `${who(o)}: grafika na dílci je poškozená`);
    const s = f.graphic?.source;
    if (s?.kind === 'asset') r.ref(o, `${at}fittings[${i}].graphic.source.assetId`, 'assets', s.assetId);
  });
}

/** Styl čela pole čel (A3c) a typ úchytky (J5) musí existovat – u skříně i u těla typu skříně. */
export function frontStyleUses(r: Report, o: Owner, c: Pick<Cabinet, 'spaces' | 'fronts'>, at = ''): void {
  const walk = (n: unknown, at: string): void => {
    const x = n as {
      kind?: string;
      styleId?: string;
      handle?: { typeId?: string };
      glazing?: { materialId?: string | null };
      rails?: readonly { profile?: { id?: string } }[];
      children?: readonly unknown[];
    };
    if (x.kind === 'panel' && x.styleId) r.ref(o, `${at}.styleId`, 'frontStyles', x.styleId);
    if (x.kind === 'panel' && x.handle?.typeId) r.ref(o, `${at}.handle.typeId`, 'itemTypes', x.handle.typeId);
    r.ref(o, `${at}.glazing.materialId`, 'materials', x.glazing?.materialId);
    x.rails?.forEach((l, i) => r.ref(o, `${at}.rails[${i}].profile.id`, 'profiles', l.profile?.id));
    x.children?.forEach((ch, i) => walk(ch, `${at}.children[${i}]`));
  };
  if (c.spaces) walk(c.spaces, `${at}spaces`);
  if (c.fronts) walk(c.fronts, `${at}fronts`);
}

/** Materiály a profil stylů čel (A3c). */
function checkFrontStyles(r: Report): void {
  each(r, 'frontStyles', (s, o) => {
    r.ref(o, 'materialId', 'materials', s.materialId ?? undefined);
    if (s.kind !== 'frame') return;
    r.ref(o, 'profileId', 'profiles', s.profileId ?? undefined);
    r.ref(o, 'infill.materialId', 'materials', s.infill.materialId ?? undefined);
  });
}

/** Ohýbané desky a lamely skříně (A3d); dílec dráhy (follow) a hostitel hlásí výpis, ne celistvost. */
function pathPartRefs(r: Report, o: Owner, c: Cabinet): void {
  c.bentBoards?.forEach((b, i) => {
    r.ref(o, `bentBoards[${i}].materialId`, 'materials', b.materialId ?? undefined);
    r.ref(o, `bentBoards[${i}].bend.materialId`, 'materials', b.bend.materialId ?? undefined);
  });
  c.slatClads?.forEach((s, i) => {
    r.ref(o, `slatClads[${i}].profileId`, 'profiles', s.profileId);
    r.ref(o, `slatClads[${i}].materialId`, 'materials', s.materialId ?? undefined);
    r.ref(o, `slatClads[${i}].backing.materialId`, 'materials', s.backing?.materialId ?? undefined);
  });
}
