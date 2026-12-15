// Příkaz Protáhnout (ED1; AutoCAD STRETCH): body vybrané 2D kresby uvnitř okna se posunou o vektor, tvary
// celé uvnitř se posunou celé (Rozhodl Code 10 v STAV-editor-2d). Souřadnice vlastníka kresby.
import { stretchShape } from '../../drafting/ops/reshape.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { pruneDraftDims } from '../draft/prune.ts';
import { draftOf, putDraft } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const selectionStretch = defineCommand<{ draftIds: Id[]; box: { a: Vec2; b: Vec2 }; vector: Vec2 }>({
  name: 'selection.stretch',
  label: 'Protáhnout',
  description:
    'Protáhne vybranou 2D kresbu (AutoCAD STRETCH): body uvnitř okna box {a, b} (protilehlé rohy, mm ' +
    'vlastníka) se posunou o vector {x, y}; čára / křivka se natáhne, oblouk drží vyboulení, kružnice ' +
    'a text se posunou, když je uvnitř jejich střed. Položky bez bodu v okně stojí.',
  group: 'Úpravy',
  params: S.object(
    {
      draftIds: { type: 'array', items: S.id, minItems: 1 },
      box: S.object({ a: S.point, b: S.point }, ['a', 'b']),
      vector: S.point,
    },
    ['draftIds', 'box', 'vector'],
  ),
  run(model, p) {
    let m = model;
    let moved = 0;
    let locked = 0;
    for (const id of p.draftIds) {
      const d = draftOf(m, id);
      const shape = stretchShape(d.shape, p.box, p.vector);
      if (!shape) continue;
      // Zamčená kresba se přeskočí (jako zamčená hladina v AutoCADu); chyba jen když nic jiného nezbylo.
      if (d.locked) {
        locked++;
        continue;
      }
      m = putDraft(m, { ...d, shape });
      moved++;
    }
    if (!moved && locked) fail('lock-violation', '2D kresba v okně je zamčená');
    if (!moved) fail('invalid', 'V okně není žádný bod vybrané kresby');
    return { model: pruneDraftDims(m) };
  },
});
