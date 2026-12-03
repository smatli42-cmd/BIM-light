// Dotaz pro AI: Najít a vybrat (koncepce rozhraní, část 2 B) – prvky podle kritérií, stejně jako panel
// s lupou v rozhraní.
import { S, type JsonSchema } from '../commands/schema.ts';
import { ELEMENT_KINDS } from '../rules/cross-rules.ts';
import { findElements, type FindCriteria } from '../selection/find.ts';
import { defineQuery } from './types.ts';

const RANGE: JsonSchema = S.object({ min: S.number('mm (od)'), max: S.number('mm (do)') }, []);

export const elementFind = defineQuery<FindCriteria, unknown>({
  name: 'element.find',
  label: 'Najít prvky',
  description:
    'Najde prvky podle kritérií (všechna zadaná musí platit): druh (categories – všechny druhy prvků: wall, ' +
    'opening, dimension, slab, roof, beam, stair, railing, room, electro, draft, section…; prázdné = všechny), ' +
    'podlaží, část GlobalId a část názvu typu platí pro každý druh; typ stěny, materiál ve skladbě, oblouková ' +
    'stěna, tloušťka, výška prvku a šířka otvoru (rozsahy v mm) jen pro stěny a otvory (ostatní druhy ' +
    'vyloučí). Vrátí id stěn (walls), otvorů (openings), kót (dimensions) a ostatních druhů (others.<druh>).',
  group: 'Výběr',
  params: S.object(
    {
      categories: {
        type: 'array',
        items: S.enumOf(ELEMENT_KINDS, 'druh prvku'),
      } as JsonSchema,
      storeyIds: { type: 'array', items: S.id } as JsonSchema,
      wallTypeId: S.id,
      materialId: S.id,
      idContains: { type: 'string' },
      nameContains: { type: 'string' },
      curved: { type: 'boolean' },
      thickness: RANGE,
      height: RANGE,
      openingWidth: RANGE,
    },
    [],
  ),
  run: (m, p) => findElements(m, p),
});
