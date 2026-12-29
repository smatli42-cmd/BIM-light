// Šablony předmětů P2 (STAV-predmety P2, akceptační list 5; návrh volného nábytku 4.3 / 4.4).
import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './templates/index.ts';
import { fullParams, paramsProblem, type ItemTemplate } from './templates/spec.ts';
import type { ItemParams } from './types.ts';

const N = 'STAV-predmety P2 5';
const build = (t: ItemTemplate, p: ItemParams = {}) => t.build(fullParams(t, p));

describe(N, () => {
  it(`${N}: výchozí rozměry podle návrhu 4.3`, () => {
    const size = (id: keyof typeof TEMPLATES) => {
      const s = build(TEMPLATES[id]);
      return [s.width, s.depth, s.height];
    };
    expect(size('armchair')).toEqual([800, 850, 800]);
    expect(size('cornerSofa')).toEqual([2600, 1800, 800]);
    expect(size('coffeeTable')).toEqual([1000, 600, 400]);
    expect(size('desk')).toEqual([1400, 700, 740]);
    expect(size('nightstand')).toEqual([450, 400, 500]);
    expect(size('dresser')).toEqual([1200, 450, 800]);
    expect(size('tvStand')).toEqual([1600, 400, 500]);
  });

  it(`${N}: rohová pohovka – hrubá značka je obrys tvaru L (6 vrcholů), lehátko do hloubky 1800`, () => {
    const s = build(TEMPLATES.cornerSofa);
    const [outline] = s.plan.coarse;
    expect(outline!.kind === undefined && outline!.points).toHaveLength(6);
    expect(Math.max(...s.boxes.map((b) => b.y + b.dy))).toBe(1800);
  });

  it(`${N}: komoda – čela zásuvek řady × sloupce, střední značka = obrys + líc čel`, () => {
    const s = build(TEMPLATES.dresser, { rows: 3, cols: 2 });
    expect(s.boxes.filter((b) => b.role === 'fronts')).toHaveLength(6);
    expect(s.plan.medium).toHaveLength(2);
    expect(s.plan.fine.length).toBeGreaterThan(s.plan.medium.length);
  });

  it(`${N}: psací stůl s kontejnerem a bez – kontejner je těleso i čárkovaná značka`, () => {
    const withC = build(TEMPLATES.desk);
    const without = build(TEMPLATES.desk, { drawers: false });
    expect(withC.boxes.length).toBe(without.boxes.length + 1);
    expect(withC.plan.medium.length).toBe(without.plan.medium.length + 1);
  });

  it(`${N}: nesouhlasící parametry odmítne česky`, () => {
    expect(paramsProblem(TEMPLATES.armchair, { width: 600, armWidth: 150 })).toMatch(/Křeslo: sedák/);
    expect(paramsProblem(TEMPLATES.cornerSofa, { chaiseDepth: 1200, depth: 1100 })).toMatch(/lehátko/);
    expect(paramsProblem(TEMPLATES.dresser, { height: 500, rows: 5 })).toMatch(/Komoda: čelo zásuvky/);
    expect(paramsProblem(TEMPLATES.tvStand, { width: 800, cols: 4 })).toMatch(/TV stolek: sloupec/);
    expect(paramsProblem(TEMPLATES.desk, { width: 900 })).toMatch(/Psací stůl/);
    expect(paramsProblem(TEMPLATES.nightstand, { base: 'kolečka' })).toMatch(/povolené hodnoty/);
  });

  // Každá šablona zvlášť: tvary všech dohromady trvají přes 10 s a na zatíženém počítači narazily na časový limit.
  it.each(Object.values(TEMPLATES).map((t) => [t.id, t] as const))(
    `${N}: kontrola rozdílu – krajní hodnoty: co kontrola pustí, dá tělesa kladná a uvnitř obálky: %s`,
    (_id, t) => {
      for (const spec of t.params.filter((x) => x.min !== undefined))
        for (const v of [spec.min, spec.max] as number[]) {
          const p = { [spec.key]: v };
          if (paramsProblem(t, p)) continue;
          const s = build(t, p);
          for (const b of s.boxes) {
            const where = `${t.id} ${spec.key}=${v} ${b.role}`;
            expect(Math.min(b.dx, b.dy, b.dz), where).toBeGreaterThan(0);
            expect(Math.min(b.x, b.y, b.z), where).toBeGreaterThanOrEqual(0);
            expect(b.x + b.dx, where).toBeLessThanOrEqual(s.width + 1e-6);
            expect(b.y + b.dy, where).toBeLessThanOrEqual(s.depth + 1e-6);
            // navrh-3d-tvary T5: nad výšku keramiky smí jen baterie, zvednutý poklop a tlačítko na stěně.
            if (t.function !== 'fixture' || !['metal', 'seat'].includes(b.role))
              expect(b.z + b.dz, where).toBeLessThanOrEqual(s.height + 1e-6);
          }
        }
    },
  );

  it(`${N}: kontrola rozdílu – područka pohovek končí nad sedem (výška sedu + 200 ≤ výška)`, () => {
    expect(paramsProblem(TEMPLATES.cornerSofa, { height: 600, seat: 450 })).toMatch(/područka/);
    expect(paramsProblem(TEMPLATES.sofa, { height: 600, seat: 450 })).toMatch(/područka/);
  });
});
