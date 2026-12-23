// Příkazy: napojit / odpojit stěny (základ 24) a smazat stěny (průřezová pravidla, základ 7).
import { dist, endPoint, nearestOnPath, type PathEnd } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putRelations, removeRelations } from '../../model/update.ts';
import type { ConnectionType } from '../../relation/types.ts';
import { deleteElements } from '../../rules/delete.ts';
import { CONNECT_TOL } from '../../wall/auto-connect.ts';
import { wallGeometry } from '../../wall/geometry.ts';
import { connectionsOf, endToType, sidesFor, typeToEnd } from '../../wall/queries.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { END_SCHEMA, WALL_IDS } from './shared.ts';

export interface ConnectParams {
  wallId: Id;
  end: PathEnd;
  toWallId: Id;
  at: ConnectionType;
}

/** Leží konec stěny na zadaném místě druhé stěny (na jejím konci, nebo na líci či ose)? */
function touches(model: Model, w: Wall, end: PathEnd, to: Wall, at: ConnectionType): boolean {
  if (w.storeyId !== to.storeyId) return false;
  const p = endPoint(w.path, end);
  const toEnd = typeToEnd(at);
  if (toEnd) return dist(p, endPoint(to.path, toEnd)) <= CONNECT_TOL;
  const { faces } = wallGeometry(model, to);
  return [faces.ref, faces.opp, faces.axis].some((f) => nearestOnPath(f, p).distance <= CONNECT_TOL);
}

export const wallConnect = defineCommand<ConnectParams>({
  name: 'wall.connect',
  label: 'Napojit stěnu',
  description:
    'Uloží napojení konce stěny na jinou stěnu: na její konec (roh) nebo kamkoli po délce (T). ' +
    'Konec už musí na druhé stěně ležet (jinak ho nejdřív přitáhni: wall.moveEndpoint) a být na ni napojený smí jen jednou.',
  group: 'Stěna',
  params: S.object(
    { wallId: S.id, end: END_SCHEMA, toWallId: S.id, at: S.enumOf(['ATSTART', 'ATEND', 'ATPATH'], 'kam') },
    ['wallId', 'end', 'toWallId', 'at'],
  ),
  run(model, p, ctx) {
    const w = wallOf(model, p.wallId);
    const to = wallOf(model, p.toWallId);
    if (w.id === to.id) fail('invalid', 'Stěnu nelze napojit samu na sebe');
    const linked = connectionsOf(model, w.id).some((c) => {
      const { own, other } = sidesFor(c, w.id);
      return own.at === endToType(p.end) && other.wallId === to.id;
    });
    if (linked) fail('invalid', 'Konec stěny už je na tuto stěnu napojený');
    if (!touches(model, w, p.end, to, p.at)) fail('invalid', 'Stěny se v tomto místě nestýkají');
    const id = ctx.newId();
    const rel = {
      id,
      kind: 'wall-connection' as const,
      relating: { wallId: p.toWallId, at: p.at },
      related: { wallId: p.wallId, at: endToType(p.end) },
    };
    return { model: putRelations(model, [rel]), created: [id] };
  },
});

export const wallDisconnect = defineCommand<{ wallId: Id; end: PathEnd }>({
  name: 'wall.disconnect',
  label: 'Odpojit roh',
  description: 'Zruší uložená napojení na daném konci stěny. Geometrie se nepohne.',
  group: 'Stěna',
  params: S.object({ wallId: S.id, end: END_SCHEMA }, ['wallId', 'end']),
  run(model, p) {
    wallOf(model, p.wallId);
    const ids = connectionsOf(model, p.wallId)
      .filter((c) => sidesFor(c, p.wallId).own.at === endToType(p.end))
      .map((c) => c.id);
    return { model: removeRelations(model, ids) };
  },
});

export const wallDelete = defineCommand<{ wallIds: Id[] }>({
  name: 'wall.delete',
  label: 'Smazat',
  description: 'Smaže stěny i s jejich kótami a napojeními (podle tabulky průřezových pravidel).',
  group: 'Úpravy',
  shortcut: 'Delete',
  params: S.object({ wallIds: WALL_IDS }, ['wallIds']),
  run(model, p) {
    p.wallIds.forEach((id) => wallOf(model, id));
    return { model: deleteElements(model, p.wallIds) };
  },
});
