// Řezy, pohledy a kóty v nich – chyby z revize 2026-12-24 (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { drawPlanLevels } from '../level-dim/plan.ts';
import { drawSection } from './draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { levelDimX } from '../level-dim/opening.ts';
import { sectionGrips } from './grips.ts';
import { sectionPickAt, sectionPickBox } from './pick.ts';
import { sectionRefCoord } from '../section-dim/points.ts';
import { sillAboveStorey } from '../opening/geometry.ts';
import { sourceDrawing } from '../sheet/source.ts';
import { terrainMarkInSection } from '../level-dim/terrain-section.ts';
import { vec } from '../geometry/index.ts';

/** Čáry prvku na výkrese řezu: [u0, z0, u1, z1]. */
const lines = (f: Fixture, sectionId: string, id: string) =>
  drawSection(f.model, sectionId).primitives.flatMap((p) => {
    if (p.kind !== 'line' || p.source.elementId !== id) return [];
    return p.points.slice(1).map((b, i) => [p.points[i]!.x, p.points[i]!.y, b.x, b.y].map(Math.round));
  });

const make = (f: Fixture, name: string, params: unknown) => f.run(name, params)[0] as string;

const wallWithWindow = (f: Fixture, y = 0) => {
  const wall = f.line(vec(0, y), vec(8000, y));
  // Okno 900 × 1200, parapet 900, u = 5500–6400.
  const win = make(f, 'window.place', { wallId: wall, template: 'okno-1k', offset: 5500 });
  return { wall, win };
};

