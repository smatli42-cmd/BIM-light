// Rozhodnutí 2026-12-24 (docs/revize/2026-12-24-k-rozhodnuti.md) body 13 a 14: nová stěna přes bouranou
// a oblouk, který stěnu protne dvakrát.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { outlineArea } from '../testing/junction.ts';
import { wallGeometry } from '../wall/geometry.ts';

/** Nakreslená stěna (automatická napojení i kříže jako při kreslení). */
const draw = (f: Fixture, start: Vec2, end: Vec2, typeId: string) =>
  f.run('wall.create', {
    storeyId: f.storeyId,
    typeId,
    autoConnect: true,
    path: { kind: 'line', start, end },
  })[0]!;

const area = (f: Fixture, id: string) => outlineArea(wallGeometry(f.model, f.wall(id))) / 1e6;

describe('k rozhodnutí 12-24 / bod 13 (RV-58): nová stěna přes bouranou', () => {
  function crossed() {
    const f = fixture();
    const typeId = f.type('Zdivo 300');
    const old = draw(f, vec(0, 0), vec(6000, 0), typeId);
    const own = draw(f, vec(3000, -3000), vec(3000, 3000), typeId);
    return { f, old, own };
  }
  const full = 6 * 0.3;

  it('k rozhodnutí 12-24 / bod 13: stěny zkřížené před označením – nová i bouraná jdou bez přerušení', () => {
    const { f, old, own } = crossed();
    // Napojené stěny se v průniku 0,3 × 0,3 dělí, dohromady 3,6 − 0,09 m².
    expect(area(f, old) + area(f, own)).toBeCloseTo(2 * full - 0.09, 3);
    f.run('wall.setProperties', { wallIds: [own], status: 'new' });
    f.run('wall.setProperties', { wallIds: [old], status: 'demolished' });
    expect(area(f, own)).toBeCloseTo(full, 3);
    expect(area(f, old)).toBeCloseTo(full, 3);
    // Vrácený stav napojení zase zapne.
    f.run('wall.setProperties', { wallIds: [old], status: 'existing' });
    expect(area(f, old) + area(f, own)).toBeCloseTo(2 * full - 0.09, 3);
  });

  it('k rozhodnutí 12-24 / bod 13: bouraná příčka dotažená na novou stěnu ji nepřeruší', () => {
    const f = fixture();
    const typeId = f.type('Zdivo 300');
    const own = draw(f, vec(0, 0), vec(6000, 0), typeId);
    const stub = draw(f, vec(3000, 3000), vec(3000, 0), typeId);
    f.run('wall.setProperties', { wallIds: [own], status: 'new' });
    f.run('wall.setProperties', { wallIds: [stub], status: 'demolished' });
    expect(area(f, own)).toBeCloseTo(full, 3);
  });
});

describe('k rozhodnutí 12-24 / bod 14 (12-3): oblouk protne stěnu dvakrát', () => {
  /** Půlkruh o poloměru 3 m se středem (0, 0) přes stěnu y = 1000: průsečíky x = ±2828. */
  function scene() {
    const f = fixture();
    const typeId = f.type('Zdivo 300');
    const straight = draw(f, vec(-5000, 1000), vec(5000, 1000), typeId);
    const [round] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId,
      autoConnect: true,
      path: { kind: 'arc', start: vec(3000, 0), end: vec(-3000, 0), bulge: 1 },
    });
    return { f, straight, round: round! };
  }
  /** Kolik vrstev obou stěn leží v bodě (tělo oblouku r 2700–3000, stěny y 1000–1300). */
  const layersAt = (f: Fixture, ids: string[], x: number, y: number) =>
    ids
      .flatMap((id) => wallGeometry(f.model, f.wall(id)).layers.flatMap((l) => l.polygons))
      .filter((p) => pointInPolygon(vec(x, y), p)).length;

  it('k rozhodnutí 12-24 / bod 14: v obou průsečících patří místo jen jedné stěně', () => {
    const { f, straight, round } = scene();
    const x = Math.sqrt(2850 ** 2 - 1150 ** 2);
    for (const s of [-1, 1])
      for (const [dx, dy] of [
        [0, 0],
        [40, 40],
        [-40, 40],
        [40, -40],
      ])
        expect(layersAt(f, [straight, round], s * x + dx!, 1150 + dy!), `${s} ${dx} ${dy}`).toBe(1);
  });

  it('k rozhodnutí 12-24 / bod 14: po rozdělení mezi průsečíky zůstanou spojené obě části', () => {
    const { f, straight, round } = scene();
    const [second] = f.run('wall.split', { wallId: straight, point: vec(0, 1000) });
    const x = Math.sqrt(2850 ** 2 - 1150 ** 2);
    for (const s of [-1, 1]) expect(layersAt(f, [straight, second!, round], s * x, 1150)).toBe(1);
  });
});
