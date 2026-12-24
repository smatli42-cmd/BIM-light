// Přechod obrysů po dráze (docs/STAV-tvary-3d.md P): obrys vedený po křivce, lomené dráze a pokosu, ohyb ostřejší než
// obrys, zaoblené konce a chyby s cestou.
import { beforeAll, describe, expect, it } from 'vitest';
import { dist, dot, sub, unit } from '../mesh/vec.ts';
import { isClosedMesh, meshVolume, pointsBox, type TriMesh } from '../mesh/index.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import type { CustomTemplateDef, Formula, PartDef } from './custom-types.ts';
import { flexTemplate } from './flex.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import type { SweepShape } from './sweep-types.ts';

const T = 'STAV-tvary-3d P';
type V3 = readonly [Formula, Formula, Formula];
const path = (...pts: readonly V3[]) => pts.map(([x, y, z]) => ({ x, y, z }));
const RECT = (a: number, b: number) => ({ contour: { roundRect: [a, b, 0] } });

const def = (shape: Omit<SweepShape, 'kind'>, extra: Partial<CustomTemplateDef> = {}): CustomTemplateDef => ({
  ...{ name: 'Tvar', markPrefix: 'T', params: [], roles: [{ key: 'm', label: 'Látka' }] },
  parts: [
    { ...{ id: 'a', name: 'Opěrka', role: 'm', x: 0, y: 0, z: 0 }, shape: { kind: 'sweep', ...shape } },
  ],
  ...extra,
});
function meshOf(shape: Omit<SweepShape, 'kind'>, part: Partial<PartDef> = {}): TriMesh {
  const d = def(shape);
  const r = evaluateTemplate({ ...d, parts: d.parts.map((p) => ({ ...p, ...part })) });
  expect(r.issues).toEqual([]);
  const mesh = r.solids[0]?.mesh as TriMesh;
  expect(isClosedMesh(mesh)).toBe(true);
  return mesh;
}
const issues = (shape: Omit<SweepShape, 'kind'>) => {
  const d = def(shape);
  return evaluateTemplate(d).issues;
};

