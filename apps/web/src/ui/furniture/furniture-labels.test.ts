import { expect, it } from 'vitest';
import { addedLabelsText } from './FurnitureLabels.tsx';

it('připomínka uživatele 2026-12-14 (I1c): hláška počtu popisek česky skloňuje', () => {
  expect([1, 3, 5, 12].map(addedLabelsText)).toEqual([
    'Přidána 1 popiska',
    'Přidány 3 popisky',
    'Přidáno 5 popisek',
    'Přidáno 12 popisek',
  ]);
});
