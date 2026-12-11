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

  it('navrh-povrchove-srafy 5 a 10 (P2, P3): najde položky šraf ve stylech – Studie a Projekt kreslí, Elektro ne; vypne je', () => {
    const c = start();
    const { styles } = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const styleId = (name: string) => must(styles.find((s) => s.name === name)).id;
    const visible = (name: string, key: string) =>
      must(
        c.ai
          .call<{ items: { key: string; visible: boolean }[] }>('display.items', { styleId: styleId(name) })
          .items.find((i) => i.key === key),
      ).visible;
    for (const key of ['wall.surfacePattern', 'roof.surfacePattern', 'slab.surfacePattern']) {
      expect([visible('Studie', key), visible('Projekt', key), visible('Elektro', key)]).toEqual([
        true,
        true,
        false,
      ]);
    }
    c.ai.call('display.setItems', {
      styleId: styleId('Studie'),
      items: { 'wall.surfacePattern': { visible: false }, 'roof.surfacePattern': { visible: false } },
    });
    expect(visible('Studie', 'wall.surfacePattern')).toBe(false);
    expect(visible('Studie', 'roof.surfacePattern')).toBe(false);
  });

  it('navrh-povrchove-srafy 5 (P4): vypne povrchové šrafy ve 3D pohledu a vrátí je na styl', () => {
    const c = start();
    const [view] = c.ai.call<{ id: string; surfacePatternsSet: boolean | null }[]>('view3d.list');
    expect(must(view).surfacePatternsSet).toBeNull();
    c.ai.call('view3d.setSurfacePatterns', { viewId: must(view).id, visible: false });
    expect(c.ai.call<{ surfacePatternsSet: boolean | null }[]>('view3d.list')[0]?.surfacePatternsSet).toBe(
      false,
    );
    c.ai.call('view3d.setSurfacePatterns', { viewId: must(view).id, visible: null });
    expect(
      c.ai.call<{ surfacePatternsSet: boolean | null }[]>('view3d.list')[0]?.surfacePatternsSet,
    ).toBeNull();
  });
});
