// Příkazy typů úprav povrchů (prvky stavby 9, IfcCovering): nový, úprava, kopie. Formát dlaždic, spáru,
// barvu, odstín a natočení dává povrch typu (Rozhodl Code 24, `covering/look.ts`); typ má druh, materiál,
// povrch, zarovnání spárořezu a výrobce. Smazání a knihovna v `type-delete.ts` a `type-load.ts`. Popis polí
// (COVERING_TYPE_FIELDS) generuje i okno typů v aplikaci (základ 15).
import { withAppearance } from '../../appearance/project.ts';
import { coveringTile } from '../../covering/look.ts';
import {
  COVERING_INFO_KEYS,
  COVERING_KINDS,
  TILE_ALIGNS,
  TILE_REQUIRED_KINDS,
  type CoveringInfoKey,
  type CoveringKind,
  type CoveringType,
  type TileAlign,
} from '../../covering/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const GROUP = 'Povrchy';
const KIND = S.enumOf(
  COVERING_KINDS,
  'druh: paint = malba, plaster = štuková / dekorativní omítka (tenkovrstvá úprava; jádrová omítka patří ' +
    'do skladby stěny), skim = stěrka, tiling = obklad, floor-tiles = dlažba, ' +
    'flooring = podlahovina, ceiling = podhled (povrch se šrafou z dílců = kazetový), skirting = sokl',
);

/** Pole typu úpravy (základ 15: z nich vzniká okno typů i nástroj pro AI). */
export const COVERING_TYPE_FIELDS = {
  name: { type: 'string', description: 'název typu' },
  kind: KIND,
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál projektu (výkaz, IFC)' },
  appearanceId: {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    description:
      'povrch z appearance.list: barva, odstín NCS / RAL, šrafa a formát dlaždic (module: šířka, výška, ' +
      'spára, vazba) i natočení; null = výchozí povrch materiálu. Obklad, dlažba a sokl potřebují povrch ' +
      'se šrafou z dílců; vlastní formát = appearance.create / update › format',
  },
  align: S.enumOf(
    TILE_ALIGNS,
    'zarovnání spárořezu: corner = od rohu, center = na střed, axis = na osu spáry',
  ),
  manufacturer: { type: 'string', description: 'výrobce (nepovinné, informace pro výpis)' },
  product: { type: 'string', description: 'výrobek / obchodní název (nepovinné)' },
} as const satisfies Record<string, JsonSchema>;

interface Editable {
  name?: string;
  kind?: CoveringKind;
  materialId?: Id | null;
  appearanceId?: string | null;
  align?: TileAlign;
  manufacturer?: string;
  product?: string;
}

/** Výrobce a výrobek po úpravě: prázdný text pole odebere (neurčeno). */
function infoOf(base: CoveringType, p: Editable): Partial<Record<CoveringInfoKey, string>> {
  const out: Partial<Record<CoveringInfoKey, string>> = {};
  for (const k of COVERING_INFO_KEYS) {
    const v = (p[k] ?? base[k] ?? '').trim();
    if (v) out[k] = v;
  }
  return out;
}

export const coveringTypeOf = (m: Model, id: Id): CoveringType =>
  m.coveringTypes[id] ?? fail('not-found', `Typ úpravy ${id} neexistuje`);

/** Povrch typu do projektu (kopie z knihovny, základ 21); neznámý = chyba. */
function withLook(m: Model, id: string | null | undefined): Model {
  if (!id) return m;
  const display =
    withAppearance(m.display, id) ?? fail('not-found', `Povrch ${id} neexistuje (appearance.list)`);
  return { ...m, display };
}

