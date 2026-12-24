// Revize 2026-12-24 (RD-53): vrstva šikmé stěny s dvojicemi skoro shodných rohů (nalezla zátěžová zkouška).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { shapeArea, sliceLayer } from './slice.ts';

const LAYER = [
  vec(13978.950607536632, 2.6311740579214415),
  vec(10972.77510135474, 3867.713967720353),
  vec(10972.77510135474, 3867.7139677203536),
  vec(10735.969436141842, 3683.531783665876),
  vec(10735.969436141842, 3683.5317836658774),
  vec(13742.144942323734, -181.55100999655497),
];
/** 300 mm tlustá, 4896 mm dlouhá. */
const AREA = 300 * Math.hypot(13978.9506 - 10972.7751, 3867.714 - 2.6312);

describe('revize 2026-12-24 RD-53: šikmá stěna neshodí 3D pohled', () => {
  it('RD-53: vrstva se spočítá s plnou plochou', () => {
    const [slab] = sliceLayer([LAYER], 0, 3000, []);
    expect(slab && shapeArea(slab.shape) / AREA).toBeCloseTo(1, 3);
  });

  it('RD-53: otvor ve vrstvě se vyřízne', () => {
    const [x, y] = [12357, 1843];
    const footprint = [
      vec(x - 100, y - 100),
      vec(x + 100, y - 100),
      vec(x + 100, y + 100),
      vec(x - 100, y + 100),
    ];
    const slabs = sliceLayer([LAYER], 0, 3000, [{ footprint, bottom: 1000, top: 2000 }]);
    expect(slabs.map((s) => Math.round(shapeArea(s.shape)))).toEqual(
      [Math.round(AREA / 100) * 100, Math.round(AREA / 100) * 100 - 40000, Math.round(AREA / 100) * 100].map(
        (v) => expect.closeTo(v, -3),
      ),
    );
  });
});
