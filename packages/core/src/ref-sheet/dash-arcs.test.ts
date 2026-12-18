import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { bezierArc, path, polySegs, sheet, v } from './test-sheet.ts';

const C = v(100, 100);
const R = 20;
const DEG = 180 / (Math.PI * R);

/** Kousky čárkovaného oblouku: čárka 3 mm, mezera 1 mm po obvodu, od úhlu from (°). */
const dashes = (from: number, n: number) =>
  Array.from({ length: n }, (_, i) => [bezierArc(C, R, from + i * 4 * DEG, from + (i * 4 + 3) * DEG)]);

describe('podkladový list – čárkovaný oblouk (PM2)', () => {
  it('navrh-pdf-podklad 4.3 krok 4 / PM2: rozsekaný čárkovaný oblouk → jeden čárkovaný oblouk', () => {
    const s = cleanSheet(sheet([path(dashes(10, 12))]));
    expect(s.report).toMatchObject({ dashedArcs: 1, dashArcPieces: 12 });
    const arcs = s.items.filter((i) => i.kind === 'arc');
    expect(arcs).toHaveLength(1);
    expect(arcs[0]).toMatchObject({
      r: expect.closeTo(R, 2),
      sweep: expect.closeTo(47 * DEG, 1),
      dash: [expect.closeTo(3, 1), expect.closeTo(1, 1)],
    });
  });

  it('navrh-pdf-podklad 4.3 krok 4 / PM2: oblouk přes úhel 0 se složí taky; kousky dotčené čarami zůstanou', () => {
    const wrap = cleanSheet(sheet([path(dashes(-20, 10))]));
    expect(wrap.report.dashedArcs).toBe(1);
    // Kousky s paprsky ke středu (jako výseč lamel): konce se dotýkají jiných čar → ne čárkování.
    const rays = Array.from({ length: 8 }, (_, i) => {
      const t = ((10 + i * 4 * DEG) * Math.PI) / 180;
      return polySegs(C, v(C.x + R * Math.cos(t), C.y + R * Math.sin(t)));
    });
    const fan = cleanSheet(sheet([path(dashes(10, 8)), path(rays, { layer: 'B' })]));
    expect(fan.report.dashedArcs).toBe(0);
    expect(fan.items.filter((i) => i.kind === 'arc' && i.dash)).toHaveLength(0);
  });

  it('navrh-pdf-podklad 4.3 krok 4 / PM2 (kontrola rozdílu): kousky kreslené po směru hodin se složí stejně', () => {
    const cw = Array.from({ length: 10 }, (_, i) => [
      bezierArc(C, R, 10 + (i * 4 + 3) * DEG, 10 + i * 4 * DEG),
    ]);
    const s = cleanSheet(sheet([path(cw)]));
    expect(s.report.dashedArcs).toBe(1);
    expect(s.items.filter((i) => i.kind === 'arc')[0]).toMatchObject({ sweep: expect.closeTo(39 * DEG, 1) });
  });
});
