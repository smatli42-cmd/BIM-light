// Příkaz: otočit / zrcadlit celé skupiny (pravidla-interakce: Skupiny prvků 4). Umístění instance se změní
// o shodnost (otočení kolem středu, zrcadlení podle osy a–b); copy = nová instance (Propojená / Samostatná).
// Obsah se kopíruje službou skupin (otočení a zrcadlení zatím jen stěny s otvory – K1 otáčí jen stěny).
import type { Id } from '../../ids/index.ts';
import { copyGroupContent } from '../../group/copy.ts';
import { deleteMembers } from '../../group/delete.ts';
import { leafMembers, nestedGroups } from '../../group/members.ts';
import { mirrorAcross, placed, rotationAbout, type Similarity } from '../../group/placement.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { groupRec, IDS, placeInstance, putGroups } from './shared.ts';

interface Params {
  groupIds: Id[];
  rotate?: { center: { x: number; y: number }; angleDeg: number };
  mirror?: { a: { x: number; y: number }; b: { x: number; y: number } };
  copy?: boolean;
  linked?: boolean;
}

function similarity(p: Params): Similarity {
  if (p.rotate) return rotationAbout(p.rotate.center, p.rotate.angleDeg);
  if (p.mirror) {
    const { a, b } = p.mirror;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) fail('invalid', 'Osa zrcadlení má nulovou délku');
    return mirrorAcross(a, b);
  }
  return fail('invalid-params', 'Chybí rotate nebo mirror');
}

/** Instance na místě: obsah se nahradí otočenou / zrcadlenou kopií, id skupiny i typ zůstanou. */
function inPlace(model: Model, id: Id, t: Similarity, ctx: CommandContext): Model {
  const g = groupRec(model, id);
  const r = copyGroupContent(model, id, t, ctx);
  const nested = nestedGroups(model, id);
  const m = deleteMembers(r.model, leafMembers(model, id));
  const groups = Object.fromEntries(Object.entries(m.groups).filter(([gid]) => !nested.includes(gid)));
  return putGroups({ ...m, groups }, [{ ...g, memberIds: r.memberIds, placement: placed(t, g.placement) }]);
}

export const groupTransform = defineCommand<Params>({
  name: 'group.transform',
  label: 'Otočit / zrcadlit skupinu',
  description:
    'Otočí (rotate: center {x, y} mm, angleDeg ° proti směru hodin) nebo zrcadlí (mirror: osa a–b) celé ' +
    'skupiny. copy = nová instance (linked true = Propojená, false = Samostatná „V1-2“), jinak se skupina ' +
    'otočí na místě (změní se její umístění, propojené instance stojí). Zatím jen skupiny ze stěn s otvory. ' +
    'Vrací id nových skupin (u copy).',
  group: 'Skupiny',
  params: S.object(
    {
      groupIds: IDS,
      rotate: S.object({ center: S.point, angleDeg: S.number('stupně') }, ['center', 'angleDeg']),
      mirror: S.object({ a: S.point, b: S.point }, ['a', 'b']),
      copy: { type: 'boolean' },
      linked: { type: 'boolean', description: 'Propojená (true, výchozí) / Samostatná (false)' },
    },
    ['groupIds'],
  ),
  run(model, p, ctx) {
    const t = similarity(p);
    let m = model;
    const created: Id[] = [];
    for (const id of p.groupIds) {
      if (!p.copy) {
        m = inPlace(m, id, t, ctx);
        continue;
      }
      const r = placeInstance(m, groupRec(m, id), t, p.linked !== false, ctx);
      m = r.model;
      created.push(r.id);
    }
    return { model: m, created };
  },
});
