// Scénář AI: terén z výšek, dům na svahu, výška u rohu domu a změna ±0,000 (navrh-teren kap. 4, etapa T1a).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Height {
  z: number | null;
  bpv: number | null;
  slopePercent: number | null;
  slopeToward: string | null;
}

describe('navrh-teren T1a: AI založí terén, zeptá se na výšku a posadí dům', () => {
  it('stejný výsledek jako průvodce, všechno jde vzít zpět', () => {
    const c = start();
    room(c);
    c.ai.call('terrain.create', {
      grid: { x0: -741_620, y0: -1_044_020, step: 10, cols: 5, rows: 5, elevations: Array.from({ length: 25 }, (_, i) => 249 + (i % 5) * 0.5), fetched: '2026-12-23' }, // prettier-ignore
      georef: { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 },
      parcels: [{ number: '12/3', cadastre: 727_164, areaM2: 200, rings: [[[-741_610, -1_044_010], [-741_590, -1_044_010], [-741_590, -1_043_990]]] }], // prettier-ignore
    });
    const at = (x: number) => c.ai.call<Height>('terrain.heightAt', { point: { x, y: 0 } });
    expect(at(0)).toMatchObject({ z: 0, bpv: 250, slopePercent: 5, slopeToward: 'k západu' });
    expect(at(10_000).z).toBeCloseTo(500, 3);
    // Dům výš o půl metru: ±0,000 se zvedne, terén vůči domu klesne.
    c.ai.call('project.setGeoreference', {
      sjtskY: 741_600,
      sjtskX: 1_044_000,
      rotationDeg: 0,
      elevationBpv: 250.5,
    });
    expect(at(0)).toMatchObject({ z: -500, bpv: 250 });
    const summary = c.ai.call<{ sources: { id: string; origin: string }[] }>('terrain.summary');
    expect(summary.sources).toHaveLength(1);
    expect(c.ai.call<{ number: string }[]>('site.parcels')[0]).toMatchObject({ number: '12/3' });
    const view = must(c.ai.call<{ id: string }[]>('view3d.list')[0]);
    c.ai.call('view3d.setTerrain', { viewId: view.id, contours: false, around: 50 });
    expect(must(c.ai.call<{ terrain: unknown }[]>('view3d.list')[0]).terrain).toMatchObject({
      contours: false,
      around: 50,
    });
    c.ai.call('terrain.delete', {});
    expect(() => at(0)).toThrow(/není terén/);
  });
});
