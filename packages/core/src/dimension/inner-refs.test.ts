// Kóta na osu otvoru, na hranici vrstev ve stěně a na rám střešního okna (přání z projektu podkroví 1. 1. 2027).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { roofWindowDimPoints } from '../roof-window/dim-edges.ts';
import { pickInnerRefs } from '../selection/pick-inner.ts';
import { selectableWallGeometry } from '../selection/pick.ts';
import { fixture } from '../testing/fixture.ts';
import { layerBoundaries } from '../wall/layer-boundary.ts';
import { remapBoundary } from '../wall/layer-remap.ts';
import { wallSection } from '../wall/queries.ts';
import { dimensionLine } from './align.ts';
import { facePath, measureDimension } from './measure.ts';
import { pickOutlineRef } from './outline-pick.ts';
import { dimensionOpening } from './opening-text.ts';

type F = ReturnType<typeof fixture>;
const T = 'pravidla-interakce / kóty 7';
const type = (f: F, name: string) => Object.values(f.model.wallTypes).find((t) => t.name === name)!.id;
const value = (f: F, id: Id) => measureDimension(f.model, f.model.dimensions[id]!);

function wallWithWindow(typeName = 'Obvodová zateplená 465') {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  f.run('wall.setType', { wallIds: [w], typeId: type(f, typeName) });
  const [o] = f.run('opening.create', { wallId: w, offset: 2000, width: 1200, height: 1500, sill: 900 });
  const dim = (a: object, b: object, y = -1000) =>
    f.run('dimension.createSet', {
      viewId: f.viewId,
      items: [{ kind: 'linear', refs: [a, b] }],
      point: vec(0, y),
    })[0]!;
  return { f, w, o: o!, dim };
}

describe(`${T}: osa okna a dveří`, () => {
  it(`${T}: kóta od čela stěny k ose drží osu při posunu i změně šířky otvoru`, () => {
    const { f, w, o, dim } = wallWithWindow();
    const d = dim({ wallId: w, face: 'start' }, { wallId: w, openingId: o, face: 'axis' });
    expect(value(f, d)).toBeCloseTo(2600);
    f.run('opening.move', { openingIds: [o], distance: 400 });
    expect(value(f, d)).toBeCloseTo(3000);
    expect(dimensionLine(f.model, f.model.dimensions[d]!)!.start.y).toBeCloseTo(-1000);
  });

  it(`${T}: kóta k ose není šířka otvoru, číslo k hraně mění šířku kolem stojící osy`, () => {
    const { f, w, o, dim } = wallWithWindow();
    const half = dim({ wallId: w, openingId: o, face: 'axis' }, { wallId: w, openingId: o, face: 'end' });
    expect(value(f, half)).toBeCloseTo(600);
    expect(dimensionOpening(f.model, f.model.dimensions[half]!)).toBeNull();
    f.run('dimension.setValue', { dimensionId: half, value: 700 });
    expect(f.model.openings[o]).toMatchObject({ width: 1400, offset: 1900 });
    const axis = dim({ wallId: w, face: 'start' }, { wallId: w, openingId: o, face: 'axis' });
    f.run('dimension.setValue', { dimensionId: axis, value: 3000, moveRef: 1 });
    expect(f.model.openings[o]!.offset).toBeCloseTo(2300);
  });
});

describe('pravidla-interakce / kóty 8', () => {
  it('pravidla-interakce / kóty 8: Rozdělit rovnoměrně odmítne řadu k otvoru a nic neposune', () => {
    const { f, w, o } = wallWithWindow();
    const axis = { wallId: w, openingId: o, face: 'axis' };
    const [d] = f.run('dimension.createSet', {
      viewId: f.viewId,
      items: [
        { kind: 'linear', refs: [{ wallId: w, face: 'start' }, axis] },
        { kind: 'linear', refs: [axis, { wallId: w, face: 'end' }] },
      ],
      point: vec(0, -1000),
    });
    const was = f.model;
    expect(() => f.run('dimension.equalize', { dimensionId: d })).toThrow(/jen řadu kót ke stěnám/);
    expect(f.model).toBe(was);
  });
});

