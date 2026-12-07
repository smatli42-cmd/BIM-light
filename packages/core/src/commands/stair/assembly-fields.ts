// Popis parametrů dílů skladby (K2, základ 15): jedna tabulka polí pro příkazy, AI i info box. Úprava dílu =
// záplata (`part` + pole); pole, které druh dílu nemá, se odmítne. Meze a materiály kontroluje applyPartPatch.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import {
  defaultPart,
  STAIR_BODY_BOTTOMS,
  STAIR_END_SHAPES,
  STAIR_PART_KINDS,
  type StairEnd,
  type StairPart,
  type StairPartKind,
} from '../../stair/parts/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

const END: JsonSchema = {
  ...S.object(
    {
      shape: S.enumOf(
        STAIR_END_SHAPES,
        'horizontal = uložení na nosnou desku (vodorovná dosedací plocha), vertical = do líce (svislý řez), notch = ozub',
      ),
      depth: S.number('nosná úroveň pod hotovou podlahou – skladba podlahy (mm)', {
        minimum: 0,
        maximum: 1000,
      }),
      auto: {
        type: 'boolean',
        description:
          'nosnou úroveň vzít ze skladby podlahy v modelu (nosná deska u nástupu / výstupu); bez desky platí depth',
      },
      length: S.number('délka dosedací plochy / ozubu (mm)', { minimum: 0, maximum: 2000 }),
    },
    [],
  ),
};

/** Všechna pole dílů (u každého je v popisu, kterých druhů se týká). */
export const STAIR_PART_FIELDS: Readonly<Record<string, JsonSchema>> = {
  name: { type: 'string', description: 'název dílu' },
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál dílu (null = materiál typu)' },
  flights: {
    oneOf: [{ type: 'array', items: { type: 'integer', minimum: 1 } }, { type: 'null' }],
    description: 'jen na ramenech (čísla od 1); null = na všech',
  },
  landings: { type: 'boolean', description: 'díl pokračuje na podestách (deska / pochozí vrstva / rám)' },
  thickness: S.number('tloušťka (body kolmo ke sklonu, tread, riser; mm)', { minimum: 5, maximum: 600 }),
  bottom: S.enumOf(
    STAIR_BODY_BOTTOMS,
    'body – spodek: parallel = rovný (rovnoběžně se sklonem), stepped = zubatý (lomenice), horizontal = vodorovný (plné stupně)',
  ),
  foot: { ...END, description: 'body / stringer / member – zakončení dole (u nástupu)' },
  head: { ...END, description: 'body / stringer – zakončení nahoře (u výstupu)' },
  position: S.enumOf(['side', 'under'], 'stringer – side = boční (stupně mezi nimi), under = pod stupni'),
  sides: S.enumOf(['both', 'left', 'right'], 'stringer side – strana (left / right ve směru výstupu)'),
  count: { type: 'integer', minimum: 1, maximum: 6, description: 'stringer under – počet pásů' },
  offset: S.number('stringer – odsazení vnějšího líce krajního pásu od okraje ramene (mm)', {
    minimum: 0,
    maximum: 2000,
  }),
  width: S.number('stringer – tloušťka (šířka) pásu / plechu (mm)', { minimum: 5, maximum: 400 }),
  depth: S.number('stringer – výška pásu kolmo ke sklonu (mm)', { minimum: 20, maximum: 800 }),
  above: S.number('stringer side – horní hrana nad čárou předních hran stupňů (mm)', {
    minimum: -300,
    maximum: 500,
  }),
  shape: S.enumOf(['straight', 'sawtooth'], 'stringer under – rovná / zubová (pilová) horní hrana'),
  nosing: S.number('tread – přesah přes nižší stupeň (mm)', { minimum: 0, maximum: 100 }),
  at: S.enumOf(['center'], 'member – poloha: center = ve středu oblouku ramene (vřeteno)'),
  diameter: S.number('member – průměr trubky vřetena (mm)', { minimum: 20, maximum: 1000 }),
  extend: S.number('member – přesah nad stupnici posledního stupně (mm)', { minimum: 0, maximum: 2000 }),
  sideOffset: S.number('tread – odsazení od okraje ramene (mm, záporné = přesah do stran)', {
    minimum: -300,
    maximum: 300,
  }),
};

const COMMON = ['name', 'materialId', 'flights', 'landings'];
/** Pole podle druhu dílu (pořadí = pořadí v info boxu). */
export const PART_KIND_FIELDS: Readonly<Record<StairPartKind, readonly string[]>> = {
  body: [...COMMON, 'thickness', 'bottom', 'foot', 'head'],
  stringer: [
    ...COMMON,
    'position',
    'sides',
    'count',
    'offset',
    'width',
    'depth',
    'above',
    'shape',
    'foot',
    'head',
  ],
  tread: [...COMMON, 'thickness', 'nosing', 'sideOffset'],
  riser: [...COMMON, 'thickness'],
  member: [...COMMON, 'at', 'diameter', 'extend', 'foot'],
};

