import { describe, expect, it } from 'vitest';
import { parapetRoof } from '../../../../packages/core/src/parapet/recipe.ts';
import { fixture } from '../../../../packages/core/src/testing/fixture.ts';
import { copingSolids } from '@bim-light/core/solids-3d';

describe('STAV-plocha-strecha P2 4: oplechování ve 3D', () => {
  it('STAV-plocha-strecha P2 4: plech na koruně – těleso z jádra nad vrškem atiky, barva materiálu', () => {
    const f = fixture();
    const r = parapetRoof(f);
    const id = r.wallIds[0]!;
    expect(copingSolids(f.model, f.wall(id))).toEqual([]);
    f.run('wall.setCoping', { wallIds: [id], coping: {} });
    const [s] = copingSolids(f.model, f.wall(id));
    expect(s?.materialId).toBe(f.wall(id).coping?.materialId);
    // Tři hranoly × 12 trojúhelníků × 9 čísel.
    expect(s?.mesh).toHaveLength(3 * 12 * 9);
    const zs = (s?.mesh ?? []).filter((_, i) => i % 3 === 2);
    expect(Math.min(...zs)).toBeGreaterThan(4300 - 50);
    expect(Math.max(...zs)).toBeLessThan(4300 + 30);
  });
});
