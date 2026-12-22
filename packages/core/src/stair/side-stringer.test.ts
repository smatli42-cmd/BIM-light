// Boční schodnice přímého ramene podle kostry (fronta K1a-2): horní hrana jde nad skutečnými předními hranami
// stupňů – i když má stupeň vlastní výšku nebo připíchnutou hranu (stair.setStep), ne po průměru ramene.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { stairTreadPosts } from '../railing/stair-posts.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { edgeStation, treadTop } from './run-steps.ts';
import { stairSolids } from './solids.ts';
import { testEditor } from './test-editor.ts';

function stair(set: (e: ReturnType<typeof testEditor>, id: string) => void) {
  const e = testEditor();
  e.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = e.call<string[]>('stair.createPreset', {
    storeyId: e.storeyId,
    shape: 'straight',
    origin: vec(0, 0),
  });
  set(e, id);
  e.call('stair.setStep', { stairId: id, step: 5, level: 900 });
  e.call('stair.setStep', { stairId: id, step: 9, riserLine: [vec(2380, -500), vec(2380, 500)] });
  const g = stairGeometry(e.model(), allStairs(e.model())[0]!);
  if (typeof g === 'string') throw new Error(g);
  return g;
}

describe('fronta K1a-2: boční schodnice přímého ramene podle kostry', () => {
  const cases: Record<string, Parameters<typeof stair>[0]> = {
    'typ s bočními schodnicemi': (e, id) => {
      const [typeId] = e.call<string[]>('stairType.create', { from: 'bocni-schodnice' });
      e.call('stair.update', { stairId: id, typeId });
    },
    'skladba bočnice': (e, id) => e.call('stair.setAssembly', { stairId: id, from: 'bocnice' }),
  };
  for (const [name, set] of Object.entries(cases))
    it(`fronta K1a-2: ${name} – horní hrana je všude stejně vysoko nad přední hranou stupně`, () => {
      const g = stair(set);
      const run = g.layout.runs[0]!;
      const pts = stairSolids(g)
        .filter((s) => s.key.startsWith('run:1:stringer:1:'))
        .flatMap((s) => s.faces.flat());
      const above = Array.from({ length: run.treads }, (_, j) => {
        const u = edgeStation(run, j);
        const at = pts.filter((p) => Math.abs(p.x - run.start.x - u) < 0.01).map((p) => p.z);
        return Math.max(...at) - treadTop(g, run, j + 1);
      });
      expect(above[0]).toBeGreaterThan(0);
      for (const a of above) expect(a).toBeCloseTo(above[0]!, 3);
    });

  it('fronta K1a-2: kotvení sloupku zábradlí z boku měří od téže hrany schodnice', () => {
    const g = stair(cases['typ s bočními schodnicemi']!);
    const run = g.layout.runs[0]!;
    const posts = stairTreadPosts(g, run.width, 'left', 50, 'front', 100);
    posts.forEach((p, i) => {
      const rise = treadTop(g, run, i + 2) - p.z;
      expect(p.side! - p.z).toBeCloseTo(60 + 0.2 * rise, 3);
    });
  });
});
