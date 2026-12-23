// Posun počátku spárořezu (prvky stavby 9, základ 14): uloží se v místnosti jako posun vůči bodu
// zarovnání typu (roh / střed / osa) pro podlahu, strop, nebo líc stěny (wallId + strana). Logicky,
// ne souřadnicí – změna stěn a otvorů spárořez přepočítá a posun zůstane.
import { FACE_SIDES, faceKey, type FaceSide } from '../../covering/types.ts';
import { divisionAt, divisionFor } from '../../division/data.ts';
import { partAt, partKey } from '../../covering/tile-parts.ts';
import { roomTiling, tileOriginKey, type SurfaceTiling } from '../../covering/tiles.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Room } from '../../room/types.ts';
import { putRooms } from '../../model/update.ts';
import { roomOf } from '../room/room.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

/** Spárořezy líce nebo plochy přes zóny `base` (po částech), nebo podlahy / stropu. */
function tilingsOf(model: Model, room: Room, place: string, base: string): SurfaceTiling[] {
  return roomTiling(model, room).filter((x) =>
    place === 'wall' ? x.surface.place === 'wall' && tileOriginKey(x.surface) === base : x.originKey === base,
  );
}

/**
 * Posun, který dá křížení spár (křížek, rozhodnutí uživatele 2026-12-07 / 1) do bodu `at` roviny plochy:
 * vůči bodu zarovnání spárořezu části, do které bod padne (nebo zadané části). Stěna navázaná přes roh
 * zapíše posun hlavní stěny (jako tažení křížku), takže se pohne celý pás.
 */
function offsetFor(list: readonly SurfaceTiling[], at: Vec2, part?: string): [string, Vec2] {
  const t = part ? list.find((x) => x.part === part) : partAt(list, at);
  if (!t?.originKey) return fail('not-found', 'Plocha nemá spárořez (typ úpravy bez formátu dlaždic)');
  const l = t.layout;
  const co = { x: l.cross.x - l.origin.x, y: l.cross.y - l.origin.y };
  return [t.originKey, { x: at.x - co.x - l.anchor.x, y: at.y - co.y - l.anchor.y }];
}

