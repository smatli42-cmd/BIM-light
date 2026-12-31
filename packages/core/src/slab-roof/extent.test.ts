// Kam až se napojený strop prodlouží ke střeše (nálezy ze skutečného projektu 30. 12. 2026): k průsečíku se střechou,
// ale jen po líc stěny, po sousední strop a po obrys střechy. Příklady jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Slab } from '../slab/types.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { ceilingLayers, ceilingMeasures } from './solids.ts';

const CEILING = 'slab-type-ceiling-attic';

/** Pultová střecha s okapem na y = 0 (6 × 5 m, přesah 500), spodní líc skladby u okapu kolem 2 586. */
function shed(slope: number, refOffset = 2600) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'shed', slope, refOffset },
    ...{ rect: { a: vec(0, 0), b: vec(6000, 5000) }, overhang: 500 },
  });
  return { f, roofId };
}

/** Strop se spodním lícem `bottom` nad obdélníkem. */
function ceiling(f: Fixture, a: Vec2, b: Vec2, bottom: number) {
  const [id = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: CEILING, rect: { a, b }, topOffset: bottom + 214 },
    slabFunction: 'ceiling',
  });
  return id;
}

const slabOf = (f: Fixture, id: string) => f.model.elements[id] as Slab;
const points = (f: Fixture, id: string) =>
  ceilingLayers(f.model, slabOf(f, id)).flatMap((l) => l.solids.flatMap((s) => [...s.bottom, ...s.top]));
const minY = (f: Fixture, id: string) => Math.min(...points(f, id).map((p) => p.y));
/** Stěna podél okapu s lícem do místnosti na `y`. */
const wallAt = (f: Fixture, y: number, height: number, x0 = 0, x1 = 6000) =>
  f.line(vec(x1, y), vec(x0, y), {
    height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: height } },
  });

describe('nálezy z praxe 30. 12. 2026 / slab.joinRoof: kde napojený strop skončí', () => {
  it('strop nakreslený po líc obvodové stěny pod střechou 3° zůstane po líc stěny', () => {
    const { f, roofId } = shed(3);
    const wall = wallAt(f, 0, 2600);
    f.run('wall.attachRoof', { wallIds: [wall], roofId });
    const id = ceiling(f, vec(0, 0), vec(6000, 5000), 2540);
    f.run('slab.joinRoof', { slabId: id, roofId });
    expect(minY(f, id)).toBeCloseTo(0, 1);
  });

  it('strop nakreslený užší dojde ke stěně, která prochází jeho výškou, a dál ne', () => {
    const { f, roofId } = shed(3);
    wallAt(f, 1000, 2700);
    const id = ceiling(f, vec(0, 2000), vec(6000, 5000), 2540);
    f.run('slab.joinRoof', { slabId: id, roofId });
    expect(minY(f, id)).toBeCloseTo(1000, 1);
  });

  it('příčka nižší než strop ho nezastaví, bez stěny končí na obrysu střechy', () => {
    const { f, roofId } = shed(3);
    wallAt(f, 1000, 2500);
    const id = ceiling(f, vec(0, 2000), vec(6000, 5000), 2540);
    f.run('slab.joinRoof', { slabId: id, roofId });
    expect(minY(f, id)).toBeCloseTo(-500, 1);
  });

  it('strop se neprotáhne přes sousední místnost, která má vlastní strop', () => {
    const { f, roofId } = shed(20);
    const near = ceiling(f, vec(0, 0), vec(6000, 2000), 2700);
    const id = ceiling(f, vec(0, 2125), vec(6000, 5000), 2700);
    f.run('slab.joinRoof', { slabId: id, roofId });
    expect(minY(f, id)).toBeCloseTo(2000, 1);
    f.run('slab.joinRoof', { slabId: near, roofId });
    expect(minY(f, near)).toBeGreaterThan(0);
  });

  it('stěna jen u části stropu ho zastaví jen v té části', () => {
    const { f, roofId } = shed(3);
    wallAt(f, 1000, 2700, 0, 2000);
    const id = ceiling(f, vec(0, 2000), vec(6000, 5000), 2540);
    f.run('slab.joinRoof', { slabId: id, roofId });
    const at = (x0: number, x1: number) =>
      Math.min(...points(f, id).flatMap((p) => (p.x > x0 && p.x < x1 ? [p.y] : [])));
    expect(at(-1, 1999)).toBeCloseTo(1000, 1);
    expect(at(2001, 6001)).toBeCloseTo(-500, 1);
    expect(ceilingMeasures(f.model, slabOf(f, id))!.area / 1e6).toBeCloseTo(2 * 4 + 4 * 5.5, 2);
  });

  it('zkouška podkroví 31. 12. / 2: dva stropy vedle sebe se na nároží valby nepřekryjí, dohromady dají jeden', () => {
    const plan = (cuts: readonly number[]) => {
      const f = fixture();
      const [roofId = ''] = f.run('roof.create', {
        ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 25, refOffset: 1000 },
        ...{ rect: { a: vec(0, 0), b: vec(12000, 9000) }, overhang: 500 },
      });
      const ys = [2500, ...cuts, 6800];
      const ids = ys.slice(1).map((y, i) => ceiling(f, vec(3000, ys[i] as number), vec(9000, y), 1900));
      ids.forEach((slabId) => f.run('slab.joinRoof', { slabId, roofId }));
      return ids.map((id) => ceilingMeasures(f.model, slabOf(f, id))!);
    };
    const sum = (list: ReturnType<typeof plan>, k: 'area' | 'volume') => list.reduce((s, m) => s + m[k], 0);
    const [one, two] = [plan([]), plan([5200])];
    expect(sum(two, 'area') / 1e6).toBeCloseTo(sum(one, 'area') / 1e6, 1);
    expect(sum(two, 'volume') / 1e9).toBeCloseTo(sum(one, 'volume') / 1e9, 1);
  });

  it('zkouška podkroví 31. 12. / 2: strop vedle užšího souseda dojde i k druhé šikmině, díra nezůstane', () => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 25, refOffset: 1000 },
      ...{ rect: { a: vec(0, 0), b: vec(16000, 10000) }, overhang: 500 },
    });
    // Levý strop začíná blíž okapu než pravý: jeho pruh k boku nesmí pravému vzít pruh k okapu.
    const left = ceiling(f, vec(4500, 3000), vec(7000, 7000), 1900);
    const right = ceiling(f, vec(7000, 4500), vec(11500, 7000), 1900);
    f.run('slab.joinRoof', { slabId: right, roofId });
    const alone = minY(f, right);
    f.run('slab.joinRoof', { slabId: left, roofId });
    expect(alone).toBeLessThan(3000);
    expect(minY(f, right)).toBeCloseTo(alone, 1);
  });

  it('stěna kolmá k okapu (dělicí příčka pod střechu) strop nezkrátí', () => {
    const { f, roofId } = shed(20);
    const id = ceiling(f, vec(0, 2000), vec(6000, 5000), 2700);
    f.run('slab.joinRoof', { slabId: id, roofId });
    const free = minY(f, id);
    const wall = f.line(vec(3000, 0), vec(3000, 5000));
    f.run('wall.attachRoof', { wallIds: [wall], roofId });
    expect(minY(f, id)).toBeCloseTo(free, 3);
  });
});
