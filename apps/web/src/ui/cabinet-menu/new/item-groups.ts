// Předměty v přehledu „Nový kus nábytku“: šablony ve skupinách jako v nástroji Předmět (item/NewItemInfo.tsx) a
// židle s křesly zvlášť (maketa: Sezení, pulty › Židle).
import { ITEM_TEMPLATES, partMountOf, templateOf, type Model } from '@bim-light/core';

export interface ItemKind {
  readonly id: string;
  readonly name: string;
}

export const SEATS: readonly string[] = ['chair', 'armchair', 'sofa', 'cornerSofa'];

const groupOf = (f: string | undefined) =>
  !f || f === 'furniture' ? 'Nábytek' : f === 'fixture' ? 'Zařizovací předměty' : 'Doplňky a spotřebiče';

export const seatKinds = (): readonly ItemKind[] =>
  ITEM_TEMPLATES.filter((t) => SEATS.includes(t)).map((id) => ({ id, name: templateOf(id).name }));

export function itemGroups(m: Model): readonly (readonly [string, readonly ItemKind[]])[] {
  const built = ITEM_TEMPLATES.filter((t) => !templateOf(t).front && !SEATS.includes(t));
  const names = ['Nábytek', 'Zařizovací předměty', 'Doplňky a spotřebiče'];
  const own = Object.values(m.itemTemplates).filter((t) => !partMountOf(t));
  return [
    ...names.map(
      (g) =>
        [
          g,
          built
            .filter((t) => groupOf(templateOf(t).function) === g)
            .map((id) => ({ id, name: templateOf(id).name })),
        ] as const,
    ),
    ['Vlastní', own.map((t) => ({ id: t.id, name: t.name }))] as const,
  ].filter(([, xs]) => xs.length > 0);
}
