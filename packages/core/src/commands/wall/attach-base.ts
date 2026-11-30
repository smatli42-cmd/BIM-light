// Příkaz: spodek stěny k hornímu líci střechy (vikýř – čelo a bočnice stojí na hlavní střeše; Revit
// „Attach Base“ ke střeše). Vazba je uložený vztah – tvar spodku se vždy počítá z horního líce střechy.
import type { Id } from '../../ids/index.ts';
import { putElements } from '../../model/update.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { roofOf } from '../roof/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { WALL_IDS } from './shared.ts';

export const wallAttachRoofBase = defineCommand<{ wallIds: Id[]; roofId: Id | null; offset?: number }>({
  name: 'wall.attachRoofBase',
  label: 'Spodek na střechu',
  description:
    'Připojí spodek stěn k hornímu líci střechy roofId (Revit Attach Base ke střeše): nad střechou spodek ' +
    'sleduje roviny střechy (bočnice vikýře je trojúhelník mezi hlavní střechou a střechou vikýře); mimo ' +
    'střechu zůstane rovný spodek. roofId null = odpojit (rovný spodek). offset = odsazení od horního líce (mm).',
  group: 'Stěna',
  params: S.object(
    {
      wallIds: WALL_IDS,
      roofId: { oneOf: [S.id, { type: 'null' }], description: 'střecha, null = odpojit' },
      offset: S.number('odsazení spodku od horního líce střechy (mm)'),
    },
    ['wallIds', 'roofId'],
  ),
  run(model, p) {
    const offset = p.offset ?? 0;
    if (!Number.isFinite(offset) || Math.abs(offset) > 5000) fail('invalid', 'Odsazení musí být do ±5000 mm');
    const roof = p.roofId ? roofOf(model, p.roofId) : null;
    const walls = p.wallIds.map((id): Wall => {
      const w = wallOf(model, id);
      if (roof) return { ...w, roofBase: { roofId: roof.id, offset } };
      const { roofBase: _b, ...rest } = w;
      return rest;
    });
    return { model: putElements(model, walls) };
  },
});