function build(m: Model, base: CoveringType, p: Editable): Model {
  if (p.materialId && !m.materials[p.materialId]) fail('not-found', `Materiál ${p.materialId} neexistuje`);
  const name = p.name?.trim() ?? base.name;
  if (!name) fail('invalid', 'Název typu nesmí být prázdný');
  const { appearanceId: look0, align: align0, manufacturer: _m, product: _p, ...rest } = base;
  const look = p.appearanceId === undefined ? look0 : p.appearanceId;
  const align = p.align ?? align0;
  const next: CoveringType = {
    ...rest,
    name,
    kind: p.kind ?? base.kind,
    materialId: p.materialId === undefined ? base.materialId : p.materialId,
    ...(look && { appearanceId: look }),
    ...(align && { align }),
    ...infoOf(base, p),
  };
  const out = withLook(m, look);
  if (TILE_REQUIRED_KINDS.includes(next.kind) && !coveringTile(out, next))
    fail(
      'invalid',
      'Obklad, dlažba a sokl potřebují povrch se šrafou z dílců (formát dlaždic): appearanceId z ' +
        'appearance.list s module, vlastní formát appearance.create › format',
    );
  return { ...out, coveringTypes: { ...out.coveringTypes, [next.id]: next } };
}

/** Výchozí povrch nového typu, který formát potřebuje (Rozhodl Code 24): obklad, dlažba, sokl z knihovny. */
const DEFAULT_LOOK: Partial<Record<CoveringKind, string>> = {
  tiling: 'povrch.obklad-300x600-bily',
  'floor-tiles': 'povrch.dlazba-600-seda',
  skirting: 'povrch.sokl-600x80-sedy',
};

export const coveringTypeCreate = defineCommand<Editable & { name: string; kind: CoveringKind }>({
  name: 'coveringType.create',
  label: 'Nový typ úpravy povrchu',
  description:
    'Vytvoří typ úpravy povrchu (IfcCovering): název, druh, materiál projektu, povrch (barva, odstín, ' +
    'formát dlaždic, spára, vazba a natočení – appearance.list), zarovnání spárořezu, výrobce a výrobek. ' +
    'Obklad, dlažba a sokl bez povrchu dostanou výchozí povrch z knihovny. Úprava nemá tloušťku. Vrací id typu.',
  group: GROUP,
  params: S.object(COVERING_TYPE_FIELDS, ['name', 'kind']),
  run(model, p, ctx) {
    const base: CoveringType = { id: ctx.newId(), name: p.name, kind: p.kind, materialId: null };
    const look = p.appearanceId === undefined ? DEFAULT_LOOK[p.kind] : p.appearanceId;
    return { model: build(model, base, { ...p, appearanceId: look ?? null }), created: [base.id] };
  },
});

export const coveringTypeUpdate = defineCommand<Editable & { typeId: Id }>({
  name: 'coveringType.update',
  label: 'Upravit typ úpravy povrchu',
  description:
    'Změní název (přejmenování), druh, materiál, povrch (appearanceId; jiný formát dlaždic = jiný povrch, ' +
    'u podhledu povrch bez šrafy = hladký), zarovnání, výrobce nebo výrobek typu úpravy; plochy, spárořez ' +
    'a výkazy všech místností se přepočítají. Barvu a formát povrchu mění appearance.update.',
  group: GROUP,
  params: S.object({ typeId: S.id, ...COVERING_TYPE_FIELDS }, ['typeId']),
  run: (model, p) => ({ model: build(model, coveringTypeOf(model, p.typeId), p) }),
});

export const coveringTypeDuplicate = defineCommand<{ typeId: Id; name?: string }>({
  name: 'coveringType.duplicate',
  label: 'Kopie typu úpravy povrchu',
  description: 'Zkopíruje typ úpravy (bez odkazu na knihovnu) pod novým názvem; vrací id kopie.',
  group: GROUP,
  params: S.object({ typeId: S.id, name: { type: 'string', description: 'název kopie' } }, ['typeId']),
  run(model, p, ctx) {
    const { source: _s, ...t } = coveringTypeOf(model, p.typeId);
    const copy = { ...t, id: ctx.newId(), name: p.name?.trim() || `${t.name} (kopie)` };
    return {
      model: { ...model, coveringTypes: { ...model.coveringTypes, [copy.id]: copy } },
      created: [copy.id],
    };
  },
});
