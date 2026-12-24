// Příkazy: nový typ desky (podlahy, stropu, ploché střechy) a střechy – ze vzoru knihovny, nebo ze zadaných
// vrstev (docs/maketa-editor-typu-ostatni.md, nabídka „Nový“). Typ dostane vlastní skladbu, volný název
// a další volnou značku; chybějící materiály se doplní z knihovny.
import type { CompositionUse } from '../../composition/types.ts';
import { FLAT_ROOF_LIBRARY, FLAT_ROOF_LIBRARY_ID } from '../../flat-roof/library.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { LibraryRef, Model } from '../../model/types.ts';
import { nextTypeMark } from '../../model/next-mark.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { ROOF_LIBRARY_ID, ROOF_MATERIALS, ROOF_TYPE_LIBRARY } from '../../roof/library.ts';
import { SLAB_TYPE_LIBRARY, SLAB_TYPE_LIBRARY_ID } from '../../slab/library.ts';
import { isStructural, SLAB_FUNCTIONS, type SlabFunction, type SlabType } from '../../slab/types.ts';
import type { WallLayer } from '../../wall-type/types.ts';
import { putCompositionLayers } from '../composition/type-layers.ts';
import { putMaterial } from '../material/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ensureMaterial } from '../wall-type/load.ts';
import { LAYER_SCHEMA, newLayers, type LayerInput } from '../wall-type/shared.ts';

const LAYERS: JsonSchema = {
  type: 'array',
  items: LAYER_SCHEMA,
  minItems: 1,
  description: 'vrstvy odspodu nahoru (místo template)',
};
const TEXT = { name: { type: 'string' }, mark: { type: 'string' } } as const;

interface Given {
  readonly name?: string;
  readonly mark?: string;
  readonly layers?: LayerInput[];
  readonly template?: string;
}

function checkGiven(p: Given) {
  if (!p.layers === !p.template) fail('invalid-params', 'Zadej buď „template“, nebo „layers“');
  if (p.name !== undefined && !p.name.trim()) fail('invalid', 'Název typu nesmí být prázdný');
}

/** Volný název a značka nového typu vedle dosavadních. */
function freeNames(
  types: Readonly<Record<Id, { name: string; mark: string }>>,
  p: Given,
  base: { name: string; mark: string },
) {
  const all = Object.values(types);
  return {
    name: uniqueName(
      all.map((t) => t.name),
      p.name?.trim() || base.name,
    ),
    mark:
      p.mark ??
      nextTypeMark(
        all.map((t) => t.mark),
        base.mark,
      ),
  };
}

/** Uloží novou skladbu (s kontrolou vrstev) a vrátí její id. */
function newComposition(
  m: Model,
  name: string,
  layers: readonly WallLayer[],
  use: Partial<CompositionUse>,
  newId: IdGenerator,
) {
  const c = { id: newId(), name, layers: [], use: { wall: false, slab: false, roof: false, ...use } };
  return { model: putCompositionLayers(m, c, layers), id: c.id };
}

const SLAB_TEMPLATES = [
  ...SLAB_TYPE_LIBRARY.map((t) => ({ ...t, libraryId: SLAB_TYPE_LIBRARY_ID })),
  ...FLAT_ROOF_LIBRARY.map((t) => ({ ...t, libraryId: FLAT_ROOF_LIBRARY_ID })),
];
const MARKS: Readonly<Record<SlabFunction, string>> = {
  structure: 'D1',
  floor: 'P1',
  ceiling: 'C1',
  roof: 'S1',
  base: 'ZD1',
};

interface SlabTypeCreateParams extends Given {
  slabFunction?: SlabFunction;
  loadBearing?: boolean;
}

