// AI scénář: povrchové šrafy materiálů (docs/navrh-povrchove-srafy.md 8) – AI najde modelové šrafy, založí
// vlastní vzor prken dílcem v mm skutečnosti a dá ho materiálu fasády jako povrchovou šrafu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface HatchRow {
  id: string;
  name: string;
  units: 'paper' | 'model';
  module: { width: number; height: number } | null;
}
interface Face {
  key: string;
  source: 'layer' | 'paint';
  materialName: string | null;
  hatchId: string | null;
  angle: number;
  normal: { x: number; y: number; z: number };
  edges: { x: number; y: number }[];
}
interface PatternLines {
  count: number;
  lines: { a: { x: number; y: number }; b: { x: number; y: number } }[];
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

  it('navrh-povrchove-srafy 8 (P5): severní fasáda modřínem 140 svisle, terasa prkny kolmo k domu', () => {
    const c = start();
    // 1–2: modelové šrafy a nový materiál s povrchovou šrafou prken (dílec 140 – svislé spáry).
    expect(c.ai.call<HatchRow[]>('hatch.list').some((h) => h.id === 'hatch.prkna-140')).toBe(true);
    const [larch] = c.ai.call<string[]>('material.create', {
      name: 'Modřín fasádní',
      category: 'Dřevo',
      color: '#b07a45',
      hatchId: 'hatch.drevo',
      surfaceHatchId: 'hatch.prkna-140',
    });
    // 3: severní stěna (horní v místnosti) – plocha s normálou na sever, přetřít.
    const north = must(room(c)[1]);
    const faces = c.ai.call<Face[]>('surface.faces', { elementId: north });
    const outside = must(faces.find((f) => f.normal.y > 0.5));
    c.ai.call('surface.paint', { elementId: north, face: outside.key, materialId: larch });
    const painted = must(
      c.ai.call<Face[]>('surface.faces', { elementId: north }).find((f) => f.key === outside.key),
    );
    expect(painted).toMatchObject({
      source: 'paint',
      materialName: 'Modřín fasádní',
      hatchId: 'hatch.prkna-140',
    });
    // 5: svislé spáry po 140 mm přes délku líce.
    const wallLines = c.ai.call<PatternLines>('surface.patternLines', {
      elementId: north,
      face: outside.key,
    });
    const width = Math.max(...painted.edges.map((e) => e.x)) - Math.min(...painted.edges.map((e) => e.x));
    const columns = new Set(wallLines.lines.filter((l) => l.a.x === l.b.x).map((l) => l.a.x)).size;
    expect(Math.abs(columns - width / 140)).toBeLessThanOrEqual(1.5);

    // 4: terasa za severní stěnou, prkna z knihovny; natočit kolmo k domu.
    const [deck] = c.ai.call<string[]>('material.load', { keys: ['decking'] });
    const slabType = must(c.ai.call<{ id: string; name: string }[]>('slabType.list')[0]);
    const [slab] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: slabType.id,
      rect: { a: { x: 0, y: 4500 }, b: { x: 6000, y: 6500 } },
    });
    c.ai.call('surface.paint', { elementId: must(slab), face: 'top', materialId: deck });
    // Podíl délky čar podél hrany domu (osa u plochy) – podélné spáry prken převažují nad příčnými.
    const len = (l: PatternLines['lines'][number]) => Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
    const along = (r: PatternLines) =>
      r.lines.filter((l) => Math.abs(l.a.y - l.b.y) < 0.5).reduce((s, l) => s + len(l), 0) /
      r.lines.reduce((s, l) => s + len(l), 0);
    const before = c.ai.call<PatternLines>('surface.patternLines', { elementId: must(slab), face: 'top' });
    expect(along(before)).toBeGreaterThan(0.5);
    c.ai.call('surface.setPattern', { elementId: must(slab), face: 'top', angle: 90 });
    const after = c.ai.call<PatternLines>('surface.patternLines', { elementId: must(slab), face: 'top' });
    expect(along(after)).toBeLessThan(0.5);
    expect(c.ai.call<Face[]>('surface.faces', { elementId: must(slab) })[0]?.angle).toBe(90);

    // Automaticky: natočení pryč, přetření zůstane.
    c.ai.call('surface.reset', { elementId: must(slab), face: 'top', what: 'pattern' });
    expect(c.ai.call<Face[]>('surface.faces', { elementId: must(slab) })[0]).toMatchObject({
      angle: 0,
      source: 'paint',
    });
  });
});
