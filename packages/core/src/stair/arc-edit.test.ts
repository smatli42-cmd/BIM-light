// Úpravy ramene po oblouku (etapa K4a; U6 bod 4 – hranice jdou upravovat): úchopy konce a okrajů, příkaz
// setFootprint › sweep / inner / outer, oprava úzkého stupně u zrcadla (vyzkoušená nanečisto, jde provést).
import { describe, expect, it } from 'vitest';
import { dist, vec } from '../geometry/index.ts';
import { stairFindings } from './checks.ts';
import { arcZone, type StairFlightZone } from './footprint.ts';
import { arcGrips, dragArcGrip, resizeArc } from './footprint-grips-arc.ts';
import { dragFootprintGrip, footprintGrips } from './footprint-grips.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { testEditor } from './test-editor.ts';

const N = 'navrh-schodiste-2 / K4 – U6 bod 4';
const C = vec(0, 0);
const z = arcZone({ center: C, sweep: 270 }, vec(400, 0), vec(1300, 0), null) as StairFlightZone & {
  arc: { center: typeof C; sweep: number };
};

describe(`${N}: úchopy a úpravy ramene po oblouku`, () => {
  it(`${N}: tři úchopy – konec mění úhel (začátek stojí), okraje mění poloměr`, () => {
    const g = arcGrips(z);
    expect(g.map((x) => x.kind)).toEqual(['arc-end', 'arc-inner', 'arc-outer']);
    const end = dragArcGrip(z, 'arc-end', vec(0, -850)); // paprsek −y = 270° doleva
    expect(end.arc?.sweep).toBeCloseTo(270, 6);
    const less = dragArcGrip(z, 'arc-end', vec(-850, 0));
    expect(less.arc?.sweep).toBeCloseTo(180, 6);
    expect(less.left[0]).toEqual(z.left[0]);
    const inner = dragArcGrip(z, 'arc-inner', vec(0, 600));
    expect(dist(inner.left[0]!, C)).toBe(600);
    expect(dist(inner.right[0]!, C)).toBe(1300);
    const tooFar = dragArcGrip(z, 'arc-inner', vec(0, 1290));
    expect(dist(tooFar.left[0]!, C)).toBe(1200); // aspoň 100 mm šířka
    const outer = dragArcGrip(z, 'arc-outer', vec(0, 1500));
    expect(dist(outer.right[0]!, C)).toBe(1500);
  });

  it(`${N}, kontrola rozdílu K4a: tažení konce přes počátek úhel nepřeklopí, úzký okraj úchop nezmění`, () => {
    const big = arcZone({ center: C, sweep: 350 }, vec(400, 0), vec(1300, 0), null) as typeof z;
    // Kousek za počátkem (paprsek +x, +2°) – pokračuje do druhé otáčky (362°), nepřeskočí na 2°.
    const past = dragArcGrip(big, 'arc-end', vec(850 * Math.cos(0.035), 850 * Math.sin(0.035)));
    expect(past.arc?.sweep).toBeCloseTo(362, 0);
    const small = arcZone({ center: C, sweep: 10 }, vec(400, 0), vec(1300, 0), null) as typeof z;
    const before = dragArcGrip(small, 'arc-end', vec(850 * Math.cos(-0.05), 850 * Math.sin(-0.05)));
    expect(before.arc?.sweep).toBe(1);
    const thin = arcZone({ center: C, sweep: 90 }, vec(30, 0), vec(110, 0), null) as typeof z;
    expect(dragArcGrip(thin, 'arc-inner', vec(0, 25))).toBe(thin);
  });

  it(`${N}: pravá zatáčka – úchopy na správné straně, konec mění úhel se záporným znaménkem`, () => {
    const r = arcZone({ center: C, sweep: -270 }, vec(1300, 0), vec(400, 0), null) as typeof z;
    const g = arcGrips(r);
    // Polovina oblouku doprava (−135°): úchopy okrajů leží ve třetím kvadrantu.
    expect(g[1]!.point.x).toBeLessThan(0);
    expect(g[1]!.point.y).toBeLessThan(0);
    expect(dist(g[1]!.point, C)).toBeCloseTo(400, 6);
    expect(dist(g[2]!.point, C)).toBeCloseTo(1300, 6);
    const half = dragArcGrip(r, 'arc-end', vec(-850, 0));
    expect(half.arc?.sweep).toBeCloseTo(-180, 6);
    const inner = dragArcGrip(r, 'arc-inner', vec(0, 600));
    expect(dist(inner.right[0]!, C)).toBe(600);
  });

  it(`${N}: úchopy jdou přes společný úchop stopy (footprintGrips / dragFootprintGrip)`, () => {
    const grips = footprintGrips([z]);
    expect(grips).toHaveLength(3);
    const r = dragFootprintGrip([z], grips[0]!, vec(-850, 0));
    expect(typeof r !== 'string' && r[0]?.kind === 'flight' && r[0].arc?.sweep).toBeCloseTo(180, 6);
  });

  it(`${N}: resizeArc – směr otáčení zůstane, konce se dopočítají`, () => {
    const right = arcZone({ center: C, sweep: -200 }, vec(1300, 0), vec(400, 0), null);
    const r = resizeArc(right as typeof z, { sweep: 120, inner: 500 });
    expect(r.arc?.sweep).toBe(-120);
    expect(dist(r.right[0]!, C)).toBe(500);
    expect(dist(r.right[1]!, C)).toBeCloseTo(500, 6);
  });

  for (const turn of ['left', 'right'] as const)
    it(`${N}, ČSN 73 4130: úzký stupeň u zrcadla (${turn}) – oprava vnitřním poloměrem jde provést a nález zmizí`, () => {
      const e = testEditor();
      e.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
      const [id] = e.call<string[]>('stair.createPreset', {
        storeyId: e.storeyId,
        shape: 'curved',
        origin: vec(1300, 0),
        direction: 90,
        turn,
        width: 1100,
        radius: 200,
      });
      const s = () => allStairs(e.model()).find((x) => x.id === id)!;
      const g = stairGeometry(e.model(), s());
      if (typeof g === 'string') throw new Error(g);
      const f = stairFindings(e.model(), s(), g).find((x) => x.key === 'winders');
      expect(f?.text).toMatch(/u vnitřního okraje/);
      const fix = f?.fixes?.find((x) => 'inner' in x.args);
      expect(fix).toBeTruthy();
      e.call(fix!.command, fix!.args);
      const g2 = stairGeometry(e.model(), s());
      if (typeof g2 === 'string') throw new Error(g2);
      expect(stairFindings(e.model(), s(), g2).some((x) => x.key === 'winders')).toBe(false);
      expect(() => e.call('stair.setFootprint', { stairId: id, zone: 1, length: 2000 })).toThrow();
      expect(() => e.call('stair.setFootprint', { stairId: id, zone: 1, sweep: 200 })).not.toThrow();
      // Konce ramene po oblouku se počítají – poslané left / right se nezahodí potichu, ale odmítnou.
      const zone = s().footprint[0] as StairFlightZone;
      expect(() =>
        e.call('stair.setFootprint', { stairId: id, zone: 1, left: zone.left, right: zone.right }),
      ).toThrow(/sweep/);
    });
});
