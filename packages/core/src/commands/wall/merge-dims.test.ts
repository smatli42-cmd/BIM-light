// Sloučení dvou stěn v uzlu – půdorysné kóty (revize 09-2 zbytek): kóty druhé stěny přejdou na sloučenou
// a kótovací čára zůstane na místě; čelo ve společném uzlu zanikne – řetězová kóta se přes něj spojí, kóta
// s jediným zbylým odkazem se smaže. Vzor Revit (kóta drží reference, které po úpravě existují).
import { describe, expect, it } from 'vitest';
import { dimensionLine } from '../../dimension/align.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type { Dimension } from '../../dimension/types.ts';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import { planLevelPoint } from '../../level-dim/plan.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { allWalls } from '../../wall/queries.ts';

/** Stěna `a` 0 → 2000 a `b` 2000 → 6000 v přímce (b má okno 3000–4000); `reverse` = b nakreslená proti směru a. */
function scene(reverse = false) {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(2000, 0));
  const conn = [{ end: reverse ? 'end' : 'start', wallId: a, at: 'ATEND' }];
  const b = reverse
    ? f.line(vec(6000, 0), vec(2000, 0), { side: 'right', connections: conn })
    : f.line(vec(2000, 0), vec(6000, 0), { connections: conn });
  const [window1] = f.run('opening.create', {
    wallId: b,
    offset: reverse ? 2000 : 1000,
    width: 1000,
    height: 1250,
  });
  // Stěna rovnoběžná s a / b (pro příčné kóty) a šikmá stěna na vzdáleném konci b (pro úhlovou kótu).
  const far = f.line(vec(0, 4000), vec(6000, 4000));
  return { f, a, b, far, window1: window1 as Id, node: reverse ? ('end' as const) : ('start' as const) };
}

const merge = (f: Fixture, a: Id) => f.run('wall.deleteNode', { wallId: a, end: 'end' });
const dim = (f: Fixture, id: Id) => f.model.dimensions[id] as Dimension;
const value = (f: Fixture, id: Id) => Math.round(measureDimension(f.model, dim(f, id)));
/** Souřadnice kótovací čáry: y u vodorovné, x u svislé. */
const lineAt = (f: Fixture, id: Id, axis: 'x' | 'y') =>
  Math.round(dimensionLine(f.model, dim(f, id))?.start[axis] ?? Number.NaN);
const issues = (f: Fixture) => checkIntegrity(f.model).map((i) => i.message);

/** Řetězová kóta podél a + b: čelo a – uzel – hrany okna – čelo b, kótovací čára v y = −800. */
function chain(s: ReturnType<typeof scene>) {
  const { f, a, b, window1, node } = s;
  const farEnd = node === 'start' ? 'end' : 'start';
  const [o1, o2] = node === 'start' ? ['start', 'end'] : ['end', 'start'];
  const edge = (face: string) => ({ wallId: b, openingId: window1, face });
  const items = [
    [
      { wallId: a, face: 'start' },
      { wallId: a, face: 'end' },
    ],
    [{ wallId: b, face: node }, edge(o1 as string)],
    [edge(o1 as string), edge(o2 as string)],
    [edge(o2 as string), { wallId: b, face: farEnd }],
  ].map((refs) => ({ kind: 'linear', refs }));
  return f.run('dimension.createSet', { viewId: f.viewId, items, point: vec(0, -800) }) as Id[];
}

