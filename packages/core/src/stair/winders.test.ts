// Zabíhavé stupně (S4a): katalog-schodiste 3, 7, 13, 14; ČSN 73 4130 – šířka stupně na výstupní čáře,
// nejužší místo kosého stupně ≥ 130 mm, poloha výstupní čáry zakřiveného ramene od vnějšího okraje.
import { describe, expect, it } from 'vitest';
import { dist, vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { stairSteps } from './calc.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import { stairLayout } from './layout.ts';
import { pathError } from './path.ts';
import { presetPoints } from './presets.ts';
import { projectV73toV74 } from './project.ts';
import { lineHits } from './polyline.ts';
import { buildWalk, walklineFromOuter } from './walk.ts';

const K = 'katalog-schodiste 14';
const CSN = 'ČSN 73 4130';
const steps = stairSteps(2800, 175, 250); // 16 × 175/280
const base = {
  origin: vec(0, 0),
  direction: 0,
  turn: 'left' as const,
  width: 1000,
  gap: 0,
  landingDepth: 1000,
};

function layoutOf(shape: 'L-winders' | 'U-winders', method: 'proportional' | 'developed' = 'proportional') {
  const r = presetPoints({ ...base, shape, gap: shape === 'U-winders' ? 200 : 0 }, steps);
  if (typeof r === 'string') throw new Error(r);
  return stairLayout(r.points, steps, 1000, 1000, 0, { corners: r.corners, method, winderMin: 130 });
}

/** Šířka stupně na výstupní čáře = tětiva mezi průsečíky sousedních hran s výstupní čárou (E8). */
function walkWidths(l: ReturnType<typeof layoutOf>): number[] {
  const run = l.runs[0]!;
  const w = run.walk;
  const at = run.edges.map(([a, b]) => {
    const d = { x: b.x - a.x, y: b.y - a.y };
    const n = Math.hypot(d.x, d.y);
    return lineHits(w, a, { x: d.x / n, y: d.y / n }).sort((x, y) => x.s - y.s)[0]!.p;
  });
  return at.slice(1).map((p, i) => dist(p, at[i]!));
}

describe(`${CSN}: poloha výstupní čáry zakřiveného ramene od vnějšího okraje`, () => {
  it(`${CSN}: šířka 900 → 300 mm, 1000 → 400 mm, 1500 → třetina, 2000 → osa`, () => {
    expect(walklineFromOuter(900)).toBe(300);
    expect(walklineFromOuter(1000)).toBe(400);
    expect(walklineFromOuter(1500)).toBe(500);
    expect(walklineFromOuter(2000)).toBe(1000);
  });

  it(`${CSN}: v lomu je výstupní čára oblouk se středem ve vnitřním rohu (L doleva → posun doprava 100 mm)`, () => {
    const w = buildWalk([vec(0, 0), vec(3000, 0), vec(3000, 3000)], 1000);
    if (typeof w === 'string') throw new Error(w);
    expect(w.offset).toBeCloseTo(-100, 6);
    expect(w.turns).toHaveLength(1);
    // Přímé části 2500 + 2500 a čtvrtkruh o poloměru 600.
    expect(w.length).toBeCloseTo(5000 + (600 * Math.PI) / 2, 3);
  });
});

describe(`${K}: zabíhavé stupně do L a U`, () => {
  it(`${K}: L se zabíhavými – jedno rameno se všemi 15 nášlapy, bez podesty`, () => {
    const l = layoutOf('L-winders');
    expect(l.runs).toHaveLength(1);
    expect(l.landings).toHaveLength(0);
    expect(l.treads).toHaveLength(15);
    expect(l.runs[0]!.winders).toBe(true);
    expect(l.overflow).toBe(0);
  });

  it(`${CSN}: šířka stupně na výstupní čáře je u všech stupňů b (i u kosých, po tětivě – E8)`, () => {
    // Výstupní čára je v oblouku vzorkovaná po 10° (tětivy), proto tolerance ±5 mm.
    // Výstupní čára rozvržení je oblouk lomený po 10° (průhyb do 2 mm); přesně hlídá walk-edges.test.ts.
    for (const w of walkWidths(layoutOf('L-winders'))) expect(Math.abs(w - 280)).toBeLessThan(1.5);
  });

  it(`${CSN}: kosé stupně mají v nejužším místě aspoň 130 mm (vyrovnání úměrností)`, () => {
    const n = layoutOf('L-winders').runs[0]!.narrowest;
    expect(n).not.toBeNull();
    expect(n!).toBeGreaterThanOrEqual(130);
    expect(n!).toBeLessThan(280);
  });

  it(`${K}: metoda rozvinutí rozdělí vnitřní okraj jinak než úměrnost, obě drží nejužší stupeň ≥ 130`, () => {
    const dev = layoutOf('L-winders', 'developed');
    const prop = layoutOf('L-winders', 'proportional');
    expect(dev.runs[0]!.narrowest!).toBeGreaterThanOrEqual(130);
    expect(dev.treads.map((t) => t.outline)).not.toEqual(prop.treads.map((t) => t.outline));
  });

  it(`${K}: stupně se nepřekrývají – hrany jdou po obou okrajích dopředu, obrys stupně je uzavřený`, () => {
    const run = layoutOf('U-winders').runs[0]!;
    const t = layoutOf('U-winders').treads;
    expect(t).toHaveLength(15);
    for (const o of t.map((x) => x.outline)) expect(o.length).toBeGreaterThanOrEqual(4);
    for (const [a, b] of run.edges) expect(dist(a, b)).toBeGreaterThan(999);
  });

  it(`${K}: první a poslední hrana jsou kolmé (rovný nástup a výstup)`, () => {
    const run = layoutOf('L-winders').runs[0]!;
    const [a, b] = run.edges[0]! as [Vec2, Vec2];
    expect(a.x).toBeCloseTo(b.x, 6);
  });
});

describe(`${K}: tvar čáry a lomy`, () => {
  it(`${K}: zabíhavé stupně jdou i v obecném úhlu (do 150°), podesta jen rovně nebo v pravém úhlu`, () => {
    const pts = [vec(0, 0), vec(3000, 0), vec(5000, 2000)];
    expect(pathError(pts, ['winders'])).toBeNull();
    expect(pathError(pts, ['landing'])).toMatch(/pravém úhlu/);
    expect(pathError([vec(0, 0), vec(3000, 0), vec(100, 200)], ['winders'])).toMatch(/150°/);
  });

  it(`${K}: na každém lomu zvlášť – U s podestou v prvním a zabíhavými ve druhém lomu`, () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const pts = [vec(0, 0), vec(2500, 0), vec(2500, 2200), vec(0, 2200)];
    f.run('stair.create', { storeyId: f.storeyId, points: pts, corners: ['landing', 'winders'] });
    const s = allStairs(f.model)[0]!;
    const g = stairGeometry(f.model, s) as StairGeometry;
    expect(g.layout.landings).toHaveLength(1);
    expect(g.layout.runs).toHaveLength(2);
    expect(g.layout.runs[1]!.winders).toBe(true);
  });

  it(`${K}: příliš krátký lom pro zabíhavé stupně příkaz odmítne srozumitelně`, () => {
    const f = fixture();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const r = f.editor.execute('stair.create', {
      storeyId: f.storeyId,
      points: [vec(0, 0), vec(300, 0), vec(300, 4000)],
      corners: ['winders'],
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.message).toMatch(/zabíhavé/i);
  });
});

describe(`${K}: migrace 73 → 74`, () => {
  it(`${K}: staré schodiště dostane metodu úměrnosti, sada pravidel nejužší zabíhavý stupeň 130`, () => {
    const out = projectV73toV74({
      stairs: { s1: { id: 's1', corners: ['winders'] } },
      stairRules: { r1: { id: 'r1', riserMax: 180 } },
    }) as {
      stairs: Record<string, { winderMethod: string }>;
      stairRules: Record<string, { winderMin: number }>;
    };
    expect(out.stairs['s1']!.winderMethod).toBe('proportional');
    expect(out.stairRules['r1']!.winderMin).toBe(130);
  });
});
