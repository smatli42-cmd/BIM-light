// Společné příkazy vrstev skladby typu (editor typů): přidej, smaž, přesuň, uprav vrstvu. Používají je
// typy desek (slabType.*) i střech (roofType.*); vrstvy jsou v datech ODSPODU nahoru. Mění se skladba
// (sdílená, koncepce rozhraní 11a) – změna platí pro všechny typy desek, střech i stěn, které ji používají.
import { compositionUsers, syncTypes } from '../../composition/store.ts';
import type { Composition } from '../../composition/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { WallLayer } from '../../wall-type/types.ts';
import { wallTypeErrors } from '../../wall-type/validate.ts';
import { keepOuterShape, type LayerChange } from '../roof/keep-outer.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  LAYER_FIELDS,
  LAYER_SCHEMA,
  normalizeRefLines,
  patchLayer,
  insertLayer,
  type LayerInput,
  type LayerPatch,
} from '../wall-type/shared.ts';

const INDEX: JsonSchema = { type: 'integer', minimum: 0, description: 'pořadí vrstvy odspodu (0 = spodní)' };

function layerAt(layers: readonly WallLayer[], i: number): WallLayer {
  return layers[i] ?? fail('not-found', `Skladba nemá vrstvu ${i}`);
}

/** Uloží nové vrstvy skladby; zkontroluje je i u typů stěn, které skladbu sdílejí. */
export function putCompositionLayers(m: Model, c: Composition, layers: readonly WallLayer[]): Model {
  if (layers.length === 0) fail('invalid', 'Skladba musí mít aspoň jednu vrstvu');
  layers.forEach((l, i) => {
    if (!(Number.isFinite(l.thickness) && l.thickness > 0))
      fail('invalid', `Tloušťka vrstvy musí být kladná (vrstva ${i + 1})`);
    if (!m.materials[l.materialId]) fail('invalid', `Materiál vrstvy neexistuje (vrstva ${i + 1})`);
  });
  const next = syncTypes({ ...m, compositions: { ...m.compositions, [c.id]: { ...c, layers } } });
  for (const w of compositionUsers(next, c.id)) {
    const errors = wallTypeErrors(w, (id) => !!next.materials[id]);
    if (errors.length) fail('invalid', `Skladbu sdílí typ stěny „${w.name}“: ${errors.join('; ')}`);
  }
  return normalizeRefLines(next);
}

/** Popis druhu typu pro společné příkazy vrstev. */
export interface LayerTarget {
  readonly prefix: string;
  readonly group: string;
  /** „desky“ / „střechy“ (2. pád). */
  readonly noun: string;
  readonly compositionOf: (m: Model, typeId: Id) => Composition;
  /** Co se stane s prvky při změně tloušťky (věta do popisu). */
  readonly effect: string;
}

const { extendTop: _t, extendBottom: _b, reveal: _r, ...FIELDS } = LAYER_FIELDS;
type LayerFields = Pick<LayerPatch, 'materialId' | 'thickness' | 'function' | 'variable' | 'line'>;

/** Uloží vrstvy; střechy se stejnou skladbou si podle druhu úpravy podrží vnější tvar (roof/keep-outer.ts). */
function put(t: LayerTarget, m: Model, typeId: Id, layers: readonly WallLayer[], change: LayerChange) {
  const c = t.compositionOf(m, typeId);
  return keepOuterShape(putCompositionLayers(m, c, layers), c.id, c.layers, change);
}

/** Přidání a smazání vrstvy. */
function addRemove(t: LayerTarget) {
  const layersOf = (m: Model, typeId: Id) => t.compositionOf(m, typeId).layers;
  const add = defineCommand<{ typeId: Id; index?: number; layer: LayerInput }>({
    name: `${t.prefix}.addLayer`,
    label: `Přidat vrstvu ${t.noun}`,
    description:
      `Přidá vrstvu do skladby typu ${t.noun} na pozici index (0 = úplně dole; výchozí navrch). ${t.effect} ` +
      'Změna platí pro všechny typy se stejnou skladbou.',
    group: t.group,
    params: S.object({ typeId: S.id, index: INDEX, layer: LAYER_SCHEMA }, ['typeId', 'layer']),
    run(model, p) {
      const layers = layersOf(model, p.typeId);
      const at = Math.min(p.index ?? layers.length, layers.length);
      return put(t, model, p.typeId, insertLayer(layers, at, p.layer), { kind: 'add', index: at });
    },
  });
  const remove = defineCommand<{ typeId: Id; layerIndex: number }>({
    name: `${t.prefix}.removeLayer`,
    label: `Smazat vrstvu ${t.noun}`,
    description: `Smaže vrstvu ze skladby typu ${t.noun} (layerIndex odspodu); poslední vrstvu smazat nejde.`,
    group: t.group,
    params: S.object({ typeId: S.id, layerIndex: INDEX }, ['typeId', 'layerIndex']),
    run(model, p) {
      const layers = layersOf(model, p.typeId);
      layerAt(layers, p.layerIndex);
      const left = layers.filter((_, i) => i !== p.layerIndex);
      return put(t, model, p.typeId, left, { kind: 'remove', index: p.layerIndex });
    },
  });
  return [add, remove] as const;
}

/** Přesun a úprava vrstvy. */
function moveUpdate(t: LayerTarget) {
  const layersOf = (m: Model, typeId: Id) => t.compositionOf(m, typeId).layers;
  const move = defineCommand<{ typeId: Id; from: number; to: number }>({
    name: `${t.prefix}.moveLayer`,
    label: `Přesunout vrstvu ${t.noun}`,
    description: `Přesune vrstvu ve skladbě typu ${t.noun} z pozice from na pozici to (0 = spodní vrstva).`,
    group: t.group,
    params: S.object({ typeId: S.id, from: INDEX, to: INDEX }, ['typeId', 'from', 'to']),
    run(model, p) {
      const layers = [...layersOf(model, p.typeId)];
      const moved = layerAt(layers, p.from);
      layerAt(layers, p.to);
      layers.splice(p.from, 1);
      layers.splice(p.to, 0, moved);
      return put(t, model, p.typeId, layers, { kind: 'move' });
    },
  });
  const update = defineCommand<LayerFields & { typeId: Id; layerIndex: number }>({
    name: `${t.prefix}.updateLayer`,
    label: `Upravit vrstvu ${t.noun}`,
    description:
      `Změní jednu vrstvu skladby typu ${t.noun} (jen zadané): materiál, tloušťka (mm), funkce, variable = ` +
      `slope spádová / level vyrovnávací (terče, horní líc vodorovný) / none, každý druh jen jednou, line = čára na hraně vrstvy. ${t.effect} ` +
      'Změna platí pro všechny typy se stejnou skladbou.',
    group: t.group,
    params: S.object({ typeId: S.id, layerIndex: INDEX, ...FIELDS }, ['typeId', 'layerIndex']),
    run(model, { typeId, layerIndex, ...fields }) {
      const layers = layersOf(model, typeId);
      layerAt(layers, layerIndex);
      // Spádová i vyrovnávací vrstva je ve skladbě jen jedna (plocha-strecha P1, P4).
      const next = patchLayer(layers, layerIndex, fields);
      return put(t, model, typeId, next, { kind: 'update', index: layerIndex });
    },
  });
  return [move, update] as const;
}

/** Čtyři příkazy vrstev (add, remove, move, update) pro jeden druh typu. */
export function typeLayerCommands(t: LayerTarget) {
  return [...addRemove(t), ...moveUpdate(t)] as const;
}
