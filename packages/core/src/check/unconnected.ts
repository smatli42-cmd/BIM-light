// Kontrola modelu: konec stěny u jiné stěny, který k ní není napojený. Hlásí se jen konce, které napojit jde a
// mají se napojit – stěny vedle sebe, zakázané napojení ani bouraný stav chyba nejsou (revize 12-29).
import { cross, dist, endPoint, nearestOnPath, sub, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { sameNode } from '../junction/frame.ts';
import { endNode } from '../junction/nodes.ts';
import type { Model } from '../model/types.ts';
import { isWallFront } from '../wall-front/place.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { connectionsOf, endToType, findWall, sidesFor } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { stacked, type Body, type CheckIssue } from './walls.ts';

/** Konec blíž k referenční čáře druhé stěny než její tloušťka + tato vůle (mm) „chtěl být napojený“. */
const NEAR = 100;

/**
 * Stěny, které se napojovat nemají: výškově se nepotkají (stěna vikýře na střeše nad obvodovou zdí), patří
 * stejnému generátoru (čelo a bočnice vikýře – styk řeší vikýř), nebo se nová potkává s bouranou.
 */
export function apart(m: Model, a: Wall, b: Wall): boolean {
  if (a.generator && a.generator.generatorId === b.generator?.generatorId) return true;
  return !canJoinStatus(a.status, b.status) || stacked(m, a, b);
}

/** Rovnoběžné stěny, které leží vedle sebe (dilatace, dvojitá stěna): napojit nejdou. */
export function beside(a: Body, b: Body): boolean {
  if (!a.axis || !b.axis || Math.abs(cross(a.axis.d, b.axis.d)) > 0.02) return false;
  return Math.abs(cross(a.axis.d, sub(b.axis.p, a.axis.p))) >= (a.thickness + b.thickness) / 2 - 1;
}

/** Napojení konce na druhou stěnu uživatel zakázal („nespojovat“). */
const forbidden = (m: Model, wallId: Id, end: PathEnd, other: Id) =>
  connectionsOf(m, wallId).some((c) => {
    const side = sidesFor(c, wallId);
    return !!c.noJoin && side.own.at === endToType(end) && side.other.wallId === other;
  });

/**
 * Druhá stěna v tomto bodě končí a je napojená na bouranou: po zbourání se nová napojí sama (view/rejoin.ts),
 * v modelu proto vztah nemá.
 */
const afterDemolition = (m: Model, p: Vec2, a: Wall, b: Wall) =>
  (['start', 'end'] as const).some(
    (end) =>
      sameNode(endPoint(b.path, end), p) &&
      connectionsOf(m, b.id).some((c) => {
        const side = sidesFor(c, b.id);
        const third = findWall(m, side.other.wallId);
        return side.own.at === endToType(end) && !!third && !canJoinStatus(third.status, a.status);
      }),
  );

/** Předstěna stojí na líci stěny a do uzlů stěn nepatří, stěna z obrysu konce nemá. */
export function unconnected(m: Model, all: readonly Body[]): CheckIssue[] {
  const out: CheckIssue[] = [];
  const bodies = all.filter((b) => !isWallFront(b.wall));
  for (const a of bodies.filter((b) => !b.wall.outline))
    for (const end of ['start', 'end'] as const) {
      if (endNode(m, a.wall.id, end).kind !== 'free') continue;
      const p = endPoint(a.wall.path, end);
      const near = bodies.find(
        (b) =>
          b !== a &&
          dist(p, nearestOnPath(b.wall.path, p).point) <= b.thickness + NEAR &&
          !apart(m, a.wall, b.wall) &&
          !beside(a, b) &&
          !forbidden(m, a.wall.id, end, b.wall.id) &&
          !afterDemolition(m, p, a.wall, b.wall),
      );
      if (near)
        out.push({
          kind: 'unconnected',
          wallIds: [a.wall.id, near.wall.id],
          at: p,
          message: 'Konec stěny je u jiné stěny, ale není napojený',
        });
    }
  return out;
}
