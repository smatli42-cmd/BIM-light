// Příčka patra od nosné desky × obvodová zeď patra stojící na zdi pod ní (dům s podkrovím, fronta-nalezu-2 DP-6).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallGeometryBands } from './geometry-bands.ts';

/** Zdi 1.NP do úrovně podlaží, strop pod skladbou podlahy 150, na zdi zeď patra, na stropě příčka k ní. */
function house(facadeOffset = 0) {
  const f = fixture();
  const typeId = f.type('Obvodová zateplená 465');
  f.run('storey.update', { storeyId: f.storeyId, height: 3000 });
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const box = { typeId, a: vec(0, 0), b: vec(8000, 6000) };
  const low = f.run('wall.rectangle', { storeyId: f.storeyId, ...box });
  const top = { kind: 'storey', storeys: 1, offset: 0 };
  f.run('wall.setHeight', { wallIds: low, height: { baseOffset: 0, top } });
  const outer = f.run('wall.rectangle', { storeyId: up, ...box });
  if (facadeOffset)
    f.run('wall.setHeight', {
      ...{ wallIds: outer },
      height: { baseOffset: facadeOffset, top: { kind: 'height', value: 2600 } },
    });
  const slab = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const rect = { a: vec(-315, -315), b: vec(8315, 6315) };
  f.run('slab.create', { storeyId: up, typeId: slab, topOffset: -150, rect });
  const [part = ''] = f.run('wall.create', {
    ...{ storeyId: up, typeId: f.type('SDK příčka 100'), autoConnect: true },
    path: { kind: 'line', start: vec(4000, 0), end: vec(4000, 6000) },
  });
  return { f, part };
}

const reach = (h: ReturnType<typeof house>) => {
  const wall = h.f.wall(h.part);
  const ys = wallGeometryBands(h.f.model, wall).map((b) => {
    const pts = b.geometry.layers.flatMap((l) => l.polygons.flat());
    return [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
  });
  return { ys, base: wallHeight(h.f.model, wall).bottom };
};

describe('fronta-nalezu-2 / DP-6: příčka patra ve skladbě podlahy', () => {
  it('příčka stojí na stropě a k obvodové zdi dojde v celé výšce stejně (neprochází fasádou)', () => {
    const { ys, base } = reach(house());
    expect(base).toBe(2850);
    expect(ys).toHaveLength(1);
    expect(ys[0]?.[0]).toBeGreaterThan(-20);
    expect(ys[0]?.[1]).toBeLessThan(6020);
  });

  it('zeď patra zvednutá nad zeď pod sebou: v mezeře se příčka dál nenapojuje', () => {
    expect(reach(house(100)).ys).toHaveLength(2);
  });
});
