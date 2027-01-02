// Kóty v řezu za přepínačem koty-v-rezu (přání z praxe 2. 1. 2027): myš nabídne nové cíle jen s ním a vloží totéž co příkaz.
import { dimPoints, levelTargets, sectionDimPoints, sideTargets, type DimPoint } from '@bim-light/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { driveSection, sampleSession, sectionNamed } from '../../testing/section-driver.ts';

const on = vi.hoisted(() => ({ flag: true }));
vi.mock('../../flags.ts', async (real) => {
  const was = await real<typeof import('../../flags.ts')>();
  return { ...was, flag: (name: string) => (name === 'koty-v-rezu' ? on.flag : was.flag(name)) };
});

const N = 'přání z praxe 2027-01-02 / kóty v řezu';

function open(name = 'Řez podkroví') {
  const s = sampleSession('koty-v-rezu');
  const sec = sectionNamed(s.model, name);
  const d = driveSection(s, sec.id);
  d.v.s = 0.2;
  const roof = Object.values(s.model.elements).find((e) => e.category === 'roof')!;
  return { s, sec, d, roof };
}

/** Spodní a horní konec krytiny levé roviny. */
function slope({ s, sec, roof }: ReturnType<typeof open>): [DimPoint, DimPoint] {
  const own = dimPoints(s.model, sec).filter(
    (p) => p.ref.elementId === roof.id && p.line?.boundary === 0 && p.dir!.y > 0,
  );
  return [own.find((p) => p.name.startsWith('spodní'))!, own.find((p) => p.name.startsWith('horní'))!];
}

beforeEach(() => void (on.flag = true));
afterEach(() => void (on.flag = false));

