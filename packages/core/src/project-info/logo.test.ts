// Logo kanceláře (návrh výkresových listů 3.6, V3): stejná kontrola obrázku při zápisu i při načtení
// kancelářského standardu. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { LOGO_MAX_CHARS } from './fields.ts';
import { readInfoStandard } from './standard.ts';

const FORMAT = 'bim-light-project-info';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('logo kanceláře ve standardu', () => {
  it('navrh-vykresove-listy 3.6 / kontrola V3: standard nese logo, které je obrázek PNG / JPEG / SVG', () => {
    expect(readInfoStandard({ format: FORMAT, values: { officeLogo: PNG } }).values['officeLogo']).toBe(PNG);
  });

  it('navrh-vykresove-listy 3.6 / kontrola V3: standard s logem jako adresou nebo příliš velkým se odmítne', () => {
    const url = { format: FORMAT, values: { officeLogo: 'https://example.com/logo.png' } };
    expect(() => readInfoStandard(url)).toThrow(/Logo/);
    const big = { format: FORMAT, values: { officeLogo: PNG + 'A'.repeat(LOGO_MAX_CHARS) } };
    expect(() => readInfoStandard(big)).toThrow(/300 kB/);
  });
});
