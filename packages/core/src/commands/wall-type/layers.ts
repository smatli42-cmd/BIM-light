// Příkazy vrstev typu stěny (plán stěn Z1): přidej, smaž, přesuň, uprav (materiál, tloušťka,
// funkce, prodloužení). Změna platí pro všechny stěny typu; referenční čára stěn zůstane na místě.
import type { Id } from '../../ids/index.ts';
import { mainBandIndex } from '../../wall-type/bands.ts';
import type { WallLayer } from '../../wall-type/types.ts';
import { wallTypeOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  BAND_INDEX,
  bandOf,
  insertLayer,
  LAYER_FIELDS,
  LAYER_INDEX,
  LAYER_SCHEMA,
  patchLayer,
  putValidType,
  withLayers,
  type LayerInput,
  type LayerPatch,
} from './shared.ts';

const GROUP = 'Typ stěny';

function layerAt(layers: readonly WallLayer[], i: number): WallLayer {
  return layers[i] ?? fail('not-found', `Pás nemá vrstvu ${i}`);
}

/** Vyrovnávací vrstva (plocha-strecha P4) je jen u desky; stěna zná jen proměnnou vrstvu lichoběžníku. */
function noLevel(v: string | undefined): void {
  if (v === 'level') fail('invalid', 'Vyrovnávací vrstva je jen ve skladbě desky – u stěny použij slope');
}

export const wallTypeAddLayer = defineCommand<{
  typeId: Id;
  bandIndex?: number;
  index?: number;
  layer: LayerInput;
}>({
  name: 'wallType.addLayer',
  label: 'Přidat vrstvu',
  description:
    'Přidá vrstvu do skladby typu stěny na pozici index (výchozí na konec, tj. na stranu tloušťky). ' +
    'Stěny typu se rozšíří na stranu tloušťky, referenční čára zůstane.',
  group: GROUP,
  params: S.object({ typeId: S.id, bandIndex: BAND_INDEX, index: LAYER_INDEX, layer: LAYER_SCHEMA }, [
    'typeId',
    'layer',
  ]),
  run(model, p) {
    const t = wallTypeOf(model, p.typeId);
    const bi = p.bandIndex ?? mainBandIndex(t);
    const { layers } = bandOf(t, bi);
    const at = Math.min(p.index ?? layers.length, layers.length);
    noLevel(p.layer.variable);
    return { model: putValidType(model, withLayers(t, bi, insertLayer(layers, at, p.layer))) };
  },
});

export const wallTypeRemoveLayer = defineCommand<{ typeId: Id; bandIndex?: number; layerIndex: number }>({
  name: 'wallType.removeLayer',
  label: 'Smazat vrstvu',
  description: 'Smaže vrstvu ze skladby typu stěny (poslední vrstvu pásu smazat nejde).',
  group: GROUP,
  params: S.object({ typeId: S.id, bandIndex: BAND_INDEX, layerIndex: LAYER_INDEX }, [
    'typeId',
    'layerIndex',
  ]),
  run(model, p) {
    const t = wallTypeOf(model, p.typeId);
    const bi = p.bandIndex ?? mainBandIndex(t);
    const layers = bandOf(t, bi).layers;
    layerAt(layers, p.layerIndex);
    if (layers.length === 1) fail('invalid', 'Pás musí mít aspoň jednu vrstvu');
    const rest = layers.filter((_, i) => i !== p.layerIndex);
    return { model: putValidType(model, withLayers(t, bi, rest)) };
  },
});

export const wallTypeMoveLayer = defineCommand<{ typeId: Id; bandIndex?: number; from: number; to: number }>({
  name: 'wallType.moveLayer',
  label: 'Přesunout vrstvu',
  description: 'Přesune vrstvu ve skladbě z pozice from na pozici to (0 = referenční strana).',
  group: GROUP,
  params: S.object({ typeId: S.id, bandIndex: BAND_INDEX, from: LAYER_INDEX, to: LAYER_INDEX }, [
    'typeId',
    'from',
    'to',
  ]),
  run(model, p) {
    const t = wallTypeOf(model, p.typeId);
    const bi = p.bandIndex ?? mainBandIndex(t);
    const layers = [...bandOf(t, bi).layers];
    const moved = layerAt(layers, p.from);
    layerAt(layers, p.to);
    layers.splice(p.from, 1);
    layers.splice(p.to, 0, moved);
    return { model: putValidType(model, withLayers(t, bi, layers)) };
  },
});

export const wallTypeUpdateLayer = defineCommand<
  LayerPatch & { typeId: Id; bandIndex?: number; layerIndex: number }
>({
  name: 'wallType.updateLayer',
  label: 'Upravit vrstvu',
  description:
    'Změní vlastnosti jedné vrstvy (jen zadané): materiál, tloušťka, funkce, prodloužení nahoře a dole, zalomení do ostění otvorů (reveal), ' +
    'čára na hraně vrstvy (line). ' +
    'Změna platí pro všechny stěny typu; referenční čára stěn zůstane na místě.',
  group: GROUP,
  params: S.object({ typeId: S.id, bandIndex: BAND_INDEX, layerIndex: LAYER_INDEX, ...LAYER_FIELDS }, [
    'typeId',
    'layerIndex',
  ]),
  run(model, { typeId, bandIndex, layerIndex, ...fields }) {
    const t = wallTypeOf(model, typeId);
    const bi = bandIndex ?? mainBandIndex(t);
    const layers = bandOf(t, bi).layers;
    layerAt(layers, layerIndex);
    // Proměnná vrstva je v pásu jen jedna (STAV-steny-tvar); ostatním se příznak zruší.
    noLevel(fields.variable);
    const updated = patchLayer(layers, layerIndex, fields);
    return { model: putValidType(model, withLayers(t, bi, updated)) };
  },
});
