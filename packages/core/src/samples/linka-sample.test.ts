// Scéna linka (docs/maketa-menu-nabytku.md, etapa 6): kusy a deska stojí bez kolizí, spoje a roh desky jsou ve výpisu.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { hoodBlockers } from '../furniture-assembly/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { worktopJunctionMarks } from '../worktop/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'maketa-menu-nabytku 6 / ukázka linka';

describe(P, () => {
  const m = buildSample(findSample('linka')!, sequentialIds());
  const tops = Object.values(m.worktops);

  it(`${P}: nic do sebe nenaráží a jsou to tři sestavy`, () => {
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
    expect(Object.values(m.furnitureAssemblies).map((a) => a.name)).toEqual([
      'Kuchyňská linka',
      'Kuchyňská linka',
      'Šatní stěna',
    ]);
  });

  it(`${P}: nad varnou deskou je místo digestoře volné`, () => {
    const hood = Object.values(m.items).find((x) => x.elevation > 1000)!;
    expect(hoodBlockers(m, Object.values(m.furnitureAssemblies)[0]!, hood)).toEqual([]);
  });

  it(`${P}: rovná linka má dva kusy desky a zaoblený roh, linka do L jeden roh ke spojení`, () => {
    const [straight, corner] = tops;
    expect(worktopGeometry(m, straight!)!.pieces).toHaveLength(2);
    expect(straight!.corners).toHaveLength(1);
    expect(worktopJunctionMarks(m, corner!).map((k) => k.shape)).toEqual(['L']);
  });
});
