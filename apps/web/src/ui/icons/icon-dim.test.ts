// Připomínka uživatele 2026-12-16: ikona 2D kóty byla „divná a neintuitivní“ (šikmé čáry). Nová podle pokynu
// uživatele: vodorovná kóta (krátké svislé vynášecí čáry, kótovací čára se značkami) a nad ní nápis „2D“;
// liší se od Měřit (pravítko) i od kóty v půdorysu.
import { describe, expect, it } from 'vitest';
import { iconSimilarity } from './icon-raster.ts';
import { ICONS } from './paths.ts';

const T = 'připomínka uživatele 2026-12-16 / ikona 2D kóty';
const icon = ICONS['cad-dim-aligned'];

describe(T, () => {
  it(`${T}: svislé vynášecí čáry a vodorovná kótovací čára (DIMLINEAR)`, () => {
    expect(icon.filter((d) => /^M[\d.]+ [\d.]+V[\d.]+$/.test(d))).toHaveLength(2);
    expect(icon.some((d) => /^M[\d.]+ [\d.]+h1[2-9]$/.test(d))).toBe(true);
  });
  it(`${T}: nad kótou nápis „2D“ (dvojka a D v horní polovině)`, () => {
    const top = icon.filter((d) => !/V|h1/.test(d) && !/^M(2|20) 17/.test(d));
    expect(top).toHaveLength(2);
    expect(top.join(' ')).toMatch(/^M5 4\.5a.*h5 M13 2v8h/);
  });
  it(`${T}: neplete se s Měřit ani s kótou půdorysu`, () => {
    expect(iconSimilarity(icon, ICONS['cad-measure'])).toBeLessThan(0.4);
    expect(iconSimilarity(icon, ICONS.dimension)).toBeLessThan(0.75);
  });
});