describe(N, () => {
  it(`${N} 6: dva konce a klik nad šikminu = délka po spádu, táž jako příkazem`, () => {
    const w = open();
    const [a, b] = slope(w);
    w.s.setTool('dimension');
    w.d.click(a.at.x, a.at.y);
    w.d.click(b.at.x, b.at.y);
    w.d.click(a.at.x + 1500, a.at.y + 1900);
    const [run] = w.d.runs;
    expect(run).toMatchObject({
      name: 'sectionDim.create',
      params: { a: a.ref, b: b.ref, orientation: 'aligned' },
    });
    const mouse = Object.values(w.s.model.sectionDims).at(-1)!;
    const t = open();
    t.s.run('sectionDim.create', { sectionId: t.sec.id, a: a.ref, b: b.ref, offset: mouse.offset });
    const command = Object.values(t.s.model.sectionDims).at(-1)!;
    expect({ ...command, id: '' }).toEqual({ ...mouse, id: '' });
    // Klik na téže straně, kde leží čára.
    const [p] = sectionDimPoints(w.s.model, w.sec, mouse)!;
    expect(p.y).toBeGreaterThan(a.at.y);
  });

  it(`${N} 6: u hřebene se kryjí konce obou rovin – délka po spádu vyjde i od hřebene a na obou stranách`, () => {
    for (const back of [false, true])
      for (const up of [1, -1]) {
        const w = open();
        const own = dimPoints(w.s.model, w.sec).filter(
          (p) => p.ref.elementId === w.roof.id && p.line?.boundary === 0 && p.dir!.y * up > 0,
        );
        const ends = back ? [...own].reverse() : own;
        expect(ends).toHaveLength(2);
        w.s.setTool('dimension');
        for (const e of ends) w.d.click(e.at.x, e.at.y);
        w.d.click(own[0]!.at.x, own[0]!.at.y + 2500);
        expect(w.d.runs).toMatchObject([
          { params: { a: ends[0]!.ref, b: ends[1]!.ref, orientation: 'aligned' } },
        ]);
      }
  });

  it(`${N} 6: Tab přepne délku po spádu na svislou a vodorovnou`, () => {
    const w = open();
    const [a, b] = slope(w);
    w.s.setTool('dimension');
    w.d.click(a.at.x, a.at.y);
    w.d.click(b.at.x, b.at.y);
    w.d.move(a.at.x + 1500, a.at.y + 1900);
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) {
      w.d.key('Tab');
      seen.add(w.s.options.slopeDimDir);
    }
    expect([...seen].sort()).toEqual(['aligned', 'horizontal', 'vertical']);
    w.s.options.slopeDimDir = 'vertical';
    w.d.click(a.at.x - 800, a.at.y + 900);
    expect(Object.values(w.s.model.sectionDims).at(-1)!.orientation).toBe('vertical');
    w.s.options.slopeDimDir = 'auto';
  });

  it(`${N} 6: boky kaslíku délkovou a dno výškovou kótou myší`, () => {
    const { s, sec, d } = open();
    const box = Object.keys(s.model.beamBoxes)[0]!;
    const [l, r] = sideTargets(s.model, sec).filter((t) => t.ref.elementId === box);
    s.setTool('dimension');
    d.click(l!.u, l!.z0 + 60);
    d.click(r!.u, r!.z0 + 60);
    d.click(l!.u + 60, 2300);
    expect(d.runs).toMatchObject([{ params: { a: l!.ref, b: r!.ref } }]);
    d.key('Escape');
    d.runs.length = 0;
    const bottom = levelTargets(s.model, sec.id).find(
      (t) => t.ref.kind === 'edge' && t.ref.elementId === box,
    )!;
    s.setTool('levelDim');
    d.click(l!.u + 60, bottom.z - 10);
    expect(d.runs).toMatchObject([{ name: 'levelDim.create', params: { ref: bottom.ref } }]);
  });

  it(`${N} 6: hřeben za rovinou pohledu – výška i délka myší`, () => {
    const { s, sec, d, roof } = open('Pohled na okap');
    const [a, b] = dimPoints(s.model, sec).filter((p) => p.name === 'konec hřebene');
    s.setTool('levelDim');
    d.click((a!.at.x + b!.at.x) / 2, a!.at.y + 5);
    expect(d.runs).toMatchObject([{ params: { ref: { kind: 'edge', elementId: roof.id, edge: 'top' } } }]);
    d.key('Escape');
    d.runs.length = 0;
    s.setTool('dimension');
    d.click(a!.at.x, a!.at.y);
    d.click(b!.at.x, b!.at.y);
    d.click((a!.at.x + b!.at.x) / 2, a!.at.y + 1500);
    expect(d.runs).toMatchObject([{ params: { a: a!.ref, b: b!.ref } }]);
  });

  it(`${N} 4: tažení kóty podél šikminy mění jen její vzdálenost`, () => {
    const { s, sec, d } = open();
    const dim = Object.values(s.model.sectionDims).find((x) => x.orientation === 'aligned')!;
    const [p, q] = sectionDimPoints(s.model, sec, dim)!;
    // Mimo číslo uprostřed kóty a praporek výškové kóty u okapu.
    const at = { x: p.x + (q.x - p.x) * 0.8, y: p.y + (q.y - p.y) * 0.8 };
    d.drag(at, { x: at.x - 150, y: at.y + 370 });
    expect(d.names()).toEqual(['sectionDim.update']);
    const now = s.model.sectionDims[dim.id]!;
    expect(now.offset).toBeGreaterThan(dim.offset + 300);
    expect({ ...now, offset: 0 }).toEqual({ ...dim, offset: 0 });
  });

  it(`${N} 7: bez přepínače myš nové cíle nenabídne, klik na konec střechy vezme líc jako dosud`, () => {
    on.flag = false;
    const w = open();
    const [a] = slope(w);
    const box = Object.keys(w.s.model.beamBoxes)[0]!;
    const [l] = sideTargets(w.s.model, w.sec).filter((t) => t.ref.elementId === box);
    w.s.setTool('dimension');
    w.d.click(a.at.x, a.at.y);
    w.d.click(5300, 0);
    w.d.click(5600, 1500);
    for (const r of w.d.runs)
      expect([r.params['a'], r.params['b']].map((x) => (x as { side?: string }).side)).not.toContain('point');
    w.d.key('Escape');
    w.d.runs.length = 0;
    w.s.setTool('levelDim');
    w.d.click(l!.u + 60, l!.z0);
    expect(JSON.stringify(w.d.runs)).not.toContain(box);
  });
});
