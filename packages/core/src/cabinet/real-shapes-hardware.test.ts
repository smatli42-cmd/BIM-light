// Skutečné tvary úchytek a kování a podrobnost jejich kresby (pokyn uživatele 2026-12-26;
// docs/STAV-nabytek-atyp.md „Skutečné tvary profilů a kování“, akceptační list 3, 4 a 6).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { ROUND_STIRRUP } from '../item-template/example-handles.ts';
import type { Detail } from '../style/types.ts';
import { fixture } from '../testing/fixture.ts';
import { flatPlane } from '../wall-roof/underside.ts';
import { effectiveFrame } from '../section/frame.ts';
import { solidsProjection } from './custom-part-section.ts';
import { hardwareSolids } from './hardware-solids.ts';
import { bounds, look, plan, volume } from '../testing/furniture-shapes.ts';
import { fittingItems } from './fittings.ts';
import { cabinetHandles } from './handles.ts';
import { cabinetSolidPlans } from './part-clash.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / skutečné tvary';

function handled(handle: object, front: 'door' | 'drawers' = 'door') {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 720, depth: 500, plinth: 0 },
  });
  f.run('cabinet.setSpace', { cabinetId: id, path: [], front, handle });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const h = () => cabinetHandles(c(), f.model)[0]!;
  const own = () => cabinetSolids(f.model, c()).filter((x) => x.boardId === `handle:${h().frontId}`);
  return { f, id: id as string, c, h, own };
}

/** Tělesa se vejdou do dosavadního obalu kování a dotýkají se jeho stran. */
function fillsBox(
  xs: readonly CabinetSolid[],
  k: { x: number; y: number; dx: number; dy: number },
  tol = 0.2,
) {
  const b = bounds(xs);
  expect(b.x[0]).toBeCloseTo(k.x, 0);
  expect(b.x[1]).toBeCloseTo(k.x + k.dx, 0);
  expect(b.y[0]).toBeGreaterThan(k.y - tol);
  expect(b.y[1]).toBeLessThan(k.y + k.dy + tol);
}

