// Příkazy typů úprav povrchů (prvky stavby 9, IfcCovering): nový, úprava, kopie. Formát, spára, zarovnání,
// vazba a natočení; spárořez se z nich počítá (`covering/tiling.ts`). Smazání a knihovna v `type-delete.ts`
// a `type-load.ts`. Popis polí (COVERING_TYPE_FIELDS) generuje i okno typů v aplikaci (základ 15).
import {
  COVERING_INFO_KEYS,
  COVERING_KINDS,
  normalizeShade,
  TILE_ALIGNS,
  TILE_BONDS,
  TILE_REQUIRED_KINDS,
  TILED_KINDS,
  type CoveringInfoKey,
  type CoveringKind,
  type CoveringType,
  type TileFormat,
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
    'flooring = podlahovina, ceiling = podhled (s formátem = kazetový), skirting = sokl',
);

/** Pole formátu dlaždice (obklad, dlažba, sokl, kazetový podhled). */
export const TILE_FIELDS = {
  width: S.number('šířka dlaždice (mm; u podhledu rastr profilů)', { minimum: 1 }),
  height: S.number('výška dlaždice (mm; u podhledu rastr profilů)', { minimum: 1 }),
  joint: S.number('spára (mm; u podhledu šířka profilu)', { minimum: 0 }),
  jointColor: { type: 'string', description: 'barva spáry #rrggbb' },
  align: S.enumOf(TILE_ALIGNS, 'zarovnání: corner = od rohu, center = na střed, axis = na osu spáry'),
  bond: S.enumOf(TILE_BONDS, 'vazba řad: stack = na střih, half = na půl, third = na třetinu'),
  rotation: S.number('natočení mřížky (°, proti směru hodin; 0 = rovně, 45 = úhlopříčně)', {
    minimum: -360,
    maximum: 360,
  }),
} as const satisfies Record<string, JsonSchema>;

const TILE: JsonSchema = S.object(TILE_FIELDS, []);

/** Pole typu úpravy (bez formátu). */
export const COVERING_TYPE_FIELDS = {
  name: { type: 'string', description: 'název typu' },
  kind: KIND,
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál projektu (barva ve 3D)' },
  shade: {
    type: 'string',
    description:
      'kód odstínu NCS nebo RAL, např. „NCS S 0502-Y“, „RAL 9010“ (jen informace; barvu dává materiál)',
  },
  manufacturer: { type: 'string', description: 'výrobce (nepovinné, informace pro výpis)' },
  product: { type: 'string', description: 'výrobek / obchodní název (nepovinné)' },
} as const satisfies Record<string, JsonSchema>;

const PROPS = {
  ...COVERING_TYPE_FIELDS,
  tile: {
    oneOf: [TILE, { type: 'null' }],
    description: 'formát dlaždic; null = bez formátu (jen podhled – hladký místo kazetového)',
  },
} as const satisfies Record<string, JsonSchema>;

interface Editable {
  name?: string;
  kind?: CoveringKind;
  materialId?: Id | null;
  tile?: Partial<TileFormat> | null;
  shade?: string;
  manufacturer?: string;
  product?: string;
}

/** Odstín, výrobce, výrobek po úpravě: prázdný text pole odebere (neurčeno). */
function infoOf(base: CoveringType, p: Editable): Partial<Record<CoveringInfoKey, string>> {
  const out: Partial<Record<CoveringInfoKey, string>> = {};
  for (const k of COVERING_INFO_KEYS) {
    let v = (p[k] ?? base[k] ?? '').trim();
    if (k === 'shade') {
      const n = normalizeShade(v);
      if (n === null) fail('invalid', 'Kód odstínu začíná NCS nebo RAL (např. NCS S 0502-Y, RAL 9010)');
      v = n;
    }
    if (v) out[k] = v;
  }
  return out;
}

export const DEFAULT_TILE: TileFormat = {
  width: 300,
  height: 300,
  joint: 3,
  jointColor: '#a0a0a0',
  align: 'corner',
  bond: 'stack',
  rotation: 0,
};

export const coveringTypeOf = (m: Model, id: Id): CoveringType =>
  m.coveringTypes[id] ?? fail('not-found', `Typ úpravy ${id} neexistuje`);

/** Formát po úpravě: povinný u obkladu, dlažby a soklu, volitelný u podhledu, jinak žádný. */
function tileOf(kind: CoveringKind, base: TileFormat | undefined, p: Editable['tile']) {
  if (!TILED_KINDS.includes(kind)) return undefined;
  const required = TILE_REQUIRED_KINDS.includes(kind);
  if (p === null) {
    if (required) fail('invalid', 'Obklad, dlažba a sokl musí mít formát');
    return undefined;
  }
  if (!required && !base && !p) return undefined;
  const tile = { ...DEFAULT_TILE, ...base, ...p };
  if (!/^#[0-9a-fA-F]{6}$/.test(tile.jointColor)) fail('invalid', 'Barva spáry musí být #rrggbb');
  if (!(tile.width > 0 && tile.height > 0 && tile.joint >= 0)) fail('invalid', 'Formát musí být kladný');
  if (!(Math.abs(tile.rotation ?? 0) <= 360)) fail('invalid', 'Natočení musí být −360 až 360°');
  return tile;
}

function build(m: Model, base: CoveringType, p: Editable): Model {
  if (p.materialId && !m.materials[p.materialId]) fail('not-found', `Materiál ${p.materialId} neexistuje`);
  const name = p.name?.trim() ?? base.name;
  if (!name) fail('invalid', 'Název typu nesmí být prázdný');
  const kind = p.kind ?? base.kind;
  const tile = tileOf(kind, base.tile, p.tile);
  const { tile: _old, shade: _s, manufacturer: _m, product: _p, ...rest } = base;
  const next: CoveringType = {
    ...rest,
    name,
    kind,
    materialId: p.materialId === undefined ? base.materialId : p.materialId,
    ...(tile && { tile }),
    ...infoOf(base, p),
  };
  return { ...m, coveringTypes: { ...m.coveringTypes, [next.id]: next } };
}

export const coveringTypeCreate = defineCommand<Editable & { name: string; kind: CoveringKind }>({
  name: 'coveringType.create',
  label: 'Nový typ úpravy povrchu',
  description:
    'Vytvoří typ úpravy povrchu (IfcCovering): název, druh, materiál projektu, kód odstínu NCS / RAL, výrobce ' +
    'a výrobek, u obkladu, dlažby, soklu a kazetového podhledu formát dlaždice, spáru, barvu spáry, ' +
    'zarovnání, vazbu a natočení. Úprava nemá tloušťku (ta je ve skladbě). Vrací id typu.',
  group: GROUP,
  params: S.object(PROPS, ['name', 'kind']),
  run(model, p, ctx) {
    const base: CoveringType = { id: ctx.newId(), name: p.name, kind: p.kind, materialId: null };
    return { model: build(model, base, p), created: [base.id] };
  },
});

export const coveringTypeUpdate = defineCommand<Editable & { typeId: Id }>({
  name: 'coveringType.update',
  label: 'Upravit typ úpravy povrchu',
  description:
    'Změní název (přejmenování), druh, materiál, kód odstínu (shade, prázdný = neurčeno), výrobce, výrobek ' +
    'nebo formát typu úpravy (tile jen měněná pole, u podhledu null = bez kazet); plochy, spárořez a výkazy ' +
    'všech místností se přepočítají.',
  group: GROUP,
  params: S.object({ typeId: S.id, ...PROPS }, ['typeId']),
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
