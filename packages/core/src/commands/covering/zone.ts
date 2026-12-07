// Úpravy jedné výškové zóny stěn (prvky stavby 9, návrh pohled-steny-edit): typ nebo horní hrana zóny,
// rozdělení ve výšce, sloučení, zrušení všech vlastních zón stěn. Bez wallId mění zóny celé místnosti,
// s wallId + side zóny jedné stěny (přepis se založí ze zón místnosti). Stejné příkazy volá okno výkresu
// obkladu (klik, štětec, tažení hranice) i AI.
import { faceKey, type CoveringZone, type FaceSide, type RoomCoverings } from '../../covering/types.ts';
import { removeZoneAt, setZoneAt, splitZoneAt } from '../../covering/zone-edit.ts';
import { zonesError, zonesFor } from '../../covering/zones.ts';
import { NO_ZONES } from '../../covering/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Room } from '../../room/types.ts';
import { roomOf } from '../room/room.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkType, checkWall, setCoverings, SIDE, TYPE_ID, withOverride } from './assign.ts';

const GROUP = 'Povrchy';
const WHERE =
  'Bez wallId mění zóny celé místnosti (všechny stěny bez vlastních zón); s wallId a side jen jedné stěny ' +
  '(když stěna vlastní zóny nemá, založí se ze zón místnosti). Zóny a jejich indexy ukáže dotaz covering.faceZones.';

interface Where {
  roomId: Id;
  wallId?: Id;
  side?: FaceSide;
}

/** Zóny, které se mění: stěny (přepis, nebo zóny místnosti), nebo místnosti. */
function zonesOf(room: Room, p: Where): readonly CoveringZone[] {
  return p.wallId ? zonesFor(room, p.wallId, p.side as FaceSide) : (room.coverings?.wallZones ?? NO_ZONES);
}

/** Uloží nové zóny po kontrole (rostoucí hrany, poslední ke stropu). */
function put(model: Model, p: Where, zones: readonly CoveringZone[]): Model {
  const err = zonesError(zones);
  if (err) fail('invalid', err);
  return setCoverings(model, p.roomId, (c: RoomCoverings) =>
    p.wallId ? withOverride(c, faceKey(p.wallId, p.side as FaceSide), zones) : { ...c, wallZones: zones },
  );
}

function start(model: Model, p: Where): Room {
  const room = roomOf(model, p.roomId);
  checkWall(model, p.wallId, p.side);
  return room;
}

const whereParams = { roomId: S.id, wallId: S.id, side: SIDE };

export const coveringSetZone = defineCommand<
  Where & { index: number; typeId?: Id | null; top?: number | null }
>({
  name: 'covering.setZone',
  label: 'Upravit zónu stěn',
  description:
    'Změní jednu výškovou zónu stěn: typeId = typ úpravy (null = bez úpravy), top = horní hrana nad čistou ' +
    'podlahou v mm (null = ke stropu, jen poslední zóna). index = pořadí zóny odspodu od 0; index = počet zón ' +
    'přidá zónu ke stropu. ' +
    WHERE,
  group: GROUP,
  params: S.object(
    {
      ...whereParams,
      index: { type: 'integer', minimum: 0, description: 'zóna odspodu (0 = spodní)' },
      typeId: TYPE_ID,
      top: { oneOf: [{ type: 'number', minimum: 1 }, { type: 'null' }], description: 'horní hrana (mm)' },
    },
    ['roomId', 'index'],
  ),
  run(model, p) {
    const room = start(model, p);
    if (p.typeId !== undefined) checkType(model, p.typeId);
    const zones = zonesOf(room, p);
    if (p.index > zones.length) fail('invalid-params', `Zóna ${p.index} neexistuje (zón je ${zones.length})`);
    return {
      model: put(
        model,
        p,
        setZoneAt(zones, p.index, {
          ...(p.typeId !== undefined && { typeId: p.typeId }),
          ...(p.top !== undefined && { top: p.top }),
        }),
      ),
    };
  },
});

export const coveringSplitZone = defineCommand<Where & { at: number; typeId?: Id | null }>({
  name: 'covering.splitZone',
  label: 'Rozdělit zónu stěn',
  description:
    'Rozdělí zónu stěn ve výšce at (mm nad čistou podlahou): spodní díl si nechá typ, horní dostane typeId ' +
    '(nezadaný = stejný typ, hranici pak jde posunout covering.setZone). Např. listela, sokl, obklad do výšky. ' +
    WHERE,
  group: GROUP,
  params: S.object(
    {
      ...whereParams,
      at: { type: 'number', minimum: 1, description: 'výška dělení (mm)' },
      typeId: TYPE_ID,
    },
    ['roomId', 'at'],
  ),
  run(model, p) {
    const room = start(model, p);
    if (p.typeId !== undefined) checkType(model, p.typeId);
    const zones =
      splitZoneAt(zonesOf(room, p), p.at, p.typeId) ??
      fail('invalid', `Ve výšce ${p.at} mm není co dělit (hrana zóny, nebo nad zónami)`);
    return { model: put(model, p, zones) };
  },
});

export const coveringRemoveZone = defineCommand<Where & { index: number }>({
  name: 'covering.removeZone',
  label: 'Sloučit zónu stěn',
  description:
    'Odebere zónu stěn (index odspodu od 0): horní zóna převezme její rozsah, poslední zóna se sloučí se ' +
    'spodní. Jediná zóna nejde odebrat. ' +
    WHERE,
  group: GROUP,
  params: S.object({ ...whereParams, index: { type: 'integer', minimum: 0 } }, ['roomId', 'index']),
  run(model, p) {
    const room = start(model, p);
    const zones =
      removeZoneAt(zonesOf(room, p), p.index) ??
      fail('invalid', 'Tuto zónu nejde sloučit (jediná zóna, nebo neexistuje)');
    return { model: put(model, p, zones) };
  },
});

export const coveringClearOverrides = defineCommand<{ roomId: Id }>({
  name: 'covering.clearOverrides',
  label: 'Sjednotit stěny s místností',
  description:
    'Zruší vlastní zóny všech stěn místnosti – všechny stěny zase berou zóny místnosti (covering.setZones bez wallId).',
  group: GROUP,
  params: S.object({ roomId: S.id }, ['roomId']),
  run(model, p) {
    const room = roomOf(model, p.roomId);
    if (!Object.keys(room.coverings?.wallOverrides ?? {}).length)
      fail('invalid', 'Žádná stěna nemá vlastní zóny');
    return { model: setCoverings(model, p.roomId, (c) => ({ ...c, wallOverrides: {} })) };
  },
});
