// Katastrální mapa, názvy ulic a údaje o pozemku (navrh-situace kap. 7, S2). Stahování není příkaz – data přinese okno
// Přidat podklady nebo nástroj AI. Vlastníka zapisuje jen uživatel.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { planOf, viewBackdrops } from '../../site-plan/backdrops.ts';
import { ADDRESSES, CADASTRE, STREETS } from '../../site-plan/types.ts';
import type { CadastreArea, CadastreMap, Parcel, SiteNames } from '../../terrain/types.ts';
import { cadastreProblem, namesProblem } from '../../terrain/valid-map.ts';
import { S, type JsonSchema } from '../schema.ts';
import { BOX, check, DAY, ORIGIN } from '../terrain/params.ts';
import { defineCommand, fail } from '../types.ts';
import { AREAS } from './areas.ts';
import { siteOf } from './backdrops.ts';
import { GROUP, siteViewOf, withPlan } from './view.ts';

const POINT: JsonSchema = {
  type: 'array',
  minItems: 2,
  maxItems: 2,
  items: { type: 'number' },
  description: 'bod [východ, sever]',
};
const LINE: JsonSchema = { type: 'array', minItems: 2, items: POINT };
const LINES: JsonSchema = { type: 'array', maxItems: 100_000, items: LINE };

const CADASTRE_MAP: JsonSchema = S.object(
  {
    origin: ORIGIN,
    fetched: DAY,
    dated: DAY,
    box: BOX,
    lines: { ...LINES, description: 'vnitřní kresba (m S-JTSK)' },
    marks: {
      type: 'array',
      maxItems: 20_000,
      items: S.object({ symbol: { type: 'string' }, at: POINT }, ['symbol', 'at']),
      description: 'značky: klíč tvaru ze symbols a místo (m S-JTSK)',
    },
    symbols: { type: 'object', description: 'tvary značek: klíč → čáry v mm na papíře' },
    buildings: {
      type: 'array',
      maxItems: 20_000,
      items: { type: 'array', minItems: 1, items: { type: 'array', minItems: 3, items: POINT } },
      description: 'budovy: obrysy (m S-JTSK), první vnější',
    },
  },
  ['fetched', 'box', 'lines', 'marks', 'symbols', 'buildings'],
);
const NAMES: JsonSchema = S.object(
  {
    origin: ORIGIN,
    fetched: DAY,
    box: BOX,
    streets: {
      type: 'array',
      maxItems: 5000,
      items: S.object({ name: { type: 'string' }, line: LINE }, ['name', 'line']),
    },
    addresses: {
      type: 'array',
      maxItems: 20_000,
      items: S.object({ text: { type: 'string' }, at: POINT }, ['text', 'at']),
    },
  },
  ['fetched', 'box', 'streets', 'addresses'],
);

type Loose<T extends { origin: unknown }> = Omit<T, 'origin'> & Partial<Pick<T, 'origin'>>;

/** Zapne nově přidanou kresbu v pohledu, ze kterého přišla. */
export function switchOn(m: Model, viewId: Id | undefined, ids: readonly string[]): Model {
  if (!viewId) return m;
  const v = siteViewOf(m, viewId);
  const backdrops = viewBackdrops(m, v).map((b) => (ids.includes(b.id) ? { ...b, visible: true } : b));
  return withPlan(m, v, { ...planOf(v), backdrops });
}

const orOther = <T extends { origin: unknown }>(x: Loose<T>) => ({ origin: 'other' as const, ...x }) as unknown as T; // prettier-ignore

export const siteSetCadastre = defineCommand<{
  cadastre: Loose<CadastreMap>;
  areas?: readonly CadastreArea[];
  viewId?: Id;
}>({
  name: 'site.setCadastre',
  label: 'Katastrální mapa',
  description:
    'Uloží kresbu katastrální mapy (budovy, vnitřní kresba a značky ve vektorech) a nahradí dřívější. Hranice a čísla ' +
    'jsou z parcel (site.setParcels). viewId = pohled Situace, ve kterém se hned zapne.',
  group: GROUP,
  params: S.object({ cadastre: CADASTRE_MAP, areas: AREAS, viewId: S.id }, ['cadastre']),
  run(model, p, ctx) {
    const cadastre = orOther<CadastreMap>(p.cadastre);
    check(cadastreProblem(cadastre));
    const site = { ...siteOf(model, ctx.newId), cadastre, ...(p.areas && { areas: p.areas }) };
    return { model: switchOn({ ...model, site }, p.viewId, [CADASTRE]) };
  },
});

export const siteSetNames = defineCommand<{ names: Loose<SiteNames>; viewId?: Id }>({
  name: 'site.setNames',
  label: 'Názvy ulic a adresy',
  description:
    'Uloží osy ulic s názvy a adresní místa a nahradí dřívější. viewId = pohled Situace, ve kterém se hned zapnou.',
  group: GROUP,
  params: S.object({ names: NAMES, viewId: S.id }, ['names']),
  run(model, p, ctx) {
    const names = orOther<SiteNames>(p.names);
    check(namesProblem(names));
    const site = { ...siteOf(model, ctx.newId), names };
    return { model: switchOn({ ...model, site }, p.viewId, [STREETS, ADDRESSES]) };
  },
});

export const siteUpdateParcel = defineCommand<{
  parcelId: Id;
  effect?: string | null;
  owner?: string | null;
}>({
  name: 'site.updateParcel',
  label: 'Údaje pozemku',
  description:
    'Doplní k parcele, čím je stavbou dotčená (effect, např. „sjezd, přípojky“; null = znovu spočítat), a vlastníka (owner). ' +
    'Vlastníka piš jen podle toho, co zadal uživatel: program jména nestahuje a nedohledává.',
  group: GROUP,
  params: S.object(
    {
      parcelId: S.id,
      effect: { oneOf: [{ type: 'string' }, { type: 'null' }], description: 'čím je pozemek dotčený' },
      owner: { oneOf: [{ type: 'string' }, { type: 'null' }], description: 'vlastník, jen podle uživatele' },
    },
    ['parcelId'],
  ),
  examples: [{ parcelId: 'PARCEL_ID', effect: 'sjezd, přípojky' }],
  run(model, p) {
    const site = model.site;
    const old = site?.parcels.find((x) => x.id === p.parcelId);
    if (!site || !old) return fail('not-found', 'Parcela neexistuje');
    const { effect: e, owner: o, ...rest } = old;
    const effect = p.effect === undefined ? e : p.effect?.trim();
    const owner = p.owner === undefined ? o : p.owner?.trim();
    const next: Parcel = { ...rest, ...(effect && { effect }), ...(owner && { owner }) };
    return {
      model: { ...model, site: { ...site, parcels: site.parcels.map((x) => (x === old ? next : x)) } },
    };
  },
});