describe(`${T}: hranice vrstev ve stěně`, () => {
  const core = (f: F, w: Id) => {
    const l = wallSection(f.model, f.wall(w)).layers;
    const i = l.findIndex((x) => x.layer.function === 'core');
    return { from: i, to: i + 1, thickness: l[i]!.layer.thickness, count: l.length };
  };

  it(`${T}: kóta jádra měří tloušťku jádra a po přidání vrstvy drží jádro na stejné čáře`, () => {
    const { f, w, dim } = wallWithWindow();
    const c = core(f, w);
    expect(c.from).toBeGreaterThan(0);
    const d = dim(
      { wallId: w, face: 'layer', boundary: c.from },
      { wallId: w, face: 'layer', boundary: c.to },
    );
    expect(value(f, d)).toBeCloseTo(c.thickness);
    const line = () => dimensionLine(f.model, f.model.dimensions[d]!)!;
    const c0 = line().c;
    const mat = wallSection(f.model, f.wall(w)).layers[0]!.layer.materialId;
    f.run('wallType.addLayer', {
      typeId: f.wall(w).typeId,
      bandIndex: 0,
      index: 0,
      layer: { materialId: mat, thickness: 30, function: 'finish' },
    });
    expect(core(f, w).from).toBe(c.from + 1);
    expect(value(f, d)).toBeCloseTo(c.thickness);
    expect(f.model.dimensions[d]).toMatchObject({ refs: [{ boundary: c.from + 1 }, { boundary: c.to + 1 }] });
    expect(line().c).toBeCloseTo(c0);
  });

  it(`${T}: hranice, která po změně typu zmizela, kótu smaže s hláškou; chybná hranice se odmítne`, () => {
    const { f, w, dim } = wallWithWindow();
    const d = dim({ wallId: w, face: 'ref' }, { wallId: w, face: 'layer', boundary: 1 });
    expect(() => dim({ wallId: w, face: 'ref' }, { wallId: w, face: 'layer', boundary: 99 })).toThrow();
    const r = f.editor.execute('wall.setType', { wallIds: [w], typeId: type(f, 'Zdivo 300') });
    expect(f.model.dimensions[d]).toBeUndefined();
    expect(JSON.stringify(r)).toContain('Kóta zanikla s vrstvou');
  });

  it(`${T}: přiřazení hranic – stejné vrstvy, pak líc jádra, jinak nic`, () => {
    const l = (materialId: string, fn: 'core' | 'finish' | 'insulation') =>
      ({ materialId, thickness: 10, function: fn, extendTop: 0, extendBottom: 0 }) as const;
    const was = [l('o', 'finish'), l('z', 'core'), l('i', 'insulation')];
    expect(remapBoundary(was, [l('x', 'finish'), l('o', 'finish'), l('z', 'core')], 1)).toBe(2);
    expect(remapBoundary(was, [l('o', 'finish'), l('i', 'finish'), l('b', 'core')], 1)).toBe(2);
    expect(remapBoundary(was, [l('o', 'finish'), l('b', 'core')], 2)).toBeNull();
    expect(remapBoundary(was, [l('a', 'finish'), l('b', 'core'), l('c', 'insulation')], 2)).toBe(2);
  });
});