describe(`${P} 3: úchytky a kování mají tvar`, () => {
  it.each([
    ['handleBar', { length: 160 }],
    ['handleKnob', undefined],
    ['handleEdge', undefined],
  ])(`${P} 3: %s v dosavadním obalu, menší objem než kvádr, náraz podle kvádru`, (template, params) => {
    const { h, own } = handled({ template, ...(params && { params }) });
    const k = h().box!;
    fillsBox(own(), k);
    expect(volume(own())).toBeLessThan(k.dx * k.dy * k.dz * 0.8);
    const plans = own().flatMap(cabinetSolidPlans);
    expect(plans).toHaveLength(1);
    // Rozumný počet ploch: 3D se nezpomalí.
    expect(own().reduce((s, x) => s + x.faces.length, 0)).toBeLessThan(240);
  });

  it(`${P} 3: tyčové madlo je kulatá tyč na dvou nožkách, za ní mezera pro prsty`, () => {
    const { h, own } = handled({ template: 'handleBar', params: { length: 160 } });
    expect(own()).toHaveLength(3);
    const k = h().box!;
    const [rod, ...posts] = own().map((x) => bounds([x]));
    // Tyč Ø 12 vpředu po celé délce, za ní mezera pro prsty; nožky Ø 9 od osy tyče k čelu.
    expect(rod!.y[1]! - rod!.y[0]!).toBeCloseTo(12, 0);
    expect(rod!.z[1]! - rod!.z[0]!).toBeCloseTo(k.dz, 3);
    for (const p of posts) {
      expect(p.y[1]).toBeCloseTo(k.y + k.dy, 3);
      expect(p.z[1]! - p.z[0]!).toBeCloseTo(9, 0);
    }
  });

  it(`${P} 3: knoflík je v pohledu kruh, v půdorysu hlava s krčkem jen v jemné podrobnosti`, () => {
    const { f, id, h } = handled({ template: 'handleKnob' });
    const k = h().box!;
    // Pohled zepředu: vodorovná osa kreslení začíná na x = −500.
    const [cx, cz] = [k.x + k.dx / 2 + 500, k.z + k.dz / 2];
    const onCircle = (d: Detail) =>
      new Set(
        look(f, id, d)
          .flatMap((p) => p.points)
          .filter((q) => Math.abs(Math.hypot(q.x - cx, q.y - cz) - 15) < 0.2)
          .map((q) => `${Math.round(q.x * 10)},${Math.round(q.y * 10)}`),
      ).size;
    expect(onCircle('fine')).toBeGreaterThanOrEqual(20);
    expect(onCircle('coarse')).toBeGreaterThanOrEqual(20);
    const own = (d: Detail) => plan(f, id, d).filter((p) => p.source.role.startsWith('kování handle:'));
    expect(own('fine')).toHaveLength(1);
    expect(own('fine')[0]!.points.length).toBeGreaterThan(8);
    expect(own('coarse')).toEqual([]);
  });

  it(`${P} 3: madlo od AI má přednost před tvarem z knihovny a je i v půdorysu`, () => {
    const f0 = fixture();
    const [template] = f0.run('itemTemplate.create', { definition: ROUND_STIRRUP });
    const [id] = f0.run('cabinet.create', {
      ...{ storeyId: f0.storeyId, point: vec(0, 0), width: 600, height: 720, depth: 500 },
    });
    f0.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', handle: { template } });
    const c = f0.model.cabinets[id as string] as Cabinet;
    const own = cabinetSolids(f0.model, c).filter((x) => x.boardId.startsWith('handle:'));
    expect(own).toHaveLength(3);
    expect(own.every((x) => x.bulk === undefined && x.materialId !== undefined)).toBe(true);
    const drawn = plan(f0, id as string, 'fine').filter((p) => p.source.role.startsWith('kování handle:'));
    expect(drawn.length).toBeGreaterThan(0);
  });

  it.each([
    ['caster', 75, 3],
    ['foot', 100, 1],
  ] as const)(
    `${P} 3: %s výšky %i pod dnem – každý kus v obalu, kreslí se po dílech`,
    (kind, height, wholes) => {
      const f = fixture();
      const [id] = f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 500, depth: 400, plinth: 0 },
        elevation: height,
      });
      const c = () => f.model.cabinets[id as string] as Cabinet;
      const bottom = c().boards.find((b) => b.gen === 'bottom')!.id;
      f.run('cabinet.addFitting', { cabinetId: id, kind, host: bottom, height });
      const items = fittingItems(c());
      expect(items).toHaveLength(4);
      for (const it of items) {
        const own = cabinetSolids(f.model, c()).filter(
          (x) => x.boardId === `fit:${it.fittingId}:${it.index}`,
        );
        expect(new Set(own.map((x) => x.whole)).size).toBe(wholes);
        fillsBox(own, it.boxes[0]!);
        const z = bounds(own).z as [number, number];
        expect(z[0]).toBeCloseTo(c().elevation - height, 1);
        expect(z[1] - z[0]).toBeCloseTo(height, 1);
        expect(own.reduce((s, x) => s + x.faces.length, 0)).toBeLessThan(200);
      }
      const under = plan(f, id as string, 'fine').filter((p) => p.source.role.startsWith('kování fit:'));
      expect(under.length).toBeGreaterThanOrEqual(4);
      expect(under.every((p) => p.stroke.lineType !== 'solid')).toBe(true);
    },
  );

  it.each([10, 40, 100, 200])(`${P} 3: kolečko výšky %i mm nepřeleze destičku ani podlahu`, (height) => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 500, depth: 400, plinth: 0 },
      elevation: height,
    });
    const c = () => f.model.cabinets[id as string] as Cabinet;
    const bottom = c().boards.find((b) => b.gen === 'bottom')!.id;
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'caster', host: bottom, height });
    const it0 = fittingItems(c())[0]!;
    const own = cabinetSolids(f.model, c()).filter((x) => x.boardId === `fit:${it0.fittingId}:0`);
    fillsBox(own, it0.boxes[0]!);
    const part = (name: string) => bounds(own.filter((x) => x.whole!.includes(`/${name}`)));
    const [wheel, fork] = [part('wheel'), part('fork')];
    expect(wheel.z[0]).toBeCloseTo(c().elevation - height, 1);
    // Kolo je pod korunou vidlice a ta je pod destičkou.
    expect(wheel.z[1]!).toBeLessThan(fork.z[1]!);
    expect(fork.z[1]!).toBeLessThan(part('plate').z[1]!);
    expect(fork.z[0]!).toBeGreaterThan(wheel.z[0]!);
  });

  it(`${P} 3: pod šikminou se tvarovaná úchytka seřízne a těleso zůstane uzavřené`, () => {
    const { f, c, h, own } = handled({ template: 'handleKnob' });
    const mid = h().box!.z + h().box!.dz / 2;
    const big = [vec(-9e3, -9e3), vec(9e3, -9e3), vec(9e3, 9e3), vec(-9e3, 9e3)];
    const faces = [{ ...flatPlane(mid), roofId: 'r', polygon: big }];
    const cut = hardwareSolids(f.model, c(), { faces, cover: [], bodyFaces: faces });
    expect(cut.every((x) => x.clipped)).toBe(true);
    expect(volume(cut) / volume(own())).toBeCloseTo(0.5, 2);
    expect(
      Math.max(...cut.flatMap((x) => [...x.faces, ...(x.bulk ?? [])].flat().map((q) => q.z))),
    ).toBeCloseTo(mid, 3);
    expect(
      hardwareSolids(f.model, c(), { faces: [{ ...faces[0]!, c: mid - 100 }], cover: [], bodyFaces: [] }),
    ).toEqual([]);
  });

  it(`${P} 3: háček je destička s ohnutou pásovinou, věšáková lišta má háčky po 150 mm`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), width: 1000, height: 1700, depth: 268 },
    });
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'wall-panel' });
    const c = () => f.model.cabinets[id as string] as Cabinet;
    f.run('cabinet.addFitting', {
      cabinetId: id,
      kind: 'hangerRail',
      host: 'd1',
      length: 500,
      x: 50,
      z: 900,
    });
    const of = (kind: string) => {
      const it = fittingItems(c()).find((x) => x.kind === kind)!;
      const own = cabinetSolids(f.model, c()).filter((x) => x.boardId === `fit:${it.fittingId}:${it.index}`);
      fillsBox(own, it.boxes[0]!);
      return new Set(own.map((x) => x.whole));
    };
    expect(of('hook').size).toBe(2);
    expect([...of('hangerRail')].filter((k) => k!.includes('/hook'))).toHaveLength(3);
  });
});

