// Předmět s dílem ze sítě trojúhelníků v řezu, pohledu a obrysu (STAV-tvary-3d T1). Formát dat síť nemá (počítá
// se z měr šablony), zkouška ji proto podstrčí jako držený tvar kusu.
import { describe, expect, it } from 'vitest';
import { mapMesh, type TriMesh } from '../mesh/index.ts';
import type { PartDef } from '../item-template/custom-types.ts';
import { meshLimitIssue } from '../item-template/finish-parts.ts';
import type { PartSolid } from '../item-template/parts.ts';
import type { Model } from '../model/types.ts';
import { elementOutline2d } from '../queries/element-outline2d.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { bowl, sphere, torus } from '../testing/mesh-shapes.ts';
import { itemShape } from './frame.ts';
import { itemSolids } from './solids.ts';
import type { ItemBox } from './types.ts';

const T = 'STAV-tvary-3d T1';
const box = (mesh?: TriMesh, dy = 300): ItemBox => ({
  ...{ x: 100, y: 0, z: 0, dx: 200, dy, dz: 200, role: 'body' },
  ...(mesh && { mesh }),
});
/** Svislá osa → osa y kusu (od zad k čelu): otvor mísy k pozorovateli, prstenec čelem. */
const facing = (m: TriMesh, y: number): TriMesh => mapMesh(m, (p) => ({ x: p.x, y: p.z + y, z: p.y }), true);

interface Put {
  readonly boxes: readonly ItemBox[];
  readonly y?: number;
  readonly rotation?: number;
  readonly mirrored?: boolean;
}

/** Kusy 400 × 300 × 300 ze sítí; řez nebo pohled zepředu, u = x + 500. */
function scene(puts: readonly Put[], kind: 'section' | 'elevation', at = -1000) {
  const f = fixture();
  const ids = puts.map((p) => {
    const point = { x: 0, y: p.y ?? 0 };
    const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point });
    if (p.rotation) f.run('item.update', { itemId: id, rotation: p.rotation });
    if (p.mirrored) f.run('item.update', { itemId: id, mirrored: true });
    return id as string;
  });
  const line = { start: { x: -500, y: at }, end: { x: 1500, y: at } };
  const [sid] = f.run('section.create', { ...line, direction: 'left', kind });
  return { m: withShapes(f, ids, puts), ids, sid: sid as string };
}

function withShapes(f: Fixture, ids: readonly string[], puts: readonly Put[]): Model {
  const items = { ...f.model.items };
  ids.forEach((id, i) => {
    const it = items[id]!;
    const shape = {
      width: 400,
      depth: 300,
      height: 300,
      boxes: puts[i]!.boxes,
      plan: itemShape(f.model, it)!.plan,
    };
    items[id] = { ...it, stale: { message: 'zkouška', shape } };
  });
  return { ...f.model, items };
}

const linesOf = (s: ReturnType<typeof scene>, i = 0) =>
  drawSection(s.m, s.sid).primitives.flatMap((p) =>
    p.kind === 'line' && p.source.elementId === s.ids[i] ? [p] : [],
  );
const extent = (ls: ReturnType<typeof linesOf>) => {
  const pts = ls.flatMap((l) => l.points);
  const r = (k: 'x' | 'y', f: (...n: number[]) => number) => Math.round(f(...pts.map((p) => p[k])));
  return [r('x', Math.min), r('x', Math.max), r('y', Math.min), r('y', Math.max)];
};

