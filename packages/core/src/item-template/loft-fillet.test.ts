// Zaoblení vrstvy, sklon stěny a skutečná tloušťka (docs/STAV-tvary-3d.md Z).
import { describe, expect, it } from 'vitest';
import { cutMesh, isClosedMesh, meshVolume, type MeshView, type TriMesh } from '../mesh/index.ts';
import type { CustomTemplateDef, LoftSection, LoftShape, PartShape } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { mapFormulas } from './edit/map-formulas.ts';

const Z = 'STAV-tvary-3d Z';
const rect = (w: number, d: number, r = 40) => ({ roundRect: [w, d, r] });
const def = (shape: PartShape): CustomTemplateDef => ({
  ...{ name: 'Zkouška', markPrefix: 'Z', params: [], roles: [{ key: 'body', label: 'Keramika' }] },
  parts: [{ id: 'a', name: 'A', role: 'body', shape, x: 500, y: 300, z: 0 }],
});
const loft = (sections: readonly LoftSection[], more: Partial<LoftShape> = {}): LoftShape => ({
  ...{ kind: 'loft', axis: 'z', sections },
  ...more,
});
function meshOf(s: LoftShape): TriMesh {
  const e = evaluateTemplate(def(s));
  expect(e.issues).toEqual([]);
  expect(isClosedMesh(e.solids[0]!.mesh!)).toBe(true);
  return e.solids[0]!.mesh!;
}
const errors = (s: LoftShape) =>
  evaluateTemplate(def(s))
    .issues.map((i) => `${i.path}: ${i.message}`)
    .join('; ');
/** Šířka v řezu y = střed ve výšce z. */
const across: MeshView = { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y - 300 };
const box = (m: TriMesh, z: number) => {
  const xs = m.points.filter((p) => Math.abs(p.z - z) < 0.01).map((p) => p.x);
  return [Math.min(...xs), Math.max(...xs)].map(Math.round);
};

