// Části typu schodiště pro cílový vzor uživatele (venkovní ocelové schodiště): nášlapy zvlášť od konstrukce,
// schodnice po stranách / středová, rovná / zubová, podesta deskou nebo rámem. Popis parametrů a sloučení.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { StairLandingKind, StairStringers, StairTreads, StairType } from '../../stair/types.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';

export interface PartFields {
  treads?: Partial<StairTreads>;
  stringers?: Partial<StairStringers>;
  landing?: StairLandingKind;
}

const material = {
  oneOf: [S.id, { type: 'null' as const }],
  description: 'materiál (null = jako konstrukce)',
};

export const PART_FIELDS = {
  treads: {
    ...S.object(
      {
        open: { type: 'boolean', description: 'otevřené stupně (bez podstupnic)' },
        thickness: S.number('tloušťka nášlapu (mm); 0 = povrch monolitické desky', { minimum: 0 }),
        nosing: S.number('přesah nášlapu (mm)', { minimum: 0 }),
        materialId: material,
      },
      [],
    ),
    description: 'nášlapy – materiál zvlášť od nosné konstrukce (dřevo na oceli)',
  },
  stringers: {
    ...S.object(
      {
        layout: S.enumOf(['sides', 'center'], 'sides = dvě boční, center = jedna středová'),
        shape: S.enumOf(['straight', 'sawtooth'], 'straight = rovná, sawtooth = zubová (pilová)'),
        width: S.number('tloušťka plechu / profilu (mm)', { exclusiveMinimum: 0 }),
        depth: S.number('výška schodnice pod hranou stupně (mm)', { exclusiveMinimum: 0 }),
        inset: S.number('odsazení boční schodnice od okraje ramene (mm)', { minimum: 0 }),
        materialId: material,
      },
      [],
    ),
    description: 'schodnice (konstrukce stringers; ve 3D od S5)',
  },
  landing: S.enumOf(
    ['slab', 'frame'],
    'podesta: slab = deska, frame = rám s pochozí vrstvou z materiálu nášlapů',
  ),
};

/** Sloučí zadané části do typu a zkontroluje materiály. */
export function applyParts(m: Model, t: StairType, p: PartFields): StairType {
  const out: StairType = {
    ...t,
    treads: { ...t.treads, ...p.treads },
    stringers: { ...t.stringers, ...p.stringers },
    landing: p.landing ?? t.landing,
  };
  const ids: (Id | null)[] = [out.treads.materialId, out.stringers.materialId];
  for (const id of ids) if (id && !m.materials[id]) fail('not-found', `Materiál ${id} neexistuje`);
  return out;
}
