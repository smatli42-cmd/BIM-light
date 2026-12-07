// Dotaz stair.context (navrh-schodiste-2 část 3, etapa K0): okolí schodiště nebo oblasti pro AI – co je kolem,
// než schodiště zadá. Výpočet je v stair/context.ts.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { boxOf, grow, stairContext, stairPoints, type Box } from '../stair/context.ts';
import { defineQuery } from './types.ts';

interface Params {
  stairId?: string;
  storeyId?: string;
  region?: Box;
  margin?: number;
  limit?: number;
}

const LISTS = ['slabs', 'walls', 'openings', 'rooms', 'stairs'] as const;

/** Bez oblasti by u velkého projektu přišlo celé podlaží (fronta K0-2): seznamy se zkrátí na `limit`. */
function capped<T extends Record<string, unknown>>(ctx: T, limit: number): T & { truncated?: object } {
  const cut = Object.fromEntries(
    LISTS.flatMap((k) => {
      const list = ctx[k];
      return Array.isArray(list) && list.length > limit ? [[k, list.length]] : [];
    }),
  );
  if (!Object.keys(cut).length) return ctx;
  const out: Record<string, unknown> = { ...ctx };
  for (const k of Object.keys(cut)) out[k] = (ctx[k] as unknown[]).slice(0, limit);
  return {
    ...(out as T),
    truncated: {
      ...cut,
      hint: `seznamy zkrácené na ${limit} – zadejte region nebo stairId, nebo vyšší limit`,
    },
  };
}

function target(m: Model, p: Params): { storeyId: string; box: Box } {
  const margin = p.margin ?? 1500;
  if (p.stairId) {
    const s = m.stairs?.[p.stairId] ?? fail('not-found', `Schodiště ${p.stairId} neexistuje (stair.list)`);
    const b = boxOf(stairPoints(s)) ?? fail('invalid', 'Schodiště nemá stopu');
    return { storeyId: s.storeyId, box: grow(b, margin) };
  }
  if (!p.storeyId) fail('invalid-params', 'Zadejte stairId, nebo storeyId (a region)');
  if (!m.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje (project.summary)`);
  const region = p.region ?? { min: { x: -1e9, y: -1e9 }, max: { x: 1e9, y: 1e9 } };
  if (region.min.x > region.max.x || region.min.y > region.max.y)
    fail('invalid-params', 'region: min musí být vlevo dole od max');
  return { storeyId: p.storeyId, box: p.region ? grow(region, margin) : region };
}

export const stairContextQuery = defineQuery<Params, unknown>({
  name: 'stair.context',
  label: 'Schodiště – okolí',
  description:
    'Okolí schodiště stairId, nebo oblasti region (obdélník min / max v mm) na podlaží storeyId, rozšířené o ' +
    'margin (mm, výchozí 1500): storey a above (podlaží nad), rise = výška k překonání, ceilingBottom = ' +
    'nejnižší spodní líc stropu nad oblastí (podchodná výška), slabs (role floor = podlaha tohoto podlaží, ' +
    'ceiling = strop nad, other; horní a spodní líc nad ±0, tloušťka, vrstvy skladby, obrys, otvory – stairId ' +
    'u otvoru vyříznutého schodištěm), walls (líce ref a opp jako úsečky, tloušťka, typ), openings (dveře, ' +
    'okna a otvory ve stěnách: střed na referenční čáře, šířka, výška, parapet, úrovně), rooms (obrys) ' +
    'a stairs (schodiště v oblasti). Seznamy delší než limit (výchozí 40) se zkrátí a truncated řekne kolik ' +
    'jich je – pak zadej region. Čti před stair.create, abys stopu položil mezi líce stěn.',
  group: 'Schodiště',
  params: S.object(
    {
      stairId: S.id,
      storeyId: S.id,
      region: {
        ...S.object({ min: S.point, max: S.point }, ['min', 'max']),
        description: 'obdélník oblasti v mm (min = vlevo dole, max = vpravo nahoře)',
      },
      margin: S.number('rozšíření oblasti (mm), výchozí 1500', { minimum: 0 }),
      limit: { type: 'integer', minimum: 1, description: 'nejvýš položek v každém seznamu (výchozí 40)' },
    },
    [],
  ),
  examples: [
    { stairId: 'STAIR_ID' },
    { storeyId: 'STOREY_ID', region: { min: { x: 0, y: 0 }, max: { x: 3000, y: 5000 } }, margin: 500 },
    { storeyId: 'STOREY_ID' },
  ],
  run(m, p) {
    const t = target(m, p);
    const ctx = stairContext(m, t.storeyId, t.box);
    return ctx && capped(ctx, p.limit ?? 40);
  },
});
