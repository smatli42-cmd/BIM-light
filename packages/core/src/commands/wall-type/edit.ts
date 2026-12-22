// Příkazy knihovny typů stěn (plán stěn Z1): vytvoř, duplikuj, přejmenuj, smaž (použitý jen
// s náhradou), vyčisti nepoužité. Každý je jeden krok Undo (základ 6).
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import type { WallType } from '../../wall-type/types.ts';
import { putDormerType } from '../../dormer/dormer-type.ts';
import { libraryWallTypeByKey, WALL_TYPE_LIBRARY } from '../../wall-type/library.ts';
import { dormerTypesWithWall, unusedWallTypes } from '../../wall-type/usage.ts';
import { wallTypeOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { DEFAULT_WALL_PROPERTIES, type WallProperties } from '../../wall-props/types.ts';
import { TYPE_PROPERTIES_SCHEMA } from '../../wall-props/params.ts';
import { loadLibraryType } from './load.ts';
import {
  freeTypeName,
  LAYER_SCHEMA,
  normalizeRefLines,
  putValidType,
  toLayer,
  type LayerInput,
} from './shared.ts';

const LAYERS: JsonSchema = { type: 'array', items: LAYER_SCHEMA, minItems: 1, description: 'vrstvy' };
const BANDS: JsonSchema = {
  type: 'array',
  minItems: 1,
  description: 'výškové pásy zdola; poslední má height null (až do vršku)',
  items: S.object({ height: { oneOf: [{ type: 'number' }, { type: 'null' }] }, layers: LAYERS }, [
    'height',
    'layers',
  ]),
};

interface CreateParams {
  name?: string;
  template?: string;
  layers?: LayerInput[];
  bands?: { height: number | null; layers: LayerInput[] }[];
  properties?: Partial<WallProperties>;
}

/** Nový typ podle vzoru z knihovny; vzor jde použít opakovaně (volný název a značka). */
function fromTemplate(model: Model, p: CreateParams, key: string, newId: IdGenerator) {
  if (p.layers ?? p.bands) fail('invalid-params', 'K „template“ nezadávej vrstvy ani pásy');
  const item = libraryWallTypeByKey(key) ?? fail('not-found', `Typ ${key} není v knihovně`);
  const loaded = loadLibraryType(model, item, newId);
  const type: WallType = {
    ...loaded.type,
    name: freeTypeName(model, p.name?.trim() || item.name),
    properties: { ...DEFAULT_WALL_PROPERTIES, ...item.properties, ...p.properties },
  };
  return { model: putValidType(loaded.model, type), created: [type.id] };
}

export const wallTypeCreate = defineCommand<CreateParams>({
  name: 'wallType.create',
  label: 'Nový typ stěny',
  description:
    'Vytvoří typ stěny: název (jedinečný) a vrstvy od referenční (vnitřní) strany (materiál, tloušťka mm, ' +
    'funkce core / insulation / finish, prodloužení nahoře a dole). Jádro musí být jedna souvislá skupina. ' +
    'Místo „layers“ jde zadat „bands“ (výškové pásy). Tloušťka typu = součet vrstev. ' +
    'Místo vrstev jde zadat „template“ = klíč z wallType.library (název a vlastnosti podle vzoru, volný název; na ' +
    'rozdíl od wallType.load jde opakovat). Volitelně „properties“ (funkce, nosná, vnější, požární odolnost, ' +
    'neprůzvučnost).',
  group: 'Typ stěny',
  params: S.object(
    {
      name: { type: 'string', description: 'název' },
      layers: LAYERS,
      bands: BANDS,
      template: S.enumOf(
        WALL_TYPE_LIBRARY.map((t) => t.key),
        'vzor z knihovny místo vrstev',
      ),
      properties: TYPE_PROPERTIES_SCHEMA,
    },
    [],
  ),
  run(model, p, ctx) {
    if (p.template) return fromTemplate(model, p, p.template, ctx.newId);
    if (!p.layers === !p.bands) fail('invalid-params', 'Zadej buď „layers“, nebo „bands“');
    if (p.name === undefined) fail('invalid-params', 'Zadej název typu („name“)');
    const bands = p.bands
      ? p.bands.map((b) => ({ height: b.height, layers: b.layers.map(toLayer) }))
      : [{ height: null, layers: (p.layers ?? []).map(toLayer) }];
    const properties = { ...DEFAULT_WALL_PROPERTIES, ...p.properties };
    const type: WallType = { id: ctx.newId(), name: p.name.trim(), mark: '', bands, properties };
    return { model: putValidType(model, type), created: [type.id] };
  },
});

export const wallTypeDuplicate = defineCommand<{ typeId: Id; name?: string; mark?: string; wallIds?: Id[] }>({
  name: 'wallType.duplicate',
  label: 'Duplikovat typ',
  description:
    'Vytvoří kopii typu stěny (název „… (2)“ nebo zadaný) s vlastní skladbou a značkou mark (bez ní nebo ' +
    'je-li obsazená, další volnou). Kopie nemá ' +
    'odkaz na knihovnu. wallIds = stěny tohoto typu, které rovnou přejdou na kopii („upravit jen kopii“).',
  group: 'Typ stěny',
  params: S.object(
    {
      typeId: S.id,
      name: { type: 'string', description: 'název kopie' },
      mark: { type: 'string', description: 'značka kopie' },
      wallIds: { type: 'array', items: S.id, description: 'stěny typu, které přejdou na kopii' },
    },
    ['typeId'],
  ),
  run(model, p, ctx) {
    const { source: _s, ...src } = wallTypeOf(model, p.typeId);
    const name = freeTypeName(model, p.name?.trim() || src.name);
    // Kopie dostane vlastní kopii skladby (úprava kopie nezmění původní typ).
    const bands = src.bands.map(({ compositionId: _c, ...b }) => b);
    const type: WallType = { ...src, bands, id: ctx.newId(), name, mark: p.mark?.trim() ?? '' };
    const walls = Object.values(model.elements).filter(
      (w) => p.wallIds?.includes(w.id) && w.typeId === src.id,
    );
    if (walls.length !== new Set(p.wallIds).size)
      fail('invalid-params', `Některá stěna není typu „${src.name}“`);
    const moved = walls.map((w) => ({ ...w, typeId: type.id }));
    return { model: putElements(putValidType(model, type), moved), created: [type.id] };
  },
});

export const wallTypeRename = defineCommand<{ typeId: Id; name: string }>({
  name: 'wallType.rename',
  label: 'Přejmenovat typ',
  description: 'Přejmenuje typ stěny (název musí být v projektu jedinečný).',
  group: 'Typ stěny',
  params: S.object({ typeId: S.id, name: { type: 'string', description: 'nový název' } }, ['typeId', 'name']),
  run: (model, p) => ({
    model: putValidType(model, { ...wallTypeOf(model, p.typeId), name: p.name.trim() }),
  }),
});

function removeType(model: Model, typeId: Id): Model {
  const { [typeId]: _gone, ...wallTypes } = model.wallTypes;
  return { ...model, wallTypes };
}

export const wallTypeDelete = defineCommand<{ typeId: Id; replacementId?: Id }>({
  name: 'wallType.delete',
  label: 'Smazat typ',
  description:
    'Smaže typ stěny. Používají-li ho stěny nebo typy vikýře, je nutná náhrada (replacementId): dostanou náhradní typ, ' +
    'referenční čára zůstane na místě. Bez náhrady se smazání odmítne a řekne, kolik stěn typ používá.',
  group: 'Typ stěny',
  params: S.object({ typeId: S.id, replacementId: S.id }, ['typeId']),
  run(model, p) {
    wallTypeOf(model, p.typeId);
    if (Object.keys(model.wallTypes).length <= 1) fail('invalid', 'Projekt musí mít aspoň jeden typ stěny');
    const used = Object.values(model.elements).filter((w) => w.typeId === p.typeId);
    const dormerTypes = dormerTypesWithWall(model, p.typeId);
    let m = model;
    if (used.length + dormerTypes.length > 0) {
      const count = [
        used.length && `${used.length} stěn`,
        dormerTypes.length && `${dormerTypes.length} typů vikýře`,
      ];
      if (!p.replacementId) fail('invalid', `Typ používá ${count.filter(Boolean).join(' a ')}; zvol náhradu`);
      if (p.replacementId === p.typeId) fail('invalid', 'Náhrada musí být jiný typ');
      wallTypeOf(model, p.replacementId);
      m = putElements(
        m,
        used.map((w) => ({ ...w, typeId: p.replacementId as Id })),
      );
      const swap = (id: Id) => (id === p.typeId ? (p.replacementId as Id) : id);
      for (const t of dormerTypes)
        m = putDormerType(m, {
          ...t,
          frontWallTypeId: swap(t.frontWallTypeId),
          cheekWallTypeId: swap(t.cheekWallTypeId),
        });
    }
    return { model: normalizeRefLines(removeType(m, p.typeId)) };
  },
});

export const wallTypePurgeUnused = defineCommand<Record<string, never>>({
  name: 'wallType.purgeUnused',
  label: 'Vyčistit nepoužité typy',
  description:
    'Smaže typy stěn, které nepoužívá žádná stěna ani typ vikýře (jako Purge v Revitu). Jeden typ v projektu vždy zůstane.',
  group: 'Typ stěny',
  params: S.object({}, []),
  run(model) {
    let unused = unusedWallTypes(model);
    if (unused.length === Object.keys(model.wallTypes).length) unused = unused.slice(1);
    if (unused.length === 0) fail('invalid', 'Žádný nepoužitý typ ke smazání');
    return { model: unused.reduce(removeType, model) };
  },
});
