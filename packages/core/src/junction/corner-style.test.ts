import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { layersArea, outlineArea, ownerAt, totalArea, wallAt } from '../testing/junction.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import { endJoinInfo } from './join-style.ts';

const H = 'hlášení uživatele 2026-11-29 / napojení stěn';

/** Roh L jako v corner.test.ts: A vodorovně (tloušťka y < 0), B svisle (tloušťka x < 0), vnější roh vlevo dole. */
function corner(typeA: string, typeB = typeA) {
  const f = fixture();
  const a = f.line(vec(5000, 0), vec(0, 0), { typeId: f.type(typeA) });
  const b = f.line(vec(0, 0), vec(0, 5000), {
    typeId: f.type(typeB),
    connections: [{ end: 'start', wallId: a, at: 'ATEND' }],
  });
  return { f, a, b };
}

const style = (f: Fixture, wallId: Id, end: 'start' | 'end', s: string) =>
  f.run('wall.setJoinStyle', { wallId, end, style: s });

/** Žádný bod rohu nepatří dvěma vrstvám a uvnitř obrysu rohu není díra. */
function clean(f: Fixture, size: number) {
  for (const g of allWallGeometry(f.model, f.storeyId).values())
    expect(layersArea(g)).toBeCloseTo(outlineArea(g), 1);
  for (let x = -size + 7; x < 0; x += 23)
    for (let y = -size + 7; y < 0; y += 23) expect(ownerAt(f, vec(x, y)), `${x}, ${y}`).not.toMatch(/^$|VÍC/);
}

describe(`${H}: styl rohu L`, () => {
  it(`${H}: Automaticky je výchozí a nemění dnešní roh`, () => {
    const { f, a, b } = corner('Obvodová zateplená 465');
    expect(endJoinInfo(f.model, a, 'end').style).toBe('auto');
    expect(endJoinInfo(f.model, b, 'start').allowed).toEqual(['auto', 'miter', 'butt', 'through', 'none']);
    expect(wallAt(f, vec(-100, -200))).toBe(a);
    expect(wallAt(f, vec(-200, -100))).toBe(b);
  });

  it(`${H}: Pokos – nosné vrstvy různé priority (ŽB × zdivo) se potkají úhlopříčkou`, () => {
    const { f, a, b } = corner('ŽB stěna 200', 'Zdivo 300');
    // Automaticky ŽB projede celý roh.
    expect(wallAt(f, vec(-280, -20))).toBe(a);
    style(f, a, 'end', 'miter');
    expect(endJoinInfo(f.model, b, 'start').style).toBe('miter');
    expect(wallAt(f, vec(-280, -20))).toBe(b);
    expect(wallAt(f, vec(-20, -180))).toBe(a);
    clean(f, 200);
  });

  it(`${H}: Na tupo se zateplením – průběžná stěna jde nosnou vrstvou na líc zdiva, izolace obejde roh souvisle`, () => {
    const { f, a, b } = corner('Obvodová zateplená 465');
    style(f, b, 'start', 'butt'); // B je na tupo, A průběžná
    expect(endJoinInfo(f.model, a, 'end').style).toBe('through');
    // Jádro A přes celé jádro B až na vnější líc zdiva B (x = −315), ne přes izolaci.
    expect(wallAt(f, vec(-200, -200))).toBe(a);
    expect(wallAt(f, vec(-300, -100))).toBe(a);
    expect(ownerAt(f, vec(-330, -200))).toBe('Tepelná izolace EPS');
    // Izolace souvislá kolem vnějšího rohu (pás x < −315 i y < −315).
    for (let t = -460; t < 2000; t += 50) {
      expect(ownerAt(f, vec(-400, t)), `x −400, y ${t}`).toBe('Tepelná izolace EPS');
      expect(ownerAt(f, vec(t, -400)), `x ${t}, y −400`).toBe('Tepelná izolace EPS');
    }
    expect(totalArea(f)).toBeCloseTo(465 * 10000 + 465 * 465, 1);
    clean(f, 465);
  });

  it(`${H}: Průběžně – přepnutí průběžné stěny otočí, kdo jde přes roh`, () => {
    const { f, a, b } = corner('Obvodová zateplená 465');
    style(f, b, 'start', 'through');
    expect(endJoinInfo(f.model, a, 'end').style).toBe('butt');
    expect(wallAt(f, vec(-200, -200))).toBe(b);
    expect(wallAt(f, vec(-100, -300))).toBe(b);
    style(f, a, 'end', 'through');
    expect(wallAt(f, vec(-200, -200))).toBe(a);
    clean(f, 465);
  });

  it(`${H}: Bez napojení – konce volné, obrysy se jen překryjí; Automaticky vrátí roh`, () => {
    const { f, a, b } = corner('Zdivo 300');
    style(f, a, 'end', 'none');
    expect(endJoinInfo(f.model, b, 'start').style).toBe('none');
    const g = allWallGeometry(f.model, f.storeyId);
    expect(g.get(a)?.cuts.end.join).toBe('free');
    style(f, a, 'end', 'auto');
    expect(allWallGeometry(f.model, f.storeyId).get(a)?.cuts.end.join).toBe('corner');
  });

  it(`${H}: Undo vrátí předchozí styl`, () => {
    const { f, a } = corner('Obvodová zateplená 465');
    style(f, a, 'end', 'miter');
    f.editor.undo();
    expect(endJoinInfo(f.model, a, 'end').style).toBe('auto');
  });

  it(`${H}: Pokos / Na tupo jen v rohu L – konec v T odmítne`, () => {
    const f = fixture();
    const host = f.line(vec(0, 0), vec(6000, 0));
    const j = f.line(vec(3000, 3000), vec(3000, 0), {
      connections: [{ end: 'end', wallId: host, at: 'ATPATH' }],
    });
    expect(endJoinInfo(f.model, j, 'end').allowed).toEqual(['auto', 'none']);
    expect(f.editor.execute('wall.setJoinStyle', { wallId: j, end: 'end', style: 'miter' }).ok).toBe(false);
    expect(f.editor.execute('wall.setJoinStyle', { wallId: j, end: 'end', style: 'none' }).ok).toBe(true);
  });
});

describe(`${H}: styl rohu u obloukové stěny`, () => {
  const arcCorner = () => {
    const f = fixture();
    const a = f.line(vec(4000, 0), vec(0, 0), { typeId: f.type('Obvodová zateplená 465') });
    const [b] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Obvodová zateplená 465'),
      path: { kind: 'arc', start: vec(0, 0), end: vec(-2000, 4000), bulge: Math.tan(Math.PI / 12) },
      connections: [{ end: 'start', wallId: a, at: 'ATEND' }],
    });
    return { f, a, b: b as Id };
  };
  const owner = (f: Fixture, p: Vec2) =>
    [...allWallGeometry(f.model, f.storeyId).values()].filter((g) =>
      g.layers.some((l) => l.polygons.some((q) => pointInPolygon(p, q))),
    ).length;

  for (const s of ['miter', 'butt', 'through'])
    it(`${H}: oblouk × přímá, ${s}: vrstvy bez překryvu, plochy sedí`, () => {
      const { f, a } = arcCorner();
      style(f, a, 'end', s);
      for (const g of allWallGeometry(f.model, f.storeyId).values())
        expect(layersArea(g)).toBeCloseTo(outlineArea(g), -1);
      for (let x = -600; x < 300; x += 41)
        for (let y = -600; y < 300; y += 41) expect(owner(f, vec(x, y))).toBeLessThanOrEqual(1);
    });
});
