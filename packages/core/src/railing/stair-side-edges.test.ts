// Zábradlí a díly schodiště podle okrajů kostry (nálezy K1a-1, K1a-2; navrh-schodiste-2 část 2.2, 5.2).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { stairSolids } from '../stair/solids.ts';
import { structureLines } from '../stair/plan-structure.ts';
import { treadTop } from '../stair/run-steps.ts';
import { edgeSidePath, outlineBetween } from './stair-side-edges.ts';
import { stairTreadPosts } from './stair-posts.ts';

const P = 'navrh-schodiste-2 / K1a';
const pt = (x: number, y: number) => vec(x, y);

/** U: rameno po +x (y 0–1000), podesta 2200–3300, rameno zpět širší (y 1100–`w2`). */
const zonesU = (w2 = 2100) => [
  { kind: 'flight', left: [pt(0, 1000), pt(2200, 1000)], right: [pt(0, 0), pt(2200, 0)] },
  { kind: 'landing', outline: [pt(2200, 0), pt(3300, 0), pt(3300, w2), pt(2200, w2)] },
  { kind: 'flight', left: [pt(2200, 1100), pt(0, 1100)], right: [pt(2200, w2), pt(0, w2)] },
];

function stair(w2 = 2100, from?: string) {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });
  const run = (n: string, p: unknown) => {
    const r = ed.execute(n, p);
    if (!r.ok) throw new Error(r.error.message);
    return r;
  };
  const storeyId = Object.keys(ed.model.storeys)[0] as string;
  run('storey.update', { storeyId, height: 3000 });
  run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const typeId = from ? run('stairType.create', { from }).created[0] : undefined;
  run('stair.create', {
    storeyId,
    footprint: zonesU(w2),
    division: { risers: 18 },
    railings: 'none',
    ...(typeId ? { typeId } : {}),
  });
  const geo = () => {
    const g = stairGeometry(ed.model, allStairs(ed.model)[0]!);
    if (typeof g === 'string') throw new Error(g);
    return g;
  };
  return { ed, run, geo, id: allStairs(ed.model)[0]!.id };
}

const flat = (ps: readonly { x: number; y: number }[]) => ps.map((p) => [Math.round(p.x), Math.round(p.y)]);

