// Příkazy vrstev typu desky (editor typů, desky): přidej, smaž, přesuň, uprav vrstvu skladby typu.
// Vrstvy jsou od SPODNÍ strany nahoru; společná logika je v composition/type-layers.ts (i pro střechy).
import type { Model } from '../../model/types.ts';
import type { Id } from '../../ids/index.ts';
import { fail } from '../types.ts';
import { typeLayerCommands } from '../composition/type-layers.ts';
import { slabTypeOf } from './shared.ts';

function compositionOfType(m: Model, typeId: Id) {
  const t = slabTypeOf(m, typeId);
  return m.compositions[t.compositionId] ?? fail('not-found', `Skladba ${t.compositionId} neexistuje`);
}

export const [slabTypeAddLayer, slabTypeRemoveLayer, slabTypeMoveLayer, slabTypeUpdateLayer] =
  typeLayerCommands({
    prefix: 'slabType',
    group: 'Typ desky',
    noun: 'desky',
    compositionOf: compositionOfType,
    effect: 'Horní líc desek zůstane, tloušťka se mění dolů.',
  });
