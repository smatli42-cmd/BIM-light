// Přichytávání nábytku (připomínka uživatele 2026-12-11): skříň se při přesunu přichytí k líci stěny
// (záda) a k jiné skříni (bok k boku, zarovnaná čela); Revit / Archicad.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { allWalls } from '../wall/queries.ts';
import { placeCabinetAt } from './place.ts';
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

const R = 'zkouška 2026-12-28 / vložení nábytku u rohu';

describe(R, () => {
  /** Místnost a vnitřní líce jejích stěn. */
  function room() {
    const f = fixture();
    const typeId = Object.keys(f.model.wallTypes)[0]!;
    f.run('wall.rectangle', { storeyId: f.storeyId, typeId, a: vec(0, 0), b: vec(4200, 3000) });
    const xs = allWalls(f.model).map((w) => wallFootprint(f.model, w));
    const inner = (axis: 'x' | 'y') => {
      const v = [...new Set(xs.flat().map((p) => Math.round(p[axis])))].sort((a, b) => a - b);
      return [v[1]!, v[2]!] as const;
    };
    return { m: f.model, id: f.storeyId, x: inner('x'), y: inner('y') };
  }

  it(`${R}: kus širší než místo mezi bodem a rohem dosedne na líc boční stěny, nevjede do ní`, () => {
    const { m, id, x, y } = room();
    const left = placeCabinetAt(m, id, vec(x[0] + 700, y[1] - 100), 3150, 560);
    expect(left.position.x).toBeCloseTo(x[0], 4);
    expect(left.position.y).toBeCloseTo(y[1] - 560, 4);
    const right = placeCabinetAt(m, id, vec(x[1] - 200, y[1] - 100), 1200, 600);
    expect(right.position.x + 1200).toBeCloseTo(x[1], 4);
    // Bod pro příkaz je střed šířky, takže příkaz postaví totéž.
    expect(right.point.x).toBeCloseTo(x[1] - 600, 4);
  });

  it(`${R}: uprostřed stěny se nic neposune a kus delší než stěna zůstane u bodu`, () => {
    const { m, id, x, y } = room();
    const mid = (x[0] + x[1]) / 2;
    expect(placeCabinetAt(m, id, vec(mid, y[1] - 100), 1200, 600).position.x).toBeCloseTo(mid - 600, 4);
    expect(placeCabinetAt(m, id, vec(mid, y[1] - 100), 5000, 600).position.x).toBeCloseTo(mid - 2500, 4);
  });
});
