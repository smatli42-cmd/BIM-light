// Připíchnutá přední hrana stupně na zabíhavém rameni (fronta K1a-3, navrh-schodiste-2 část 2.4 bod 2).
import { describe, expect, it } from 'vitest';
import { cross, dist, norm, sub, vec, type Vec2 } from '../geometry/index.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { testEditor } from './test-editor.ts';

const ZONE = {
  kind: 'flight',
  left: [vec(0, 1000), vec(2500, 1000), vec(2500, 3500)],
  right: [vec(0, 0), vec(3500, 0), vec(3500, 3500)],
  risers: null,
};

function stair() {
  const e = testEditor();
  e.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = e.call<string[]>('stair.create', { storeyId: e.storeyId, footprint: [ZONE] });
  const flight = () => {
    const g = stairGeometry(e.model(), allStairs(e.model())[0]!);
    if (typeof g === 'string') throw new Error(g);
    return { f: g.skeleton.flights[0]!, steps: g.skeleton.steps, notes: g.skeleton.notes };
  };
  return { e, id, flight };
}

/** Vzdálenost bodu od přímky. */
const off = (p: Vec2, [a, b]: Vec2[]) => Math.abs(cross(norm(sub(b!, a!)), sub(p, a!)));

describe('fronta K1a-3: připíchnutá hrana stupně v zabíhavém rameni', () => {
  // Hrana v rovné části před lomem a kosá hrana v lomu (posunutá o pár cm proti spočítané).
  for (const [name, step, shift] of [
    ['v rovné části', 3, vec(40, 0)],
    ['v lomu', 9, vec(25, 25)],
  ] as const)
    it(`fronta K1a-3: hrana ${name} leží na zadané přímce, ostatní stupně se rozdělí mezi pevné hrany`, () => {
      const { e, id, flight } = stair();
      const before = flight();
      const front = before.steps[step - 1]!.front;
      const line = front.map((p) => vec(p.x + shift.x, p.y + shift.y));
      e.call('stair.setStep', { stairId: id, step, riserLine: line });
      const now = flight();
      expect(now.notes).toEqual([]);
      const [l, r] = now.steps[step - 1]!.front;
      expect(off(l, line)).toBeLessThan(0.01);
      expect(off(r, line)).toBeLessThan(0.01);
      expect(dist(l, front[0])).toBeGreaterThan(10);
      // Začátek a konec zóny stojí, počet stupňů se nemění a mezi pevnými hranami je b stejné.
      expect(now.f.edges.length).toBe(before.f.edges.length);
      expect(dist(now.f.edges.at(-1)![0], before.f.edges.at(-1)![0])).toBeLessThan(0.5);
      const g = now.steps.flatMap((s) => (s.going === null ? [] : [s.going]));
      const [low, up] = [g.slice(0, step - 1), g.slice(step - 1)];
      expect(Math.max(...low) - Math.min(...low)).toBeLessThan(2.5);
      expect(Math.max(...up) - Math.min(...up)).toBeLessThan(2.5);
      expect(low[0]).toBeGreaterThan(up[0]! + 1);
    });

  it('fronta K1a-3: hranu mimo zónu a hranu, za kterou by se další stupně nevešly, příkaz odmítne', () => {
    const { e, id } = stair();
    for (const line of [
      [vec(-900, 0), vec(-900, 1000)],
      [vec(2500, 3499), vec(3500, 3499)],
    ]) {
      const r = e.raw('stair.setStep', { stairId: id, step: 3, riserLine: line });
      expect(r.ok, JSON.stringify(line)).toBe(false);
      expect(r.error?.message).toMatch(/připíchnutá hrana stupně 3 nejde dodržet/);
    }
  });
});
