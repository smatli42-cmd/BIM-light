// Spárořez jako volba stylu (prvky stavby 9, základ 27): jen výchozí stav vrstvy Šrafy › Spárořez v kombinaci
// stylu (H1c, pokyn uživatele 13. 12.: „Normální = vidím“, žádný skrytý vypínač).
import type { Id } from '../../ids/index.ts';
import { setDisplay } from '../../model/update.ts';
import { HATCH_LAYER_KEYS, treeLayerId } from '../../style/presets/layer-tree.ts';
import { styleJointsDefault } from '../../style/presets/joint-layers.ts';
import { styleOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const styleSetTileJoints = defineCommand<{ styleId: Id; visible: boolean | null }>({
  name: 'style.setTileJoints',
  label: 'Spárořez v půdorysu',
  description:
    'Zapne / vypne spárořez dlažby a obkladu (půdorys, řez, výkres obkladu, 3D) pro pohledy se stylem: nastaví ' +
    'vrstvu Šrafy › Spárořez v kombinaci vrstev stylu na Normální / Skrytá. null = výchozí (střední a jemná ' +
    'podrobnost vidět, tj. Projekt ano, Studie ne). Místní stav pohledu má přednost.',
  group: 'Zobrazení',
  params: S.object(
    { styleId: S.id, visible: { oneOf: [{ type: 'boolean' }, { type: 'null' }], description: 'zapnuto' } },
    ['styleId', 'visible'],
  ),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    const d = model.display;
    const combo = d.layerCombinations[style.layerCombinationId];
    const id = treeLayerId(HATCH_LAYER_KEYS.finish);
    if (!combo || !d.layers[id]) return fail('not-found', 'Styl nemá kombinaci vrstev se Šrafy › Spárořez');
    const visible = p.visible ?? styleJointsDefault(style);
    const states = { ...combo.states, [id]: { ...(combo.states[id] ?? { locked: false }), visible } };
    const next = { ...combo, states };
    return {
      model: setDisplay(model, { ...d, layerCombinations: { ...d.layerCombinations, [combo.id]: next } }),
    };
  },
});
