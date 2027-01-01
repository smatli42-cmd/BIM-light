// Příkazy vrstev společné všem skladbám (docs/maketa-editor-typu-ostatni.md 2.1): rozdělit vrstvu, kopie vrstvy
// a vlastní kopie sdílené skladby jen pro jeden typ. Skladba je jedna pro stěny, desky i střechy, proto se
// vrstva určí skladbou a pořadím v datech (0 = vnitřní / spodní strana).
import { mainBandIndex } from '../../wall-type/bands.ts';
import type { Composition } from '../../composition/types.ts';
import { compositionUserCount } from '../../composition/user-count.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import type { WallLayer } from '../../wall-type/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { BAND_INDEX, bandOf } from '../wall-type/shared.ts';
import { compositionOf } from './composition.ts';
import { putCompositionLayers } from './type-layers.ts';

const GROUP = 'Skladba';
const LAYER = { type: 'integer', minimum: 0, description: 'pořadí vrstvy (0 = vnitřní / spodní)' } as const;

function layerAt(c: Composition, i: number): WallLayer {
  return c.layers[i] ?? fail('not-found', `Skladba „${c.name}“ nemá vrstvu ${i}`);
}

/** Proměnná vrstva každého druhu je ve skladbě jen jedna – druhý díl ji nemá. */
const plain = ({ variable: _v, ...l }: WallLayer): WallLayer => l;

/** Díl rozdělené vrstvy nebo kopie bez čáry; čára zůstane na své hraně jen jednou. */
const without = (l: WallLayer, edge: WallLayer['line']): WallLayer => {
  const { line, ...rest } = l;
  return line === edge ? rest : l;
};

const replaced = (m: Model, c: Composition, i: number, by: readonly WallLayer[]) =>
  putCompositionLayers(m, c, [...c.layers.slice(0, i), ...by, ...c.layers.slice(i + 1)]);

export const compositionSplitLayer = defineCommand<{
  compositionId: Id;
  layerIndex: number;
  thickness?: number;
}>({
  name: 'composition.splitLayer',
  label: 'Rozdělit vrstvu',
  description:
    'Rozdělí vrstvu skladby na dvě ze stejného materiálu; celková tloušťka se nezmění. thickness = tloušťka ' +
    'vnitřního / spodního dílu (mm), výchozí polovina. Spádová nebo vyrovnávací zůstane vnější / horní díl. ' +
    'Platí pro všechny typy se stejnou skladbou.',
  group: GROUP,
  params: S.object(
    {
      compositionId: S.id,
      layerIndex: LAYER,
      thickness: S.number('tloušťka vnitřního / spodního dílu (mm)', { exclusiveMinimum: 0 }),
    },
    ['compositionId', 'layerIndex'],
  ),
  run(model, p) {
    const c = compositionOf(model, p.compositionId);
    const l = layerAt(c, p.layerIndex);
    const first = p.thickness ?? Math.round(l.thickness * 5) / 10;
    const rest = Math.round((l.thickness - first) * 1000) / 1000;
    if (!(first > 0 && rest > 0))
      fail('invalid', `Díl musí být tenčí než vrstva (${l.thickness} mm) a kladný`);
    const parts = [
      { ...without(plain(l), 'outer'), thickness: first },
      { ...without(l, 'inner'), thickness: rest },
    ];
    return { model: replaced(model, c, p.layerIndex, parts) };
  },
});

export const compositionCopyLayer = defineCommand<{ compositionId: Id; layerIndex: number }>({
  name: 'composition.copyLayer',
  label: 'Kopie vrstvy',
  description:
    'Vloží kopii vrstvy hned za ni (blíž k vnější / horní straně); skladba zesílí o její tloušťku. Spádová ' +
    'a vyrovnávací vrstva je jen jedna, kopie je stálá. Platí pro všechny typy se stejnou skladbou.',
  group: GROUP,
  params: S.object({ compositionId: S.id, layerIndex: LAYER }, ['compositionId', 'layerIndex']),
  run(model, p) {
    const c = compositionOf(model, p.compositionId);
    const l = layerAt(c, p.layerIndex);
    return { model: replaced(model, c, p.layerIndex, [without(l, 'outer'), without(plain(l), 'inner')]) };
  },
});

/** Typ `typeId` přepnutý na skladbu `to` (u stěny jen pás `bandIndex`). */
export function pointedTo(m: Model, typeId: Id, bandIndex: number, to: Id): Model {
  const wall = m.wallTypes[typeId];
  if (wall) {
    const bands = wall.bands.map((b, i) => (i === bandIndex ? { ...b, compositionId: to } : b));
    return { ...m, wallTypes: { ...m.wallTypes, [typeId]: { ...wall, bands } } };
  }
  const slab = m.slabTypes[typeId];
  if (slab) return { ...m, slabTypes: { ...m.slabTypes, [typeId]: { ...slab, compositionId: to } } };
  const roof = m.roofTypes[typeId];
  if (roof) return { ...m, roofTypes: { ...m.roofTypes, [typeId]: { ...roof, compositionId: to } } };
  return fail('not-found', `Typ ${typeId} neexistuje`);
}

export const compositionMakeOwn = defineCommand<{ typeId: Id; bandIndex?: number }>({
  name: 'composition.makeOwn',
  label: 'Skladba jen pro tento typ',
  description:
    'Typ stěny, desky nebo střechy, který sdílí skladbu s jinými typy, dostane její vlastní kopii: další ' +
    'úpravy vrstev už ostatní typy nezmění. bandIndex = výškový pás typu stěny (výchozí hlavní). Vrací id skladby.',
  group: GROUP,
  params: S.object({ typeId: S.id, bandIndex: BAND_INDEX }, ['typeId']),
  run(model, p, ctx) {
    const wall = model.wallTypes[p.typeId];
    const band = p.bandIndex ?? (wall ? mainBandIndex(wall) : 0);
    const type = wall ?? model.slabTypes[p.typeId] ?? model.roofTypes[p.typeId];
    if (!type) fail('not-found', `Typ ${p.typeId} neexistuje`);
    const from = wall ? bandOf(wall, band).compositionId : 'compositionId' in type ? type.compositionId : '';
    const c = compositionOf(model, from ?? '');
    if (compositionUserCount(model, c.id) < 2) fail('invalid', `Skladbu „${c.name}“ používá jen tento typ`);
    const names = Object.values(model.compositions).map((x) => x.name);
    const own: Composition = { ...c, id: ctx.newId(), name: uniqueName(names, type.name) };
    const m = { ...model, compositions: { ...model.compositions, [own.id]: own } };
    return { model: pointedTo(m, type.id, band, own.id), created: [own.id] };
  },
});

export const LAYER_TOOL_COMMANDS = [compositionSplitLayer, compositionCopyLayer, compositionMakeOwn] as const;
