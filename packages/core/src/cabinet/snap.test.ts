// Přichytávání nábytku (připomínka uživatele 2026-12-11): skříň se při přesunu přichytí k líci stěny
// (záda) a k jiné skříni (bok k boku, zarovnaná čela); Revit / Archicad.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { snapCabinetMove } from './snap.ts';

const N = 'nábytek – přichytávání (připomínka 2026-12-11)';

function scene() {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(4000, 0));
  const make = (x: number) =>
    f.run('cabinet.create', { wallId: w, point: vec(x, -400), width: 600, height: 2000, depth: 600 })[0]!;
  return { f, a: make(1000), b: make(2000) };
}

describe(N, () => {
  it(`${N} 1: skříň odtažená kousek od stěny se vrátí zády k líci, podél stěny jde volně`, () => {
    const { f, b } = scene();
    const v = snapCabinetMove(f.model, [b], vec(150, -40), 100);
    expect(v.y).toBeCloseTo(0, 6);
    expect(v.x).toBeCloseTo(150, 6);
  });

  it(`${N} 2: skříň u jiné skříně se přichytí bokem k boku`, () => {
    const { f, b } = scene();
    // A zabírá x 700–1300, B 1700–2300; posun −370 nechá mezeru 30 mm → přichytí se na −400.
    const v = snapCabinetMove(f.model, [b], vec(-370, 0), 100);
    expect(v.x).toBeCloseTo(-400, 6);
    expect(v.y).toBeCloseTo(0, 6);
  });

  it(`${N} 3: daleko od hran se posun nemění`, () => {
    const { f, b } = scene();
    const v = snapCabinetMove(f.model, [b], vec(0, -1500), 100);
    expect(v).toEqual(vec(0, -1500));
  });
});
