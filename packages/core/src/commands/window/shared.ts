// Společné části příkazů oken a dveří (etapa 4): hledání typu, šablony, přepočet instancí po změně
// rozměru typu, popisy parametrů pro AI.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { putOpenings } from '../../model/update.ts';
import { OPERATIONS, PANEL_FILLS } from '../../panel-grid/types.ts';
import { windowInstancesOf, nextMark } from '../../window/describe.ts';
import {
  templateByKey,
  typeOfTemplate,
  ROOF_WINDOW_TEMPLATES,
  typeFromTemplate,
  WINDOW_TEMPLATES,
} from '../../window/library.ts';
import type { WindowType } from '../../window/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { assertOpenings } from '../opening/shared.ts';

export const typeOf = (m: Model, id: Id): WindowType =>
  m.windowTypes[id] ?? fail('not-found', `Typ okna / dveří ${id} neexistuje`);

export const putType = (m: Model, t: WindowType): Model => ({
  ...m,
  windowTypes: { ...m.windowTypes, [t.id]: t },
});

export const TEMPLATE_KEY = S.enumOf(
  WINDOW_TEMPLATES.map((t) => t.key),
  'šablona (windowTemplate.list): okno-1k, dvere-1k, okno-francouzske…',
);

/** Šablona pro nový typ: i střešní okna (do stěny ani do střechy se tím nic nevkládá). */
export const ANY_TEMPLATE_KEY = S.enumOf(
  [...WINDOW_TEMPLATES, ...ROOF_WINDOW_TEMPLATES].map((t) => t.key),
  'šablona (windowTemplate.list): okno-1k, dvere-1k, stresni-kyvne-78x118…',
);

export const GRID_PATH: JsonSchema = {
  type: 'array',
  items: { type: 'integer', minimum: 0 },
  description: 'cesta k poli / dělení v mřížce: indexy dílů od kořene ([] = celé okno), viz windowType.list',
};

export const PANEL_PROPS: Record<string, JsonSchema> = {
  op: S.enumOf(OPERATIONS, 'otevírání pole'),
  hinge: S.enumOf(['left', 'right'], 'závěsy (u posuvného směr) při pohledu ze strany otvírání'),
  fill: S.enumOf(PANEL_FILLS, 'výplň: sklo, plná, žádná'),
};

/** Volný název typu okna / dveří: „X“, jinak „X (2)“, „X (3)“… */
export const freeWindowTypeName = (m: Model, wanted: string): string =>
  uniqueName(
    Object.values(m.windowTypes).map((t) => t.name),
    wanted,
  );

/** Nový typ ze šablony (s novým id a další volnou značkou). */
export function createFromTemplate(m: Model, key: string, newId: IdGenerator, name?: string): WindowType {
  const tpl = templateByKey(key) ?? fail('not-found', `Šablona ${key} neexistuje`);
  const base = typeFromTemplate(tpl);
  return {
    ...base,
    id: newId(),
    mark: nextMark(m, tpl.kind),
    ...(name ? { name: freeWindowTypeName(m, name) } : {}),
  };
}

/** Typ projektu podle id, nebo podle šablony (už použitý typ téže šablony, jinak nový). */
export function resolveType(
  m: Model,
  p: { typeId?: Id; template?: string },
  newId: IdGenerator,
): { model: Model; type: WindowType; created: Id[] } {
  if (p.typeId) return { model: m, type: typeOf(m, p.typeId), created: [] };
  if (!p.template) return fail('invalid-params', 'Chybí typeId nebo template');
  const existing = typeOfTemplate(m, p.template);
  if (existing) return { model: m, type: existing, created: [] };
  const t = createFromTemplate(m, p.template, newId);
  return { model: putType(m, t), type: t, created: [t.id] };
}

/** Rozměry instancí podle typu (střed zůstane); odmítne, když by okno nevešlo do stěny. */
export function syncInstances(m: Model, typeId: Id): Model {
  const t = typeOf(m, typeId);
  const ops = windowInstancesOf(m, typeId)
    .filter((o) => o.width !== t.width || o.height !== t.height)
    .map((o) => ({ ...o, width: t.width, height: t.height, offset: o.offset + (o.width - t.width) / 2 }));
  if (!ops.length) return m;
  return assertOpenings(
    putOpenings(m, ops),
    ops.map((o) => o.id),
  );
}
