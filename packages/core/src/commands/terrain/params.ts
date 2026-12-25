// Parametry příkazů terénu a jejich převod do modelu (navrh-teren kap. 4 a 7).
import type { IdGenerator } from '../../ids/index.ts';
import { encodeHeights, gridRange, type GridHeights } from '../../terrain/grid.ts';
import { mergeParcels } from '../../site-plan/update.ts';
import {
  PARCEL_ROLES,
  type GridSource,
  type JtskBox,
  type JtskPoint,
  NETWORK_LAYERS,
  type NetworkLayer,
  type Parcel,
  type ParcelRole,
  SITE_IMAGE_KINDS,
  type SiteImage,
  type SiteImageKind,
  type SiteOrigin,
} from '../../terrain/types.ts';
import { gridProblem, imageProblem, isPoint, ringsProblem } from '../../terrain/valid.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export interface GridParams {
  readonly x0: number;
  readonly y0: number;
  readonly step: number;
  readonly cols: number;
  readonly rows: number;
  /** Výšky v m Bpv… */
  readonly elevations?: readonly (number | null)[];
  /** …nebo už uložený tvar (průvodce). */
  readonly baseCm?: number;
  readonly heights?: string;
  readonly origin?: SiteOrigin;
  readonly fetched: string;
}

export interface ParcelParams {
  readonly number: string;
  readonly cadastre: number;
  readonly areaM2?: number | null;
  readonly origin?: SiteOrigin;
  readonly rings: readonly (readonly JtskPoint[])[];
  readonly labelAt?: JtskPoint;
  readonly fetched?: string;
  readonly landKind?: number;
  readonly landUse?: number;
  readonly role?: ParcelRole;
  readonly effect?: string;
}

export interface ImageParams {
  readonly box: JtskBox;
  readonly data: string;
  readonly origin?: SiteOrigin;
  readonly fetched: string;
  readonly kind?: SiteImageKind;
  readonly layer?: NetworkLayer;
}

export const ORIGIN = S.enumOf(['cuzk', 'other'], 'cuzk = data ČÚZK, other = jiná (výchozí)');
export const DAY: JsonSchema = {
  type: 'string',
  pattern: '^\\d{4}-\\d{2}-\\d{2}$',
  description: 'den získání dat RRRR-MM-DD',
};

export const GRID: JsonSchema = {
  ...S.object(
    {
      x0: S.number('m S-JTSK, východ jihozápadního bodu (= −Y, záporné)'),
      y0: S.number('m S-JTSK, sever jihozápadního bodu (= −X, záporné)'),
      step: S.number('rozteč bodů v m'),
      cols: { type: 'integer', minimum: 2, maximum: 20_000, description: 'bodů na východ' },
      rows: { type: 'integer', minimum: 2, maximum: 20_000, description: 'bodů na sever' },
      elevations: {
        type: 'array',
        maxItems: 40_000,
        items: { oneOf: [{ type: 'number' }, { type: 'null' }] },
        description: 'výšky v m n. m. (Bpv) po řádcích od jihozápadu, null = chybí',
      },
      baseCm: { type: 'integer', description: 'uložený tvar: nejnižší výška v cm (místo elevations)' },
      heights: { type: 'string', description: 'uložený tvar: rozdíly v cm, 16 bitů, base64' },
      origin: ORIGIN,
      fetched: DAY,
    },
    ['x0', 'y0', 'step', 'cols', 'rows', 'fetched'],
  ),
  description: 'čtvercová síť výšek; zadej elevations, nebo baseCm a heights',
};

export const PARCEL_ROLE = S.enumOf(
  PARCEL_ROLES,
  'vztah ke stavbě: subject = řešený, affected = dotčený, neighbour = sousední pozemek',
);