/** Záplata dílu: `part` = klíč, `kind` přidá nový díl, `delete` díl odebere, ostatní pole změní. */
export type PartPatch = { part: string; kind?: StairPartKind; delete?: boolean } & Record<string, unknown>;

export const PART_PATCH: JsonSchema = {
  ...S.object(
    {
      part: { type: 'string', description: 'klíč dílu ve skladbě (body, tread, riser, stringer, member…)' },
      kind: S.enumOf(STAIR_PART_KINDS, 'přidat nový díl tohoto druhu (klíč part ještě není ve skladbě)'),
      delete: { type: 'boolean', description: 'odebrat díl ze skladby' },
      ...STAIR_PART_FIELDS,
    },
    ['part'],
  ),
  description: 'úprava jednoho dílu skladby',
};

function mergeEnd(cur: StairEnd, v: unknown): StairEnd {
  return { ...cur, ...(v as Partial<StairEnd>) };
}

const meets = (a: StairPart, b: StairPart) =>
  (a.landings && b.landings) || !a.flights || !b.flights || a.flights.some((x) => b.flights?.includes(x));

/** Těleso, stupnice a podstupnice: dva díly téhož druhu se nesmí krýt (rameno ani podesta) – klíče těles a IFC. */
function checkOverlap(parts: readonly StairPart[], p: StairPart): void {
  if (p.kind === 'stringer' || p.kind === 'member') return;
  const other = parts.find((q) => q.id !== p.id && q.kind === p.kind && meets(p, q));
  if (other)
    fail(
      'invalid-params',
      `Díl ${p.id} se kryje s dílem ${other.id} (${p.kind}) – zadejte jiná ramena flights, nebo landings: false`,
    );
}

/** Použije záplatu na seznam dílů (přidá / odebere / změní); chyba = srozumitelná hláška. */
export function applyPartPatch(m: Model, parts: readonly StairPart[], patch: PartPatch): StairPart[] {
  const { part: id, kind, delete: del, ...fields } = patch;
  const cur = parts.find((p) => p.id === id);
  if (del) {
    if (!cur) fail('not-found', `Díl ${id} ve skladbě není`);
    return parts.filter((p) => p.id !== id);
  }
  if (!cur && !kind) fail('not-found', `Díl ${id} ve skladbě není – pro nový díl zadejte kind`);
  if (cur && kind && kind !== cur.kind) fail('invalid-params', `Díl ${id} je ${cur.kind}, ne ${kind}`);
  const base = cur ?? defaultPart(kind as StairPartKind, id);
  const allowed = PART_KIND_FIELDS[base.kind];
  const bad = Object.keys(fields).filter((k) => fields[k] !== undefined && !allowed.includes(k));
  if (bad.length)
    fail('invalid-params', `Díl ${base.kind} nemá ${bad.join(', ')} (má ${allowed.join(', ')})`);
  const next = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    next[k] =
      k === 'foot' || k === 'head'
        ? mergeEnd((base as unknown as Record<string, StairEnd>)[k] as StairEnd, v)
        : v;
  }
  const mat = next['materialId'] as Id | null;
  if (mat && !m.materials[mat]) fail('not-found', `Materiál ${mat} neexistuje`);
  const out = next as unknown as StairPart;
  checkOverlap(parts, out);
  return cur ? parts.map((p) => (p.id === id ? out : p)) : [...parts, out];
}

/** Krátké popisky polí pro info box (formulář z popisu parametrů, základ 15). */
export const STAIR_PART_LABELS: Readonly<Record<string, string>> = {
  name: 'Název',
  materialId: 'Materiál',
  landings: 'Na podestách',
  thickness: 'Tloušťka',
  bottom: 'Spodek',
  position: 'Poloha',
  sides: 'Strana',
  count: 'Počet pásů',
  offset: 'Odsazení od okraje',
  width: 'Tloušťka pásu',
  depth: 'Výška pásu',
  above: 'Nad hranami stupňů',
  shape: 'Horní hrana',
  nosing: 'Přesah vpřed',
  sideOffset: 'Odsazení od okraje (− přesah)',
  at: 'Poloha',
  diameter: 'Průměr',
  extend: 'Přesah nahoře',
  foot: 'Zakončení dole',
  head: 'Zakončení nahoře',
  'end.shape': 'Tvar',
  'end.depth': 'Nosná úroveň pod podlahou',
  'end.auto': 'Podle skladby podlahy',
  'end.length': 'Délka uložení / ozubu',
};