export const slabTypeCreate = defineCommand<SlabTypeCreateParams>({
  name: 'slabType.create',
  label: 'Nový typ desky',
  description:
    'Založí typ desky s vlastní skladbou: buď ze vzoru (template = klíč knihovny desek a plochých střech), nebo ' +
    'z vrstev layers odspodu (materiál, tloušťka mm, funkce, variable). Bez name a mark dostane volný název a ' +
    'další volnou značku. slabFunction = druh desky (structure, floor, ceiling, roof, base = základová deska, v IFC BASESLAB), loadBearing = nosná.',
  group: 'Typ desky',
  params: S.object(
    {
      ...TEXT,
      template: S.enumOf(
        SLAB_TEMPLATES.map((t) => t.key),
        'vzor',
      ),
      layers: LAYERS,
      slabFunction: S.enumOf(SLAB_FUNCTIONS, 'druh desky (výchozí podle vzoru, jinak structure)'),
      loadBearing: { type: 'boolean' },
    },
    [],
  ),
  run(model, p, ctx) {
    checkGiven(p);
    const item = SLAB_TEMPLATES.find((t) => t.key === p.template);
    let m = model;
    const layers = item
      ? item.layers.map(({ material, ...l }): WallLayer => {
          const r = ensureMaterial(m, material, ctx.newId);
          m = r.model;
          return { ...l, materialId: r.id, extendTop: 0, extendBottom: 0 };
        })
      : newLayers(p.layers ?? []);
    const slabFunction = p.slabFunction ?? item?.slabFunction ?? 'structure';
    const names = freeNames(m.slabTypes, p, item ?? { name: 'Nová deska', mark: MARKS[slabFunction] });
    const c = newComposition(m, names.name, layers, { slab: true }, ctx.newId);
    const source: LibraryRef | undefined = item && {
      libraryId: item.libraryId,
      itemId: item.key,
      version: 1,
    };
    const type: SlabType = {
      id: ctx.newId(),
      ...names,
      slabFunction,
      compositionId: c.id,
      loadBearing: p.loadBearing ?? item?.loadBearing ?? isStructural({ slabFunction }),
      ...(source && { source }),
    };
    return {
      model: { ...c.model, slabTypes: { ...c.model.slabTypes, [type.id]: type } },
      created: [type.id],
    };
  },
});

/** Materiál střechy podle jména (stejné jméno = stejný materiál projektu), jinak kopie z knihovny. */
function roofMaterial(m: Model, id: Id): { model: Model; id: Id } {
  const lib = ROOF_MATERIALS.find((x) => x.id === id) ?? fail('not-found', `Materiál ${id} není v knihovně`);
  const same = Object.values(m.materials).find((x) => x.name === lib.name);
  return same ? { model: m, id: same.id } : { model: putMaterial(m, lib), id: lib.id };
}

export const roofTypeCreate = defineCommand<Given>({
  name: 'roofType.create',
  label: 'Nový typ střechy',
  description:
    'Založí typ šikmé střechy s vlastní skladbou: buď ze vzoru (template), nebo z vrstev layers odspodu ' +
    '(materiál, tloušťka mm, funkce; core = krokve, jejich spodní líc je referenční rovina). Bez name a mark ' +
    'dostane volný název a další volnou značku.',
  group: 'Typ střechy',
  params: S.object(
    {
      ...TEXT,
      template: S.enumOf(
        ROOF_TYPE_LIBRARY.map((t) => t.key),
        'vzor',
      ),
      layers: LAYERS,
    },
    [],
  ),
  run(model, p, ctx) {
    checkGiven(p);
    const item = ROOF_TYPE_LIBRARY.find((t) => t.key === p.template);
    let m = model;
    const layers = item
      ? item.layers.map(([material, thickness, fn]): WallLayer => {
          const r = roofMaterial(m, material);
          m = r.model;
          return { materialId: r.id, thickness, function: fn, extendTop: 0, extendBottom: 0 };
        })
      : newLayers(p.layers ?? []);
    const names = freeNames(m.roofTypes, p, item ?? { name: 'Nová střecha', mark: 'R1' });
    const c = newComposition(m, names.name, layers, { roof: true }, ctx.newId);
    const type = {
      id: ctx.newId(),
      ...names,
      compositionId: c.id,
      ...(item && { source: { libraryId: ROOF_LIBRARY_ID, itemId: item.key, version: 1 } }),
    };
    return {
      model: { ...c.model, roofTypes: { ...c.model.roofTypes, [type.id]: type } },
      created: [type.id],
    };
  },
});
