// AI scénář: povrchové šrafy materiálů (docs/navrh-povrchove-srafy.md 8) – AI najde modelové šrafy, založí
// vlastní vzor prken dílcem v mm skutečnosti a dá ho materiálu fasády jako povrchovou šrafu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface HatchRow {
  id: string;
  name: string;
  units: 'paper' | 'model';
  module: { width: number; height: number } | null;
}
interface MatRow {
  id: string;
  name: string;
  hatchId: string;
  surfaceHatchId: string | null;
  surfaceHatchAngle: number;
}

describe('AI scénář: povrchové šrafy – modelový vzor prken a materiál fasády', () => {
  it('navrh-povrchove-srafy 8 (P1): načte obklad z knihovny, založí prkna 120 a dá je materiálu natočená', () => {
    const c = start();
    const hatches = c.ai.call<HatchRow[]>('hatch.list');
    const boards = must(hatches.find((h) => h.id === 'hatch.prkna-140'));
    expect(boards).toMatchObject({ units: 'model', module: { width: 140 } });

    const [cladId] = c.ai.call<string[]>('material.load', { keys: ['cladding-wood'] });
    const [hatchId] = c.ai.call<string[]>('hatch.create', {
      name: 'Prkna 120 svisle',
      units: 'model',
      module: { width: 120, height: 3000, joint: 0, bond: 'third' },
    });
    c.ai.call('material.update', { materialId: must(cladId), surfaceHatchId: hatchId, surfaceHatchAngle: 0 });

    const mats = c.ai.call<MatRow[]>('material.list');
    expect(must(mats.find((m) => m.id === cladId))).toMatchObject({
      name: 'Obklad dřevěný fasádní',
      hatchId: 'hatch.drevo',
      surfaceHatchId: 'hatch.prkna-120-svisle',
    });
    const after = c.ai.call<HatchRow[]>('hatch.list');
    expect(after.find((h) => h.id === 'hatch.prkna-120-svisle')).toMatchObject({
      units: 'model',
      module: { width: 120 },
    });
  });
});
