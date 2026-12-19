// Dotaz pro AI (navrh-jednotny-predmet 3.3, J4): tabulka funkcí předmětu – IFC třída, výkaz a elektro značka.
// Funkci typu mění itemType.update {function}; tabulka je jediné mapování předmětu na IFC.
import { S } from '../commands/schema.ts';
import { FUNCTION_RULES, ITEM_FUNCTIONS, type FunctionRule, type ItemFunction } from '../item/functions.ts';
import { defineQuery } from './types.ts';

export const itemFunctionsQuery = defineQuery<
  Record<string, never>,
  (FunctionRule & { function: ItemFunction; types: number })[]
>({
  name: 'item.functions',
  label: 'Funkce předmětů',
  description:
    'Funkce předmětu (nábytek, spotřebič, el. přístroj, zařizovací předmět, kování, doplněk): výchozí IFC ' +
    'třída (null = neexportuje se), výkaz (furniture / appliances / fittings / sanitary / none), elektro ' +
    '(true = typ s electroTypeId je ve stylu Elektro značka a v legendě elektro) a počet typů projektu.',
  group: 'Nábytek',
  params: S.object({}, []),
  run: (m) =>
    ITEM_FUNCTIONS.map((f) => ({
      function: f,
      ...FUNCTION_RULES[f],
      types: Object.values(m.itemTypes).filter((t) => (t.function ?? 'furniture') === f).length,
    })),
});
