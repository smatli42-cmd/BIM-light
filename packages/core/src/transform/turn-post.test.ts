// Otočení a zrcadlení sloupku (docs/revize/2026-12-24-data-ai.md): průřez se otočí s půdorysem.
import { describe, expect, it } from 'vitest';
import { beamDimPoints } from '../beam/dim-points.ts';
import { beamSolid } from '../beam/geometry.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Beam } from '../beam/types.ts';
import { fixture } from '../testing/fixture.ts';

const sorted = (ring: readonly Vec2[]) =>
  ring.map((p) => [Math.round(p.x), Math.round(p.y)]).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);

/** Sloupek nesymetricky k ose (vršek průřezu na ose, levý bok) – natočení i strana jsou vidět. */
function post(rotation: number, down: boolean) {
  const f = fixture();
  const ends = [
    { x: 3000, y: 1000, z: 0 },
    { x: 3000, y: 1000, z: 2500 },
  ];
  if (down) ends.reverse();
  const [id = ''] = f.run('beam.create', {
    storeyId: f.storeyId,
    typeId: 'beam-type-100x200',
    role: 'post',
    start: ends[0],
    end: ends[1],
    rotation,
    hAlign: 'left',
  });
  const ring = () => beamSolid(f.model, f.model.elements[id] as Beam).startRing;
  return { f, id, ring };
}

const CASES = [0, 30, -75].flatMap((r) => [false, true].map((down) => [r, down] as const));

describe('revize 2026-12-24 RD-80: průřez sloupku při otočení a zrcadlení', () => {
  it.each(CASES)('RD-80: natočení %s, osa dolů %s: otočení o 90° otočí i průřez', (rotation, down) => {
    const { f, id, ring } = post(rotation, down);
    const want = sorted(ring().map((p) => vec(-p.y, p.x)));
    f.run('selection.transform', { beamIds: [id], rotate: { center: vec(0, 0), angleDeg: 90 } });
    expect(sorted(ring())).toEqual(want);
  });

  it.each(CASES)('RD-80: natočení %s, osa dolů %s: zrcadlení převrátí i průřez', (rotation, down) => {
    const { f, id, ring } = post(rotation, down);
    const want = sorted(ring().map((p) => vec(-p.x, p.y)));
    f.run('selection.transform', { beamIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    expect(sorted(ring())).toEqual(want);
  });
});

describe('revize 2026-12-24 RD-84: kóta na natočeném sloupku', () => {
  it.each(CASES)('RD-84: natočení %s, osa dolů %s: body kóty leží v rozích průřezu', (rotation, down) => {
    const { f, id, ring } = post(rotation, down);
    const points = beamDimPoints(f.model, f.model.elements[id] as Beam).slice(0, 4);
    expect(sorted(points)).toEqual(sorted(ring()));
  });
});
