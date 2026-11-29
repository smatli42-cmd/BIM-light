// Společné části příkazů trámu (S4a): načtení, kontroly a schémata parametrů.
import {
  BEAM_H_ALIGNS,
  BEAM_ROLES,
  BEAM_V_ALIGNS,
  MAX_BEAM_SECTION,
  MIN_BEAM_LENGTH,
  MIN_BEAM_SECTION,
  type Beam,
  type BeamPoint,
  type BeamType,
} from '../../beam/types.ts';
import { beamLength } from '../../beam/geometry.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const BEAM_IDS = { type: 'array', items: S.id, minItems: 1 } as JsonSchema;

export const POINT3_SCHEMA: JsonSchema = {
  type: 'object',
  description: 'Bod osy v mm: x, y v půdorysu, z = výška nad úrovní podlaží trámu',
  required: ['x', 'y', 'z'],
  additionalProperties: false,
  properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } },
};

export const VECTOR3_SCHEMA: JsonSchema = {
  type: 'object',
  description: 'Vektor / bod v mm (z nepovinné – svisle)',
  required: ['x', 'y'],
  additionalProperties: false,
  properties: { x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } },
};

export const ROLE_SCHEMA = S.enumOf(
  BEAM_ROLES,
  'role: rafter = krokev, wallplate = pozednice, purlin = vaznice, post = sloupek, collar = kleština, ' +
    'brace = pásek, hip = nárožní krokev, valley = úžlabní krokev, trimmer = výměna, collarBeam = hambalek, strut = vzpěra, beam = obecný trám',
);
export const V_ALIGN_SCHEMA = S.enumOf(BEAM_V_ALIGNS, 'osa na horním líci / ve středu / na spodním líci');
export const H_ALIGN_SCHEMA = S.enumOf(BEAM_H_ALIGNS, 'osa na levém boku / ve středu / na pravém boku');
export const ROTATION_SCHEMA = S.number('natočení průřezu kolem osy (°)');

export function beamOf(m: Model, id: Id): Beam {
  const el = m.elements[id];
  return el && el.category === 'beam' ? el : fail('not-found', `Trám ${id} neexistuje`);
}

export const beamTypeOf = (m: Model, id: Id): BeamType =>
  m.beamTypes[id] ?? fail('not-found', `Typ trámu ${id} neexistuje`);

/** Osa musí mít délku (dvojklik na místě není trám). */
export function checkAxis(start: BeamPoint, end: BeamPoint): void {
  if (!(beamLength({ start, end }) >= MIN_BEAM_LENGTH))
    fail('invalid', `Trám musí být delší než ${MIN_BEAM_LENGTH} mm`);
}

export function checkSection(v: number, what: string): number {
  if (!(v >= MIN_BEAM_SECTION && v <= MAX_BEAM_SECTION))
    fail('invalid', `${what} průřezu musí být ${MIN_BEAM_SECTION}–${MAX_BEAM_SECTION} mm`);
  return Math.round(v);
}

export const point3 = (p: { x: number; y: number; z?: number }): BeamPoint => ({
  x: p.x,
  y: p.y,
  z: p.z ?? 0,
});

/** Ruční úprava prvku z generátoru ho zamkne (základ 16): generátor ho pak nepřepíše. */
export const lockIfGenerated = (b: Beam): Beam =>
  b.generator && !b.generator.locked ? { ...b, generator: { ...b.generator, locked: true } } : b;
