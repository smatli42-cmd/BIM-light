// Převod mezi obrázkem pohledu a rovinou typu (mm ze strany otvírání, x zleva, z od spodku otvoru). Pohled zvenku je
// zrcadlový: převod ho vrátí, takže dělení, cesty i velikosti jsou z obou stran stejné.
import type { Vec2, WindowType } from '@bim-light/core';
import type { P2 } from '../../../field-picture/solids.ts';
import { elevationFrame, type ViewSize } from '../../../window-picture/elev.ts';
import { seenOutside } from '../../../window-picture/parts.ts';

export interface StageMap {
  readonly to: (x: number, z: number) => P2;
  readonly from: (p: P2) => Vec2;
  /** px obrázku na mm. */
  readonly s: number;
  readonly outside: boolean;
}

export function stageMap(t: WindowType, size: ViewSize, outside: boolean): StageMap {
  const f = elevationFrame(outside ? seenOutside(t) : t, size);
  const [ox, oy] = f.m(0, 0);
  const side = (x: number) => (outside ? t.width - x : x);
  return {
    to: (x, z) => f.m(side(x), z),
    from: ([px, py]) => ({ x: side((px - ox) / f.s), y: (oy - py) / f.s }),
    s: f.s,
    outside,
  };
}
