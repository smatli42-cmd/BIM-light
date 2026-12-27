// Hladiny 2D kresby (ED2b, AutoCAD Layer Properties): hladina = skupina anotací (vrstva `kind: 'annotation'`
// stromu vrstev H1, základ 28) – nová, přejmenovat a vlastnosti čáry (tloušťka, barva, typ). Viditelnost
// a šedá zůstávají stavem vrstvy ve stylu / pohledu (view.setLayerState), ne vlastností hladiny.
import type { Id } from '../../ids/index.ts';
import { LINE_TYPES, type LineType } from '../../line-type/library.ts';
import { HEX_COLOR } from '../../material/types.ts';
import type { Model } from '../../model/types.ts';
import { setDisplay } from '../../model/update.ts';
import type { Layer, LayerLine } from '../../style/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const layerOf = (m: Model, id: Id): Layer => {
  const l = m.display.layers[id];
  if (!l) return fail('not-found', `Hladina ${id} neexistuje`);
  if (l.kind !== 'annotation') return fail('invalid', `Vrstva „${l.name}“ není skupina anotací (hladina)`);
  return l;
};

/** Název hladiny: neprázdný a jedinečný mezi vrstvami. */
function layerName(m: Model, raw: string, exceptId?: Id): string {
  const name = raw.trim();
  if (!name) fail('invalid', 'Hladina musí mít název');
  if (Object.values(m.display.layers).some((l) => l.id !== exceptId && l.name === name))
    fail('invalid', `Vrstva „${name}“ už v projektu je – zvolte jiný název`);
  return name;
}

const putLayer = (m: Model, l: Layer): Model =>
  setDisplay(m, { ...m.display, layers: { ...m.display.layers, [l.id]: l } });

type LinePatch = { pen?: number | null; color?: string | null; lineType?: LineType | null };

/** Vlastnosti čáry po změně: hodnota = nastavit, null = podle stylu (pole zmizí), chybí = beze změny. */
function patchLine(m: Model, old: LayerLine | undefined, p: LinePatch): LayerLine | undefined {
  if (p.pen != null && !m.display.penTable.pens.some((x) => x.pen === p.pen))
    fail('invalid', `Pero ${p.pen} není v tabulce per`);
  const pick = <K extends keyof LayerLine>(k: K): Partial<LayerLine> => {
    const v = p[k] === undefined ? old?.[k] : p[k];
    return v === null || v === undefined ? {} : { [k]: v };
  };
  const next: LayerLine = { ...pick('pen'), ...pick('color'), ...pick('lineType') };
  return Object.keys(next).length ? next : undefined;
}

const LINE_FIELDS: Record<string, JsonSchema> = {
  pen: {
    oneOf: [{ type: 'integer' }, { type: 'null' }],
    description:
      'tloušťka jako číslo pera ISO 128 (1 = 0,13 · 2 = 0,18 · 3 = 0,25 · 4 = 0,35 · 5 = 0,5 · 6 = 0,7 · 7 = 1,0 mm); null = podle stylu',
  },
  color: {
    oneOf: [{ type: 'string', pattern: HEX_COLOR }, { type: 'null' }],
    description: 'barva čáry #rrggbb; null = podle stylu',
  },
  lineType: {
    oneOf: [S.enumOf(LINE_TYPES, 'typ čáry (lineType.list)'), { type: 'null' }],
    description: 'typ čáry; null = podle stylu',
  },
};

export const annotationLayerCreate = defineCommand<LinePatch & { name: string }>({
  name: 'annotationLayer.create',
  label: 'Nová hladina',
  description:
    'Založí hladinu 2D kresby = skupinu anotací (AutoCAD Layer): name, volitelně pen, color, lineType – ' +
    'kresba s „Dle hladiny“ (draft.create › pen / color / lineType null, annotationLayerId) je převezme. ' +
    'Vrátí id hladiny.',
  group: 'Kresba 2D',
  params: S.object({ name: { type: 'string' }, ...LINE_FIELDS }, ['name']),
  examples: [{ name: 'Osy', pen: 2, color: '#1565c0', lineType: 'dash-dot' }],
  run(model, p, ctx) {
    const { name, ...line } = p;
    const l0: Layer = { id: ctx.newId(), name: layerName(model, name), kind: 'annotation', categories: [] };
    const ln = patchLine(model, undefined, line);
    return { model: putLayer(model, ln ? { ...l0, line: ln } : l0), created: [l0.id] };
  },
});

export const annotationLayerRename = defineCommand<{ layerId: Id; name: string }>({
  name: 'annotationLayer.rename',
  label: 'Přejmenovat hladinu',
  description: 'Přejmenuje hladinu 2D kresby (skupinu anotací); název musí být jedinečný.',
  group: 'Kresba 2D',
  params: S.object({ layerId: S.id, name: { type: 'string' } }, ['layerId', 'name']),
  run(model, p) {
    const l = layerOf(model, p.layerId);
    return { model: putLayer(model, { ...l, name: layerName(model, p.name, l.id) }) };
  },
});

export const annotationLayerSetLine = defineCommand<LinePatch & { layerId: Id }>({
  name: 'annotationLayer.setLine',
  label: 'Vlastnosti čáry hladiny',
  description:
    'Nastaví tloušťku (pen), barvu (color) a typ čáry (lineType) hladiny; null = podle stylu, vynechané pole ' +
    'zůstane. Překreslí všechnu kresbu hladiny s „Dle hladiny“ (půdorys, řez, výkres, Editor 2D).',
  group: 'Kresba 2D',
  params: S.object({ layerId: S.id, ...LINE_FIELDS }, ['layerId']),
  examples: [{ layerId: '…', pen: 5, color: '#d32f2f', lineType: 'dashed' }],
  run(model, p) {
    const { layerId, ...patch } = p;
    const { line: old, ...l } = layerOf(model, layerId);
    const line = patchLine(model, old, patch);
    return { model: putLayer(model, line ? { ...l, line } : l) };
  },
});

export const ANNOTATION_LAYER_COMMANDS = [
  annotationLayerCreate,
  annotationLayerRename,
  annotationLayerSetLine,
];
