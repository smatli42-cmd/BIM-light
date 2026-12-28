// Dům s odskokem, přesah štítu oříznutý o krytinu nižší střechy (fronta R2812-7): prkno, žlab, podbití, závětrná
// lišta, půdorys i výkaz končí tam, kde končí přesah. Štít x = 6000, přesah 1000 (do x = 7000, okap y = −1000).
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { drawRoofs } from '../roof/draw.ts';
import { roofSolids, roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { roofSolids3d } from '../solids-3d/roof-solids.ts';
import { fixture } from '../testing/fixture.ts';
import { roofEdgeSolids } from './profiles.ts';
import { roofLineLengths, roofPlaneAreas } from './report.ts';

const K = 'fronta R2812-7';
const TYPE = 'roof-type-tiles-240';

interface House {
  m: Model;
  r: Roof;
}
function house(a: number, b: number, step: number, flat = false): House {
  const f = fixture();
  f.run('roofType.setEdgeProfiles', { typeId: TYPE, fascia: { edges: 'eave-gable' }, gutter: {} });
  const eave = { thickness: 20, ...(flat && { placement: 'horizontal' }) };
  f.run('roofType.setOverhang', { typeId: TYPE, eave, gable: { thickness: 20 } });
  const s = (slope: number) => ({ kind: 'slope', slope, overhang: 1000 });
  const g = { kind: 'gable', slope: 45, overhang: 1000 };
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: TYPE,
    outline: [vec(0, 0), vec(6000, 0), vec(6000, step), vec(12000, step), vec(12000, 8000), vec(0, 8000)],
    edges: [s(a), g, s(b), g, s(45), g],
  });
  return { m: f.model, r: f.model.elements[id!] as Roof };
}

const pts = (list: readonly { bottom: readonly Vec3[]; top: readonly Vec3[] }[]) =>
  list.flatMap((s) => [...s.bottom, ...s.top]);
/** Body přesahu roviny 0 za lícem štítu. */
const beyond = (ps: readonly Vec3[]) => ps.filter((p) => p.x > 6002);
const minY = (ps: readonly Vec3[]) => Math.min(...ps.map((p) => p.y));
const own = <T extends { plane: number }>(list: readonly T[]) => list.filter((s) => s.plane === 0);

/** Kde začíná krytina přesahu roviny 0. */
function tilesFrom({ m, r }: House): number {
  const cut = own(roofSolidsCut(m, r));
  const last = Math.max(...cut.map((s) => s.layer));
  return minY(beyond(pts(cut.filter((s) => s.layer === last))));
}

/** O kolik mm nejvíc je bod pod horním lícem krytiny roviny 2. */
function deepest({ m, r }: House, ps: readonly Vec3[]): number {
  const low = roofSolids(m, r).filter((s) => s.plane === 2);
  const top = low.find((s) => s.layer === Math.max(...low.map((x) => x.layer)))!.top;
  const eave = top.reduce((p, q) => (q.z < p.z ? q : p));
  const ridge = top.reduce((p, q) => (q.z > p.z ? q : p));
  const z = (y: number) => eave.z + ((y - eave.y) * (ridge.z - eave.z)) / (ridge.y - eave.y);
  return Math.max(0, ...ps.filter((p) => p.y > eave.y).map((p) => z(p.y) - p.z));
}

