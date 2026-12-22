// Nálezy SO-2 a 19-3: vikýř, strop a připojená střecha se na rovinu střechy odkazují číslem hrany obrysu;
// po úpravě obrysu mají zůstat na své rovině.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { DORMER_PARTS } from '../dormer/types.ts';
import { dormerPart } from '../dormer/generate.ts';
import type { Slab } from '../slab/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { fixture } from '../testing/fixture.ts';
import type { Roof, RoofEdge } from './types.ts';

const P = 'fronta SO-2, 19-3 / odkaz na rovinu střechy';
const RECT = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
const LOWER = [
  { x: 1000, y: 3000 },
  { x: 9000, y: 3000 },
  { x: 9000, y: 5000 },
  { x: 1000, y: 5000 },
];

function setup() {
  const f = fixture();
  const typeId = Object.values(f.model.roofTypes)[0]!.id;
  const gable = { storeyId: f.storeyId, typeId, shape: 'gable', slope: 45, refOffset: 800 };
  const roofId = f.run('roof.create', { ...gable, rect: RECT })[0]!;
  const id = f.run('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600 })[0]!;
  const slabId = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: Object.keys(f.model.slabTypes)[0],
    outline: LOWER,
  })[0]!;
  const roof = () => f.model.elements[roofId] as Roof;
  const slab = () => f.model.elements[slabId] as Slab;
  const outline = (pts: readonly Vec2[], edges: readonly RoofEdge[]) =>
    f.run('roof.setOutline', { roofId, outline: pts, edges });
  return { f, roofId, id, slabId, roof, slab, outline };
}
type S = ReturnType<typeof setup>;
const rot = <T>(a: readonly T[], k: number): T[] => [...a.slice(k), ...a.slice(0, k)];
/** Půdorys všech dílů vikýře, zaokrouhlený na 0,1 mm. */
const plan = ({ f, id }: S) =>
  DORMER_PARTS.map((k) => {
    const p = dormerPart(f.model, f.model.dormers[id]!, k)!;
    const pts = 'path' in p ? [p.path.start, p.path.end] : (p as Roof | SlabOpening).outline;
    return pts.map((q) => [Math.round(q.x * 10) / 10 + 0, Math.round(q.y * 10) / 10 + 0]);
  });
/** Vloží bod do hrany 0 na `x`. */
const split = (s: S, x: number) => {
  const { outline: o, edges: e } = s.roof();
  s.outline([o[0]!, { x, y: 0 }, ...o.slice(1)], [e[0]!, e[0]!, ...e.slice(1)]);
};

