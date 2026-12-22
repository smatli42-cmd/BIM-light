// Pole typu trámu v příkazech beamType.create a update: schéma a zápis výchozích hodnot nového trámu (zakončení, prvek
// krovu), popisu do výpisu a třídy IFC. null hodnotu zruší.
import {
  BEAM_END_CUTS,
  BEAM_IFC_CLASSES,
  BEAM_ROLES,
  type BeamType,
  type BeamTypeCut,
} from '../../beam/types.ts';
import { DEFAULT_CUT_ANGLE } from '../../beam/type-defaults.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { PROFILE_SCHEMA } from './profile.ts';
import type { BeamTypeFields } from './types.ts';

const orNull = (schema: JsonSchema, description: string): JsonSchema => ({
  oneOf: [schema, { type: 'null' }],
  description,
});

const CUT = S.object(
  {
    kind: S.enumOf(
      BEAM_END_CUTS,
      'square = kolmo, vertical = svisle, horizontal = vodorovně, angle = pod úhlem; element (k prvku), roof, ' +
        'roofPlane (ke střeše) a miter (pokos) si nový trám najde u svého konce',
    ),
    angle: S.number('úhel od kolmého řezu (°, jen angle, −80…80)'),
  },
  ['kind'],
);

export const TYPE_FIELDS = {
  name: { type: 'string' as const, description: 'název typu' },
  mark: { type: 'string' as const, description: 'značka typu (např. T3)' },
  width: S.number('šířka průřezu (mm)'),
  height: S.number('výška průřezu (mm)'),
  materialId: S.id,
  profile: PROFILE_SCHEMA,
  description: { type: 'string' as const, description: 'popis do výpisu (prázdný = název a průřez)' },
  ifcClass: orNull(S.enumOf(BEAM_IFC_CLASSES, 'třída IFC'), 'třída IFC typu (null = podle prvku krovu)'),
  startCut: orNull(CUT, 'výchozí zakončení začátku nového trámu'),
  endCut: orNull(CUT, 'výchozí zakončení konce nového trámu'),
  role: orNull(
    S.enumOf(BEAM_ROLES, 'prvek krovu'),
    'výchozí prvek krovu nového trámu (null = podle nástroje)',
  ),
};

function checkTypeCut(c: BeamTypeCut): BeamTypeCut {
  if (c.kind !== 'angle') return { kind: c.kind };
  const angle = c.angle ?? DEFAULT_CUT_ANGLE;
  if (!(Math.abs(angle) <= 80)) fail('invalid', 'Úhel řezu musí být −80…80°');
  return { kind: 'angle', angle };
}

/** Typ se zadanými výchozími hodnotami; null nebo prázdný popis pole odstraní. */
export function defaultsPatch(t: BeamType, p: BeamTypeFields): BeamType {
  const own = {
    description: p.description === undefined ? undefined : p.description.trim() || null,
    ifcClass: p.ifcClass,
    startCut: p.startCut && checkTypeCut(p.startCut),
    endCut: p.endCut && checkTypeCut(p.endCut),
    role: p.role,
  };
  const out: Record<string, unknown> = { ...t };
  for (const [k, v] of Object.entries(own)) {
    if (v === null) delete out[k];
    else if (v !== undefined) out[k] = v;
  }
  return out as unknown as BeamType;
}
