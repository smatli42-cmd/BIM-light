// Půdorys vlastní šablony z dílů ve 3 podrobnostech (navrh-p2b-sablony 4.5 a 8, navrh-jednotny-predmet 3.4,
// PS4 akceptační list 1–5).
import { describe, expect, it } from 'vitest';
import type { ProfileDef } from '../profile/types.ts';
import type { ItemShape, SymbolLine, SymbolShape } from '../item/types.ts';
import { ARMCHAIR, GROMMET, OCTAGON_TRAY, ROUND_TABLE, tubeTable } from '../samples/item-template-shapes.ts';
import { customShape } from './adapter.ts';
import { templatePlan } from './plan.ts';
import type { CustomTemplate, CustomTemplateDef } from './custom-types.ts';

const P = 'navrh-p2b-sablony 4.5 / PS4';
const TUBE: ProfileDef = {
  id: 'tr',
  name: 'Trubka ø 25',
  shape: { kind: 'param', form: 'tube', dims: { d: 25, t: 1.5 } },
};
const shapeOf = (d: CustomTemplateDef, p = {}): ItemShape =>
  customShape({ ...d, id: 't' } as CustomTemplate, p, { tr: TUBE });
const lines = (s: readonly SymbolShape[]) =>
  s.filter((x): x is SymbolLine => x.kind !== 'arc' && x.kind !== 'fill');
const byRole = (s: readonly SymbolShape[], role: string) => lines(s).filter((l) => l.role === role);
const span = (l: SymbolLine) => {
  const xs = l.points.map((p) => p.x);
  const ys = l.points.map((p) => p.y);
  return { w: Math.max(...xs) - Math.min(...xs), d: Math.max(...ys) - Math.min(...ys) };
};

