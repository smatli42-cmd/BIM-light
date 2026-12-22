// Dočasné kóty střešního okna, vikýře a volného zábradlí (akceptační list docs/STAV-interier.md, Dočasné kóty dalších
// prvků 4–6; základy 16, 25).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { elementOutlineTempDimensions } from '../dimension/outline-temp.ts';
import type { PieceSide } from '../temp-dims/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { elementGaps, elementMoveEffects } from './index.ts';

const T = 'STAV-interier / dočasné kóty dalších prvků';

function roof(shape: 'gable' | 'hip' = 'gable') {
  const f = fixture();
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(10000, 8000),
  });
  const typeId = Object.values(f.model.roofTypes).find((t) => t.name.startsWith('Šikmá'))?.id;
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
    shape,
    slope: 45,
    refOffset: 800,
  }) as [string];
  const window = (x: number, sill = 1100) =>
    f.run('roofWindow.place', { point: vec(x, 2000), template: 'stresni-kyvne-78x118', sill })[0]!;
  const dormer = (x: number) => f.run('dormer.create', { roofId, point: vec(x, 1500) })[0]!;
  const gap = (id: string, side: PieceSide) => elementGaps(f.model, id).find((g) => g.side === side);
  const set = (elementId: string, side: PieceSide, value: number) =>
    f.editor.execute('element.setDistance', { elementId, side, value });
  const place = (id: string) => f.model.slabOpenings[id]!.roofPlace!;
  return { f, roofId, window, dormer, gap, set, place };
}

describe(`${T} 4: střešní okno v rovině střechy`, () => {
  it('do stran ke štítu a k sousednímu oknu, po sklonu k okapu a hřebeni ve skutečné délce', () => {
    const { roofId, window, gap, place } = roof();
    const [a, b] = [window(3000), window(6000)];
    const { t, width, height } = place(a);
    expect(gap(a, 'left')).toMatchObject({ other: { kind: 'roof', id: roofId } });
    // Štít přesahuje 500 mm před stěnu.
    expect(gap(a, 'left')!.value).toBeCloseTo(3000 + 500 - width / 2, 3);
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'slabOpening', id: b } });
    expect(gap(a, 'right')!.value).toBeCloseTo(3000 - width, 3);
    expect(gap(a, 'front')!.value).toBeCloseTo(t + 500 * Math.SQRT2, 3);
    expect(gap(a, 'front')!.value + height + gap(a, 'back')!.value).toBeCloseTo(4500 * Math.SQRT2, 3);
    // V půdorysu vede kóta kolmo na okap a začíná na kreslené hraně okna.
    const g = gap(a, 'front')!;
    expect(g.from.x).toBeCloseTo(g.to.x, 3);
    expect(g.to.y).toBeCloseTo(-500, 3);
  });

  it('přepis posune okno v rovině: do stran jen s, po sklonu t i výšku spodní hrany; sousední stojí', () => {
    const { f, window, gap, set, place } = roof();
    const [a, b] = [window(3000), window(6000)];
    const [p, other] = [place(a), place(b)];
    expect(set(a, 'right', 1000).ok).toBe(true);
    expect(gap(a, 'right')!.value).toBeCloseTo(1000, 3);
    expect(place(a).t).toBeCloseTo(p.t, 3);
    expect(place(a).sill).toBeCloseTo(p.sill, 3);
    expect(place(b)).toEqual(other);
    const s = place(a).s;
    expect(set(a, 'front', 1500).ok).toBe(true);
    expect(gap(a, 'front')!.value).toBeCloseTo(1500, 3);
    expect(place(a).s).toBeCloseTo(s, 3);
    expect(place(a).sill - p.sill).toBeCloseTo((place(a).t - p.t) * Math.SQRT1_2, 3);
    // Polohu po přepisu drží i další přepočet střechy.
    f.run('roof.update', { roofIds: [f.model.slabOpenings[a]!.hostIds[0]], refOffset: 800 });
    expect(gap(a, 'front')!.value).toBeCloseTo(1500, 3);
    expect(set(a, 'back', 0).ok).toBe(true);
    expect(gap(a, 'back')).toBeUndefined();
  });

  it('obecná kóta obrysu okno nepokazí: poloha v rovině a obrys v půdorysu zůstanou spolu', () => {
    const { f, window, place } = roof();
    const a = window(3000);
    const before = place(a);
    const dims = elementOutlineTempDimensions(f.model, a);
    const x = dims.find((d) => d.side === 'x-')!;
    f.run('outline.setDistance', { elementId: a, side: 'x-', value: x.value - 700 });
    expect(place(a).s).toBeCloseTo(before.s - 700, 3);
    expect(place(a).t).toBeCloseTo(before.t, 3);
    const y = elementOutlineTempDimensions(f.model, a).find((d) => d.side === 'y+')!;
    f.run('outline.setDistance', { elementId: a, side: 'y+', value: y.value - 500 });
    expect(place(a).t).toBeCloseTo(before.t + 500 * Math.SQRT2, 3);
    const xs = f.model.slabOpenings[a]!.outline.map((p) => p.x);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(place(a).s, 3);
  });

  it('na valbě měří k nároží v místě okna', () => {
    const { window, gap } = roof('hip');
    const a = window(4500);
    expect(gap(a, 'left')!.value).toBeGreaterThan(0);
    expect(gap(a, 'left')!.value).toBeLessThan(4500 + 500);
  });
});

