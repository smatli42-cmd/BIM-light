import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { wallJunction } from '../junction/wall.ts';
import { clearInSection } from '../reveal/section.ts';
import { sectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { wallSection } from '../wall/queries.ts';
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

  it('katalog okna-dveře 10: řez podél stěny půlkruhovým oknem má přesný oblouk (O1, dřív schody po pásech)', () => {
    const hole = (template: string) => {
      const { f, op, w } = setup(template);
      // Rovina řezu středem tloušťky stěny, pohled kolmo na ni.
      const { ref, opp } = wallSection(f.model, f.wall(w)).faces;
      const y = (ref + opp) / 2;
      const cut = { kind: 'section', points: [vec(-500, y), vec(5500, y)], depth: null };
      return clearInSection(f.model, f.wall(w), op(), sectionFrame(cut as unknown as Section));
    };
    expect(hole('okno-1k').map((r) => r.outer.length)).toEqual([4]);
    const ring = hole('okno-oblouk')[0]?.outer;
    const zs = ring!.map((q) => q.y);
    expect([Math.min(...zs), Math.max(...zs)]).toEqual([900, 900 + 1800]);
    const xs = ring!.map((q) => q.x);
    const w = Math.max(...xs) - Math.min(...xs);
    // Obdélník pod půlkruhem + půlkruh z 24 úseček.
    const half = 12 * (w / 2) ** 2 * Math.sin(Math.PI / 24);
    expect(area([...ring!])).toBeCloseTo(w * (1800 - w / 2) + half, 0);
  });
});
