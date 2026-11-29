// Příkaz: otočit / zrcadlit celé skupiny (pravidla-interakce: Skupiny prvků 4). Umístění instance se změní
// o shodnost (otočení kolem středu, zrcadlení podle osy a–b); copy = nová instance (Propojená / Samostatná).
// Obsah se kopíruje / zobrazí službou K1 (všechny druhy prvků); na místě zůstanou id prvků.
import type { Id } from '../../ids/index.ts';
import { transformGroupsInPlace } from '../../group/in-place.ts';
import { similarityOf, type Similarity } from '../../group/placement.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groupRec, IDS, placeInstance } from './shared.ts';

interface Params {
  groupIds: Id[];
  rotate?: { center: { x: number; y: number }; angleDeg: number };
  mirror?: { a: { x: number; y: number }; b: { x: number; y: number } };
  copy?: boolean;
  linked?: boolean;
}

/** Shodnost z parametrů (rotate / mirror) – společné pro group.transform i selection.transform. */
export function similarity(p: Pick<Params, 'rotate' | 'mirror'>): Similarity {
  const t = similarityOf(p);
  if (t === 'zero-axis') return fail('invalid', 'Osa zrcadlení má nulovou délku');
  return t ?? fail('invalid-params', 'Chybí rotate nebo mirror');
}

export const groupTransform = defineCommand<Params>({
  name: 'group.transform',
  label: 'Otočit / zrcadlit skupinu',
  description:
    'Otočí (rotate: center {x, y} mm, angleDeg ° proti směru hodin) nebo zrcadlí (mirror: osa a–b) celé ' +
    'skupiny. copy = nová instance (linked true = Propojená, false = Samostatná „V1-2“), jinak se skupina ' +
    'otočí na místě (prvky si nechají id, změní se umístění instance, propojené instance stojí). Všechny ' +
    'druhy prvků. ' +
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
    if (!p.copy) {
      p.groupIds.forEach((id) => groupRec(m, id));
      return { model: transformGroupsInPlace(m, p.groupIds, t, ctx) };
    }
    for (const id of p.groupIds) {
      const r = placeInstance(m, groupRec(m, id), t, p.linked !== false, ctx);
      m = r.model;
      created.push(r.id);
    }
    return { model: m, created };
  },
});
