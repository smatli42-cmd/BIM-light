// Funkce typu předmětu a elektro typ (navrh-jednotny-predmet J4): funkce řídí IFC třídu, výkaz a legendu
// elektro (tabulka v jádře). El. přístroj s elektro typem má ve stylu Elektro ČSN značku a je v legendě.
import {
  FUNCTION_RULES,
  ITEM_FUNCTIONS,
  offeredElectroTypes,
  typeFunction,
  type ItemType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Select } from '../cabinet-panel/fields.tsx';

export function ItemFunctionFields({ s, type }: { s: Session; type: ItemType }) {
  const fn = typeFunction(type);
  const set = (p: Record<string, unknown>) => s.run('itemType.update', { typeId: type.id, ...p });
  const electro = offeredElectroTypes(s.model).filter((t) => t.family !== 'ceiling');
  return (
    <>
      <Select
        label="Funkce"
        testid="item-type-function"
        value={fn}
        items={ITEM_FUNCTIONS.map((f) => [f, FUNCTION_RULES[f].label] as const)}
        on={(v) => set({ function: v })}
      />
      {FUNCTION_RULES[fn].electro && (
        <Select
          label="Elektro typ"
          testid="item-type-electro"
          value={type.electroTypeId ?? ''}
          items={[['', 'bez elektro typu – není v legendě'], ...electro.map((t) => [t.id, t.name] as const)]}
          on={(v) => set({ electroTypeId: v || null })}
        />
      )}
    </>
  );
}
