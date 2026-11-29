// Příkaz: kopie skupiny (i vícenásobná, pole) – Propojená sdílí typ, Samostatná dostane nový typ „V1-2“
// (pravidla-interakce: Skupiny prvků 4, 5). Kopie jdou přes službu přesunu a kopie K1 (všechny druhy prvků).
import type { Id } from '../../ids/index.ts';
import { translation } from '../../group/copy.ts';
import type { Model } from '../../model/types.ts';
import { arrayVectors, MAX_ARRAY_COPIES } from '../edit/copy-array.ts';
import { VECTOR3_SCHEMA } from '../beam/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groupRec, placeInstance } from './shared.ts';

interface Params {
  groupId: Id;
  vector: { x: number; y: number; z?: number };
  count?: number;
  mode?: 'spacing' | 'distribute';
  linked?: boolean;
}

export const groupCopy = defineCommand<Params>({
  name: 'group.copy',
  label: 'Kopírovat skupinu',
  description:
    'Zkopíruje skupinu N× (count, výchozí 1) po vektoru {x, y, z?} mm: mode spacing = vektor je rozteč, ' +
    'distribute = vektor k poslední kopii. linked = true (výchozí): Propojená – kopie sdílí typ, změna ' +
    'obsahu jedné instance se přenese do všech; false: Samostatná – nový typ s pořadovým číslem (V1-2…). ' +
    'Vrací id nových skupin.',
  group: 'Skupiny',
  params: S.object(
    {
      groupId: S.id,
      vector: VECTOR3_SCHEMA,
      count: { type: 'integer', minimum: 1, maximum: MAX_ARRAY_COPIES, description: 'počet kopií' },
      mode: S.enumOf(['spacing', 'distribute'], 'spacing = rozteč, distribute = rozdělit vzdálenost'),
      linked: { type: 'boolean', description: 'Propojená (true) / Samostatná (false)' },
    },
    ['groupId', 'vector'],
  ),
  run(model, p, ctx) {
    const src = groupRec(model, p.groupId);
    const vs = arrayVectors(p.vector, p.count ?? 1, p.mode);
    if (Math.hypot(vs[0]?.x ?? 0, vs[0]?.y ?? 0, vs[0]?.z ?? 0) < 1)
      fail('invalid', 'Vektor kopie je nulový');
    let m: Model = model;
    const created: Id[] = [];
    for (const v of vs) {
      const r = placeInstance(m, src, translation(v), p.linked !== false, ctx);
      m = r.model;
      created.push(r.id);
    }
    return { model: m, created };
  },
});