export const PARCELS: JsonSchema = {
  type: 'array',
  maxItems: 3000,
  description: 'parcely; body [východ, sever] v m S-JTSK (záporné), první obrys vnější, další díry',
  items: S.object(
    {
      number: { type: 'string', description: 'číslo parcely, např. 2281/1' },
      cadastre: { type: 'integer', description: 'kód katastrálního území' },
      areaM2: { oneOf: [{ type: 'number' }, { type: 'null' }], description: 'výměra v m²' },
      origin: ORIGIN,
      rings: {
        type: 'array',
        items: { type: 'array', items: { type: 'array', items: { type: 'number' } } },
      },
      labelAt: {
        type: 'array',
        items: { type: 'number' },
        description: 'místo čísla z katastru [východ, sever] v m S-JTSK; chybí = uvnitř parcely',
      },
      fetched: DAY,
      landKind: { type: 'integer', description: 'kód druhu pozemku podle katastru' },
      landUse: { type: 'integer', description: 'kód způsobu využití podle katastru' },
      role: PARCEL_ROLE,
      effect: { type: 'string', description: 'čím je pozemek dotčený (sjezd, přípojky…)' },
    },
    ['number', 'cadastre', 'rings'],
  ),
};

export const BOX: JsonSchema = {
  ...S.object(
    { x0: { type: 'number' }, y0: { type: 'number' }, x1: { type: 'number' }, y1: { type: 'number' } },
    ['x0', 'y0', 'x1', 'y1'],
  ),
  description: 'výřez v m S-JTSK (záporné): jihozápadní a severovýchodní roh',
};

export const NETWORK_LAYER = S.enumOf(
  NETWORK_LAYERS,
  'druh sítě: power = elektřina, telecom = sdělovací, water = vodovod, sewer = kanalizace, gas = plyn, heat = teplo',
);

export const IMAGE: JsonSchema = {
  ...S.object(
    {
      box: BOX,
      data: { type: 'string', description: 'data:image/jpeg;base64,… nebo data:image/png;base64,…' },
      origin: ORIGIN,
      fetched: DAY,
      kind: S.enumOf(
        SITE_IMAGE_KINDS,
        'map = topografická mapa, cadastre = obrázek katastrální mapy, survey = polohopis a network = inženýrská síť z technické mapy; chybí = letecký snímek',
      ),
      layer: NETWORK_LAYER,
    },
    ['box', 'data', 'fetched'],
  ),
  description: 'obrázek podkladu: rozsah v m S-JTSK a JPEG nebo PNG',
};

export const check = (problem: string | null) => {
  if (problem) fail('invalid', problem.charAt(0).toUpperCase() + problem.slice(1));
};

function coded(p: GridParams): GridHeights {
  if (p.elevations) {
    if (p.elevations.length !== p.cols * p.rows)
      fail('invalid', `Výšek je ${p.elevations.length}, síť má ${p.cols * p.rows} bodů`);
    return (
      encodeHeights(p.elevations) ?? fail('invalid', 'Síť nemá žádnou výšku nebo má příliš velký rozdíl')
    );
  }
  if (p.baseCm === undefined || p.heights === undefined)
    return fail('invalid', 'Zadej výšky: elevations, nebo baseCm a heights');
  return { baseCm: p.baseCm, heights: p.heights };
}

export function gridOf(p: GridParams, newId: IdGenerator): GridSource {
  const { x0, y0, step, cols, rows, fetched } = p;
  const place = { x0, y0, step, cols, rows };
  const g: GridSource = {
    id: newId(),
    kind: 'grid',
    origin: p.origin ?? 'other',
    fetched,
    ...place,
    ...coded(p),
  };
  check(gridProblem(g));
  const range = gridRange(g);
  if (!range) fail('invalid', 'Síť nemá žádnou výšku');
  if (range.max > 1700) fail('invalid', 'Výšky musí být mezi 50 a 1700 m n. m.');
  return g;
}

/** Parcely z příkazu sloučené s uloženými: stejné číslo si nechá id a označení (site-plan/update.ts). */
export function parcelsOf(
  list: readonly ParcelParams[],
  newId: IdGenerator,
  old: readonly Parcel[] = [],
  box?: JtskBox,
): Parcel[] {
  const fresh = list.map((p) => {
    check(ringsProblem(p.rings));
    if (p.labelAt && !isPoint(p.labelAt)) fail('invalid', `Parcela ${p.number} má chybné místo čísla`);
    return { ...p, areaM2: p.areaM2 ?? null, origin: p.origin ?? 'other' };
  });
  return mergeParcels(old, fresh, newId, box);
}

export function imageOf(p: ImageParams, newId: IdGenerator): SiteImage {
  check(imageProblem(p));
  const { box, data, fetched, kind, layer } = p;
  const what = { ...(kind && { kind }), ...(layer && { layer }) };
  return { id: newId(), origin: p.origin ?? 'other', fetched, box, data, ...what };
}
