// Migrace 76 → 77 (rozhodnutí uživatele 2026-12-08): materiál dostane λ, ρ, c, μ – z knihovny orientační
// hodnoty, jinak null; hodnoty, které už jsou, zůstanou. Staré kroky vlastnosti nedávají (otisky 03-3).
import { describe, expect, it } from 'vitest';
import { beforePhysics, projectV76toV77 } from './migrate-v76.ts';

const mat = (extra: Record<string, unknown>) => ({ name: 'M', color: '#ffffff', ...extra });

describe('STAV-materialy / migrace 76 → 77: fyzikální vlastnosti materiálu', () => {
  it('materiál z knihovny dostane hodnoty knihovny, vlastní materiál null', () => {
    const out = projectV76toV77({
      materials: {
        a: mat({ source: { libraryId: 'bim-light-basic', itemId: 'concrete', version: 1 } }),
        b: mat({}),
        c: mat({ source: { libraryId: 'bim-light-beams', itemId: 'mat-steel-s235', version: 1 } }),
      },
    })['materials'] as Record<string, Record<string, unknown>>;
    expect(out['a']).toMatchObject({ lambda: 1.3, density: 2200, heatCapacity: 1020, mu: 23 });
    expect(out['b']).toMatchObject({ lambda: null, density: null, heatCapacity: null, mu: null });
    expect(out['c']).toMatchObject({ lambda: 50, mu: null });
  });

  it('hodnota, která už v datech je, zůstane', () => {
    const out = projectV76toV77({
      materials: { a: mat({ lambda: 0.5, source: { libraryId: 'bim-light-basic', itemId: 'concrete' } }) },
    })['materials'] as Record<string, Record<string, unknown>>;
    expect(out['a']).toMatchObject({ lambda: 0.5, density: 2200 });
  });

  it('kontrola kroku: barvy se srovnají na #rrggbb, aby šel materiál dál upravovat', () => {
    const out = projectV76toV77({
      materials: {
        a: mat({ color: '#AbC', lineColor: 'black', fillColor: '#112233' }),
        b: mat({ color: 'zelená' }),
      },
    })['materials'] as Record<string, Record<string, unknown>>;
    expect(out['a']).toMatchObject({ color: '#AAbbCC', lineColor: null, fillColor: '#112233' });
    expect(out['b']).toMatchObject({ color: '#c8c8c8', lineColor: null, fillColor: null });
  });

  it('starý krok obalený beforePhysics vrátí materiály bez λ, ρ, c, μ', () => {
    const step = () => ({ materials: { a: mat({ lambda: 1, density: 2, heatCapacity: 3, mu: 4 }) } });
    expect(beforePhysics(step)({})).toEqual({ materials: { a: mat({}) } });
  });
});
