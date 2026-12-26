// Scéna menu-cela (docs/maketa-menu-nabytku.md, etapa 5): kusy do sebe nenarážejí a scéna ukazuje, co popis slibuje.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { drawerFaceHeights, frontFieldAt, frontFields, isLookFront } from '../cabinet/front-fields.ts';
import { cabinetRails } from '../cabinet/rails.ts';
import { undersideOf } from '../board-job/underside.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'maketa-menu-nabytku 5 / ukázka menu-cela';

describe(P, () => {
  const m = buildSample(findSample('menu-cela')!, sequentialIds());
  const of = (mark: string) => Object.values(m.cabinets).find((c) => c.mark === mark && !c.shared)!;

  it(`${P}: nic do sebe nenaráží`, () => {
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
  });

  it(`${P}: zásuvky různých výšek, rámová čela, tyč z jeklu, komoda na nožkách`, () => {
    const a1 = of('A1');
    const faces = drawerFaceHeights(frontFieldAt(a1, [1, 1])!);
    expect([faces[3], faces[2]]).toEqual([140, 200]);
    const look = frontFields(a1).filter((f) => isLookFront(f.cell));
    expect(look.every((f) => m.frontStyles[f.cell.styleId ?? '']?.kind === 'frame')).toBe(true);
    expect(cabinetRails(a1)[0]!.box.dz).toBe(30);
    expect(undersideOf(of('A2'))?.kind).toBe('foot');
  });
});
