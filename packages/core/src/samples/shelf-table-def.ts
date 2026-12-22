// Stolek schválené makety editoru šablon (docs/maketa-editor-sablon.md; příklad 4.3 návrhu P2b s kontrolou 100 mm
// pod deskou): šablona pro ukázku ?ukazka=editor-sablon, testy editoru a scénář AI. Data jsou vymyšlená.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';

export const SHELF_TABLE: CustomTemplateDef = {
  ...COFFEE_TABLE,
  params: COFFEE_TABLE.params.map((p) => (p.key === 'noha' ? { ...p, label: 'Průřez nohy' } : p)),
  checks: [
    {
      formula: 'z_police + deska/2 + 100 <= výška - deska',
      message: 'Police musí být aspoň 100 mm pod deskou.',
    },
  ],
  parts: COFFEE_TABLE.parts.map((p) => (p.id === 'p' ? { ...p, dz: 'deska / 2' } : p)),
};
