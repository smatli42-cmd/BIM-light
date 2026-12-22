// Hrany oblých předmětů ve 3D (docs/STAV-tvary-3d.md H): dno a spáry zmizí samy, okraj, ostré hrany a otvory zůstanou.
import { describe, expect, it } from 'vitest';
import type { CustomTemplateDef, EdgeMark, LoftShape, PartDef } from '../item-template/custom-types.ts';
import { evaluateTemplate } from '../item-template/evaluate-template.ts';
import { templatePlan } from '../item-template/plan.ts';
import { edges3d } from './index.ts';

const H = 'STAV-tvary-3d H';
const rect = (w: number, d: number, r: number) => ({ roundRect: [w, d, r] });
const part = (id: string, shape: object, z = 0): PartDef =>
  ({ id, name: id, role: 'body', shape, x: 0, y: 0, z }) as unknown as PartDef;
const def = (...parts: PartDef[]): CustomTemplateDef => ({
  ...{ name: 'Zkouška', markPrefix: 'Z', params: [], roles: [{ key: 'body', label: 'Keramika' }] },
  parts,
});
/** Nádoba 600 × 400 × 200: okraj R `rim`, dno R `floor` s vyznačenou hranou. */
const tub = (rim: number, floor: number, edge: EdgeMark = true): LoftShape => ({
  ...{ kind: 'loft', axis: 'z', rimFillet: rim },
  sections: [
    { at: 0, contour: rect(600, 400, 60) },
    { at: 200, contour: rect(600, 400, 60) },
  ],
  hollow: {
    ...{ rimFillet: rim, bottomFillet: floor },
    sections: [
      { at: 200, contour: rect(520, 320, 40), edge: true },
      { at: 40, contour: rect(440, 240, 30), edge },
    ],
  },
});
function solidsOf(d: CustomTemplateDef) {
  const e = evaluateTemplate(d);
  expect(e.issues).toEqual([]);
  return e.solids;
}
/** Výšky vodorovných hran (zaokrouhlené), po druzích. */
function levels(d: CustomTemplateDef, k = 0) {
  const all = solidsOf(d).map((s) => s.mesh!);
  const others = all.filter((_, i) => i !== k);
  const e = edges3d(all[k]!, others, others);
  const zs = (a: readonly number[], size: number) => {
    const out = new Set<number>();
    for (let i = 0; i < a.length; i += size)
      if (Math.abs(a[i + 2]! - a[i + 5]!) < 0.01) out.add(Math.round(a[i + 2]!));
    return [...out].sort((x, y) => x - y);
  };
  return { sharp: zs(e.lines, 6), rounded: zs(e.rounded, 12), e };
}