describe(T, () => {
  it(`${T} / 2: řez předmětem ze sítě = obrys řezu tvaru U, dva překrývající se díly mají jeden obrys`, () => {
    const s = scene([{ boxes: [box(bowl({ x: 200, y: 150, z: 0 }))] }], 'section', -150);
    const cut = linesOf(s).filter((l) => l.source.role === 'obrys');
    expect(cut).toHaveLength(1);
    expect(extent(cut)).toEqual([400, 600, 0, 100]);
    const two = [box(sphere(100, { x: 160, y: 150, z: 100 })), box(sphere(100, { x: 240, y: 150, z: 100 }))];
    const joined = linesOf(scene([{ boxes: two }], 'section', -150)).filter((l) => l.source.role === 'obrys');
    expect(joined).toHaveLength(1);
    expect(extent(joined)).toEqual([360, 640, 0, 200]);
  });

  it(`${T} / 2: síť a kvádr téhož materiálu mají v řezu jeden obrys`, () => {
    const s = scene([{ boxes: [box(sphere(100, { x: 300, y: 150, z: 100 })), box()] }], 'section', -150);
    const cut = linesOf(s).filter((l) => l.source.role === 'obrys');
    expect(cut).toHaveLength(1);
    expect(extent(cut)).toEqual([400, 700, 0, 200]);
  });

  it(`${T} / 3, 5: prstencem je vidět prvek za ním, plný díl prstence ho zakryje`, () => {
    const ring = box(facing(torus(100, 30, { x: 200, y: 150, z: 0 }), 150));
    const small = (x: number): ItemBox => ({ x, y: 100, z: 130, dx: 40, dy: 20, dz: 40, role: 'body' });
    const s = scene([{ boxes: [ring] }, { boxes: [small(180), small(80)], y: 1000 }], 'elevation');
    expect(extent(linesOf(s, 0))).toEqual([370, 630, 20, 280]);
    const behind = linesOf(s, 1);
    expect(extent(behind)).toEqual([480, 520, 130, 170]);
  });

  it(`${T} / 5: bližší předmět zakryje síť`, () => {
    const ball = { boxes: [box(sphere(100, { x: 200, y: 150, z: 100 }))], y: 1000 };
    const wall: ItemBox = { x: 0, y: 0, z: 0, dx: 400, dy: 20, dz: 300, role: 'body' };
    expect(
      linesOf(scene([ball, { boxes: [wall] }], 'elevation'), 0)
        .flatMap((l) => l.points)
        .filter((p) => p.y > 1),
    ).toEqual([]);
    expect(linesOf(scene([ball], 'elevation'), 0).length).toBeGreaterThan(0);
  });

  it(`${T} / 4: vyznačený okraj mísy je v pohledu zepředu vidět, zezadu ne; díl před ním ho zakryje`, () => {
    const cup = box(facing(bowl({ x: 200, y: 150, z: 0 }), 0));
    const edge = (p: Put) =>
      linesOf(scene([p], 'elevation')).filter((l) =>
        l.points.every((q) => Math.abs(Math.hypot(q.x - 500, q.y - 150) - 80) < 1),
      );
    expect(edge({ boxes: [cup] }).length).toBeGreaterThan(0);
    expect(edge({ boxes: [cup], rotation: 180 })).toHaveLength(0);
    const lid: ItemBox = { x: 90, y: 200, z: 40, dx: 220, dy: 10, dz: 220, role: 'body' };
    expect(edge({ boxes: [cup, lid] })).toHaveLength(0);
  });

  it(`${T} / 6: zrcadlený a natočený kus má síť s normálami ven (kladný objem v modelu)`, () => {
    const mesh = bowl({ x: 200, y: 150, z: 0 });
    for (const p of [{}, { mirrored: true }, { rotation: 30 }, { rotation: 30, mirrored: true }]) {
      const s = scene([{ boxes: [box(mesh)], ...p }], 'section', -150);
      const x = itemSolids(s.m, s.m.items![s.ids[0]!]!)[0]!;
      const faces = x.faces;
      const vol = faces.reduce((v, [a, b, c]) => {
        const [p0, q, r] = [a!, b!, c!];
        return (
          v +
          (p0.x * (q.y * r.z - q.z * r.y) + p0.y * (q.z * r.x - q.x * r.z) + p0.z * (q.x * r.y - q.y * r.x)) /
            6
        );
      }, 0);
      expect(vol).toBeGreaterThan(1e6);
    }
  });

  it(`${T} / 7: dva kusy sdílejí jednu síť; nad 20 000 trojúhelníků na kus chyba s cestou`, () => {
    const mesh = sphere(100, { x: 200, y: 150, z: 100 });
    const s = scene([{ boxes: [box(mesh)] }, { boxes: [box(mesh)], y: 1000, rotation: 90 }], 'elevation');
    const local = s.ids.map((id) => itemSolids(s.m, s.m.items![id]!)[0]!.mesh?.local);
    expect(local[0]).toBe(mesh);
    expect(local[1]).toBe(mesh);
    const parts = [{ id: 'noha' }, { id: 'koule' }] as unknown as PartDef[];
    const solids = (n: number) =>
      Array.from({ length: n }, () => ({ part: 'koule', mesh })) as unknown as PartSolid[];
    expect(meshLimitIssue(parts, solids(9))).toBeNull();
    expect(meshLimitIssue(parts, solids(10))).toMatchObject({
      path: 'parts[1].shape',
      message: expect.stringMatching(/20000 trojúhelníků/) as string,
    });
  });

  it(`${T} / 3: obrys dílu ze sítě pro Editor 2D je silueta s otvorem`, () => {
    const ring = box(facing(torus(100, 30, { x: 200, y: 150, z: 0 }), 150));
    const s = scene([{ boxes: [ring] }], 'elevation');
    const holes = (view: string, x = s) => {
      const r = elementOutline2d.run(x.m, { elementIds: x.ids, view: view as 'plan' });
      const parts = (r as { elements: { parts: { holes?: unknown[]; area: number }[] }[] }).elements[0]!
        .parts;
      return parts.map((p) => [p.holes?.length ?? 0, p.area > 10_000]);
    };
    expect(holes('front')).toEqual([[1, true]]);
    expect(holes('back')).toEqual([[1, true]]);
    for (const v of ['plan', 'left', 'right']) expect(holes(v), v).toEqual([[0, true]]);
    const turnedRing = scene([{ boxes: [ring], rotation: 30, mirrored: true }], 'elevation');
    expect(holes('front', turnedRing)).toEqual([[1, true]]);
  });
});
