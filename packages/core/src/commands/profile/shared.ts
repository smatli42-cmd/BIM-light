// Společné části příkazů profilů (atyp A3a, navrh-atyp-nabytek-2 3.2): hledání profilu, zápis s přepsáním
// kopií u šatních tyčí, schémata obrysu a odkazu na vrchol.
import type { Model } from '../../model/types.ts';
import { syncRailProfiles } from '../../profile/rail.ts';
import type { Contour, DrawnShape, ProfileDef } from '../../profile/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Profily';

export const profileOf = (m: Model, id: string): ProfileDef =>
  m.profiles[id] ?? fail('not-found', `Profil ${id} v projektu není`);

/** Kreslený tvar profilu, jinak chyba (parametrický se nejdřív převede: profile.toDrawn). */
export function drawnOf(p: ProfileDef): DrawnShape {
  if (p.shape.kind !== 'drawn')
    fail('invalid', `Profil „${p.name}“ je parametrický – nejdřív ho převeď na kreslený (profile.toDrawn)`);
  return p.shape;
}

/** Model s uloženým profilem; tyče z něj dostanou novou kopii jména a rozměru. */
export const putProfile = (m: Model, p: ProfileDef): Model =>
  syncRailProfiles({ ...m, profiles: { ...m.profiles, [p.id]: p } }, p);

/** Výsledek geometrie (obrys, nebo text chyby) → obrys, nebo odmítnutí. */
export const okContour = (r: Contour | string): Contour => (typeof r === 'string' ? fail('invalid', r) : r);

const BULGES = {
  type: 'array',
  items: { type: 'number' },
  description: 'vyboulení úseků (tan(středový úhel / 4), 0 = úsečka); úsek i jde z bodu i do i + 1',
} as JsonSchema;

export const RING: JsonSchema = S.object(
  { points: { type: 'array', items: S.point, minItems: 2 }, bulges: BULGES },
  ['points'],
);

export const CONTOUR: JsonSchema = S.object(
  {
    points: { type: 'array', items: S.point, minItems: 2 },
    bulges: BULGES,
    holes: { type: 'array', items: RING },
  },
  ['points'],
);

export const VERTEX: JsonSchema = S.object(
  {
    ring: { type: 'integer', minimum: 0, description: '0 = vnější obrys, 1… = otvory' },
    index: { type: 'integer', minimum: 0, description: 'pořadí bodu v kruhu' },
  },
  ['ring', 'index'],
);

type RingIn = { points: { x: number; y: number }[]; bulges?: number[] };

/** Kruh z parametrů (chybějící vyboulení = úsečky). */
export const ringIn = (r: RingIn): Contour => ({
  points: r.points.map((p) => ({ x: p.x, y: p.y })),
  bulges: r.points.map((_, i) => r.bulges?.[i] ?? 0),
});

export type ContourIn = RingIn & { holes?: RingIn[] };

export const contourIn = (c: ContourIn): Contour => {
  const holes = (c.holes ?? []).map(ringIn);
  return { ...ringIn(c), ...(holes.length && { holes }) };
};