describe(`${T} 1–4: obrys po dráze`, () => {
  it(`${T} 2: jediný obrys po rovné dráze je vytažení, u doprava a v nahoru po směru dráhy`, () => {
    const m = meshOf({
      path: path([0, 0, 0], [0, 500, 0]),
      sections: [{ ...RECT(100, 40), shift: [50, 20] }],
    });
    expect(meshVolume(m)).toBeCloseTo(100 * 40 * 500, 0);
    expect(pointsBox(m.points)).toMatchObject({ x: 0, y: 0, z: 0, dx: 100, dy: 500, dz: 40 });
  });

  it(`${T} 2: po čtvrtkruhu odpovídá objem ploše × délce střednice (ohyb i křivka)`, () => {
    const want = 60 * 30 * ((Math.PI / 2) * 200);
    const bent = meshOf({
      path: path([0, 0, 0], [0, 200.01, 0], [200.01, 200.01, 0]),
      ...{ bend: 200, sections: [RECT(60, 30)] },
    });
    expect(Math.abs(meshVolume(bent) - want) / want).toBeLessThan(0.005);
    const on = [0, 22.5, 45, 67.5, 90].map((a) => (a * Math.PI) / 180);
    const curve = meshOf({
      path: on.map((a) => ({ x: 200 - 200 * Math.cos(a), y: 200 * Math.sin(a), z: 0 })),
      ...{ curve: true, sections: [RECT(60, 30)] },
    });
    expect(Math.abs(meshVolume(curve) - want) / want).toBeLessThan(0.01);
  });

  it(`${T} 1: obrysy u bodů dráhy, mezi nimi rovný nebo plynulý přechod, místo i mezi body`, () => {
    const at = (m: TriMesh, y: number) => {
      const near = m.points.filter((p) => Math.abs(p.y - y) < 0.01).map((p) => p.x);
      return Math.max(...near) - Math.min(...near);
    };
    const m = meshOf({
      path: path([0, 0, 0], [0, 200, 0], [0, 400, 0]),
      sections: [
        { at: 0, ...RECT(100, 40) },
        { at: 1.5, ...RECT(40, 40) },
      ],
    });
    expect([at(m, 0), at(m, 200), at(m, 300), at(m, 400)].map(Math.round)).toEqual([100, 60, 40, 40]);
  });

  it(`${T} 3: na prostorové dráze se obrys nekroutí, natočí ho jen turn`, () => {
    const spiral = Array.from({ length: 7 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return { x: 300 * Math.cos(a), y: 300 * Math.sin(a), z: 60 * i };
    });
    const twist = (turn: number) => {
      const sections = [
        { at: 0, ...RECT(80, 20) },
        { at: 6, ...RECT(80, 20), turn },
      ];
      const m = meshOf({ path: spiral, curve: true, sections, segments: 16 });
      // Prstenec = 16 bodů, v ostrém rohu jich leží víc na sobě; směr delší strany v prvním a posledním průřezu.
      return m;
    };
    const plain = twist(0);
    const turned = twist(90);
    expect(Math.abs(meshVolume(turned) / meshVolume(plain) - 1)).toBeLessThan(0.02);
    // Sousední průřezy se kolem dráhy skoro nepootočí: hrany podél dráhy běží rovnoběžně s ní.
    const lean = (m: TriMesh) => {
      let most = 0;
      for (const e of m.edges.filter((l) => l.length > 8 && l[0] !== l.at(-1)))
        for (let i = 2; i < e.length; i++) {
          const [a, b, c] = [e[i - 2], e[i - 1], e[i]].map((k) => m.points[k as number]);
          if (!a || !b || !c || dist(a, b) < 1 || dist(b, c) < 1) continue;
          most = Math.max(most, 1 - dot(unit(sub(b, a)), unit(sub(c, b))));
        }
      return most;
    };
    expect(lean(plain)).toBeLessThan(0.02);
  });

  it(`${T} 3: up drží osu v svisle, bez něj se obrys naklání s dráhou`, () => {
    const spiral = path([0, 0, 0], [0, 400, 100], [400, 800, 300], [900, 800, 700]);
    const m = meshOf({ path: spiral, curve: true, up: 'z', sections: [RECT(80, 20)] });
    const end = m.points.filter((p) => p.x > 880);
    const level = end.filter((p) => end.some((q) => Math.abs(q.z - p.z) < 1e-6 && dist(p, q) > 79));
    expect(level.length).toBeGreaterThanOrEqual(4);
  });

  it(`${T} 4: lom bez ohybu je pokos – délka úseků zůstane, spoj má vyznačenou hranu`, () => {
    const m = meshOf({ path: path([0, 0, 0], [0, 300, 0], [300, 300, 0]), sections: [RECT(60, 30)] });
    expect(meshVolume(m)).toBeCloseTo(60 * 30 * 600, 0);
    expect(pointsBox(m.points)).toMatchObject({ x: -30, y: 0, z: -15, dx: 330, dy: 330, dz: 30 });
    const corner = m.edges.filter((e) =>
      e.every((i) => {
        const p = m.points[i];
        return !!p && Math.abs(p.x + p.y - 300) < 1e-6;
      }),
    );
    expect(corner).toHaveLength(1);
  });
});

