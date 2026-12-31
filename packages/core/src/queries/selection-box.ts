// Dotaz pro AI: výběr rámečkem v půdorysu (pravidla-interakce: Výběr) – stejný výsledek jako tažení rámečku
// myší a jako Ctrl+A (bez obdélníku). Vrací id po klíčích výběru, které rovnou berou příkazy selection.move,
// selection.copy a selection.delete.
import { viewOf } from '../commands/lookup.ts';
import { S, type JsonSchema } from '../commands/schema.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { ALL_CATEGORIES, boxSelect, rectOf, selectAll, type SelectionFilter } from '../selection/box.ts';
import { defineQuery } from './types.ts';

interface Params {
  viewId: Id;
  a?: Vec2;
  b?: Vec2;
  crossing?: boolean;
  filter?: Partial<SelectionFilter>;
}

const FLAG: JsonSchema = { type: 'boolean' };

export const selectionBox = defineQuery<Params, unknown>({
  name: 'selection.box',
  label: 'Výběr rámečkem',
  description:
    'Co vybere rámeček v půdorysu (viewId): protilehlé rohy a, b v mm; crossing false (výchozí, tažení zleva ' +
    'doprava) = jen prvky celé uvnitř, true (zprava doleva) = i protnuté. Bez a, b vrátí vše, co jde v pohledu ' +
    'vybrat (Ctrl+A), ale jen z podlaží pohledu, a u domu s více podlažími bez značek řezů. Vybírá jen to, co jde vybrat myší: prvky podlaží pohledu, neskryté, s viditelnou ' +
    'a nezamčenou vrstvou. filter vypíná kategorie (walls = stěny a otvory, slabs = desky a otvory v nich, ' +
    'rooms, dimensions = kóty a výškové kóty, beams). Vrací selection = id po klíčích výběru (wallIds, ' +
    'openingIds, slabIds, roofIds, beamIds, stairIds, railingIds, slabOpeningIds, roomIds, electroIds, ' +
    'dimensionIds, planLevelDimIds, sectionIds, draftIds; jen neprázdné) – stejné klíče berou selection.move, ' +
    'selection.copy a selection.delete – a count.',
  group: 'Výběr',
  params: S.object(
    {
      viewId: S.id,
      a: S.point,
      b: S.point,
      crossing: FLAG,
      filter: S.object({ walls: FLAG, dimensions: FLAG, slabs: FLAG, rooms: FLAG, beams: FLAG }, []),
    },
    ['viewId'],
  ),
  run(m, p) {
    const view = viewOf(m, p.viewId);
    const filter = { ...ALL_CATEGORIES, ...p.filter };
    const got =
      p.a && p.b ? boxSelect(m, view, rectOf(p.a, p.b), !!p.crossing, filter) : selectAll(m, view, filter);
    const selection = Object.fromEntries(Object.entries(got).filter(([, ids]) => ids.length));
    return { viewId: p.viewId, selection, count: Object.values(got).flat().length };
  },
});