describe(`${T} 5: vikýř podél okapu`, () => {
  it('měří bočnicemi ke štítu a k oknu, i podle svého dílu; přepis posune celý vikýř a nic nezamkne', () => {
    const { f, window, dormer, gap, set } = roof();
    const w = window(2000);
    const d = dormer(6500);
    const { along, settings } = f.model.dormers[d]!;
    const parts = () => [
      ...Object.values(f.model.elements).filter((e) => e.generator?.generatorId === d),
      ...Object.values(f.model.slabOpenings).filter((o) => o.generator?.generatorId === d),
    ];
    const hole = () => Object.values(f.model.slabOpenings).find((o) => o.generator?.generatorId === d)!;
    expect(elementGaps(f.model, d).map((g) => g.side)).toEqual(['left', 'right']);
    expect(gap(d, 'right')!.value).toBeCloseTo(10500 - along - settings.width / 2, 3);
    expect(gap(hole().id, 'right')).toEqual(gap(d, 'right'));
    const x0 = Math.min(...hole().outline.map((p) => p.x));
    expect(set(hole().id, 'right', gap(d, 'right')!.value - 400).ok).toBe(true);
    expect(f.model.dormers[d]!.along).toBeCloseTo(along + 400, 3);
    expect(Math.min(...hole().outline.map((p) => p.x))).toBeCloseTo(x0 + 400, 0);
    expect(parts().every((p) => !p.generator!.locked)).toBe(true);
    expect(f.model.slabOpenings[w]).toBeTruthy();
    expect(set(d, 'right', -1).ok).toBe(false);
  });

  it('okno vedle vikýře měří k jeho bočnici', () => {
    const { window, dormer, gap } = roof();
    const d = dormer(6500);
    expect(gap(window(3500, 2200), 'right')).toMatchObject({ other: { kind: 'dormer', id: d } });
  });

  it('obecná kóta otvor vikýře neposune, dokud ho řídí vikýř; zamčené díly hlásí', () => {
    const { f, dormer } = roof();
    const d = dormer(6500);
    const hole = Object.values(f.model.slabOpenings).find((o) => o.generator?.generatorId === d)!;
    expect(elementOutlineTempDimensions(f.model, hole.id)).toEqual([]);
    const r = f.editor.execute('outline.setDistance', { elementId: hole.id, side: 'x+', value: 500 });
    expect(r.ok).toBe(false);
    expect(f.model.slabOpenings[hole.id]).toEqual(hole);
    expect(elementMoveEffects(f.model, d)).toEqual([]);
    const front = Object.values(f.model.elements).find((e) => e.generator?.generatorId === d)!;
    // Kolmo na čelo: posun podél vlastní osy stěnu mezi bočnicemi nezmění, a nezmění-li se nic, díl se nezamkne.
    f.run('selection.move', { wallIds: [front.id], vector: { x: 0, y: 10, z: 0 } });
    expect(elementMoveEffects(f.model, d)).toHaveLength(1);
  });
});

describe(`${T} 6: volné zábradlí`, () => {
  function scene() {
    const f = fixture();
    const walls = room(f, 8000, 6000);
    const [slabId] = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.slabTypes)[0],
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
      topOffset: 0,
    });
    const railing = (points: { x: number; y: number }[]) =>
      f.run('railing.create', { storeyId: f.storeyId, segments: [{ kind: 'free', points }] })[0]!;
    const gap = (id: string, side: PieceSide) => elementGaps(f.model, id).find((g) => g.side === side);
    const set = (elementId: string, side: PieceSide, value: number) =>
      f.editor.execute('element.setDistance', { elementId, side, value });
    return { f, walls, slabId, railing, gap, set };
  }

  it('měří kolmo od osy nejdelšího úseku ke stěně a k otvoru v desce; přepis posune celou trasu', () => {
    const { f, walls, slabId, railing, gap, set } = scene();
    const id = railing([vec(2000, 1000), vec(2000, 4000), vec(3000, 4000)]);
    expect(gap(id, 'left')).toMatchObject({ other: { kind: 'wall', id: walls[0] } });
    expect(gap(id, 'left')!.value).toBeCloseTo(2000, 3);
    expect(gap(id, 'right')).toMatchObject({ other: { kind: 'wall', id: walls[2] } });
    const [hole] = f.run('slabOpening.create', {
      storeyId: f.storeyId,
      slabIds: [slabId],
      rect: { a: vec(2100, 1500), b: vec(3500, 3500) },
    });
    expect(gap(id, 'right')).toMatchObject({ value: 100, other: { kind: 'slabOpening', id: hole } });
    expect(set(id, 'right', 60).ok).toBe(true);
    expect(f.model.railings[id]!.segments).toEqual([
      { kind: 'free', points: [vec(2040, 1000), vec(2040, 4000), vec(3040, 4000)] },
    ]);
    expect(set(id, 'right', 0).ok).toBe(false);
  });

  it('zábradlí na schodišti kótu nemá', () => {
    const { f } = scene();
    const stair = { storeyId: f.storeyId, shape: 'straight', origin: vec(1200, 1500), width: 1000 };
    const [stairId] = f.run('stair.createPreset', stair);
    const [id] = f.run('railing.createOnStair', { stairId, side: 'right' });
    expect(elementGaps(f.model, id!)).toEqual([]);
  });

  it('zábradlí na hraně desky kótu nemá', () => {
    const { f, slabId } = scene();
    const [id] = f.run('railing.create', {
      storeyId: f.storeyId,
      segments: [{ kind: 'slab-edge', slabId, from: 0, to: 1 }],
    });
    expect(elementGaps(f.model, id!)).toEqual([]);
    expect(f.editor.execute('element.setDistance', { elementId: id, side: 'left', value: 100 }).ok).toBe(
      false,
    );
  });
});