describe(`${T} 5–7: konce, ohyb a chyby`, () => {
  beforeAll(loadTestKernel);

  it(`${T} 6: zaoblené konce, vyznačená hrana obrysu a zrcadlení`, () => {
    const line = { path: path([0, 0, 0], [0, 200, 60], [100, 400, 60]), curve: true };
    const round = { contour: { roundRect: [80, 50, 20] } };
    const sharp = meshOf({ ...line, sections: [round] });
    const soft = meshOf({ ...line, sections: [round], startFillet: 15, endFillet: 10 });
    expect(meshVolume(soft)).toBeLessThan(meshVolume(sharp) - 5000);
    expect(soft.edges.length).toBeLessThan(sharp.edges.length);
    const marked = meshOf({
      ...line,
      sections: [
        { at: 0, ...round },
        { at: 1, ...round, edge: true },
        { at: 2, ...round },
      ],
    });
    expect(marked.edges.length).toBe(sharp.edges.length + 1);
    const d = def({ ...line, sections: [round] });
    const both = evaluateTemplate({ ...d, params: [{ key: 'š', label: 'Š', unit: 'mm', default: 600, min: 1, max: 900 }], parts: d.parts.map((p) => ({ ...p, x: 60, mirror: 'x' as const })) }); // prettier-ignore
    expect(both.solids).toHaveLength(2);
    expect(both.solids.every((s) => s.mesh && meshVolume(s.mesh) > 0 && isClosedMesh(s.mesh))).toBe(true);
  });

  it(`${T} 6: opěrka po křivce splyne se sedákem zaobleným spojem`, () => {
    const d = def({
      path: path([100, 60, 80], [100, 80, 300], [100, 20, 600]),
      ...{ curve: true, sections: [{ contour: { roundRect: [120, 60, 20] } }], endFillet: 15 },
    });
    const seat: PartDef = {
      ...{ id: 's', name: 'Sedák', role: 'm', shape: { kind: 'box' } },
      ...{ x: 0, y: 0, z: 0, dx: 300, dy: 300, dz: 120 },
    };
    const r = evaluateTemplate(
      { ...d, parts: [seat, { ...(d.parts[0] as PartDef), join: { to: 's', radius: 20 } }] },
      {},
    );
    expect(r.issues).toEqual([]);
    expect(r.solids).toHaveLength(1);
    expect(isClosedMesh(r.solids[0]?.mesh as TriMesh)).toBe(true);
  });

  it(`${T} 5: ohyb ostřejší než obrys = chyba u bodu dráhy s největším obrysem; po zmenšení projde`, () => {
    const at = (half: number) => ({
      path: path([0, 0, 0], [0, 200, 0], [200, 200, 0]),
      ...{ bend: 50, sections: [RECT(half * 2, 30)] },
    });
    const [bad, ...rest] = issues(at(70));
    expect(rest).toEqual([]);
    expect(bad?.path).toBe('parts[0].shape.path[1]');
    const [, reach, most] = /sahá (\d+) mm, vejde se nejvýš (\d+) mm/.exec(bad?.message ?? '') ?? [];
    expect(Number(reach)).toBe(70);
    expect(Number(most)).toBeGreaterThanOrEqual(48);
    expect(Number(most)).toBeLessThanOrEqual(50);
    expect(issues(at(Number(most) - 1))).toEqual([]);
    // Obrys posunutý ven z ohybu se vejde (dráha zatáčí doprava, ven = doleva).
    const out = { ...at(70), sections: [{ ...RECT(140, 30), shift: [-60, 0] as const }] };
    expect(issues(out)).toEqual([]);
  });

  it(`${T} 7: chyby s cestou – málo bodů, pořadí a rozsah at, dráha se vrací, bod na bodu, up podél dráhy`, () => {
    const s = [RECT(20, 20)];
    const line = path([0, 0, 0], [0, 100, 0], [0, 200, 50]);
    const two = (a: number, b: number) => [{ at: a, ...RECT(20, 20) }, { at: b, ...RECT(30, 20) }]; // prettier-ignore
    const first = (shape: Omit<SweepShape, 'kind'>) => {
      const i = issues(shape)[0];
      return `${i?.path}: ${i?.message}`;
    };
    expect(first({ path: path([0, 0, 0]), sections: s })).toMatch(/shape\.path: .*aspoň 2 body/);
    expect(first({ path: line, sections: two(1, 0.5) })).toMatch(/sections\[1\]\.at: .*popořadě/);
    expect(first({ path: line, sections: two(0, 5) })).toMatch(/sections\[1\]\.at: .*body 0 až 2/);
    expect(first({ path: line, sections: [] })).toMatch(/sections: .*1 až 16/);
    expect(first({ path: path([0, 0, 0], [0, 100, 0], [0, 10, 5]), sections: s })).toMatch(
      /path\[1\]: .*vrací/,
    );
    expect(first({ path: path([0, 0, 0], [0, 0, 0], [0, 10, 5]), sections: s })).toMatch(
      /path\[1\]: .*v předchozím/,
    );
    expect(first({ path: line, up: 'y', sections: s })).toMatch(/shape\.up: .*rovnoběžně/);
    expect(first({ path: line, up: 'nahoru' as never, sections: s })).toMatch(/shape\.up: .*-z/);
    expect(first({ path: line, curve: true, bend: 20, sections: s })).toMatch(/shape\.bend: .*křivka/);
    expect(first({ path: line, sections: s, startFillet: 40 })).toMatch(/startFillet: .*nejvýš/);
    expect(first({ path: line, sections: [{ contour: { ellipse: [20] } }] as never })).toMatch(
      /sections\[0\]\.contour/,
    );
  });

  it(`${T} 7: flex projde rozsahy míry v dráze i obrysu`, () => {
    const d = def(
      {
        path: path([60, 60, 100], [60, 'hloubka/2', 250], [60, 'hloubka', 200]),
        ...{ curve: true, sections: [{ contour: { ellipse: [100, 'tl'] } }], smooth: true },
      },
      {
        params: [
          { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 600, min: 400, max: 900 },
          { key: 'tl', label: 'Tloušťka', unit: 'mm', default: 60, min: 30, max: 90 },
        ],
      },
    );
    expect(flexTemplate(d)).toMatchObject({ ok: true, failed: [] });
  });
});
