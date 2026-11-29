// Tvar průřezu v příkazech typů trámu (K3 – knihovna profilů): schéma parametru a kontrola tlouštěk.
import { BEAM_PROFILE_KINDS, type BeamProfile } from '../../beam/profile.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const PROFILE_SCHEMA: JsonSchema = {
  type: 'object',
  description:
    'tvar průřezu: { kind: "rect" } plný obdélník; { kind: "rhs", t } jekl (tloušťka stěny); { kind: "ipe", ' +
    'tw, tf } I profil (stojina, pásnice); { kind: "u", tw, tf } U profil; { kind: "l", t } úhelník (mm)',
  required: ['kind'],
  additionalProperties: false,
  properties: {
    kind: S.enumOf(BEAM_PROFILE_KINDS, 'rect / rhs / ipe / u / l'),
    t: S.number('tloušťka stěny / ramene (mm)'),
    tw: S.number('tloušťka stojiny (mm)'),
    tf: S.number('tloušťka pásnice (mm)'),
  },
};

const pos = (v: number | undefined, what: string, max: number): number => {
  if (v === undefined || !(v > 0)) fail('invalid', `Zadej ${what} profilu (mm)`);
  if (v >= max) fail('invalid', `${what} profilu musí být menší než ${max} mm`);
  return Math.round(v * 10) / 10;
};

/** Ověří tloušťky vůči rozměrům b × h a vrátí profil jen s jeho poli. */
export function checkProfile(p: BeamProfile | Record<string, unknown>, b: number, h: number): BeamProfile {
  const q = p as { kind: string; t?: number; tw?: number; tf?: number };
  if (q.kind === 'rect') return { kind: 'rect' };
  if (q.kind === 'rhs') return { kind: 'rhs', t: pos(q.t, 'Tloušťka stěny', Math.min(b, h) / 2) };
  if (q.kind === 'ipe' || q.kind === 'u')
    return { kind: q.kind, tw: pos(q.tw, 'Tloušťka stojiny', b), tf: pos(q.tf, 'Tloušťka pásnice', h / 2) };
  if (q.kind === 'l') return { kind: 'l', t: pos(q.t, 'Tloušťka ramene', Math.min(b, h)) };
  return fail('invalid', `Neznámý tvar profilu ${q.kind}`);
}
