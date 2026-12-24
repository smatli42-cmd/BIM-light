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
    // Výkresy (T1b): vrstevnice po metru, řez s průběhem terénu a kóty RT u domu z terénu.
    c.ai.call('display.setItems', {
      viewId: c.viewId,
      items: { 'terrain.contour': { options: { step: '1' } } },
    });
    const [cut] = c.ai.call<string[]>('section.create', { start: { x: -8000, y: 2000 }, end: { x: 14_000, y: 2000 } }); // prettier-ignore
    const profile = c.ai.call<{ points: [number, number][] }>('terrain.profile', { sectionId: cut, step: 2000 }); // prettier-ignore
    expect(profile.points[4]).toEqual([8000, -500]);
    expect(c.ai.call('terrain.profile', { start: { x: 0, y: 0 }, end: { x: 4000, y: 0 }, step: 4000 })).toEqual({ points: [[0, -500], [4000, -300]] }); // prettier-ignore
    const [mark] = c.ai.call<string[]>('planLevelDim.create', { storeyId: c.storeyId, point: { x: 6300, y: 4300 }, marker: 'circle' }); // prettier-ignore
    const marks = () => c.ai.call<{ id: string; rt: number; rtSource: string }[]>('planLevelDim.list', {});
    expect(marks()).toMatchObject([{ id: mark, rt: -185, rtSource: 'terrain' }]);
    expect(c.ai.call<string[]>('levelDim.terrain', { sectionId: cut })).toHaveLength(1);
    expect(c.ai.call<{ text: string }[]>('levelDim.list', { sectionId: cut })[0]?.text).toBe('RT=-0,185');
    c.ai.call('planLevelDim.update', { levelDimId: mark, rt: 0 });
    expect(c.ai.call<{ kind: string }[]>('model.check', {}).map((i) => i.kind)).toContain('terrainRt');
    c.ai.call('terrain.delete', {});
    expect(() => at(0)).toThrow(/není terén/);
  });
});