describe(`${P}: půdorys z dílů`, () => {
  it(`${P} / 1: kulatý stůl hrubě = jeden kruh, ne čtverec obálky`, () => {
    const { coarse } = shapeOf(ROUND_TABLE).plan;
    expect(coarse).toHaveLength(1);
    const [c] = lines(coarse);
    expect(c).toMatchObject({ role: 'outline', closed: true });
    expect(c!.points.length).toBeGreaterThanOrEqual(48);
    expect(span(c!).w).toBeCloseTo(900, 0);
  });

  it(`${P} / 2: kulatý stůl střední = kruh desky, jemná + noha a patka čárkovaně`, () => {
    const { medium, fine } = shapeOf(ROUND_TABLE).plan;
    expect(lines(medium).map((l) => l.role)).toEqual(['outline']);
    const hidden = byRole(fine, 'hidden');
    expect(hidden.map((l) => Math.round(span(l).w)).sort()).toEqual([500, 80].sort());
    expect(hidden.every((l) => l.closed)).toBe(true);
  });

  it(`${P} / 3: trubkový stolek – nohy z profilu po dráze jako kroužky ø 25 jen v jemné`, () => {
    const { medium, fine } = shapeOf(tubeTable('tr')).plan;
    expect(byRole(medium, 'hidden')).toEqual([]);
    const legs = byRole(fine, 'hidden');
    expect(legs).toHaveLength(4);
    for (const l of legs) expect(span(l).w).toBeCloseTo(25, 0);
    expect(lines(medium).filter((l) => l.role === 'outline')).toHaveLength(1);
  });

  it(`${P} / 4: křeslo – hrubě obrys podle bočnic, střední boky, opěradlo a schod boku`, () => {
    const { coarse, medium, fine } = shapeOf(ARMCHAIR).plan;
    const [o] = lines(coarse);
    expect(span(o!)).toMatchObject({ w: 800, d: 800 });
    const inner = byRole(medium, 'inner');
    expect(inner.length).toBeGreaterThan(0);
    // Schod boku (z boku tvar L): čára napříč bokem v 3/10 hloubky.
    const at240 = (q: { y: number }) => Math.abs(q.y - 240) < 0.5;
    const step = inner.some((l) =>
      l.points.some(
        (q, i) => i > 0 && at240(q) && at240(l.points[i - 1]!) && Math.abs(q.x - l.points[i - 1]!.x) > 70,
      ),
    );
    expect(step).toBe(true);
    // Sedák je níž než boky a opěradlo: jeho hrany leží na jejich hranách, nic se nekreslí dvakrát.
    expect(byRole(fine, 'hidden')).toEqual([]);
  });

  it(`${P} / 5: výřez – hrubě jen lem, střední a jemná + obrys výřezu čárkovaně`, () => {
    const g = shapeOf(GROMMET).plan;
    expect(lines(g.coarse).map((l) => l.role)).toEqual(['outline']);
    const cut = byRole(g.medium, 'hidden');
    expect(cut).toHaveLength(1);
    expect(span(cut[0]!).w).toBeCloseTo(60, 0);
    const v = shapeOf(OCTAGON_TRAY).plan;
    expect(byRole(v.medium, 'hidden')[0]?.points).toHaveLength(8);
    expect(byRole(v.fine, 'hidden')).toHaveLength(1);
  });

  it(`${P} / 5: kování na čele se kreslí jen v jemné (3.4), díl pod plochou hostitele jen čárkovaně`, () => {
    const handle: CustomTemplateDef = { ...GROMMET, mounts: ['faceSide'] };
    const h = shapeOf(handle).plan;
    expect([h.coarse, h.medium]).toEqual([[], []]);
    expect(lines(h.fine).map((l) => l.role)).toEqual(['outline']);
    const box: CustomTemplateDef = {
      ...GROMMET,
      function: 'fixture',
      parts: [
        GROMMET.parts[0]!,
        {
          ...GROMMET.parts[0]!,
          id: 'm',
          name: 'Miska',
          z: '-60',
          dz: '50',
          dx: '40',
          dy: '40',
          x: '15',
          y: '15',
        },
      ],
    };
    const b = shapeOf(box).plan;
    expect(lines(b.coarse)).toHaveLength(1);
    expect(byRole(b.medium, 'hidden')).toEqual([]);
    expect(byRole(b.fine, 'hidden')).toHaveLength(1);
  });

  it(`${P} / 8: tvary nesou jen roli čáry (pero a typ čáry dá funkce grafiky)`, () => {
    for (const d of [ROUND_TABLE, ARMCHAIR, tubeTable('tr'), GROMMET, OCTAGON_TRAY])
      for (const s of Object.values(shapeOf(d).plan).flat())
        expect(Object.keys(s).sort()).toEqual(['closed', 'points', 'role']);
  });
});

describe(`${P}: díl s nulovou plochou průmětu`, () => {
  it(`${P} / kontrola rozdílu: plochý díl (dy = 0) kresbu neshodí a do obrysu nepatří`, () => {
    const base = { name: 'd', role: 'korpus', z: 0, dz: 100, r: 0, cut: false } as const;
    const plan = templatePlan(
      [
        { ...base, part: 'a', x: 0, y: 0, dx: 500, dy: 400 },
        { ...base, part: 'b', x: 100, y: 200, dx: 300, dy: 0 },
        { ...base, part: 'c', x: 600, y: 200, dx: 0, dy: 0 },
        {
          ...base,
          part: 'e',
          x: 0,
          y: 0,
          dx: 0,
          dy: 0,
          kind: 'extrusion',
          pieces: [
            {
              a: [
                { x: 9, y: 9, z: 0 },
                { x: 20, y: 9, z: 0 },
                { x: 30, y: 9, z: 0 },
              ],
              b: [
                { x: 9, y: 9, z: 50 },
                { x: 20, y: 9, z: 50 },
                { x: 30, y: 9, z: 50 },
              ],
            },
          ],
        },
      ],
      'free',
      false,
    );
    expect(plan.coarse).toHaveLength(1);
    expect(plan.fine.every((l) => !('points' in l) || l.points.length >= 2)).toBe(true);
  });
});
