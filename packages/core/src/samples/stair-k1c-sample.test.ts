// Scéna etapy K1c (navrh-schodiste-2 část 2.4 bod 3, doplněk E8; ČSN 73 4130): zabíhavé stupně ve stopě po
// zónách – L, U, zkosený roh, stísněné L s nálezem a opravami, zábradlí po vnějším okraji.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { stairRailings } from '../railing/geometry.ts';
import { railingPath, railingPieces } from '../railing/path.ts';
import { stairChecks } from '../stair/checks.ts';
import { stairTurns } from '../stair/footprint-turn.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { buildSample, findSample } from './index.ts';

const P = 'navrh-schodiste-2 / K1c';
function scene() {
  const m = buildSample(findSample('schodiste-zabihave-zony')!, sequentialIds());
  return { m, stairs: allStairs(m) };
}
const geo = (m: ReturnType<typeof scene>['m'], s: ReturnType<typeof scene>['stairs'][number]) => {
  const g = stairGeometry(m, s);
  if (typeof g === 'string') throw new Error(g);
  return g;
};

describe(`${P}: scéna schodiste-zabihave-zony`, () => {
  it(`${P}: čtyři schodiště po zónách, každé jedna zabíhavá zóna; tři drží ČSN 130 mm`, () => {
    const { m, stairs } = scene();
    expect(stairs).toHaveLength(4);
    for (const s of stairs) {
      expect(s.footprintFrom).toBe('zones');
      expect(s.footprint.map((z) => z.kind)).toEqual(['flight']);
      expect(stairTurns(s.footprint).map((t) => t.kind)).toEqual(['winders']);
    }
    const narrow = stairs.map((s) => geo(m, s).skeleton.flights[0]!.narrowest!);
    expect(narrow.slice(0, 3).every((n) => n >= 130)).toBe(true);
    expect(narrow[3]).toBeLessThan(130);
  });

  it(`${CSN}: stísněné L – nález „nejužší zabíhavý stupeň“ s opravami podesta / metoda rozvinutí`, () => {
    const { m, stairs } = scene();
    const s = stairs[3]!;
    const f = stairChecks(m, s, geo(m, s)).find((c) => c.key === 'winders');
    expect(f?.ok).toBe(false);
    expect(f?.fixes?.map((x) => [x.command, x.args])).toEqual([
      ['stair.setFootprint', { stairId: s.id, turn: 1, as: 'landing' }],
      ['stair.update', { stairId: s.id, winderMethod: 'developed' }],
    ]);
  });

  it(`${P}: zábradlí po vnějším okraji zabíhavé zóny jde přes vnější roh (ne úhlopříčkou)`, () => {
    const { m, stairs } = scene();
    const s = stairs[0]!;
    const g = geo(m, s);
    const outer = g.skeleton.flights[0]!.right;
    const corner = outer[1]!;
    const pts = stairRailings(m, s.id).flatMap((r) => {
      const pc = railingPieces(m, r);
      return typeof pc === 'string' ? [] : railingPath(pc);
    });
    expect(pts.some((p) => Math.hypot(p.x - corner.x, p.y - corner.y) < 120)).toBe(true);
  });
});

const CSN = 'ČSN 73 4130';
