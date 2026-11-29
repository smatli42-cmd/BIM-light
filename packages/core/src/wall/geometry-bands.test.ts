import { describe, expect, it } from 'vitest';
import { clipRect, polygonsArea, rect } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { wallCut } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { getWall } from './queries.ts';
import { wallGeometryBands } from './geometry-bands.ts';

const H = 'hlášení uživatele 2026-11-29 / napojení stěn';
const height = (f: Fixture, value: number) => ({
  baseStoreyId: f.storeyId,
  baseOffset: 0,
  top: { kind: 'height', value },
});

/** Okapová stěna A (3000) a štít B (6000) v rohu L, vnější roh vlevo dole (jako corner.test.ts). */
function gable(type = 'Obvodová zateplená 465') {
  const f = fixture();
  const t = f.type(type);
  const a = f.line(vec(5000, 0), vec(0, 0), { typeId: t, height: height(f, 3000) });
  const b = f.line(vec(0, 0), vec(0, 5000), {
    typeId: t,
    height: height(f, 6000),
    connections: [{ end: 'start', wallId: a, at: 'ATEND' }],
  });
  return { f, a, b };
}

const ownerIn = (polys: readonly (readonly Vec2[])[], p: Vec2) => polys.some((q) => pointInPolygon(p, q));
const layersAt = (f: Fixture, id: Id, band: number, p: Vec2) =>
  wallGeometryBands(f.model, getWall(f.model, id))[band]?.geometry.layers.filter((l) =>
    ownerIn(l.polygons, p),
  ).length ?? 0;

/** Řez rovinou y = −200 (přes jádro A a roh), pohled na +y, u = x + 1000. */
const frame: SectionFrame = {
  origin: vec(-1000, -200),
  right: vec(1, 0),
  look: vec(0, 1),
  length: 7000,
  depth: 0,
  parts: [{ u0: -1e6, u1: 1e6, d0: 0 }],
};
const cutArea = (f: Fixture, id: Id, u0: number, z0: number, u1: number, z1: number) =>
  polygonsArea(
    wallCut(f.model, getWall(f.model, id), frame, null).flatMap((p) =>
      clipRect(p.shapes, rect(u0, z0, u1, z1)),
    ),
  );

describe(`${H}: napojení jen ve společné výšce`, () => {
  it(`${H}: štít nad nižší stěnou má dva pásy, nižší stěna jeden`, () => {
    const { f, a, b } = gable();
    const bb = wallGeometryBands(f.model, getWall(f.model, b));
    expect(bb.map((x) => x.top)).toEqual([3000, Number.POSITIVE_INFINITY]);
    expect(bb[1]?.absent).toEqual([a]);
    expect(wallGeometryBands(f.model, getWall(f.model, a))).toHaveLength(1);
  });

  it(`${H}: nad korunou nižší stěny jde štít celou tloušťkou na vnější líc rohu (plný konec)`, () => {
    const { f, b } = gable();
    // Bod v rohu, který dole patří okapové stěně (jádro A), nahoře štítu.
    expect(layersAt(f, b, 0, vec(-100, -200))).toBe(0);
    expect(layersAt(f, b, 1, vec(-100, -200))).toBe(1);
    expect(layersAt(f, b, 1, vec(-460, -460))).toBe(1);
    expect(layersAt(f, b, 1, vec(-100, -470))).toBe(0);
  });

  it(`${H}: v řezu je štít v rohu jen nad korunou okapové stěny, bez šikmé plochy`, () => {
    const { f, a, b } = gable();
    // Úsek x −300…−5 (u 700…995) v rovině jádra A.
    expect(cutArea(f, b, 700, 3000, 995, 6000)).toBeCloseTo(295 * 3000, -2);
    expect(cutArea(f, b, 700, 0, 995, 3000)).toBeLessThan(295 * 3000 * 0.6);
    expect(cutArea(f, a, 700, 0, 995, 3000)).toBeGreaterThan(0);
    expect(cutArea(f, a, 700, 3000, 995, 6000)).toBe(0);
    // Jedna slitá plocha na vrstvu (žádná čára mezi pásy).
    const pieces = wallCut(f.model, getWall(f.model, b), frame, null);
    expect(pieces.every((p) => p.shapes.length === 1)).toBe(true);
  });

  it(`${H}: stejná výška = jeden pás (beze změny)`, () => {
    const f = fixture();
    const a = f.line(vec(5000, 0), vec(0, 0));
    const b = f.line(vec(0, 0), vec(0, 5000), { connections: [{ end: 'start', wallId: a, at: 'ATEND' }] });
    expect(wallGeometryBands(f.model, getWall(f.model, b))).toHaveLength(1);
  });
});
