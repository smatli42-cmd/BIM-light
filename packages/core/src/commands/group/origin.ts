// Příkazy: počátek skupiny a odsazení výšky (skupiny-rozbor 12, Revit počátek skupiny – modrý bod, posun
// a otočení počátku; Odsazení počátku od podlaží). Počátek patří typu: posune / natočí se ve všech instancích
// stejně (vůči jejich prvkům), prvky stojí. Odsazení zvedne prvky jedné instance a změní její umístění z.
import type { Id } from '../../ids/index.ts';
import { selectionOf } from '../../group/copy.ts';
import { instancesOf, leafMembers } from '../../group/members.ts';
import { apply, compose, invert } from '../../group/placement.ts';
import type { Group } from '../../group/types.ts';
import { moveSelection } from '../../transform/registry.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groupRec, putGroups } from './shared.ts';

export const groupSetOrigin = defineCommand<{
  groupId: Id;
  point?: { x: number; y: number };
  angleDeg?: number;
}>({
  name: 'group.setOrigin',
  label: 'Počátek skupiny',
  description:
    'Posune počátek skupiny na bod point {x, y} (mm, poloha v této instanci) a / nebo ho natočí o angleDeg ' +
    '(° proti směru hodin). Prvky stojí; počátek se změní ve všech propojených instancích stejně (patří ' +
    'typu). Počátek je bod, kolem kterého se skupina umisťuje a otáčí (group.list → placement).',
  group: 'Skupiny',
  params: S.object({ groupId: S.id, point: S.point, angleDeg: S.number('stupně') }, ['groupId']),
  run(model, p) {
    if (!p.point && p.angleDeg === undefined) fail('invalid-params', 'Chybí point nebo angleDeg');
    const g = groupRec(model, p.groupId);
    const local = p.point ? apply(invert(g.placement), p.point) : { x: 0, y: 0 };
    const frame = { rotationDeg: p.angleDeg ?? 0, mirrored: false, x: local.x, y: local.y, z: 0 };
    const moved: Group[] = instancesOf(model, g.typeId).map((x) => ({
      ...x,
      placement: compose(x.placement, frame),
    }));
    return { model: putGroups(model, moved) };
  },
});

export const groupSetOffset = defineCommand<{ groupId: Id; z: number }>({
  name: 'group.setOffset',
  label: 'Odsazení skupiny',
  description:
    'Nastaví odsazení počátku instance skupiny od podlaží z (mm): prvky instance se zvednou / spustí o rozdíl ' +
    '(stěny, desky, střechy, trámy, otvory…), propojené instance stojí.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id, z: S.number('mm nad podlažím') }, ['groupId', 'z']),
  run(model, p, ctx) {
    const g = groupRec(model, p.groupId);
    const dz = p.z - g.placement.z;
    if (Math.abs(dz) < 1e-6) return { model };
    const m = moveSelection(model, selectionOf(model, leafMembers(model, g.id)), { x: 0, y: 0, z: dz }, ctx);
    return { model: putGroups(m, [{ ...g, placement: { ...g.placement, z: p.z } }]) };
  },
});
