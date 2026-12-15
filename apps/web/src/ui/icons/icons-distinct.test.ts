// Připomínka uživatele 2026-12-15: ikona Měřit byla jako Kóta, uživatel kótoval nástrojem Měřit. Ikony lišt
// kreslení a úprav (paleta, úpravy, úpravy 2D kresby) se nesmí plést – ani shodná kresba; Měřit a Kóta ani podobná.
import { describe, expect, it } from 'vitest';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import { EDITS, PALETTE } from '../layout/tool-defs.ts';
import { iconSimilarity } from './icon-raster.ts';
import { ICONS, type IconName } from './paths.ts';

const T = 'připomínka uživatele 2026-12-15 / ikony lišt';
const used = [
  ...new Set<IconName>([
    ...PALETTE.flat().map((d) => d.icon),
    ...EDITS.flat().map((d) => d.icon),
    ...DRAFT_EDIT_TOOLS.map((d) => d.icon),
  ]),
];

describe(T, () => {
  it(`${T}: žádné dvě ikony lišt nemají stejnou kresbu (stejné cesty)`, () => {
    const seen = new Map<string, IconName>();
    const dup: string[] = [];
    for (const n of used) {
      const k = JSON.stringify([...ICONS[n]].sort());
      const other = seen.get(k);
      if (other) dup.push(`${other} = ${n}`);
      seen.set(k, n);
    }
    expect(dup).toEqual([]);
  });
  it(`${T}: Měřit je pravítko, ne kóta`, () => {
    expect(iconSimilarity(ICONS['cad-measure'], ICONS.dimension)).toBeLessThan(0.4); // původní kótová ikona 0,55
  });
});
