// Pozednice u štítu: vyšší zeď pultu ji má nahoře, štít domu do L nebo T žádnou – i když je jinde na domě okap proti němu
// (nález session okap-vikyre 1. 1. 2027: trám visel vysoko nad střechou).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { plateZone } from '../wall-roof/plate-zone.ts';

const N = 'rozhodnutí 11 / krovy';
const REF = 1200;
type Pt = readonly [number, number];

const HOUSE_L: readonly Pt[] = [[0, 0], [12, 0], [12, 6], [6, 6], [6, 12], [0, 12]]; // prettier-ignore
const HOUSE_T: readonly Pt[] = [[0, 0], [5, 0], [5, -5], [11, -5], [11, 0], [16, 0], [16, 8], [0, 8]]; // prettier-ignore
const HOUSE_NEAR: readonly Pt[] = [[0, 0], [10, 0], [10, 10], [2, 10], [2, 16], [0, 16]]; // prettier-ignore
/** Do U s úzkým dvorem: okap přes dvůr leží za štítem, falešný trám by vyšel nízko a zdivo by pod ním skončilo. */
const HOUSE_U: readonly Pt[] = [[0, 0], [14, 0], [14, 10], [6.8, 10], [6.8, 6], [6, 6], [6, 10], [0, 10]]; // prettier-ignore

/** Dům s nadezdívkou pod střechou 40° (strany `gables` jsou štíty) a krovem z generátoru. */
function house(points: readonly Pt[], gables: readonly number[], slope = 40) {
  const f = fixture();
  const outline = points.map(([x, y]) => vec(x * 1000, y * 1000));
  const height = { baseOffset: 0, top: { kind: 'height', value: 1000 } };
  const walls = f.run('wall.chain', {
    ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300'), closed: true, points: outline },
  });
  f.run('wall.setHeight', { wallIds: walls, height });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope },
    ...{ overhang: 500, refOffset: REF, outline },
  });
  f.run('roof.setEdge', { roofId, indices: gables, kind: 'gable' });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  f.run('roofFrame.create', { roofId, collars: false });
  const plates = () =>
    Object.values(f.model.elements).flatMap((e) =>
      e.category === 'beam' && e.role === 'wallplate' ? [e] : [],
    );
  return { f, walls, plates };
}

describe(`${N}: pozednice jen pod okapem a na vyšší zdi pultu`, () => {
  it.each([
    ['do L', HOUSE_L, [1, 4]],
    ['do T', HOUSE_T, [2, 5, 7]],
    ['s krátkým křídlem', HOUSE_NEAR, [4]],
  ] as const)(`${N}: dům %s se štíty má pozednice jen na okapových zdech`, (_, points, gables) => {
    const { plates } = house(points, gables);
    expect(plates().map((b) => [b.start.z, b.end.z])).toEqual(
      Array.from({ length: points.length - gables.length }, () => [REF, REF]),
    );
  });

  it.each([
    ['do L', HOUSE_L, [1, 4]],
    ['do T', HOUSE_T, [2, 5, 7]],
    ['s krátkým křídlem', HOUSE_NEAR, [4]],
    ['do U', HOUSE_U, [5]],
  ] as const)(`${N}: dům %s – štítová zeď pod pozednicí neustoupí`, (_, points, gables) => {
    const { f, walls } = house(points, gables);
    walls.forEach((id, k) => {
      const zone = plateZone(f.model, f.wall(id))?.z ?? null;
      expect(zone, `zeď ${k}`).toBe(gables.some((g) => g === k) ? null : REF - 140);
    });
  });

  it(`${N}: pult má pozednici i na vyšší zdi, pod rovinou střechy`, () => {
    const { plates } = house([[0, 0], [10, 0], [10, 6], [0, 6]], [1, 2, 3], 20); // prettier-ignore
    const top = REF + 6000 * Math.tan(Math.PI / 9);
    expect(plates().map((b) => [b.start.y, Math.round(b.start.z)])).toEqual([
      [0, REF],
      [6000, Math.round(top)],
    ]);
  });
});