describe(P, () => {
  it(`${P}: obrys od jiného bodu – vikýř stojí a drží svou rovinu`, () => {
    const s = setup();
    const was = plan(s);
    s.outline(rot(s.roof().outline, 1), rot(s.roof().edges, 1));
    expect(s.f.model.dormers[s.id]).toMatchObject({ edge: 3, along: 5000 });
    expect(plan(s)).toEqual(was);
  });

  it(`${P}: bod vložený do okapu před vikýřem – vikýř stojí, vzdálenost se počítá od nového bodu`, () => {
    const s = setup();
    const was = plan(s);
    split(s, 1000);
    expect(s.f.model.dormers[s.id]).toMatchObject({ edge: 1, along: 4000 });
    expect(plan(s)).toEqual(was);
  });

  it(`${P}: strop drží roviny při otočení obrysu a při rozdělení okapu má obě jeho části`, () => {
    const s = setup();
    s.f.run('slab.joinRoof', { slabId: s.slabId, roofId: s.roofId, planes: [0] });
    split(s, 4000);
    expect(s.slab().roofJoin?.planes).toEqual([0, 1]);
    s.outline(rot(s.roof().outline, 2), rot(s.roof().edges, 2));
    expect([...s.slab().roofJoin!.planes].sort()).toEqual([3, 4]);
  });

  it(`${P}: střecha vikýře zůstane napojená na tutéž rovinu`, () => {
    const s = setup();
    const join = () =>
      (dormerPart(s.f.model, s.f.model.dormers[s.id]!, 'roof') as Roof).joinRoof as {
        plane: number;
        under?: number;
      };
    const was = join();
    s.outline(rot(s.roof().outline, 1), rot(s.roof().edges, 1));
    expect(join().plane).toBe((was.plane + 3) % 4);
    if (was.under !== undefined) expect(join().under).toBe((was.under + 3) % 4);
  });

  it(`${P}: samostatná střecha napojená na jinou drží rovinu i bez vikýře`, () => {
    const s = setup();
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    const free = () =>
      Object.values(s.f.model.elements).find((e) => e.category === 'roof' && e.id !== s.roofId) as Roof;
    const was = free().joinRoof!;
    s.outline(rot(s.roof().outline, 1), rot(s.roof().edges, 1));
    expect(free().joinRoof?.plane).toBe((was.plane + 3) % 4);
  });

  it(`${P}: posun střechy podél okapu – vikýř i střešní okno jdou s ní`, () => {
    const s = setup();
    const w = s.f.run('roofWindow.place', {
      point: { x: 1500, y: 2000 },
      template: 'stresni-kyvne-78x118',
    })[0]!;
    const was = s.f.model.slabOpenings[w]!.outline[0]!.x;
    s.f.run('roof.move', { roofIds: [s.roofId], vector: { x: 500, y: 0 } });
    expect(s.f.model.dormers[s.id]).toMatchObject({ edge: 0, along: 5000 });
    expect(s.f.model.slabOpenings[w]!.outline[0]!.x - was).toBeCloseTo(500, 3);
  });

  it(`${P}: střecha otočená o 180° kolem středu – vikýř, okno i strop se otočí s ní`, () => {
    const s = setup();
    s.f.run('slab.joinRoof', { slabId: s.slabId, roofId: s.roofId, planes: [0] });
    const w = s.f.run('roofWindow.place', {
      point: { x: 1500, y: 2000 },
      template: 'stresni-kyvne-78x118',
    })[0]!;
    const was = s.f.model.slabOpenings[w]!.roofPlace!;
    s.f.run('selection.transform', {
      roofIds: [s.roofId],
      rotate: { center: { x: 5000, y: 4000 }, angleDeg: 180 },
    });
    expect(s.f.model.dormers[s.id]).toMatchObject({ edge: 0, along: 5000 });
    expect(Math.min(...plan(s).flatMap((p) => p.map((q) => q[1]!)))).toBeGreaterThan(3000);
    expect(s.f.model.slabOpenings[w]!.roofPlace).toMatchObject({ edge: was.edge, s: was.s });
    expect(s.slab().roofJoin?.planes).toEqual([0]);
  });

  for (const withParts of [false, true])
    it(`${P}: zrcadlená střecha${withParts ? ' i s oknem ve výběru' : ''} – vikýř, okno i strop se zrcadlí s ní`, () => {
      const s = setup();
      s.f.run('dormer.update', { dormerId: s.id, along: 4000 });
      s.f.run('slab.joinRoof', { slabId: s.slabId, roofId: s.roofId, planes: [0] });
      const w = s.f.run('roofWindow.place', {
        point: { x: 1500, y: 2000 },
        template: 'stresni-kyvne-78x118',
      })[0]!;
      const mid = () => s.f.model.slabOpenings[w]!.outline.reduce((a, q) => a + q.x / 4, 0);
      const was = { x: mid(), plan: plan(s).flat() };
      s.f.run('selection.transform', {
        roofIds: [s.roofId],
        ...(withParts && { slabOpeningIds: [w] }),
        mirror: { a: { x: 12000, y: 0 }, b: { x: 12000, y: 1000 } },
      });
      const sorted = (pts: number[][]) => pts.map((q) => q.join()).sort();
      expect(sorted(plan(s).flat())).toEqual(sorted(was.plan.map(([x, y]) => [24000 - x!, y!])));
      expect(mid()).toBeCloseTo(24000 - was.x, 2);
      const edge = s.roof().outline[s.slab().roofJoin!.planes[0]!]!;
      expect(edge.y).toBeCloseTo(0, 6);
    });

  it(`${P}: posunutý okap (stejný počet bodů) čísla nechá`, () => {
    const s = setup();
    s.f.run('slab.joinRoof', { slabId: s.slabId, roofId: s.roofId, planes: [0, 2] });
    s.f.run('roof.moveEdge', { roofId: s.roofId, index: 0, distance: 300 });
    expect(s.f.model.dormers[s.id]?.edge).toBe(0);
    expect(s.slab().roofJoin?.planes).toEqual([0, 2]);
  });
});
