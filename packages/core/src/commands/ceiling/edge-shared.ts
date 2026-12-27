// Společné pro příkazy hran podhledu (P4): druh hrany z projektu nebo knihovny, míry a jejich meze.
import {
  CEILING_EDGE_KINDS,
  CEILING_WALL_KINDS,
  EDGE_KINDS,
  edgeTypeFromLibrary,
  isCurtain,
  isEdgeKind,
  isWallKind,
  LED_STRIPS,
  LIGHT_COLORS,
  LIGHT_SUPPLIES,
  projectEdgeType,
  SINGLE_RAIL_WIDTH,
  type CeilingEdgeType,
  type CeilingLight,
  type CeilingMeasure,
} from '../../ceiling/edge-types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';

const names = (kinds: readonly (keyof typeof EDGE_KINDS)[]) =>
  kinds.map((k) => `${k} = ${EDGE_KINDS[k].defaults.name}`).join(', ');

export const EDGE_SCHEMA = {
  type: 'string' as const,
  description: `tvar hrany mezi výškami (${names(CEILING_EDGE_KINDS)}), nebo id druhu hrany z projektu`,
};
export const WALL_EDGE_SCHEMA = {
  type: 'string' as const,
  description: `ukončení u stěny (${names(CEILING_WALL_KINDS)}), nebo id druhu hrany z projektu`,
};

export const edgeTypeOf = (m: Model, id: Id): CeilingEdgeType =>
  m.ceilingEdgeTypes[id] ?? fail('not-found', `Druh hrany podhledu ${id} neexistuje`);
export const putEdgeType = (m: Model, t: CeilingEdgeType): Model => ({
  ...m,
  ceilingEdgeTypes: { ...m.ceilingEdgeTypes, [t.id]: t },
});

/** Druh hrany podle id nebo tvaru; tvar z knihovny se do projektu doplní jednou (základ 21). */
export function ensureEdgeType(
  m: Model,
  ref: string,
  newId: IdGenerator,
  atWall: boolean,
): { model: Model; type: CeilingEdgeType } {
  const known = m.ceilingEdgeTypes[ref] ?? (isEdgeKind(ref) ? projectEdgeType(m, ref) : undefined);
  const type =
    known ??
    (isEdgeKind(ref)
      ? edgeTypeFromLibrary(ref, newId())
      : fail('not-found', `Druh hrany ${ref} není v projektu ani v knihovně`));
  if (isWallKind(type.kind) !== atWall)
    fail(
      'invalid',
      `„${type.name}“ patří ${atWall ? 'mezi dvě výšky, ne ke stěně' : 'ke stěně, ne mezi dvě výšky'}`,
    );
  return { model: known ? m : putEdgeType(m, type), type };
}

export interface EdgeFields extends Partial<Record<CeilingMeasure, number>> {
  name?: string;
  strip?: CeilingEdgeType['strip'];
  rails?: number;
  light?: Partial<CeilingLight>;
  profileId?: Id | null;
}

export const EDGE_FIELDS_SCHEMA = {
  name: { type: 'string' as const, description: 'název druhu' },
  width: S.number('šířka kaslíku, zapuštění, schodu, profilu, spáry nebo velikost lišty (mm)'),
  height: S.number('výška lemu, LED profilu v hraně, nebo LED v záclonovém kaslíku (mm)'),
  angle: S.number('sklon šikmého čela od vodorovné (°)'),
  radius: S.number('poloměr oblého čela (mm)'),
  strip: S.enumOf(
    LED_STRIPS,
    'pásek LED kaslíku: lip = na lemu, face = u svislého čela, shelf = na polici, která kaslík nahoře zavře (těleso)',
  ),
  rails: S.number('počet záclonových kolejnic: 1, nebo 2', { minimum: 1, maximum: 2 }),
  light: S.object(
    {
      color: S.enumOf(LIGHT_COLORS, 'barva světla v K, tunable = měnitelná'),
      power: S.number('příkon pásku (W/m)', { minimum: 0.5, maximum: 60 }),
      supply: S.enumOf(
        LIGHT_SUPPLIES,
        'zdroj: cove = v kaslíku, hatch = za revizními dvířky, cabinet = ve skříni',
      ),
    },
    [],
  ),
  profileId: {
    oneOf: [S.id, { type: 'null' as const }],
    description: 'průřez vlastního profilu z knihovny profilů (profile.list); null = vzorová římsa',
  },
};

function measured(t: CeilingEdgeType, p: EdgeFields): Partial<CeilingEdgeType> {
  const out: Partial<Record<CeilingMeasure, number>> = {};
  const { fields } = EDGE_KINDS[t.kind];
  for (const key of ['width', 'height', 'angle', 'radius'] as const) {
    const v = p[key];
    if (v === undefined) continue;
    const f =
      fields.find((x) => x.key === key) ?? fail('invalid-params', `Druh „${t.name}“ míru ${key} nemá`);
    if (v < f.min || v > f.max) fail('invalid', `${f.label}: hodnota jde od ${f.min} do ${f.max} ${f.unit}`);
    out[key] = v;
  }
  return out;
}

/** Šířka kaslíku jde s počtem kolejnic, dokud ji nikdo nezměnil. */
function railed(t: CeilingEdgeType, p: EdgeFields): Partial<CeilingEdgeType> {
  if (p.rails === undefined) return {};
  if (!isCurtain(t.kind)) return fail('invalid-params', `Druh „${t.name}“ kolejnice nemá`);
  const rails = p.rails === 1 ? 1 : 2;
  const two = EDGE_KINDS[t.kind].defaults.width;
  const [was, next] = rails === 1 ? [two, SINGLE_RAIL_WIDTH] : [SINGLE_RAIL_WIDTH, two];
  const follows = t.kind === 'curtain' && t.rails !== rails && t.width === was && p.width === undefined;
  return { rails, ...(follows && next !== undefined && { width: next }) };
}

/** Druh hrany s novými mírami; míra, kterou tvar nemá, se odmítne. */
export function edgeTypeWith(m: Model, t: CeilingEdgeType, p: EdgeFields): CeilingEdgeType {
  if (p.strip && t.kind !== 'led') fail('invalid-params', `Druh „${t.name}“ polohu pásku nemá`);
  if (p.light && !t.light) fail('invalid-params', `Druh „${t.name}“ LED pásek nemá`);
  if (p.profileId !== undefined && t.kind !== 'custom')
    fail('invalid-params', `Druh „${t.name}“ průřez z knihovny nemá`);
  if (p.profileId && !m.profiles[p.profileId]) fail('not-found', `Profil ${p.profileId} neexistuje`);
  const { profileId: old, ...rest } = t;
  const profileId = p.profileId === undefined ? old : (p.profileId ?? undefined);
  return {
    ...rest,
    ...railed(t, p),
    ...measured(t, p),
    name: p.name?.trim() || t.name,
    ...(p.strip && { strip: p.strip }),
    ...(p.light && t.light && { light: { ...t.light, ...p.light } }),
    ...(profileId && { profileId }),
  };
}