export const coveringSetOrigin = defineCommand<{
  roomId: Id;
  place: 'floor' | 'ceiling' | 'wall';
  wallId?: Id;
  side?: FaceSide;
  region?: string;
  part?: string;
  offset?: { x: number; y: number } | null;
  at?: { x: number; y: number };
}>({
  name: 'covering.setOrigin',
  label: 'Počátek spárořezu',
  description:
    'Posune počátek spárořezu obkladu / dlažby vůči bodu zarovnání typu (od rohu = levý dolní roh plochy, ' +
    'na střed / na osu = střed plochy). offset = {x, y} v mm v rovině plochy (podlaha: x, y půdorysu; ' +
    'stěna: x po líci, y nahoru), null = bez posunu. Plochu určí place (floor / ceiling / wall) a u stěny ' +
    'wallId + side, u dílu dělení ploch navíc region (id dílu p1, p2… z covering.division, vlastní počátek). Každá ' +
    'oddělená část líce (zóna, kus oddělený otvorem nebo plochou) má vlastní počátek: part = část z dotazu ' +
    'covering.originPoints; offset bez part platí pro celý líc (části bez vlastního posunu). Místo offset jde zadat at = bod v rovině plochy, kam má přijít ' +
    'křížení spár (křížek ve výkresu, roh dlaždice v ose spáry; např. osa okna ' +
    'nebo hrana soklu z dotazu covering.originPoints); posun se dopočítá a ' +
    'zapíše se části, do které bod padne (nebo zadané part). Řezy se hned přepočítají ' +
    '(dotaz covering.tiles).',
  group: 'Povrchy',
  params: S.object(
    {
      roomId: S.id,
      place: S.enumOf(['floor', 'ceiling', 'wall'], 'podlaha, strop, líc stěny'),
      wallId: S.id,
      side: S.enumOf(FACE_SIDES, 'strana stěny (ref / opp / start / end)'),
      region: {
        type: 'string',
        description:
          'id dílu dělení ploch na líci, podlaze nebo stropu (covering.division › parts, covering.faceZones › regions)',
      },
      part: { type: 'string', description: 'část líce / plochy (covering.originPoints › part)' },
      offset: { oneOf: [S.point, { type: 'null' }], description: 'posun (mm); null = zrušit' },
      at: { ...S.point, description: 'bod v rovině plochy (mm), kam přijde křížení spár – místo offset' },
    },
    ['roomId', 'place'],
  ),
  run(model, p) {
    const room = roomOf(model, p.roomId);
    if (p.place === 'wall') {
      if (!p.wallId || !p.side) fail('invalid-params', 'U stěny chybí wallId a side');
      if (model.elements[p.wallId]?.category !== 'wall') fail('not-found', `Stěna ${p.wallId} neexistuje`);
      if (p.region && !divisionFor(room, p.wallId, p.side).parts.some((r) => r.id === p.region))
        fail('not-found', `Díl ${p.region} na stěně neexistuje`);
    } else if (p.wallId || p.part) fail('invalid-params', 'wallId a part jde zadat jen u place = wall');
    else if (p.region && !divisionAt(room, p.place).parts.some((r) => r.id === p.region))
      fail('not-found', `Díl ${p.region} ${p.place === 'floor' ? 'podlahy' : 'stropu'} neexistuje`);
    if ((p.offset === undefined) === (p.at === undefined)) fail('invalid-params', 'Zadej offset, nebo at');
    const face = p.place === 'wall' ? faceKey(p.wallId as Id, p.side as FaceSide) : p.place;
    const base = p.region ? `${face}#${p.region}` : face;
    const list = tilingsOf(model, room, p.place, base);
    if (p.part && !list.some((x) => x.part === p.part)) fail('not-found', `Část ${p.part} plochy neexistuje`);
    let keys = p.part ? [partKey(base, p.part)] : [base];
    // Spáry přes roh: posun drží hlavní stěna pásu (každá zóna může mít jinou), zápis k jiné by nic neudělal.
    if (room.coverings?.tileWrap && p.place === 'wall' && !p.region && !p.part) {
      const mains = new Set(list.flatMap((x) => (x.originKey ? [x.originKey] : [])));
      if (mains.size) keys = [...mains];
    }
    let offset = p.offset ?? null;
    if (p.at) {
      const [key, to] = offsetFor(list, p.at, p.part);
      [keys, offset] = [[key], to];
    }
    const c = room.coverings ?? {};
    const off = offset && (Math.abs(offset.x) > 1e-6 || Math.abs(offset.y) > 1e-6) ? offset : null;
    const rest = Object.entries(c.tileOrigins ?? {}).filter(([k]) => !keys.includes(k));
    const tileOrigins = Object.fromEntries([
      ...rest,
      ...(off ? keys.map((k) => [k, { x: off.x, y: off.y }] as const) : []),
    ]);
    return { model: putRooms(model, [{ ...room, coverings: { ...c, tileOrigins } }]) };
  },
});

export const coveringSetTileWrap = defineCommand<{ roomId: Id; wrap: boolean }>({
  name: 'covering.setTileWrap',
  label: 'Spáry přes roh',
  description:
    'Zapne / vypne spárořez stěn místnosti navázaný přes roh: spáry pokračují ze stěny na stěnu jako ' +
    'rozvinutý pás od nejdelší stěny (stejná zóna a typ), posun počátku kterékoli stěny posune celý pás. ' +
    'Vypnuto = každá stěna má vlastní zarovnání. Ostění otvorů navazuje na stěnu vždy.',
  group: 'Povrchy',
  params: S.object({ roomId: S.id, wrap: { type: 'boolean', description: 'navázat přes roh' } }, [
    'roomId',
    'wrap',
  ]),
  run(model, p) {
    const room = roomOf(model, p.roomId);
    const { tileWrap: _old, ...c } = room.coverings ?? {};
    const coverings = p.wrap ? { ...c, tileWrap: true } : c;
    return { model: putRooms(model, [{ ...room, coverings }]) };
  },
});
