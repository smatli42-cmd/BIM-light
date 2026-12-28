// Dotaz pro AI: kam jde u stěn postavit zařizovací předmět (docs/navrh-zarizovaci-predmety.md kap. 6) – úseky lícu, volná
// místa a osy sousedů, od kterých se měří.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { roomBefore } from '../fixture/along.ts';
import { faceLine, type FaceLine } from '../fixture/face-line.ts';
import { isMain } from '../fixture/main.ts';
import { neighbours } from '../fixture/neighbours.ts';
import { faceRuns, type FaceRun } from '../fixture/run.ts';
import { freeGaps } from '../fixture/spot.ts';
import { roomLabel } from '../furniture/facts.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWalls, findWall } from '../wall/queries.ts';
import { defineQuery } from './types.ts';

interface Params {
  storeyId?: Id;
  wallId?: Id;
  roomId?: Id;
  depth?: number;
  bottom?: number;
  top?: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Hloubka a výška pásu u stěny, když je dotaz nezadá (největší dnešní předmět). */
const BAND = { depth: 750, bottom: 0, top: 900 } as const;

function runFacts(m: Model, line: FaceLine, run: FaceRun, p: Params) {
  const z = m.storeys[line.wall.storeyId]?.elevation ?? 0;
  const band = {
    ...{ storeyId: line.wall.storeyId, depth: p.depth ?? BAND.depth },
    ...{ z0: z + (p.bottom ?? BAND.bottom), z1: z + (p.top ?? BAND.top) },
  };
  const near = neighbours(m, line, band, new Set()).filter((n) => n.hi > run.left.t && n.lo < run.right.t);
  const from = (t: number) => r1(t - run.left.t);
  const end = (e: FaceRun['left']) => ({ kind: e.kind, wallId: e.wallId });
  const room = roomBefore(m, line, run);
  return {
    ...{ wall: line.wall.id, face: line.face, roomId: room, room: roomLabel(m, room) },
    length: from(run.right.t),
    ...{ left: end(run.left), right: end(run.right) },
    free: freeGaps({ run, near }).map((g) => ({ from: from(g.lo), to: from(g.hi), width: r1(g.hi - g.lo) })),
    neighbours: near.map((n) => ({
      id: n.id,
      mark: m.cabinets?.[n.id]?.mark ?? m.itemTypes?.[m.items?.[n.id]?.typeId ?? '']?.mark ?? '',
      ...{ from: from(n.lo), to: from(n.hi) },
      ...(n.axis !== undefined && { axis: from(n.axis) }),
    })),
  };
}

export const itemWallSpots = defineQuery<Params, unknown>({
  name: 'item.wallSpots',
  label: 'Místa u stěn',
  description:
    'Kam jde u stěn postavit zařizovací předmět: pro každý úsek líce mezi rohy wall, face (pro along příkazu item.place), ' +
    'room, length a left / right (corner = roh se stěnou wallId, end = konec zdi). free = volná místa a neighbours = ' +
    'sousedé (id, mark, from, to, axis = osa, ke které se měří); čísla jsou mm od levého konce úseku při pohledu na ' +
    'stěnu z místnosti. Omezí se storeyId, wallId nebo roomId; depth, bottom, top = pás, ve kterém se sousedé hledají ' +
    `(výchozí ${BAND.depth} mm od stěny, výška ${BAND.bottom} až ${BAND.top}).`,
  group: 'Nábytek',
  params: S.object(
    {
      ...{ storeyId: S.id, wallId: S.id, roomId: S.id },
      depth: S.number('hloubka předmětu (mm)', { exclusiveMinimum: 0 }),
      bottom: S.number('spodek předmětu nad podlahou (mm)'),
      top: S.number('horní hrana předmětu nad podlahou (mm)'),
    },
    [],
  ),
  run(m, p) {
    if (p.wallId && !findWall(m, p.wallId)) fail('not-found', `Stěna ${p.wallId} neexistuje`);
    return allWalls(m)
      .filter(
        (w) => isMain(w) && (!p.storeyId || w.storeyId === p.storeyId) && (!p.wallId || w.id === p.wallId),
      )
      .flatMap((w) => (['ref', 'opp'] as const).flatMap((f) => faceLine(m, w.id, f) ?? []))
      .flatMap((line) => faceRuns(m, line).map((run) => runFacts(m, line, run, p)))
      .filter((x) => !p.roomId || x.roomId === p.roomId);
  },
});