describe(`${T}: rám střešního okna`, () => {
  function attic() {
    const f = fixture();
    const typeId = Object.values(f.model.roofTypes).find((t) => t.name.startsWith('Šikmá'))?.id;
    const rect = { a: vec(0, 0), b: vec(10000, 8000) };
    const [roofId] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId, rect, shape: 'gable', slope: 45, refOffset: 800 },
    });
    const place = (x: number) =>
      f.run('roofWindow.place', { point: vec(x, 2000), template: 'stresni-kyvne-78x118', sill: 1100 })[0]!;
    const ref = (ownerId: string, edge: number, outline = 'roofWindow') => ({ outline, ownerId, edge });
    const dim = (a: object, b: object) =>
      f.run('dimension.create', { viewId: f.viewId, kind: 'linear', refs: [a, b] })[0]!;
    return { f, roofId: roofId!, a: place(3000), b: place(6000), ref, dim };
  }

  it(`${T}: šířka rámu je rozměr okna, stavební otvor zůstává větší; osa po spádu je uprostřed`, () => {
    const { f, a, b, ref, dim } = attic();
    const o = f.model.slabOpenings[a]!;
    const joint = f.model.windowTypes[o.fill!.typeId]!.joint;
    expect(joint).toBeGreaterThan(0);
    const frame = value(f, dim(ref(a, 1), ref(a, 3)));
    expect(frame).toBeCloseTo(780);
    expect(value(f, dim(ref(a, 1, 'slabOpening'), ref(a, 3, 'slabOpening')))).toBeCloseTo(frame + 2 * joint);
    expect(value(f, dim(ref(a, 3), ref(a, 4)))).toBeCloseTo(frame / 2);
    const between = dim(ref(a, 4), ref(b, 4));
    expect(value(f, between)).toBeCloseTo(3000);
    f.run('dimension.setValue', { dimensionId: between, value: 3200, moveRef: 1 });
    expect(value(f, between)).toBeCloseTo(3200);
    expect(f.model.slabOpenings[b]!.roofPlace!.s).toBeCloseTo(6200);
  });

  it(`${T}: kóta jde s oknem a smaže se s ním; myš z dálky bere rám, zblízka i stavební otvor`, () => {
    const { f, a, ref, dim } = attic();
    const view = f.model.views[f.viewId]!;
    const edge = (kind: string) => facePath(f.model, { outline: kind, ownerId: a, edge: 1 } as never);
    const [fx, hx] = [edge('roofWindow'), edge('slabOpening')].map((p) => p.start.x);
    const y = (edge('roofWindow').start.y + edge('roofWindow').end.y) / 2 + 150;
    expect(pickOutlineRef(f.model, view, vec(hx!, y), 120)!.ref).toMatchObject(ref(a, 1));
    expect(pickOutlineRef(f.model, view, vec(hx!, y), 5)!.ref).toMatchObject(ref(a, 1, 'slabOpening'));
    expect(pickOutlineRef(f.model, view, vec(fx!, y), 5)!.ref).toMatchObject(ref(a, 1));
    const d = dim(ref(a, 1), ref(a, 3));
    f.run('selection.delete', { slabOpeningIds: [a] });
    expect(f.model.dimensions[d]).toBeUndefined();
  });

  it(`${T}: po změně typu okna kóta rámu ukáže novou šířku`, () => {
    const { f, a, ref, dim } = attic();
    const d = dim(ref(a, 1), ref(a, 3));
    const typeId = f.model.slabOpenings[a]!.fill!.typeId;
    const width = f.model.windowTypes[typeId]!.width;
    f.run('windowType.update', { typeId, width: width + 160 });
    expect(value(f, d)).toBeCloseTo(940);
  });

  it.each([
    [true, 'roofWindow'],
    [false, 'roofWindow'],
    [true, 'slabOpening'],
    [false, 'slabOpening'],
  ] as const)(
    `${T}: zrcadlená střecha – kóta měří tutéž stranu okna (okna ve výběru: %s, %s)`,
    (all, outline) => {
      const { f, roofId, a, b, ref, dim } = attic();
      const d = dim(ref(a, 1, outline), ref(b, 3, outline));
      const was = value(f, d);
      f.run('selection.transform', {
        ...{ roofIds: [roofId], ...(all && { slabOpeningIds: [a, b] }) },
        mirror: { a: vec(12000, 0), b: vec(12000, 1000) },
      });
      expect(roofWindowDimPoints(f.model, a)![0]!.x).toBeGreaterThan(20000);
      expect(value(f, d)).toBeCloseTo(was);
    },
  );

  it(`${T}: kóta na rám v zrcadlené kopii střechy měří kopii okna na téže straně`, () => {
    const { f, roofId, a, b, ref, dim } = attic();
    const d = dim(ref(a, 1), ref(b, 3));
    const made = f.run('selection.transform', {
      ...{ roofIds: [roofId], slabOpeningIds: [a, b], dimensionIds: [d], copy: true },
      mirror: { a: vec(12000, 0), b: vec(12000, 1000) },
    });
    const copy = made.find((id) => f.model.dimensions[id])!;
    const refs = (f.model.dimensions[copy] as { refs: readonly { ownerId: string }[] }).refs;
    expect(refs.every((r) => made.includes(r.ownerId))).toBe(true);
    expect(value(f, copy)).toBeCloseTo(value(f, d));
  });
});

describe(`${T}: co se chytí pod kurzorem`, () => {
  it(`${T}: osa uprostřed otvoru, z dálky nic navíc; vrstvy jen v pohledu, který je kreslí`, () => {
    const { f, w, o } = wallWithWindow();
    const view = () => f.model.views[f.viewId]!;
    const style = (n: string) => Object.values(f.model.display.styles).find((s) => s.name === n)!.id;
    f.run('view.setStyle', { viewId: f.viewId, styleId: style('Projekt') });
    const mid = vec(2605, 200);
    expect(pickInnerRefs(f.model, view(), mid, 12)[0]!.ref).toEqual({
      wallId: w,
      openingId: o,
      face: 'axis',
    });
    expect(pickInnerRefs(f.model, view(), mid, 700)).toEqual([]);
    const i = wallSection(f.model, f.wall(w)).layers.findIndex((x) => x.layer.function === 'core');
    const at = layerBoundaries(f.model, f.wall(w))[i - 1]!.start;
    const hit = () => pickInnerRefs(f.model, view(), vec(4500, at.y + 1), 12)[0]?.ref;
    expect(selectableWallGeometry(f.model, view())).toHaveLength(1);
    expect(hit()).toEqual({ wallId: w, face: 'layer', boundary: i });
    f.run('view.setStyle', { viewId: f.viewId, styleId: style('Studie') });
    expect(hit()).toBeUndefined();
  });
});
