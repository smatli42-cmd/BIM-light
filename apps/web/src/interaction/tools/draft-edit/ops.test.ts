// Pokyn uživatele 2026-12-15 (docs/standard-rucni-kresleni.md, část Úpravy 2D kresby): číslo nesmí být
// povinné – každé pole úpravy jde zadat i kurzorem (živý náhled), nebo má výchozí hodnotu; lišta úprav
// kreslí ikony ze sdílené sady CAD (paths-cad.ts).
import { describe, expect, it } from 'vitest';
import { CAD_ICONS } from '../../../ui/icons/paths-cad.ts';
import { EDIT_OPS } from './ops.ts';
import { DRAFT_EDIT_TOOLS } from './toolset.ts';

const T = 'pokyn uživatele 2026-12-15 / standard-rucni-kresleni (úpravy 2D kresby)';

describe(T, () => {
  it(`${T}: pole úpravy má živou hodnotu z kurzoru, nebo zapamatovanou výchozí`, () => {
    const bad = Object.entries(EDIT_OPS)
      .filter(([, op]) => op?.fields && !op.live && !(op.remember && op.defaults))
      .map(([id]) => id);
    expect(bad).toEqual([]);
  });

  it(`${T}: ikony lišty úprav jsou ze sdílené sady CAD`, () => {
    const bad = DRAFT_EDIT_TOOLS.filter((d) => !(d.icon in CAD_ICONS)).map((d) => d.tool);
    expect(bad).toEqual([]);
  });
});
