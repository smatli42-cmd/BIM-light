// AI scénář (STAV-plocha-strecha P4): „udělej terasu na terčích a zelenou střechu s kačírkovým pásem“ jen
// JSON voláními nástrojů – vzor skladby z knihovny, spád k vpusti, kontrola vyrovnávací vrstvy, pás kačírku.
// Stejné příkazy volá editor typů a info box (myš).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface LibraryItem {
  key: string;
  mark: string;
  inProject: boolean;
}
interface Report {
  level: { minThickness: number; maxThickness: number } | null;
  edgeStrip: { strip: number; inner: number } | null;
}

describe('AI scénář: terasa na terčích a zelená střecha (plocha-strecha P4)', () => {
  it('STAV-plocha-strecha P4 1, 2, 7: AI načte vzory, dá spád a kačírkový pás – stejně jako myš', () => {
    const c = start();
    const lib = c.ai.call<LibraryItem[]>('slabType.library');
    expect(lib.map((t) => t.mark)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5', 'S6']);
    const [terraceType] = c.ai.call<string[]>('slabType.load', { key: 'flat-terrace-pedestals' });
    const [greenType] = c.ai.call<string[]>('slabType.load', { key: 'flat-green-extensive' });
    expect(c.ai.call<LibraryItem[]>('slabType.library').filter((t) => t.inProject)).toHaveLength(2);
    const [roof] = c.ai.call<string[]>('storey.create', { name: 'Střecha', elevation: 3300, height: 1000 });
    const storeyId = must(roof);
    const [terrace] = c.ai.call<string[]>('slab.create', {
      storeyId,
      typeId: terraceType,
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 8000 } },
    });
    const [green] = c.ai.call<string[]>('slab.create', {
      storeyId,
      typeId: greenType,
      rect: { a: { x: 12000, y: 0 }, b: { x: 24000, y: 8000 } },
    });
    c.ai.call('drain.place', { slabId: terrace, points: [{ x: 6000, y: 4000 }] });
    c.ai.call('drain.place', { slabId: green, points: [{ x: 18000, y: 4000 }] });
    const t = c.ai.call<Report>('slab.drainage', { slabId: terrace });
    expect(t.level).toMatchObject({ minThickness: 30, maxThickness: 150 });
    c.ai.call('slab.setEdgeStrip', { slabId: green, width: 500 });
    const g = c.ai.call<Report>('slab.drainage', { slabId: green });
    expect(g.edgeStrip).toMatchObject({ inner: 77, strip: 19 });
    const issues = c.ai.call<{ kind: string }[]>('model.check');
    expect(issues.filter((i) => i.kind === 'levelShort')).toEqual([]);
  });
});