describe(`${P}-1: zábradlí po okrajích ramen z kostry`, () => {
  it(`${P}-1 (fronta K1c-3): U bez zrcadla – madlo jde rovnoběžně s oběma rameny a obrat obejde na podestě`, () => {
    const { geo, run, id } = stair();
    const zones = [
      { kind: 'flight', left: [pt(0, 1000), pt(2200, 1000)], right: [pt(0, 0), pt(2200, 0)] },
      { kind: 'landing', outline: [pt(2200, 0), pt(3300, 0), pt(3300, 2000), pt(2200, 2000)] },
      { kind: 'flight', left: [pt(2200, 1000), pt(0, 1000)], right: [pt(2200, 2000), pt(0, 2000)] },
    ];
    run('stair.setFootprint', { stairId: id, zones });
    const g = geo();
    const path = edgeSidePath(g, 'left', 50);
    // Začátek a konec okraje jsou v půdorysu tentýž bod – čára přesto není uzavřená.
    expect(flat(path)).toEqual([
      [0, 950],
      [2250, 950],
      [2250, 1050],
      [2250, 1050],
      [0, 1050],
    ]);
    const z = path.map((p) => p.z);
    expect(z.every((v, i) => i === 0 || v >= z[i - 1]! - 0.01)).toBe(true);
    const y = stairTreadPosts(g, 1000, 'left', 50, 'middle', 300).map((x) => Math.round(x.p.y));
    expect(new Set(y)).toEqual(new Set([950, 1050]));
  });

  it(`${P}-1 vnitřní strana U: okraj ramene, přes zrcadlo po hraně podesty, okraj druhého ramene`, () => {
    const { geo } = stair();
    const g = geo();
    const path = edgeSidePath(g, 'left', 0);
    expect(flat(path)).toEqual([
      [0, 1000],
      [2200, 1000],
      [2200, 1100],
      [2200, 1100],
      [0, 1100],
    ]);
    // Vnitřní roh bez místa na zalomení: svislý skok z podesty na přední hranu prvního stupně.
    const land = g.layout.landings[0]!.z;
    expect([path[2]?.z, path[3]?.z]).toEqual([land, land + g.layout.runs[1]!.rise]);
  });

  it(`${P}-1 vnější strana U se širším druhým ramenem: kolem podesty a po jeho skutečném okraji`, () => {
    const { geo } = stair(2400);
    const g = geo();
    const path = edgeSidePath(g, 'right', 0);
    expect(flat(path).slice(0, 4)).toEqual([
      [0, 0],
      [2200, 0],
      [3300, 0],
      [3300, 2400],
    ]);
    expect(path.slice(4).every((p) => Math.abs(p.y - 2400) < 0.5)).toBe(true);
    // Zalomení o stupeň před první podstupnicí druhého ramene, ve výšce podesty.
    const b = g.layout.runs[1]!.going;
    expect(path[4]).toMatchObject({ x: expect.closeTo(2200 + b, 3), z: g.layout.landings[0]!.z });
    // Na rameni výšky předních hran stupňů, nahoře podlaha.
    expect(path[path.length - 1]?.z).toBeCloseTo(g.top);
  });

  it(`${P}-1 odsazení dovnitř: levá strana doprava, pravá doleva`, () => {
    const { geo } = stair();
    expect(edgeSidePath(geo(), 'left', 50)[0]).toMatchObject({ x: 0, y: 950 });
    expect(edgeSidePath(geo(), 'right', 50)[0]).toMatchObject({ x: 0, y: 50 });
  });

  it(`${P}-1 obrys mezi dvěma body ve zvoleném směru`, () => {
    const o: Vec2[] = [pt(0, 0), pt(10, 0), pt(10, 10), pt(0, 10)];
    expect(outlineBetween(o, pt(5, 0), pt(5, 10), true)).toEqual([
      pt(5, 0),
      pt(10, 0),
      pt(10, 10),
      pt(5, 10),
    ]);
    expect(outlineBetween(o, pt(5, 0), pt(5, 10), false)).toEqual([pt(5, 0), pt(0, 0), pt(0, 10), pt(5, 10)]);
  });

  it(`${P}-1 railing.createOnStair na stopě po zónách: trasa po okraji, ne po ose a šířce schodiště`, () => {
    const { ed, run, id } = stair(2400);
    run('railing.createOnStair', { stairId: id, side: 'right' });
    const r = Object.values(ed.model.railings)[0]!;
    expect(r.segments[0]).toMatchObject({ kind: 'stair', side: 'right' });
    const ys = edgeSidePath(stair(2400).geo(), 'right', 0).map((p) => p.y);
    expect(Math.max(...ys)).toBeCloseTo(2400);
  });
});

describe(`${P}-2: díly znají vlastní výšky stupňů`, () => {
  it(`${P}-2 stair.setStep: nášlap skládaného schodiště, sloupek zábradlí i čára schodnice ve vlastní výšce`, () => {
    const { run, geo, id } = stair(2100, 'bocni-schodnice');
    run('stair.setStep', { stairId: id, step: 3, level: 520 });
    const g = geo();
    const r0 = g.layout.runs[0]!;
    expect(treadTop(g, r0, 3)).toBeCloseTo(g.bottom + 520);
    const solids = stairSolids(g);
    const tread = solids.find((s) => s.key === 'run:1:tread:3');
    expect(Math.max(...(tread?.faces.flat().map((p) => p.z) ?? []))).toBeCloseTo(g.bottom + 520);
    const posts = stairTreadPosts(g, 1000, 'right', 0, 'middle', 1);
    expect(posts.some((p) => Math.abs(p.z - (g.bottom + 520)) < 0.5)).toBe(true);
  });

  it(`${P}-1 čáry bočních schodnic v půdorysu od okrajů každého ramene (širší druhé rameno)`, () => {
    const { geo } = stair(2400, 'bocni-schodnice');
    const ys = structureLines(geo(), null)
      .filter((l) => l.points.every((p) => p.y > 1050))
      .flatMap((l) => l.points.map((p) => p.y));
    const s = geo().type.stringers;
    expect(Math.max(...ys)).toBeCloseTo(2400 - s.inset);
    expect(Math.min(...ys)).toBeCloseTo(1100 + s.inset);
  });
});
