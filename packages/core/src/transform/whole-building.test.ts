import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { measureDimension } from '../dimension/measure.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { sectionFrame } from '../section/frame.ts';
import { FIT_FROM, fitCamera } from '../view-3d/camera.ts';
import { newView3d } from '../view-3d/types.ts';
import { rotationAbout } from '../group/placement.ts';
import { fixture } from '../testing/fixture.ts';
import { allWalls } from '../wall/queries.ts';
import { turnViews } from './whole-views.ts';

const T = 'návrhy 12-30 / B2';
const TURN = { angleDeg: 15, center: vec(0, 0) };
const near = (p: { x: number; y: number }, x: number, y: number) => {
  expect(p.x).toBeCloseTo(x, 0);
  expect(p.y).toBeCloseTo(y, 0);
};

/** Dům 10 × 8 m o dvou podlažích s řezem, zamčenou kótou a zamčenou kresbou. */
function house() {
  const f = fixture();
  const up = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 })[0]!;
  const rect = (storeyId: string) =>
    f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(10000, 8000) });
  const low = rect(f.storeyId);
  const high = rect(up);
  const cut = f.run('section.create', { start: vec(5000, -1000), end: vec(5000, 9000) })[0]!;
  return { f, up, low, high, cut };
}

/** Všechna čísla modelu se liší nejvýš o 0,01 mm a zbytek je stejný. */
function same(a: unknown, b: unknown, path = ''): string[] {
  if (typeof a === 'number' && typeof b === 'number')
    return Math.abs(a - b) <= 0.01 ? [] : [`${path}: ${a} × ${b}`];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) =>
      same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`),
    );
  }
  return a === b ? [] : [`${path}: ${String(a)} × ${String(b)}`];
}

describe(T, () => {
  it(`${T} 1–2: roh i řez se otočí jednou v obou podlažích`, () => {
    const { f, low, high, cut } = house();
    f.run('building.transform', TURN);
    for (const ids of [low, high]) {
      const pts = ids.flatMap((id) => [f.wall(id).path.start, f.wall(id).path.end]);
      const corner = pts.filter((p) => Math.hypot(p.x - 9659, p.y - 2588) < 2);
      expect(corner).toHaveLength(2);
    }
    near(f.model.sections[cut]!.points[0]!, 5088, 328);
  });

  it(`${T} 3: pohledy kolem domu se otočí s ním a při posunu dál sledují obálku`, () => {
    const { f } = house();
    const around = (m: Model) => Object.values(m.sections).filter((s) => s.auto);
    const was = around(f.model);
    expect(was).toHaveLength(4);
    f.run('building.transform', { vector: vec(1000, 500) });
    around(f.model).forEach((s, i) => {
      near(s.points[0]!, was[i]!.points[0]!.x + 1000, was[i]!.points[0]!.y + 500);
      expect(s.auto?.locked).toBe(false);
    });
    f.run('building.transform', TURN);
    const looks = around(f.model).map((s) => sectionFrame(s).look);
    expect(Math.atan2(looks[0]!.y, looks[0]!.x) * (180 / Math.PI)).toBeCloseTo(105, 3);
    f.run('building.transform', { angleDeg: 75 });
    expect(around(f.model).map((s) => s.name)).toEqual(['Východní', 'Severní', 'Západní', 'Jižní']);
  });

  it(`${T} 4: natočení projektu stojí a program to napíše`, () => {
    const { f } = house();
    const { project } = f.model;
    const r = f.editor.execute('building.transform', TURN);
    expect(r.ok && r.notes?.[0]).toMatch(/Terén, pozemky, sítě a natočení projektu zůstaly na místě/);
    expect(f.model.project).toEqual(project);
  });

  it(`${T} 5: zamčená kresba jde s domem a zůstane zamčená`, () => {
    const { f } = house();
    const shape = { kind: 'line', a: vec(10000, 0), b: vec(0, 0) };
    const [id] = f.run('draft.create', { storeyId: f.storeyId, shape });
    f.run('draft.update', { draftIds: [id], locked: true });
    f.run('building.transform', TURN);
    const d = f.model.drafts[id!]!;
    expect(d.locked).toBe(true);
    if (d.shape.kind === 'line') near(d.shape.a, 9659, 2588);
  });

  it(`${T}: výřez půdorysu a kamera 3D jdou s domem, situace stojí`, () => {
    const { model: m, viewId } = house().f;
    const crop = { min: vec(0, 0), max: vec(10000, 8000) };
    const plan = { ...m.views[viewId]!, crop };
    const v3 = newView3d('v3', '3D', plan.styleId);
    const camera = fitCamera(
      { min: { x: 0, y: 0, z: 0 }, max: { x: 10, y: 10, z: 10 } },
      FIT_FROM,
      'axonometric',
    );
    const cropped = {
      ...m,
      views: { ...m.views, [viewId]: plan, site: { ...plan, id: 'site', kind: 'site' as const } },
      views3d: { v3: { ...v3, camera } },
    };
    const after = turnViews(cropped, rotationAbout(vec(0, 0), 90));
    expect(after.views[viewId]!.crop).toEqual({ min: vec(-8000, 0), max: vec(0, 10000) });
    expect(after.views['site']!.crop).toEqual(crop);
    near(after.views3d['v3']!.camera!.target, -5, 5);
  });

  it(`${T} 3: souměrná deska otočená o 180° nepřehodí zábradlí ani kótu na protější hranu`, () => {
    const f = fixture();
    const wall = f.line(vec(0, -2000), vec(10000, -2000));
    const slabId = f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.slabTypes)[0],
      rect: { a: vec(0, 0), b: vec(10000, 8000) },
    })[0]!;
    const seg = { kind: 'slab-edge', slabId, from: 0, to: 1 };
    const railing = f.run('railing.create', { storeyId: f.storeyId, segments: [seg] })[0]!;
    const refs = [
      { wallId: wall, face: 'ref' },
      { outline: 'slab', ownerId: slabId, edge: 0 },
    ];
    const dim = f.run('dimension.create', { kind: 'linear', viewId: f.viewId, refs, offset: 500 })[0]!;
    const value = () => measureDimension(f.model, f.model.dimensions[dim]!);
    const was = value();
    f.run('building.transform', { angleDeg: 180, center: vec(5000, 4000) });
    expect(f.model.railings[railing]?.segments).toEqual([seg]);
    expect(value()).toEqual(was);
    f.run('selection.transform', {
      wallIds: [wall],
      slabIds: [slabId],
      dimensionIds: [dim],
      rotate: { center: vec(5000, 4000), angleDeg: 180 },
    });
    expect(f.model.railings[railing]?.segments).toEqual([seg]);
    expect(value()).toEqual(was);
  });

  it(`${T}: nulové zadání a prázdný projekt se odmítnou`, () => {
    expect(() => house().f.run('building.transform', { angleDeg: 360 })).toThrow(/nulový/);
    expect(() => fixture().run('building.transform', TURN)).toThrow(/žádný prvek/);
  });
});

const KEYS = ['dum', 'vikyr-typ', 'desky-d4', 'menu-skupiny'];
describe.each(KEYS)(`${T} 3, 6: ukázka %s`, (key) => {
  const m = buildSample(
    SAMPLES.find((s) => s.key === key)!,
    sequentialIds(),
  );
  const turn = (e: Editor, angleDeg: number) => {
    const r = e.execute('building.transform', { angleDeg, center: vec(0, 0) });
    if (!r.ok) throw new Error(r.error.message);
  };
  const measures = (x: Model) => ({
    walls: allWalls(x).map((w) => wallQuantities(x, w, 0).volume),
    rooms: [...allRoomGeometry(x).values()].map((g) => g.area / 1e6),
    dims: Object.values(x.dimensions).map((d) => measureDimension(x, d)),
  });

  const places = (x: Model) => ({
    walls: allWalls(x).map((w) => w.path),
    roofs: Object.values(x.elements).flatMap((r) => (r.category === 'roof' ? [r.outline] : [])),
    openings: Object.values(x.openings).map((o) => Math.round(o.offset)),
    rooms: Object.values(x.rooms).map((r) => r.seed),
    stairs: Object.values(x.stairs).map((s) => s.points),
    items: Object.values(x.items).map((i) => i.point),
    cabinets: Object.values(x.cabinets).map((c) => c.position),
    drafts: Object.values(x.drafts).map((d) => d.shape),
  });

  it(`${T} 3, 6: ${key} – čísla zůstanou, −15° vrátí míry, Zpět vrátí přesně původní model`, () => {
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const before = measures(m);
    turn(e, 15);
    expect(same(before, measures(e.model))).toEqual([]);
    expect(Object.keys(e.model.elements)).toEqual(Object.keys(m.elements));
    turn(e, -15);
    expect(same(places(m), places(e.model))).toEqual([]);
    e.undo();
    e.undo();
    expect(e.model).toEqual(m);
  }, 90_000);
});
