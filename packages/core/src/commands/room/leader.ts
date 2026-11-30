// Příkazy odkazové čáry razítka místnosti (pokyn uživatele 2026-11-30; Revit Room Tag – Leader, Elbow,
// Attached / Free End): zapnutí a vypnutí, zakončení, body lomu, konec; posun bodu, přidání a odebrání lomu
// (úchyty v půdorysu volají tytéž příkazy). Lom srovnaný do přímky se sousedy zmizí (room/leader.ts).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putRooms } from '../../model/update.ts';
import { stampCenter } from '../../room/draw.ts';
import { roomGeometry } from '../../room/geometry.ts';
import { addElbow, cleanLeader, leaderPointCount, moveLeaderPoint, removeElbow } from '../../room/leader.ts';
import { LEADER_END_MARKS, type LeaderEndMark, type Room, type RoomTagLeader } from '../../room/types.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { roomOf } from './room.ts';

const IDS = { type: 'array', items: S.id, minItems: 1 } as JsonSchema;
const POINTS: JsonSchema = {
  type: 'array',
  items: S.point,
  description: 'body lomu od razítka ke konci (mm)',
};
const END: JsonSchema = { oneOf: [S.point, { type: 'null' }], description: 'konec čáry; null = bod uvnitř' };
const MARK = S.enumOf(LEADER_END_MARKS, 'zakončení v místnosti: none / dot (tečka, výchozí) / arrow');

/** Místnost s novou čarou (vyčištěné lomy). */
const withLeader = (r: Room, l: RoomTagLeader): Room => ({
  ...r,
  tagLeader: cleanLeader(r, l, stampCenter(r)),
});

function leaderOf(m: Model, id: Id): { r: Room; l: RoomTagLeader } {
  const r = roomOf(m, id);
  if (!r.tagLeader) fail('invalid', `Místnost ${r.number} nemá odkazovou čáru (room.setTagLeader on)`);
  return { r, l: r.tagLeader };
}

/**
 * Razítko posunuté mimo obrys místnosti dostane odkazovou čáru (pokyn uživatele 2026-11-30, Rozhodl Code):
 * jen když čára ještě nebyla zapnutá ani výslovně vypnutá v tomtéž příkazu.
 */
export function autoLeader(m: Model, r: Room): Room {
  if (r.tagLeader || !r.stampAt) return r;
  const g = roomGeometry(m, r);
  if (g.state !== 'ok' || !g.outline.length || pointInPolygon(r.stampAt, g.outline)) return r;
  return { ...r, tagLeader: { elbows: [] } };
}

interface SetParams {
  roomIds: Id[];
  on?: boolean;
  elbows?: Vec2[];
  end?: Vec2 | null;
  endMark?: LeaderEndMark;
}

export const roomSetTagLeader = defineCommand<SetParams>({
  name: 'room.setTagLeader',
  label: 'Odkazová čára popisky místnosti',
  description:
    'Odkazová čára od razítka místnosti do místnosti (malá místnost s popiskou vedle): on = zapnout / ' +
    'vypnout, elbows = body lomu od razítka ke konci (prázdné = rovná), end = konec čáry (null = bod uvnitř ' +
    'místnosti), endMark = zakončení (none / dot / arrow, výchozí tečka). Začátek se počítá na okraji ' +
    'razítka a míří na střed bloku razítka (lomená: na bok ve výšce středu). Razítko se posouvá přes room.update stampAt; posun mimo obrys ' +
    'čáru zapne sám. Lom v přímce se sousedy se zruší. Body viz room.tagLeaders.',
  group: 'Místnost',
  params: S.object({ roomIds: IDS, on: { type: 'boolean' }, elbows: POINTS, end: END, endMark: MARK }, [
    'roomIds',
  ]),
  run(model, p) {
    const rooms = p.roomIds.map((id) => {
      const r = roomOf(model, id);
      if (p.on === false) {
        const { tagLeader: _l, ...rest } = r;
        return rest as Room;
      }
      const old = r.tagLeader ?? { elbows: [] };
      const { end: oldEnd, ...keep } = old;
      const end = p.end === undefined ? oldEnd : (p.end ?? undefined);
      const l: RoomTagLeader = {
        ...keep,
        elbows: p.elbows ?? old.elbows,
        ...(end && { end }),
        ...(p.endMark && { endMark: p.endMark }),
      };
      return withLeader(r, l);
    });
    return { model: putRooms(model, rooms) };
  },
});

export const roomMoveTagLeaderPoint = defineCommand<{ roomId: Id; index: number; point: Vec2 }>({
  name: 'room.moveTagLeaderPoint',
  label: 'Posunout bod odkazové čáry',
  description:
    'Posune bod odkazové čáry razítka: index 0…n−1 = bod lomu (od razítka), n = konec čáry v místnosti ' +
    '(n = počet lomů). Lom posunutý do přímky se sousedy zmizí.',
  group: 'Místnost',
  params: S.object({ roomId: S.id, index: { type: 'integer', minimum: 0 }, point: S.point }, [
    'roomId',
    'index',
    'point',
  ]),
  run(model, p) {
    const { r, l } = leaderOf(model, p.roomId);
    if (p.index >= leaderPointCount(l)) fail('invalid', `Čára má jen ${leaderPointCount(l)} bodů`);
    return { model: putRooms(model, [withLeader(r, moveLeaderPoint(l, p.index, p.point))]) };
  },
});

export const roomAddTagLeaderElbow = defineCommand<{ roomId: Id; segment: number; point: Vec2 }>({
  name: 'room.addTagLeaderElbow',
  label: 'Přidat lom odkazové čáry',
  description:
    'Přidá bod lomu do úseku odkazové čáry (Revit Add Elbow): segment 0 = od razítka k prvnímu bodu, ' +
    'poslední = ke konci; point = poloha nového lomu (mm).',
  group: 'Místnost',
  params: S.object({ roomId: S.id, segment: { type: 'integer', minimum: 0 }, point: S.point }, [
    'roomId',
    'segment',
    'point',
  ]),
  run(model, p) {
    const { r, l } = leaderOf(model, p.roomId);
    return { model: putRooms(model, [withLeader(r, addElbow(l, p.segment, p.point))]) };
  },
});

export const roomRemoveTagLeaderElbow = defineCommand<{ roomId: Id; index: number }>({
  name: 'room.removeTagLeaderElbow',
  label: 'Odebrat lom odkazové čáry',
  description: 'Odebere bod lomu odkazové čáry (index od razítka); bez lomů je čára rovná.',
  group: 'Místnost',
  params: S.object({ roomId: S.id, index: { type: 'integer', minimum: 0 } }, ['roomId', 'index']),
  run(model, p) {
    const { r, l } = leaderOf(model, p.roomId);
    if (p.index >= l.elbows.length) fail('invalid', `Čára nemá lom ${p.index}`);
    return { model: putRooms(model, [withLeader(r, removeElbow(l, p.index))]) };
  },
});

export const ROOM_LEADER_COMMANDS = [
  roomSetTagLeader,
  roomMoveTagLeaderPoint,
  roomAddTagLeaderElbow,
  roomRemoveTagLeaderElbow,
] as const;
