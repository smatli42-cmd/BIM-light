// Dotazy na úpravy povrchů (prvky stavby 9) pro AI, 3D okno, rozvinutý pohled a info box místnosti.
// Plochy se počítají v jádře (`covering/surfaces.ts`) – jeden zdroj pro 3D, rozvinutý pohled i výkaz.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { coveringTypeAreas } from '../covering/area.ts';
import { surfaceLook } from '../covering/color.ts';
import { COVERING_MATERIALS, COVERING_TYPE_LIBRARY } from '../covering/library.ts';
import { allSurfaces, roomSurfaces } from '../covering/surfaces.ts';
import { coveringAppearance, coveringShade, coveringTile } from '../covering/look.ts';
import { COVERING_KIND_LABELS, type CoveringType } from '../covering/types.ts';
import { coveringTypeUsage } from '../covering/usage.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { GraphicView } from '../view/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pts = (ps: readonly Vec2[]) => ps.map((p) => ({ x: r1(p.x), y: r1(p.y) }));
const m2 = (mm2: number) => Math.round(mm2 / 1e4) / 100;

function viewOf(m: Model, id: string | undefined): GraphicView | undefined {
  if (!id) return undefined;
  return m.views[id] ?? m.views3d[id] ?? fail('not-found', `Pohled ${id} neexistuje`);
}

export const coveringSurfaces = defineQuery<{ storeyId?: string; roomId?: string; viewId?: string }, unknown>(
  {
    name: 'covering.surfaces',
    label: 'Plochy povrchů',
    description:
      'Spočítané plochy povrchů místností (podlaží, jedné místnosti, nebo celého modelu): place (wall / jamb / ' +
      'floor / ceiling), wallId + side, openingId + jambPart u ostění (jambPart bez openingId = horní polička předstěny), zone, region (plocha přes zóny), typeId, typeName, kind, ' +
      'polygons = obrysy v rovině plochy [{outer, holes}] (u, v v mm), frame = transformace do 3D ' +
      '(plane: origin, u, v, normal; cylinder: center, radius, angle0, dir – bod = center + radius·(cos a, ' +
      'sin a) + v·z, a = angle0 + dir·u/radius), color (#rrggbb přes funkci grafiky v pohledu viewId, jinak ' +
      'barva materiálu; null = bez úpravy), transparency (%), visible, area (m²), length (m, spodní hrana ' +
      'bez dveří – sokl). Normála míří do místnosti.',
    group: 'Povrchy',
    params: S.object({ storeyId: S.id, roomId: S.id, viewId: S.id }, []),
    run(m, p) {
      const view = viewOf(m, p.viewId);
      const list = p.roomId
        ? roomSurfaces(m, m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje`))
        : allSurfaces(m, p.storeyId);
      return list.flatMap((s) => {
        const room = m.rooms[s.roomId];
        if (!room) return [];
        const type = s.typeId ? m.coveringTypes[s.typeId] : undefined;
        const look = surfaceLook(m, room, s.typeId, view);
        return [
          {
            id: s.id,
            roomId: s.roomId,
            roomNumber: room.number,
            storeyId: s.storeyId,
            place: s.place,
            ...(s.wallId && { wallId: s.wallId, side: s.side }),
            ...(s.openingId && { openingId: s.openingId }),
            ...(s.jambPart && { jambPart: s.jambPart }),
            ...(s.zone !== undefined && { zone: s.zone }),
            ...(s.region !== undefined && { region: s.region }),
            typeId: s.typeId,
            typeName: type?.name ?? null,
            kind: type?.kind ?? null,
            ...look,
            area: m2(s.area),
            length: r1(s.length) / 1000,
            polygons: s.polygons.map((g) => ({ outer: pts(g.outer), holes: g.holes.map(pts) })),
            frame: s.frame,
          },
        ];
      });
    },
  },
);

/** Platný povrch typu úpravy (vlastní, jinak výchozí povrch materiálu). */
function lookOf(m: Model, t: CoveringType) {
  const a = coveringAppearance(m, t);
  return a ? { id: a.id, name: a.name, color: a.color } : null;
}

export const coveringTypeList = defineQuery<Record<string, never>, unknown>({
  name: 'coveringType.list',
  label: 'Typy úprav povrchů',
  description:
    'Typy úprav povrchů (IfcCovering): id, name, kind (paint / plaster / skim / tiling / floor-tiles / ' +
    'flooring / ceiling / skirting) a kindLabel, materialId a materialName, appearanceId (vlastní povrch, ' +
    'null = výchozí povrch materiálu), look = platný povrch (id, název, barva), tile = formát spárořezu ' +
    'spočtený z povrchu (mm, spára, barva spáry, zarovnání typu, vazba, natočení) u obkladu, dlažby, soklu ' +
    'a kazetového podhledu, used = počet místností, které typ používají, area = jejich plocha s typem (m²), source = klíč původu v knihovně ' +
    '(coveringType.load), shade = kód odstínu NCS / RAL povrchu, manufacturer, product (prázdné = neurčeno).',
  group: 'Povrchy',
  params: S.object({}, []),
  run: (m) =>
    Object.values(m.coveringTypes).map((t) => ({
      id: t.id,
      name: t.name,
      kind: t.kind,
      kindLabel: COVERING_KIND_LABELS[t.kind],
      materialId: t.materialId,
      materialName: m.materials[t.materialId ?? '']?.name ?? null,
      appearanceId: t.appearanceId ?? null,
      look: lookOf(m, t),
      tile: coveringTile(m, t),
      used: coveringTypeUsage(m, t.id),
      area: m2(coveringTypeAreas(m).get(t.id) ?? 0),
      source: t.source?.itemId ?? null,
      shade: coveringShade(m, t),
      manufacturer: t.manufacturer ?? '',
      product: t.product ?? '',
    })),
});

export const coveringTypeLibrary = defineQuery<Record<string, never>, unknown>({
  name: 'coveringType.library',
  label: 'Knihovna typů úprav',
  description:
    'Typy úprav v knihovně (vzory pro coveringType.load): key, name, kind, kindLabel, appearanceId, tile ' +
    '(formát z povrchu); inProject = ' +
    'projekt už má typ s tímto původem.',
  group: 'Povrchy',
  params: S.object({}, []),
  run: (m) => {
    // Formát vzoru podle materiálu knihovny (id materiálu v projektu se může lišit – kontrola rozdílu).
    const lib = Object.fromEntries(COVERING_MATERIALS.map((x) => [x.id, x]));
    const library = { ...m, materials: { ...m.materials, ...lib } };
    return COVERING_TYPE_LIBRARY.map((t) => ({
      key: t.id,
      name: t.name,
      kind: t.kind,
      kindLabel: COVERING_KIND_LABELS[t.kind],
      appearanceId: t.appearanceId ?? null,
      tile: coveringTile(library, t),
      inProject: Object.values(m.coveringTypes).some((x) => x.source?.itemId === t.id),
    }));
  },
});
