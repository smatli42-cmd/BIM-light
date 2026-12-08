// Ráčna nastavení zobrazení (návrh nastavení zobrazení 2026-12-08, etapa NZ1): generátory kresby nesmí samy
// volit pero, typ čáry ani větvit podle podrobnosti – to vše patří do katalogu položek kresby
// (`<druh>/draw-items.ts`) a generátor se ptá `g.item('druh.položka')`. Dnešní místa jsou sečtená
// v `tools/display-ratchet.json` (soubor → počet); počet smí jen klesat a nový soubor na seznam nesmí.
// Pravidla používá ESLint (eslint.config.js: chyba mimo seznam) i test tools/display-ratchet.test.mjs.
import { readFileSync } from 'node:fs';

/** Generátor = soubor jádra, který skládá primitiva kresby (importuje drawing/primitives.ts). */
const GENERATOR = 'Program:has(ImportDeclaration[source.value=/drawing.primitives[.]ts$/])';
const DETAIL = '/^(coarse|medium|fine)$/';
const HOW =
  ' Patří do katalogu položek kresby (<druh>/draw-items.ts) a generátor se ptá g.item(…) – návod ' +
  'v docs/STAV-zobrazeni.md.';

export const RATCHET_RULES = [
  {
    selector: `${GENERATOR} BinaryExpression[operator=/^[!=]==?$/] > Literal[value=${DETAIL}]`,
    message: 'Generátor nevětví podle podrobnosti (základ 5, návrh nastavení zobrazení 2.4).' + HOW,
  },
  {
    selector: `${GENERATOR} SwitchCase > Literal[value=${DETAIL}]`,
    message: 'Generátor nevětví podle podrobnosti (základ 5, návrh nastavení zobrazení 2.4).' + HOW,
  },
  {
    selector: `${GENERATOR} Property[key.name='lineType'] > Literal`,
    message: 'Generátor nevolí typ čáry sám (základ 11, návrh nastavení zobrazení 2.1).' + HOW,
  },
  {
    selector: `${GENERATOR} Property[key.name='pen'] > Literal`,
    message: 'Generátor nevolí pero sám (základy 11 a 32, návrh nastavení zobrazení 2.1).' + HOW,
  },
];

/** Kde ráčna platí: zdrojové soubory jádra mimo testy, katalogy položek a data stylů. */
export const RATCHET_FILES = ['packages/core/src/**/*.ts'];
export const RATCHET_IGNORES = [
  '**/*.test.ts',
  '**/draw-items.ts',
  'packages/core/src/style/**',
  'packages/core/src/samples/**',
  'packages/core/src/testing/**',
];

/** Seznam dnešních míst: soubor (cesta od kořene repa) → počet. */
export function readRatchet() {
  return JSON.parse(readFileSync(new URL('./display-ratchet.json', import.meta.url), 'utf8'));
}