describe(H, () => {
  it(`${H} 1: hrana zaobleného dna ve 3D není, v půdorysu zůstane`, () => {
    const d = def(part('a', tub(2, 50)));
    expect(levels(d).sharp).toEqual([0, 200]);
    const lines = templatePlan(solidsOf(d), 'free', false).medium;
    const small = lines.filter(
      (l) => l.kind !== 'fill' && 'points' in l && Math.max(...l.points.map((p) => p.x)) < 230,
    );
    expect(small).toHaveLength(1);
  });

  it(`${H} 1: ostré dno a drobné zaoblení do R 3 hranu mají`, () => {
    expect(levels(def(part('a', tub(2, 0)))).sharp).toEqual([0, 40, 200]);
    expect(levels(def(part('a', tub(2, 3)))).sharp).toEqual([0, 40, 200]);
    expect(levels(def(part('a', tub(2, 12)))).sharp).toEqual([0, 200]);
  });

  it(`${H} 7: dno se spádem k výpusti blízko zadní stěny – po zaoblené hraně nezbudou útržky`, () => {
    const s = tub(2, 0);
    const [rim] = s.hollow!.sections;
    const basin: LoftShape = {
      ...s,
      hollow: {
        rimFillet: 2,
        sections: [
          rim!,
          { at: 40, slope: [70, 70, 84, 70], fillet: 12, edge: true },
          { at: 29, contour: { ellipse: [77, 77] }, shift: [0, -85], edge: true },
          { at: 22, contour: { ellipse: [50, 50] }, shift: [0, -85] },
        ],
      },
    };
    const { e } = levels(def(part('a', basin)));
    let drain = 0;
    for (let i = 0; i < e.lines.length; i += 6) {
      const [x, y, z, x1, y1, z1] = e.lines.slice(i, i + 6) as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      if (Math.abs(z - 29) < 0.01) drain += Math.hypot(x1 - x, y1 - y, z1 - z);
      else expect(z < 23 || z > 150, `úsek ve výšce ${z.toFixed(1)}`).toBe(true);
    }
    // Hrana prohlubně kolem výpusti je buď celá, nebo žádná.
    expect(drain === 0 || drain > 0.95 * Math.PI * 77, `kolem výpusti ${Math.round(drain)} mm`).toBe(true);
  });

  it(`${H} 4: vypuklý okraj do R 15 zůstane jako zaoblená hrana s normálami nahoru a dovnitř`, () => {
    for (const r of [4, 5, 12, 15]) {
      const { rounded, e } = levels(def(part('a', tub(r, 50))));
      expect(rounded).toEqual([200]);
      for (let i = 0; i < e.rounded.length; i += 12) {
        const [up, side] = [e.rounded.slice(i + 6, i + 9), e.rounded.slice(i + 9, i + 12)].sort(
          (a, b) => b[2]! - a[2]!,
        );
        expect(up![2]).toBeGreaterThan(0.9);
        expect(side![2]).toBeLessThan(0.6);
        // Stěna prohlubně míří do středu nádoby.
        expect(side![0]! * e.rounded[i]! + side![1]! * e.rounded[i + 1]!).toBeLessThan(0);
      }
    }
  });

  it(`${H} 4: úzký okraj (16 mm) má normály své vodorovné plochy a stěny mísy, ne vnější stěny`, () => {
    const base = tub(3, 50);
    const [top, floor] = base.hollow!.sections;
    const shape = {
      ...base,
      hollow: { ...base.hollow!, sections: [{ ...top!, contour: rect(568, 368, 44) }, floor!] },
    };
    const { rounded, e } = levels(def(part('a', shape)));
    expect(rounded).toEqual([200]);
    for (let i = 0; i < e.rounded.length; i += 12) {
      const up = Math.max(e.rounded[i + 8]!, e.rounded[i + 11]!);
      expect(up).toBeGreaterThan(0.999);
    }
  });

  it(`${H} 2: spára dvou dílů téže keramiky není vidět, u jiného materiálu ano`, () => {
    const block = (z: number, w = 300) =>
      part(
        `b${z}`,
        { kind: 'loft', axis: 'z', sections: [0, 100].map((at) => ({ at, contour: rect(w, 200, 20) })) },
        z,
      );
    expect(levels(def(block(0), block(100))).sharp).toEqual([0]);
    const [a, b] = solidsOf(def(block(0), block(100))).map((s) => s.mesh!);
    const alone = edges3d(a!, [], [b!]);
    expect(new Set(alone.lines.filter((_, i) => i % 3 === 2))).toEqual(new Set([0, 100]));
    // Skutečná spára 1 mm a odskok zůstanou.
    expect(levels(def(block(0), block(101))).sharp).toEqual([0, 100]);
    expect(levels(def(block(0), block(100, 260))).sharp).toEqual([0, 100]);
  });

  it(`${H} 3: hrana a obrys uvnitř jiného dílu se nekreslí`, () => {
    const box = (w: number, z: number, h: number) =>
      part(
        `k${w}`,
        { kind: 'loft', axis: 'z', sections: [0, h].map((at) => ({ at, contour: rect(w, w, 5) })) },
        z,
      );
    const { sharp, e } = levels(def(box(100, 5, 80), box(200, 0, 100)));
    expect(sharp).toEqual([]);
    const inner = solidsOf(def(box(100, 5, 80)))[0]!.mesh!;
    expect(e.buried).toHaveLength(inner.points.length);
  });

  it(`${H} 3: trubka zapuštěná oběma konci do jiných dílů si obrys nechá`, () => {
    const post = (x: number) => ({
      ...part(`k${x}`, {
        kind: 'loft',
        axis: 'z',
        sections: [0, 200].map((at) => ({ at, contour: rect(60, 60, 5) })),
      }),
      x,
    });
    const rung = part('t', { kind: 'tube', d: 20, path: [0, 400].map((x) => ({ x, y: 0, z: 0 })) }, 100);
    const { e } = levels(def(rung, post(0), post(400)));
    expect(e.buried).toEqual([]);
    const short = part('t', { kind: 'tube', d: 20, path: [0, 20].map((x) => ({ x, y: 0, z: 0 })) }, 100);
    expect(levels(def(short, post(0))).e.buried.length).toBeGreaterThan(24);
  });

  it(`${H} 4: tenký zaoblený okraj nemá dvojitou čáru a v rozích po něm nezbudou útržky`, () => {
    const thin: LoftShape = {
      ...{ kind: 'loft', axis: 'z', rimFillet: 2.5 },
      sections: [0, 100].map((at) => ({ at, contour: rect(600, 400, 8) })),
      hollow: {
        ...{ rimFillet: 2.5, bottomFillet: 20 },
        sections: [100, 20].map((at) => ({ at, contour: rect(584, 384, 5), edge: true })),
      },
    };
    const { sharp, rounded } = levels(def(part('a', thin)));
    expect({ sharp, rounded }).toEqual({ sharp: [0], rounded: [] });
  });

  it(`${H} 5: edge "always" hranu vynutí i ve 3D, false ji vypne všude`, () => {
    expect(levels(def(part('a', tub(2, 50, 'always')))).sharp).toEqual([0, 40, 200]);
    const off = def(part('a', tub(2, 0, false)));
    expect(levels(off).sharp).toEqual([0, 200]);
    expect(solidsOf(off)[0]!.mesh!.edges.length).toBeLessThan(
      solidsOf(def(part('a', tub(2, 0))))[0]!.mesh!.edges.length,
    );
  });

  it(`${H} 5: rotace – hranu profilu jde vypnout i vynutit, špatná hodnota je chyba s cestou`, () => {
    const cone = (edges?: unknown) =>
      part('r', {
        ...{ kind: 'revolve', axis: 'z', edges },
        profile: {
          points: [
            [0, 0],
            [100, 0],
            [100, 50],
            [98, 100],
            [0, 100],
          ],
        },
      });
    expect(levels(def(cone())).sharp).toEqual([0, 100]);
    expect(levels(def(cone([2]))).sharp).toEqual([0, 100]);
    expect(
      levels(
        def(
          cone([
            { at: 2, edge: 'always' },
            { at: 1, edge: false },
          ]),
        ),
      ).sharp,
    ).toEqual([50, 100]);
    const bad = evaluateTemplate(def(cone([{ at: 2, edge: 'ano' }]))).issues[0];
    expect(bad).toMatchObject({ path: 'parts[0].shape.edges' });
    expect(bad!.message).toContain('"always"');
  });
});