describe(`${K}: hrany přesahu končí s krytinou`, () => {
  it(`${K}: 45° nad 30° – prkno a žlab po okapu končí v líci štítu, prkno štítu začíná s krytinou`, () => {
    const h = house(45, 30, 500);
    const from = tilesFrom(h);
    expect(from).toBeGreaterThan(-900);
    const solids = own(roofEdgeSolids(h.m, h.r));
    for (const profile of ['fascia', 'gutter'] as const) {
      const eave = solids.filter((s) => s.profile === profile && s.edge === 'eave');
      expect.soft(Math.max(...pts(eave).map((p) => p.x)), profile).toBeCloseTo(6000, 0);
      expect.soft(eave[0]?.length, profile).toBeCloseTo(7000, 0);
    }
    const gable = pts(solids.filter((s) => s.edge === 'gable'));
    // Prkno začne až tam, kde vyčnívá nad sousední krytinu (u čela na ní leží jen krytina přesahu).
    expect.soft(minY(beyond(gable))).toBeGreaterThan(from - 1);
    expect.soft(minY(beyond(gable))).toBeLessThan(0);
  });

  for (const [a, b, step, flat] of [
    [45, 30, 500, false],
    [45, 30, 500, true],
    [44, 45, 500, false],
    [45, 45, 200, false],
  ] as const)
    it(`${K}: ${a}° nad ${b}°, odskok ${step}${flat ? ', vodorovné podbití' : ''} – podbití, prkno ani žlab neleží v sousední krytině`, () => {
      const h = house(a, b, step, flat);
      const soffit = beyond(pts(own(roofSoffits(h.m, h.r))));
      const edges = beyond(pts(own(roofEdgeSolids(h.m, h.r))));
      expect.soft(deepest(h, soffit), 'podbití').toBeLessThan(1);
      expect.soft(deepest(h, edges), 'prkno a žlab').toBeLessThan(1);
      const layers = beyond(pts(own(roofSolidsCut(h.m, h.r))));
      expect.soft(deepest(h, layers), 'vrstvy').toBeLessThan(1);
      if (soffit.length) expect.soft(minY(soffit), 'podbití').toBeGreaterThan(tilesFrom(h) - 1);
    });

  it(`${K}: ve 3D nezůstanou hrany podbití tam, kde přesah skončil`, () => {
    const h = house(45, 30, 500);
    const e = roofSolids3d(h.m, h.r).flatMap((s) => s.edges ?? []);
    const at = Array.from({ length: e.length / 3 }, (_, i) => vec(e[i * 3]!, e[i * 3 + 1]!));
    // Okap nižší roviny leží před y = −1100, okap vyšší s prknem na y = −1000 až −1024.
    const left = at.filter((p) => p.x > 6002 && p.x < 7050 && p.y > -1100 && p.y < tilesFrom(h) - 5);
    expect(left).toEqual([]);
  });

  it(`${K}: výkaz – okap a závětrná lišta kratší o kus bez přesahu, plocha přesahu také`, () => {
    const h = house(45, 30, 500);
    const from = tilesFrom(h);
    const lines = roofLineLengths(h.m, h.r);
    // Okap roviny 0 od x = −1000 do 6000; lišta za štítem začíná na `from` místo na −1000.
    const eaves = lines.filter((l) => l.kind === 'eave').map((l) => Math.round(l.length * 100) / 100);
    expect.soft(eaves).toContain(7);
    expect.soft(eaves).not.toContain(8);
    const gables = lines.filter((l) => l.kind === 'gable').map((l) => l.length);
    // Rovina 0 jde od y = −1000 k hřebeni y = 4000 ve 45°.
    const left = 5 * Math.SQRT2;
    const right = left - ((from + 1000) * Math.SQRT2) / 1000;
    expect.soft(gables.some((l) => Math.abs(l - left) < 0.01)).toBe(true);
    expect.soft(gables.some((l) => Math.abs(l - right) < 0.01)).toBe(true);
    const bare = ((from + 1000) * 1000 * Math.SQRT2) / 1e6;
    const p = roofPlaneAreas(h.m, h.r)[0]!;
    expect.soft(p.area).toBeCloseTo(8 * left - bare, 2);
    expect.soft(p.overhang).toBeCloseTo(p.area - p.main, 6);
  });

  it(`${K}: půdorys kreslí okraj tam, kde přesah končí, ne celý přesah`, () => {
    const h = house(45, 30, 500);
    const from = tilesFrom(h);
    const view = Object.values(h.m.views)[0]!;
    const segs = drawRoofs(h.m, view).flatMap((p) => (p.kind === 'line' ? [p.points] : []));
    const over = segs.filter(([a, b]) =>
      [a!, b!].every((p) => p.x > 5999 && p.x < 7050 && p.y > -1100 && p.y < 0),
    );
    expect(over.filter((s) => s.every((p) => p.x > 6030 && p.y < from - 5))).toEqual([]);
    // Čelo přesahu (y = from) a líc štítu mezi okapem a čelem.
    const has = (a: readonly number[], b: readonly number[]) =>
      over.some((s) => {
        const near = (p: { x: number; y: number }, q: readonly number[]) =>
          Math.hypot(p.x - q[0]!, p.y - q[1]!) < 2;
        return (near(s[0]!, a) && near(s[1]!, b)) || (near(s[0]!, b) && near(s[1]!, a));
      });
    expect.soft(has([6000, from], [7000, from]), 'čelo').toBe(true);
    expect.soft(has([6000, -1000], [6000, from]), 'líc štítu').toBe(true);
    // Prkno štítu (x = 7000 až 7024) má napříč jen své čelo, spoj jeho kusů se nekreslí.
    const across = segs.filter(
      ([a, b]) => [a!, b!].every((p) => p.x > 6999 && p.x < 7050 && p.y < 3900) && Math.abs(a!.y - b!.y) < 1,
    );
    expect.soft(across).toHaveLength(1);
  });
});
