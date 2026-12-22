// Kruhová trubka po dráze (docs/STAV-tvary-3d.md T2 / 4, 5): ohyby, pokos, dutá stěna, chyby.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { cutMesh, isClosedMesh, meshVolume, type MeshView } from '../mesh/index.ts';
import { TUBE_TRAP } from '../samples/item-template-round.ts';
import type { CustomTemplateDef, PartShape } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';

const T = 'STAV-tvary-3d T2';
const at = (x: number, y: number, z: number) => ({ x, y, z });
const L = [at(0, 0, 0), at(200, 0, 0), at(200, 0, 150)];
const one = (shape: object): CustomTemplateDef => ({
  name: 'Zkouška',
  markPrefix: 'Z',
  params: [],
  roles: [{ key: 'body', label: 'Těleso' }],
  parts: [
    {
      id: 'a',
      name: 'A',
      role: 'body',
      shape: { kind: 'tube', ...shape } as PartShape,
      x: '0',
      y: '0',
      z: '0',
    },
  ],
});
const run = (shape: object) => evaluateTemplate(one(shape), {});
const issues = (shape: object) =>
  run(shape)
    .issues.map((i) => `${i.path}: ${i.message}`)
    .join('; ');
const meshOf = (shape: object) => {
  const e = run(shape);
  expect(e.issues).toEqual([]);
  return e.solids[0]!.mesh!;
};
/** Plocha kruhu ø d z 24 dílků. */
const disc = (d: number) => 12 * (d / 2) ** 2 * Math.sin(Math.PI / 12);

describe(`${T}: trubka`, () => {
  it(`${T} / 4: plná tyč s pokosem a s ohybem – obálka přesně podle průměru, uzavřená, objem podle osy`, () => {
    const sharp = run({ d: 30, path: L }).solids[0]!;
    expect(sharp.dy).toBeCloseTo(30, 6);
    expect(sharp.dx).toBeCloseTo(215, 6);
    expect(sharp.dz).toBeCloseTo(165, 6);
    expect(isClosedMesh(sharp.mesh!)).toBe(true);
    expect(meshVolume(sharp.mesh!)).toBeCloseTo(disc(30) * 350, -2);
    // Hrana lomu a oba konce.
    expect(sharp.mesh!.edges).toHaveLength(3);
    const bent = meshOf({ d: 30, bend: 50, path: L });
    expect(meshVolume(bent) / (disc(30) * (350 - 100 + (Math.PI / 2) * 50))).toBeCloseTo(1, 2);
    expect(bent.edges).toHaveLength(2);
  });

  it(`${T} / 4: se stěnou je trubka v řezu dutá – napříč mezikruží, podél dvě stěny`, () => {
    const m = meshOf({ d: 32, wall: 2, path: [at(0, 0, 0), at(0, 0, 200)] });
    const across: MeshView = { flat: (p) => ({ x: p.x, y: -p.y }), depth: (p) => p.z - 100 };
    const cut = cutMesh(m, across);
    expect(cut).toHaveLength(1);
    expect(cut[0]!.holes).toHaveLength(1);
    expect(polygonsArea(cut)).toBeCloseTo(disc(32) - disc(28), 3);
    const along = cutMesh(m, { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y });
    expect(along).toHaveLength(2);
    expect(polygonsArea(along)).toBeCloseTo(2 * 2 * 200, 3);
  });

  it(`${T} / 4: sifon ø 32 s ohyby R 40 – smyčka do stěny, celý rozsah měr projde`, () => {
    const e = evaluateTemplate(TUBE_TRAP, {});
    expect(e.issues).toEqual([]);
    const t = e.solids.find((s) => s.part === 't')!;
    expect(t.y).toBeCloseTo(0, 6);
    // Ohyb z rovných dílků je v kolenu o setinu milimetru širší.
    expect(t.z).toBeCloseTo(0, 1);
    expect(isClosedMesh(t.mesh!)).toBe(true);
    expect(flexTemplate(TUBE_TRAP).failed).toEqual([]);
  });

  it(`${T} / 4: prostorová dráha se třemi směry a krátkými body v přímce drží průměr`, () => {
    const path = [
      at(0, 0, 0),
      at(50, 0, 0),
      at(100, 0, 0),
      at(100, 100, 0),
      at(100, 100, 100),
      at(20, 180, 160),
    ];
    const m = meshOf({ d: 20, bend: 25, path });
    expect(isClosedMesh(m)).toBe(true);
    const cut = cutMesh(m, { flat: (p) => ({ x: p.x, y: -p.y }), depth: (p) => p.z - 50 });
    expect(polygonsArea(cut)).toBeCloseTo(disc(20), 1);
  });

  it(`${T} / 5: chyby s cestou – ohyb se nevejde, dráha se vrací, stěna, průměr, bez délky, dílky`, () => {
    expect(issues({ d: 30, bend: 180, path: L })).toMatch(
      /parts\[0\]\.shape\.bend: ohyb R 180 .*150 nevejde – nejvýš 150/,
    );
    // Kratší úsek, než dovolí nejmenší ohyb: hláška neradí hodnotu, kterou by kontrola odmítla.
    const short = [
      { x: 0, y: 0, z: 0 },
      { x: 200, y: 0, z: 0 },
      { x: 200, y: 10, z: 0 },
    ];
    expect(issues({ d: 30, bend: 50, path: short })).toMatch(/shape\.path\[2\]: úsek dlouhý 10 je .*krátký/);
    expect(issues({ d: 30, bend: 10, path: L })).toMatch(/shape\.bend: poloměr ohybu v ose 10/);
    expect(issues({ d: 30, path: [at(0, 0, 0), at(200, 0, 0), at(20, 5, 0)] })).toMatch(
      /shape\.path\[1\]: dráha se tu vrací/,
    );
    expect(issues({ d: 30, path: [at(0, 0, 0), at(200, 0, 0), at(200, 0, 5)] })).toMatch(
      /shape\.path\[2\]: úsek dlouhý 5/,
    );
    expect(issues({ d: 30, wall: 15, path: L })).toMatch(/shape\.wall: stěna 15/);
    expect(issues({ d: 0, path: L })).toMatch(/shape\.d: průměr 0/);
    expect(issues({ d: 30, path: [at(0, 0, 0), at(0, 0, 0)] })).toMatch(/shape\.path: dráha nemá délku/);
    expect(issues({ d: 30, path: [at(0, 0, 0)] })).toMatch(/shape\.path: dráha potřebuje aspoň 2 body/);
    expect(issues({ path: L })).toMatch(/shape\.d: chybí průměr/);
    expect(issues({ d: 30, segments: 200, path: L })).toMatch(/shape\.segments/);
  });
});
