import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { openingCutters } from '../opening/cutters.ts';
import { fixture } from '../testing/fixture.ts';
import { wallJunction } from '../junction/wall.ts';
import { fillPlanSlice } from './cut.ts';
import { fillPlace } from './place.ts';

function setup(template = 'okno-1k') {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(5000, 0));
  const [o, t] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref' });
  const op = () => f.model.openings[o as string]!;
  return { f, w, o: o as string, t: t as string, op };
}

const area = (pts: { x: number; y: number }[]) =>
  Math.abs(
    pts.reduce((s, a, i) => {
      const b = pts[(i + 1) % pts.length]!;
      return s + a.x * b.y - b.x * a.y;
    }, 0),
  ) / 2;

describe('katalog okna-dveře 6, 10, 11: osazení, tvar a ostění', () => {
  it('katalog okna-dveře 6: osazení – střed, od vnějšího líce, k vnitřnímu líci', () => {
    const { f, t, op } = setup();
    expect(fillPlace(f.model, op())!.frameDepth).toBe(125); // (300 − 50) / 2, rám okna 50 × 50
    f.run('windowType.update', { typeId: t, placement: { ref: 'exterior', offset: 40 } });
    expect(fillPlace(f.model, op())!.frameDepth).toBe(40);
    f.run('windowType.update', { typeId: t, placement: { ref: 'interior', offset: 0 } });
    expect(fillPlace(f.model, op())!.frameDepth).toBe(250);
  });

  it('katalog okna-dveře 11 (obrázek uživatele 2026-12-10): zalomené ostění vně rozšíří otvor u líce o ozub do stěny', () => {
    const { f, t, op, w } = setup();
    const lv = 1000;
    expect(fillPlanSlice(f.model, op(), lv)).toBeNull(); // rovné ostění = běžný otvor
    f.run('windowType.update', {
      typeId: t,
      placement: { ref: 'exterior', offset: 60 },
      reveals: { exterior: { kind: 'rebate', width: 50, depth: 60, top: false } },
    });
    const s = fillPlanSlice(f.model, op(), lv)!;
    const xs = s.poly.map((p) => p.x);
    expect(Math.min(...xs)).toBe(-50);
    expect(Math.max(...xs)).toBe(950);
    // Otvor 900 × 300 a dva ozuby 50 × 60 do stěny u vnějšího líce.
    expect(area(s.poly)).toBeCloseTo(900 * 302 + 2 * 50 * 61, -1);
    const j = wallJunction(f.model, f.wall(w));
    const total = j.layers.flat().reduce((sum, piece) => sum + area([...piece]), 0);
    expect(total).toBeCloseTo(5000 * 300 - 900 * 300 - 2 * 50 * 60, -2);
  });

  it('katalog okna-dveře 11: šikmé ostění uvnitř rozšíří otvor u vnitřního líce', () => {
    const { f, t, op } = setup();
    f.run('windowType.update', {
      typeId: t,
      placement: { ref: 'exterior', offset: 0 },
      reveals: { interior: { kind: 'splay', width: 100 } },
    });
    const s = fillPlanSlice(f.model, op(), 1000)!;
    const xs = s.poly.map((p) => p.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([-100, 1000]);
  });

  it('katalog okna-dveře 10: půlkruhové okno řeže stěnu schodovitě po pásech, obdélník jedním hranolem', () => {
    const rect = setup();
    expect(openingCutters(rect.f.model, rect.op(), rect.f.wall(rect.w))).toHaveLength(1);
    const arch = setup('okno-oblouk');
    const cs = openingCutters(arch.f.model, arch.op(), arch.f.wall(arch.w));
    expect(cs.length).toBeGreaterThan(8);
    expect(cs[0]!.bottom).toBe(900);
    expect(cs[cs.length - 1]!.top).toBe(900 + 1800);
  });
});