describe('revize 09-2: půdorysné kóty při sloučení stěn', () => {
  it.each([false, true])(
    'osa okna druhé stěny zůstane osou a hranice vrstvy hranicí (obráceně: %s)',
    (reverse) => {
      const s = scene(reverse);
      const { f, a, b, far, window1 } = s;
      const typeId = Object.values(f.model.wallTypes).find((t) => t.name === 'Obvodová zateplená 465')!.id;
      f.run('wall.setType', { wallIds: [a, b], typeId });
      const ids = f.run('dimension.createSet', {
        viewId: f.viewId,
        items: [
          [
            { wallId: a, face: 'start' },
            { wallId: b, openingId: window1, face: 'axis' },
          ],
          [
            { wallId: b, face: 'layer', boundary: 1 },
            { wallId: far, face: 'ref' },
          ],
        ].map((refs) => ({ kind: 'linear', refs })),
      });
      const was = ids.map((id) => value(f, id));
      expect(was[0]).toBe(3500);
      merge(f, a);
      expect(ids.map((id) => value(f, id))).toEqual(was);
      expect(issues(f)).toEqual([]);
    },
  );

  it('revize 09-2: řetězová kóta se přes zaniklé čelo v uzlu spojí, ostatní úseky přejdou na sloučenou stěnu', () => {
    const s = scene();
    const ids = chain(s);
    expect(ids.map((id) => value(s.f, id))).toEqual([2000, 1000, 1000, 2000]);
    merge(s.f, s.a);
    expect(allWalls(s.f.model)).toHaveLength(2);
    const left = ids.filter((id) => s.f.model.dimensions[id]);
    expect(left.map((id) => value(s.f, id))).toEqual([3000, 1000, 2000]);
    expect(left.map((id) => lineAt(s.f, id, 'y'))).toEqual([-800, -800, -800]);
    const refs = left.flatMap((id) => {
      const d = dim(s.f, id);
      return d.kind === 'linear' ? d.refs.map((r) => ('wallId' in r ? r.wallId : '')) : [];
    });
    expect(new Set(refs)).toEqual(new Set([s.a]));
    // Zůstala jedna řada (jedna skupina zarovnání).
    expect(new Set(left.map((id) => dim(s.f, id).alignGroupId)).size).toBe(1);
    expect(issues(s.f)).toEqual([]);
  });

  it('revize 09-2: stěna nakreslená proti směru – hrany okna a líce se přepojí na správnou stranu, hodnoty i čára zůstanou', () => {
    const s = scene(true);
    const ids = chain(s);
    const [cross] = s.f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: s.b, face: 'ref' },
        { wallId: s.far, face: 'ref' },
      ],
      viewId: s.f.viewId,
    }) as Id[];
    s.f.run('dimension.place', { dimensionIds: [cross], point: vec(5000, 2000) });
    const before = value(s.f, cross as Id);
    merge(s.f, s.a);
    const left = ids.filter((id) => s.f.model.dimensions[id]);
    expect(left.map((id) => value(s.f, id))).toEqual([3000, 1000, 2000]);
    expect(left.map((id) => lineAt(s.f, id, 'y'))).toEqual([-800, -800, -800]);
    expect(value(s.f, cross as Id)).toBe(before);
    expect(lineAt(s.f, cross as Id, 'x')).toBe(5000);
    expect(issues(s.f)).toEqual([]);
  });

  it('revize 09-2: kóta jen k zaniklému čelu se smaže (zbyl by jí jediný odkaz)', () => {
    const s = scene();
    const items = [
      {
        kind: 'linear',
        refs: [
          { wallId: s.a, face: 'start' },
          { wallId: s.a, face: 'end' },
        ],
      },
    ];
    const [lone] = s.f.run('dimension.createSet', { viewId: s.f.viewId, items, point: vec(0, -800) });
    merge(s.f, s.a);
    expect(s.f.model.dimensions[lone as Id]).toBeUndefined();
    expect(issues(s.f)).toEqual([]);
  });

  it('revize 09-2: příčné kóty k lícům obou stěn zůstanou na svém místě ve výkresu', () => {
    const s = scene();
    const make = (wallId: Id, x: number) => {
      const refs = [
        { wallId, face: 'opp' },
        { wallId: s.far, face: 'ref' },
      ];
      const [id] = s.f.run('dimension.create', { kind: 'linear', refs, viewId: s.f.viewId }) as Id[];
      s.f.run('dimension.place', { dimensionIds: [id], point: vec(x, 2000) });
      return id as Id;
    };
    const onA = make(s.a, 500);
    const onB = make(s.b, 5000);
    const before = [value(s.f, onA), value(s.f, onB)];
    merge(s.f, s.a);
    expect([value(s.f, onA), value(s.f, onB)]).toEqual(before);
    expect([lineAt(s.f, onA, 'x'), lineAt(s.f, onB, 'x')]).toEqual([500, 5000]);
    expect(issues(s.f)).toEqual([]);
  });

  it('revize 09-2: délková kóta druhé stěny měří sloučenou stěnu; stejná kóta obou stěn zůstane jednou', () => {
    const s = scene();
    const length = (wallId: Id, offset: number) =>
      s.f.run('dimension.create', {
        kind: 'length',
        ref: { wallId, face: 'ref' },
        offset,
        viewId: s.f.viewId,
      })[0] as Id;
    const onA = length(s.a, -600);
    const onB = length(s.b, -600);
    const other = length(s.b, -1200);
    merge(s.f, s.a);
    expect(value(s.f, onA)).toBe(6000);
    expect(s.f.model.dimensions[onB]).toBeUndefined();
    expect(value(s.f, other)).toBe(6000);
    expect(lineAt(s.f, other, 'y')).toBe(-1200);
    expect(issues(s.f)).toEqual([]);
  });

  it('revize 09-2: úhlová kóta ke druhé stěně přejde na sloučenou stěnu', () => {
    const s = scene();
    const skew = s.f.line(vec(6000, 0), vec(8000, -2000), {
      connections: [{ end: 'start', wallId: s.b, at: 'ATEND' }],
    });
    const [angle] = s.f.run('dimension.create', {
      kind: 'angular',
      wallIds: [s.b, skew],
      viewId: s.f.viewId,
    });
    const before = value(s.f, angle as Id);
    merge(s.f, s.a);
    const d = dim(s.f, angle as Id);
    expect(d.kind === 'angular' && d.wallIds).toEqual([s.a, skew]);
    expect(value(s.f, angle as Id)).toBe(before);
    expect(issues(s.f)).toEqual([]);
  });

  it('revize 09-2: dva zamčené úseky řetězu se spojí v zamčenou kótu se součtem; jeden krok Zpět vrátí stěny i kóty', () => {
    const s = scene();
    const ids = chain(s);
    for (const dimensionId of ids.slice(0, 2)) s.f.run('dimension.setLocked', { dimensionId, locked: true });
    const before = s.f.model;
    merge(s.f, s.a);
    const joined = ids.map((id) => s.f.model.dimensions[id]).find((d) => d?.locked);
    expect(joined?.value).toBeCloseTo(3000, 3);
    expect(Object.values(s.f.model.dimensions).filter((d) => d.locked)).toHaveLength(1);
    expect(s.f.editor.undo()).toBe(true);
    expect(s.f.model).toEqual(before);
  });
  it('revize 09-2: úseky k uzlu se spojí, i když jsou jejich odkazy zapsané proti sobě (hrana → uzel, hrana → uzel)', () => {
    const s = scene();
    const items = [
      [
        { wallId: s.a, face: 'start' },
        { wallId: s.a, face: 'end' },
      ],
      [
        { wallId: s.b, openingId: s.window1, face: 'start' },
        { wallId: s.b, face: 'start' },
      ],
    ].map((refs) => ({ kind: 'linear', refs }));
    const ids = s.f.run('dimension.createSet', { viewId: s.f.viewId, items, point: vec(0, -800) }) as Id[];
    merge(s.f, s.a);
    const left = ids.filter((id) => s.f.model.dimensions[id]);
    expect(left.map((id) => value(s.f, id))).toEqual([3000]);
    expect(lineAt(s.f, left[0] as Id, 'y')).toBe(-800);
    expect(issues(s.f)).toEqual([]);
  });

  it('revize 09-2: kóty délek obou stěn (čelo – čelo) v jedné řadě se spojí v kótu délky sloučené stěny', () => {
    for (const reverse of [false, true]) {
      const s = scene(reverse);
      const caps = (wallId: Id) => ['start', 'end'].map((face) => ({ wallId, face }));
      const items = [caps(s.a), caps(s.b)].map((refs) => ({ kind: 'linear', refs }));
      const ids = s.f.run('dimension.createSet', { viewId: s.f.viewId, items, point: vec(0, -800) }) as Id[];
      merge(s.f, s.a);
      const left = ids.filter((id) => s.f.model.dimensions[id]);
      expect(left.map((id) => value(s.f, id))).toEqual([6000]);
      expect(lineAt(s.f, left[0] as Id, 'y')).toBe(-800);
      expect(issues(s.f)).toEqual([]);
    }
  });

  it('revize 09-2: kóta terénu u rohu – roh na vzdáleném konci přejde na sloučenou stěnu, roh v uzlu zůstane pevným bodem', () => {
    for (const reverse of [false, true]) {
      const s = scene(reverse);
      const at = (x: number) =>
        s.f.run('planLevelDim.create', {
          storeyId: s.f.storeyId,
          point: vec(x, 0),
          marker: 'circle',
          rt: -150,
          viewId: s.f.viewId,
        })[0] as Id;
      const ids = [at(0), at(2000), at(6000)];
      const points = () => ids.map((id) => planLevelPoint(s.f.model, s.f.model.planLevelDims[id]!));
      const before = points();
      merge(s.f, s.a);
      const anchors = ids.map((id) => s.f.model.planLevelDims[id]?.anchor ?? null);
      expect(anchors[0]).toMatchObject({ wallId: s.a, end: 'start' });
      expect(anchors[1]).toBeNull();
      expect(anchors[2]).toMatchObject({ wallId: s.a, end: 'end' });
      points().forEach((p, i) => {
        expect(p.x).toBeCloseTo(before[i]!.x, 3);
        expect(p.y).toBeCloseTo(before[i]!.y, 3);
      });
      expect(issues(s.f)).toEqual([]);
    }
  });
});

describe('kolo 7 K7-6: úhlová kóta při sloučení stěn', () => {
  it('K7-6: kóta, která by po sloučení ukázala vedlejší úhel, se ohlásí', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(2000, 0));
    f.line(vec(2000, 0), vec(8000, 0), { connections: [{ end: 'start', wallId: a, at: 'ATEND' }] });
    const c = f.line(vec(2500, 3000), vec(3500, 5000));
    const [d = ''] = f.run('dimension.create', { kind: 'angular', wallIds: [a, c], viewId: f.viewId });
    expect(value(f, d)).toBe(117);
    const r = f.editor.execute('wall.deleteNode', { wallId: a, end: 'end' });
    expect(value(f, d)).toBe(63);
    expect(r.ok && r.notes?.join()).toContain('63,4° místo 116,6°');
  });
});