describe('základ 6, 20 / řezy a kóty (revize 2026-12-24)', () => {
  it('RV-20: duplikát automatického pohledu: čára zůstane jako u zdroje', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(6000, 0));
    const by = (mark: string) => Object.values(f.model.sections).find((s) => s.mark === mark)!;
    const south = by('1');
    f.run('section.delete', { sectionId: by('3').id });
    const copyId = make(f, 'section.duplicate', { sectionId: south.id });
    const copy = f.model.sections[copyId]!;
    expect(copy.points).toEqual(south.points);
  });

  it('RV-20: duplikát automatického pohledu: není sám automatický', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(6000, 0));
    const id = Object.values(f.model.sections).find((s) => s.mark === '1')!.id;
    const copyId = make(f, 'section.duplicate', { sectionId: id });
    expect(f.model.sections[copyId]!.auto).toBeUndefined();
  });

  it('RV-21: kóta v pohledu: rozdělení stěny její hodnotu nezmění', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 0));
    const sectionId = make(f, 'section.create', { start: vec(-1000, -4000), end: vec(9000, -4000) });
    const side = (s: string) => ({ kind: 'side', elementId: wall, side: s });
    const id = make(f, 'sectionDim.create', { sectionId, a: side('left'), b: side('right'), offset: -500 });
    const size = () => {
      const d = f.model.sectionDims[id]!;
      const at = (r: typeof d.a) => sectionRefCoord(f.model, f.model.sections[sectionId]!, r) ?? NaN;
      return at(d.b) - at(d.a);
    };
    expect(size()).toBe(6000);
    f.run('wall.split', { wallId: wall, point: vec(2000, 0) });
    expect(size()).toBe(6000);
  });

  it('RV-22: výšková kóta v řezu: změna odkazu z parapetu na vršek stěny praporek neposune', () => {
    const f = fixture();
    const { wall, win } = wallWithWindow(f);
    const sectionId = make(f, 'section.create', { start: vec(-1000, -1000), end: vec(9000, -1000) });
    const id = make(f, 'levelDim.create', {
      sectionId,
      ref: { kind: 'opening', openingId: win, edge: 'sill' },
      at: 7500,
    });
    const x = () => levelDimX(f.model, f.model.sections[sectionId]!, f.model.levelDims[id]!);
    expect(x()).toBeCloseTo(7500);
    f.run('levelDim.update', { levelDimId: id, ref: { kind: 'edge', elementId: wall, edge: 'top' } });
    expect(x()).toBeCloseTo(7500);
  });

  const setup = () => {
    const f = fixture();
    const { win } = wallWithWindow(f);
    f.run('planLevelDim.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      marker: 'circle',
      rt: 0,
      ut: -150,
    });
    const sectionId = make(f, 'section.create', { start: vec(-1000, -1000), end: vec(9000, -1000) });
    f.run('section.update', { sectionId, styleId: f.style('Nábytek') });
    const layer = (id: string) => f.model.levelDims[id]?.annotationLayerId;
    const ref = { kind: 'opening', openingId: win, edge: 'sill' };
    return { f, sectionId, layer, own: layer(make(f, 'levelDim.create', { sectionId, ref, at: 7500 })) };
  };

  it('RV-23: okótovat otvory: kóty jdou do stejné skupiny anotací jako jednotlivá výšková kóta', () => {
    const { f, sectionId, layer, own } = setup();
    expect(layer(make(f, 'levelDim.openings', { sectionId }))).toBe(own);
  });

  it('RV-23: okótovat terén: kóty jdou do stejné skupiny anotací jako jednotlivá výšková kóta', () => {
    const { f, sectionId, layer, own } = setup();
    expect(layer(make(f, 'levelDim.terrain', { sectionId }))).toBe(own);
  });

  it('RV-24: kóta terénu u rohu: posun příkazem změní kresbu', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(6000, 0));
    const id = make(f, 'planLevelDim.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      marker: 'circle',
      rt: 0,
      ut: -150,
    });
    const draw = () => drawPlanLevels(f.model, f.model.views[f.viewId]!);
    const before = draw();
    expect(before.length).toBeGreaterThan(0);
    f.run('planLevelDim.move', { levelDimId: id, delta: vec(3000, 500) });
    expect(draw()).not.toEqual(before);
  });

  it('RV-25: okótovat otvory: okno odkryté skrytím přední stěny jde okótovat', () => {
    const f = fixture();
    const { win } = wallWithWindow(f);
    const front = f.line(vec(0, -2000), vec(8000, -2000));
    const sectionId = make(f, 'section.create', { start: vec(-1000, -4000), end: vec(9000, -4000) });
    f.run('view.hideElements', { viewId: sectionId, elementIds: [front] });
    expect(lines(f, sectionId, win).length).toBeGreaterThan(0);
    expect(f.editor.execute('levelDim.openings', { sectionId }).ok).toBe(true);
  });

  it('RV-26: úchop parapetu v řezu: číslo je parapet od podlaží jako v info boxu (okna 52)', () => {
    const f = fixture();
    const { wall, win } = wallWithWindow(f);
    f.run('wall.setHeight', {
      wallIds: [wall],
      height: { baseOffset: 300, top: { kind: 'height', value: 3000 } },
    });
    const s = make(f, 'section.create', { start: vec(-1000, -4000), end: vec(9000, -4000) });
    const grip = sectionGrips(f.model, f.model.sections[s]!, [win]).find((g) => g.label === 'Parapet');
    expect(grip?.value).toBe(sillAboveStorey(f.model, f.model.openings[win]!, f.wall(wall)));
  });

  it('RV-27: pohled: zalomená čára se odmítne při úpravě stejně jako při založení', () => {
    const f = fixture();
    const points = [vec(0, -3000), vec(2000, -3000), vec(2000, -5000), vec(4000, -5000)];
    expect(f.editor.execute('section.create', { kind: 'elevation', points }).ok).toBe(false);
    const [sectionId] = f.run('section.create', {
      kind: 'elevation',
      start: vec(0, -3000),
      end: vec(4000, -3000),
    });
    expect(f.editor.execute('section.update', { sectionId, points }).ok).toBe(false);
  });

  it('RV-28: rámeček v řezu zprava: prázdné místo nad šikminou střechu nevybere', () => {
    const f = fixture();
    f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 2500 },
      rect: { a: vec(0, 0), b: vec(10000, 8000) },
    });
    const id = make(f, 'section.create', {
      kind: 'elevation',
      start: vec(-2000, 10000),
      end: vec(-2000, -2000),
    });
    const s = f.model.sections[id]!;
    // Hřeben u = 6000, z = 6940; okap u = 1500, z = 2440. Rámeček 600 × 400 mm leží 2,5 m nad šikminou.
    expect(sectionPickAt(f.model, s, vec(2300, 6200), 50)).toEqual([]);
    expect(sectionPickBox(f.model, s, vec(2600, 6400), vec(2000, 6000), true)).toEqual([]);
  });

  it('RV-29: kóta v šikmém řezu: tloušťka stěny 300 pod 45° je 424 bez ohledu na polohu řezu', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 6000));
    const size = (y: number) => {
      const id = make(f, 'section.create', { start: vec(-1000.2, y), end: vec(8000, y) });
      const s = f.model.sections[id]!;
      const at = (side: 'left' | 'right') =>
        sectionRefCoord(f.model, s, { kind: 'side', elementId: wall, side }) ?? NaN;
      return Math.round(at('right') - at('left'));
    };
    expect([size(2000), size(1000.3)]).toEqual([424, 424]);
  });

  it.each([
    ['2026-99-99', '12:00'],
    ['2026-02-31', '12:00'],
    ['2026-06-21', '99:99'],
  ])('RV-30: slunce ve 3D: neexistující datum nebo čas %s %s se odmítne', (date, time) => {
    const f = fixture();
    const viewId = make(f, 'view3d.create', { name: '3D' });
    expect(f.editor.execute('view3d.setSun', { viewId, sun: { mode: 'time', date, time } }).ok).toBe(false);
  });

  it('RV-31: kóta terénu v zalomeném řezu: roh přesně na zalomení je vidět, když je za rovinou druhého úseku', () => {
    const f = fixture();
    f.line(vec(4000, 0), vec(8000, 0));
    const id = make(f, 'planLevelDim.create', {
      storeyId: f.storeyId,
      point: vec(4000, 0),
      marker: 'circle',
      rt: 0,
      ut: -150,
    });
    const points = [vec(0, 2000), vec(4000, 2000), vec(4000, -2000), vec(8000, -2000)];
    const sectionId = make(f, 'section.create', { points });
    const s = f.model.sections[sectionId]!;
    expect(terrainMarkInSection(f.model, s, id)?.d).toBeCloseTo(2000);
  });

  it('RV-32: výšková kóta v řezu: bod 2D kresby jiného řezu se odmítne', () => {
    const f = fixture();
    const a = make(f, 'section.create', { start: vec(0, 0), end: vec(6000, 0) });
    const b = make(f, 'section.create', { start: vec(0, 3000), end: vec(6000, 3000) });
    const draftId = make(f, 'draft.create', {
      sectionId: b,
      shape: { kind: 'line', a: vec(1000, 500), b: vec(2000, 500) },
    });
    const ref = { kind: 'draft', draftId, vertex: 0 };
    expect(f.editor.execute('levelDim.create', { sectionId: b, ref, at: 1000 }).ok).toBe(true);
    expect(f.editor.execute('levelDim.create', { sectionId: a, ref, at: 1000 }).ok).toBe(false);
  });

  /** Prvky s barevnou plochou ve 3D pohledu na výkrese (Materiály, perspektiva 1,5 : 1). */
  function filled(f: ReturnType<typeof fixture>, position: object, target: object) {
    const [viewId = ''] = f.run('view3d.create', { name: 'P' });
    f.run('view3d.setRenderMode', { viewId, mode: 'materials' });
    f.run('view3d.setCamera', { viewId, projection: 'perspective', position, target });
    const all = sourceDrawing(f.model, { kind: 'view3d', id: viewId })?.primitives ?? [];
    return new Set(all.filter((p) => p.kind === 'fill').map((p) => p.source.elementId));
  }

  it.each([6000, 4000, 600])(
    'RV-33: 3D pohled na výkrese: stěna přes spodní okraj obrazu má barvu (kamera %s mm)',
    (d) => {
      const f = fixture();
      const wall = f.line(vec(0, 0), vec(8000, 0));
      expect(filled(f, { x: 4000, y: -d, z: 1500 }, { x: 4000, y: 0, z: 1500 })).toContain(wall);
    },
  );

  it('RV-33: 3D pohled na výkrese: podlaha v pohledu do místnosti má barvu', () => {
    const f = fixture();
    const points = [vec(0, 0), vec(8000, 0), vec(8000, 6000), vec(0, 6000)];
    f.run('wall.chain', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), points, closed: true });
    const [slab] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.slabTypes)[0],
      outline: points,
    });
    expect(filled(f, { x: 1000, y: 3000, z: 1600 }, { x: 7000, y: 3000, z: 1600 })).toContain(slab);
  });
});
