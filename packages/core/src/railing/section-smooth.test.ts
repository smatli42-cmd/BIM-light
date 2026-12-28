// Madlo po oblouku je v řezu a pohledu jeden plynulý prut (fronta R2812-3): spáry mezi jeho krátkými dílky se
// nekreslí, sloupky, výplň a obrys madla ano.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { allRailings, railingGeometry } from './geometry.ts';

type Seg = readonly [Vec2, Vec2];
const P = 'fronta R2812-3 / katalog-schodiste 34';
const mid = ([a, b]: Seg): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const len = ([a, b]: Seg) => Math.hypot(b.x - a.x, b.y - a.y);

/** Kreslené hrany zábradlí a dílky madel promítnuté na výkres. */
function view(shape: string) {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  f.run('stair.createPreset', {
    storeyId: f.storeyId,
    shape,
    origin: vec(0, 0),
    width: 1000,
    railings: 'both',
  });
  const [id = ''] = f.run('section.create', {
    start: vec(-8000, -6000),
    end: vec(9000, -6000),
    direction: 'left',
  });
  const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[id]!);
  const railings = allRailings(f.model);
  const own = new Set(railings.map((r) => r.id));
  const edges = drawSection(f.model, id).primitives.flatMap((p): Seg[] =>
    p.kind === 'line' && own.has(p.source.elementId ?? '')
      ? p.points.slice(1).map((q, i): Seg => [p.points[i]!, q])
      : [],
  );
  const rails = railings.flatMap((r) => {
    const g = railingGeometry(f.model, r);
    if (typeof g === 'string') throw new Error(g);
    return g.parts.bars
      .filter((b) => b.kind === 'rail')
      .map((b): Seg => [b.a, b.b].map((q) => ({ x: toFrame(frame, q).u, y: q.z })) as unknown as Seg);
  });
  return { edges, rails };
}

/** Hrany napříč madlem na začátku dílku (spáry); dílek mířící k pozorovateli se neposuzuje. */
const seams = ({ edges, rails }: ReturnType<typeof view>) =>
  edges.filter((e) =>
    rails.some((r) => {
      if (len(r) < 30) return false;
      const m = mid(e);
      const cos =
        ((e[1].x - e[0].x) * (r[1].x - r[0].x) + (e[1].y - e[0].y) * (r[1].y - r[0].y)) / len(e) / len(r);
      const near = Math.hypot(m.x - r[0].x, m.y - r[0].y) < 25;
      return len(e) > 3 && len(e) < 60 && near && Math.abs(cos) < 0.5;
    }),
  ).length;

describe(P, () => {
  it.each(['curved', 'spiral'])(`${P}: %s – madlo bez příčných čar po dílcích`, (shape) => {
    const v = view(shape);
    expect(v.rails.length).toBeGreaterThan(60);
    // Zbýt smí jen pár míst, kde se mění sklon madla.
    expect(seams(v)).toBeLessThan(v.rails.length / 10);
  });

  it(`${P}: obrys madla a sloupky zůstávají`, () => {
    const { edges } = view('curved');
    const upright = edges.filter(([a, b]) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) > 300);
    expect(upright.length).toBeGreaterThan(40);
  });
});