describe(Z, () => {
  it(`${Z} 1: zaoblení zlomu 90°/45° má zadaný poloměr a tečně navazuje`, () => {
    const at = (fillet?: number) =>
      meshOf(
        loft([
          { at: 0, contour: rect(600, 400) },
          { at: 200, contour: rect(600, 400), ...(fillet && { fillet }) },
          { at: 300, contour: rect(400, 200, 20) },
        ]),
      );
    const ring = cutMesh(at(50), across)[0]!.outer;
    // Střed oblouku R 50 na pravé straně: 50 mm od stěny, tečna 50·tan 22,5° pod zlomem.
    const c = { x: 800 - 50, y: 200 - 50 * Math.tan(Math.PI / 8) };
    const arc = ring.filter((p) => p.x > 780 && p.y > c.y - 0.1 && p.y < 216);
    expect(arc.length).toBeGreaterThan(3);
    for (const p of arc) expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeCloseTo(50, 0);
    expect(meshVolume(at(50))).toBeLessThan(meshVolume(at()));
  });

  it(`${Z} 1: čára dna nemá v rozích boule – vzdálenost od stěny se mění plynule i s výpustí daleko od rohu`, () => {
    const m = meshOf(
      loft(
        [
          { at: 0, contour: rect(1700, 750, 10) },
          { at: 580, contour: rect(1700, 750, 10) },
        ],
        {
          hollow: {
            sections: [
              { at: 580, contour: rect(1600, 660, 320) },
              { at: 142, slope: [60, 75, 84, 80], fillet: 50, edge: true },
              { at: 128, contour: { ellipse: [60, 60] }, shift: [90, 0] },
            ],
          },
        },
      ),
    );
    const floor = m.edges.map((l) => l.map((i) => m.points[i]!)).find((l) => l[0]!.z < 200 && l[0]!.z > 130)!;
    const middle = floor.filter((p) => Math.abs(p.x - 500) < 150 && p.y < 300).map((p) => p.y);
    // Rovný úsek u zadní stěny je nejblíž ke stěně; asi o 3 mm ji posune sám měnící se sklon stěny v rohu.
    expect(Math.min(...floor.map((p) => p.y))).toBeGreaterThan(Math.min(...middle) - 4);
  });

  it(`${Z} 1: poloměr je kolmo na obrys, i když sloupce bodů běží k výpusti šikmo`, () => {
    const m = meshOf(
      loft(
        [
          { at: 0, contour: rect(800, 500) },
          { at: 400, contour: rect(800, 500) },
        ],
        {
          hollow: {
            sections: [
              { at: 400, contour: rect(700, 400) },
              { at: 60, contour: rect(700, 400), fillet: 40, edge: true },
              { at: 59, contour: { ellipse: [60, 60] }, shift: [0, -100] },
            ],
          },
        },
      ),
    );
    // Oblouk mezi svislou zadní stěnou (y = 100) a skoro vodorovným dnem končí 40 mm od ní (rovný úsek mimo rohy).
    const floor = m.edges.map((l) => l.map((i) => m.points[i]!)).find((l) => l[0]!.z < 100 && l[0]!.z > 1)!;
    const back = floor.filter((p) => Math.abs(p.x - 500) < 150 && p.y < 200);
    expect(back.length).toBeGreaterThan(4);
    for (const p of back) expect(Math.abs(p.y - 140)).toBeLessThan(1.5);
  });

  it(`${Z} 2: zaoblení se nepočítá do limitu osmi obrysů a hrana po něm nezůstane`, () => {
    const many = Array.from({ length: 8 }, (_, i) => ({
      ...{ at: i * 50, contour: rect(300 + (i % 2) * 60, 300 + (i % 2) * 60) },
      ...(i > 0 && i < 7 && { fillet: 15 }),
    }));
    const m = meshOf(loft(many));
    const zs = new Set(m.edges.flatMap((l) => l.map((i) => Math.round(m.points[i]!.z))));
    expect([...zs].sort((a, b) => a - b)).toEqual([0, 350]);
  });

  it(`${Z} 3: dno prohlubně – oblouk mezi stěnou a skoro vodorovným dnem se spádem`, () => {
    const tub = (fillet: number) =>
      loft(
        [
          { at: 0, contour: rect(800, 500) },
          { at: 400, contour: rect(800, 500) },
        ],
        {
          hollow: {
            sections: [
              { at: 400, contour: rect(700, 400) },
              { at: 60, contour: rect(500, 300), fillet },
              { at: 50, contour: rect(60, 60, 20) },
            ],
          },
        },
      );
    const [sharp, round] = [meshOf(tub(0)), meshOf(tub(50))];
    expect(meshVolume(round)).toBeGreaterThan(meshVolume(sharp));
    expect(errors(tub(500))).toMatch(
      /hollow\.sections\[1\]\.fillet: zaoblení 500 mm se nevejde – nejvýš \d+ mm/,
    );
  });

  it(`${Z} 4: sklon jako vstup – 60° a 75° na čelech, 90° na bocích; jeden sklon po celém obvodu`, () => {
    const t = (deg: number) => 100 / Math.tan((deg * Math.PI) / 180);
    const m = meshOf(
      loft([
        { at: 0, contour: rect(600, 400) },
        { at: 100, slope: [60, 75, 90, 90] },
      ]),
    );
    expect(box(m, 100)).toEqual([200 + t(60), 800 - t(75)].map(Math.round));
    const all = meshOf(
      loft([
        { at: 0, contour: rect(600, 400) },
        { at: 100, slope: 'atan(100 / 30)' },
      ]),
    );
    expect(box(all, 100)).toEqual([230, 770]);
    const wide = meshOf(
      loft([
        { at: 0, contour: rect(600, 400) },
        { at: 100, slope: 105 },
      ]),
    );
    expect(box(wide, 100)).toEqual([200 - t(75), 800 + t(75)].map(Math.round));
  });

  it(`${Z} 5: skutečná tloušťka – náhlá změna obrysu falešnou hlášku nedá, tenká stěna ano`, () => {
    const cup = (gap: number) =>
      loft(
        [
          { at: 0, contour: { roundRect: [200, 200, 95] }, shift: [60, 0] },
          { at: 30, contour: rect(600, 400, 20) },
          { at: 300, contour: rect(600, 400, 20) },
        ],
        {
          hollow: {
            wall: 5,
            sections: [
              { at: 300, contour: rect(600 - 2 * gap, 400 - 2 * gap, 20 - gap) },
              { at: 36, contour: { roundRect: [180, 180, 85] }, shift: [60, 0] },
            ],
          },
        },
      );
    expect(errors(cup(12))).toBe('');
    expect(errors(cup(3))).toMatch(/má jen (3|2\.9) mm, nejméně 5/);
  });

  it(`${Z} 6: chyby s cestou a vzorce ve sklonu i zaoblení`, () => {
    const a = { at: 0, contour: rect(600, 400) };
    const c = { at: 200, contour: rect(500, 300) };
    expect(errors(loft([a, { at: 100, contour: rect(600, 400), slope: 80 }, c]))).toMatch(
      /sections\[1\]\.slope: .*buď/,
    );
    expect(errors(loft([{ at: 0, slope: 80 }, c]))).toMatch(/sections\[0\]\.slope: první obrys/);
    expect(errors(loft([a, { at: 100, slope: 2 }]))).toMatch(/sections\[1\]\.slope: sklon 2°/);
    expect(errors(loft([a, { at: 190, slope: 30 }]))).toMatch(/sections\[1\]\.slope: .*sevře/);
    expect(errors(loft([a, { ...c, fillet: 5 }]))).toMatch(/sections\[1\]\.fillet: krajní obrys/);
    const mid = { at: 100, slope: 'úhel', fillet: 'R' };
    expect(errors(loft([a, mid, c], { smooth: true }))).toMatch(/sections\[1\]\.fillet: hladký/);
    const d = mapFormulas(def(loft([a, mid, c])), (f) => (typeof f === 'string' ? `${f}1` : f));
    expect((d.parts[0]!.shape as LoftShape).sections[1]).toMatchObject({ slope: 'úhel1', fillet: 'R1' });
  });
});
