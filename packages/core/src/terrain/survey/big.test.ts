// Rychlost velkého zaměření (docs/navrh-teren.md kap. 5): 40 000 bodů ve výkresu i v síti.
import { describe, expect, it } from 'vitest';
import { inventedPoints, surveyDxf, surveyTxt } from '../../samples/zamereni-ukazka.ts';
import { openSurvey, readSurvey } from './read.ts';
import { terrainMesh } from './surface.ts';

const hill = (e: number, n: number) => 250 + Math.sin(e / 90) * 4 + Math.cos(n / 70) * 3;

describe('navrh-teren kap. 5: velké zaměření', () => {
  it('navrh-teren kap. 5: 10 000 bodů z DXF se přečte a zasíťuje do pár sekund', () => {
    const points = inventedPoints([-700_000, -1_060_000], hill, { cols: 100, rows: 100, step: 4 });
    const t0 = Date.now();
    const r = readSurvey(openSurvey(surveyDxf(points)), { ground: hill });
    expect(r.points.filter((p) => !p.state)).toHaveLength(10_000);
    const mesh = terrainMesh({ id: 't', status: 'existing', sources: [{ id: 's', kind: 'points', origin: 'other', fetched: '2026-12-25', file: 'x', points: r.points, reading: r.reading }] }); // prettier-ignore
    const t2 = Date.now();
    expect(mesh?.triangles.length).toBeGreaterThan(19_000);
    expect(t2 - t0).toBeLessThan(15_000);
  });

  it('navrh-teren kap. 5: nad 40 000 bodů se rovná místa zředí a výška zůstane do 2 cm', () => {
    const points = inventedPoints([-700_000, -1_060_000], hill, { cols: 220, rows: 200, step: 1 }).map((p) => ({ ...p, z: Math.round(hill(p.e, p.n) * 100) / 100 })); // prettier-ignore
    const r = readSurvey(openSurvey(surveyTxt(points)));
    expect(r.ask).toBeUndefined();
    expect(r.points.length).toBeLessThanOrEqual(40_000);
    expect(r.facts.thinned).toBe(44_000 - r.points.length);
    const mesh = terrainMesh({ id: 't', status: 'existing', maxEdge: 1000, sources: [{ id: 's', kind: 'points', origin: 'other', fetched: '2026-12-25', file: 'x', points: r.points, reading: r.reading }] })!; // prettier-ignore
    const worst = points.reduce((m, p) => Math.max(m, Math.abs((mesh.heightAt(p.e, p.n) ?? 0) - p.z)), 0);
    expect(worst).toBeLessThanOrEqual(0.0201);
  });
});