describe(`${P} 4: podrobnost`, () => {
  it(`${P} 4: hrubá podrobnost kreslí kování jedním vnějším obrysem, střední a jemná i jeho díly`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 500, depth: 400, plinth: 0 },
      elevation: 75,
    });
    const bottom = (f.model.cabinets[id as string] as Cabinet).boards.find((b) => b.gen === 'bottom')!.id;
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'caster', host: bottom, height: 75 });
    // Z boku je kolo zčásti za vidlicí: hrubě jeden obrys, jemně obrys každého dílu.
    const low = (d: Detail) => look(f, id as string, d, true).filter((p) => p.points.every((q) => q.y < 74));
    expect(low('coarse').length).toBeLessThan(low('fine').length);
    expect(low('medium').length).toBe(low('fine').length);
  });

  it(`${P} 4: zalomený řez sjednotí díly kování v každém úseku, bez švů mezi kusy`, () => {
    const { f, own } = handled({ template: 'handleBar' });
    const [sid] = f.run('section.create', {
      ...{ start: vec(-500, -500), end: vec(3000, -500), direction: 'left', kind: 'elevation' },
    });
    const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[sid as string]!);
    const [part] = frame.parts;
    const mid = 1000;
    const jogged = {
      ...frame,
      parts: [
        { ...part!, u1: mid },
        { ...part!, u0: mid },
      ],
    };
    expect(own().length).toBeGreaterThan(2);
    expect(solidsProjection('c', own(), frame, null)).toHaveLength(1);
    expect(solidsProjection('c', own(), jogged, null).length).toBeLessThanOrEqual(2);
  });
});
