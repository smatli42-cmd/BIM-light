// Příčka nakreslená dřív než stěna, na kterou dosedá (fronta DS2-4): výsledek nezávisí na pořadí kreslení.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { vec, type Path, type Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { outlineArea } from '../testing/junction.ts';
import { wallGeometry } from './geometry.ts';
import { allConnections, connectionsOf, sidesFor } from './queries.ts';

const D = 'základ 24 / fronta DS2-4';

const draw = (f: Fixture, a: Vec2, b: Vec2, extra: Record<string, unknown> = {}) =>
  f.line(a, b, { autoConnect: true, ...extra });
/** Příčka shora dolů k ose x: konec v bodě (x, y). */
const partition = (f: Fixture, x: number, y = 0, extra: Record<string, unknown> = {}) =>
  draw(f, vec(x, y - 3000), vec(x, y), { typeId: f.type('Příčka 125'), ...extra });
/** Stěna po ose x: líce y = 0 a y = 300, osa y = 150. */
const host = (f: Fixture, extra: Record<string, unknown> = {}) => draw(f, vec(0, 0), vec(6000, 0), extra);

const links = (f: Fixture, id: string) =>
  connectionsOf(f.model, id).map((c) => {
    const { own, other } = sidesFor(c, id);
    return [own.at, other.wallId, other.at];
  });
const area = (f: Fixture, id: string) => outlineArea(wallGeometry(f.model, f.wall(id)));
const height = (f: Fixture, baseOffset: number, value: number, storeyId = f.storeyId) => ({
  baseStoreyId: storeyId,
  baseOffset,
  top: { kind: 'height', value },
});

describe(`${D}: nová stěna napojí volné konce stávajících příček`, () => {
  it(`${D}: příčka nakreslená dřív jde za posunutou stěnou stejně jako při opačném pořadí`, () => {
    for (const y of [0, 150, 300]) {
      const run = (first: 'příčka' | 'stěna') => {
        const f = fixture();
        const before = first === 'příčka' ? partition(f, 3000, y) : '';
        const wall = host(f);
        const p = before || partition(f, 3000, y);
        const type = links(f, p).map(([own, id, at]) => [own, id === wall, at]);
        const areas = [area(f, p), area(f, wall)];
        const ends = [-700, 1700].map((dy) => {
          f.run('wall.move', { wallIds: [wall], vector: { x: 0, y: dy } });
          return f.wall(p).path;
        });
        return { type, areas, ends };
      };
      const late = run('příčka');
      expect(late.type).toEqual([['ATEND', true, 'ATPATH']]);
      expect(late).toEqual(run('stěna'));
      expect(late.ends[0]!.end.y).toBeCloseTo(-700);
      expect(late.ends[1]!.end.y).toBeCloseTo(1000);
      expect(late.ends[1]!.start.y).toBeCloseTo(y - 3000);
    }
  });

  it(`${D}: víc příček z obou stran, začátek i konec`, () => {
    const f = fixture();
    const a = partition(f, 1000);
    const b = partition(f, 4000);
    const c = draw(f, vec(2500, 300), vec(2500, 3000));
    const wall = host(f);
    expect(links(f, a)).toEqual([['ATEND', wall, 'ATPATH']]);
    expect(links(f, b)).toEqual([['ATEND', wall, 'ATPATH']]);
    expect(links(f, c)).toEqual([['ATSTART', wall, 'ATPATH']]);
  });

  it(`${D}: oblouková stěna; příčka po tětivě se napojí oběma konci`, () => {
    const f = fixture();
    const chord = draw(f, vec(3000, 0), vec(-3000, 0));
    const spoke = draw(f, vec(0, 9000), vec(0, 5000));
    const [arc] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      autoConnect: true,
      path: { kind: 'arc', start: vec(5000, 0), end: vec(-5000, 0), bulge: 1 } satisfies Path,
    });
    expect(links(f, spoke)).toEqual([['ATEND', arc, 'ATPATH']]);
    expect(links(f, chord)).toEqual([]);
    const g = fixture();
    const inner = draw(g, vec(-4000, 3000), vec(4000, 3000));
    const [big] = g.run('wall.create', {
      storeyId: g.storeyId,
      typeId: g.type('Zdivo 300'),
      autoConnect: true,
      path: { kind: 'arc', start: vec(5000, 0), end: vec(-5000, 0), bulge: 1 } satisfies Path,
    });
    expect(links(g, inner)).toEqual([
      ['ATSTART', big, 'ATPATH'],
      ['ATEND', big, 'ATPATH'],
    ]);
  });

  it(`${D}: řetěz stěn a obdélník napojí příčku uvnitř, rohy zůstanou jen rohy`, () => {
    const points = [vec(0, 0), vec(0, 4000), vec(6000, 4000), vec(6000, 0)];
    for (const [name, params] of [
      ['wall.chain', { points, closed: true }],
      ['wall.rectangle', { a: vec(0, 0), b: vec(6000, 4000) }],
    ] as const) {
      const f = fixture();
      const p = draw(f, vec(3000, 0), vec(3000, 4000), { typeId: f.type('Příčka 125') });
      f.run(name, { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), ...params });
      expect(links(f, p).map(([own, , at]) => [own, at])).toEqual(
        expect.arrayContaining([
          ['ATSTART', 'ATPATH'],
          ['ATEND', 'ATPATH'],
        ]),
      );
      expect(allConnections(f.model)).toHaveLength(6);
    }
  });
});

describe(`${D}: co se nenapojí nebo nepřepojí`, () => {
  it(`${D}: napojený konec a konec „nespojovat“ zůstanou, jak jsou`, () => {
    const f = fixture();
    const old = draw(f, vec(0, 300), vec(6000, 300), { side: 'right' });
    const p = partition(f, 3000);
    expect(links(f, p)).toEqual([['ATEND', old, 'ATPATH']]);
    f.run('wall.setJoin', { wallId: p, end: 'end', join: false });
    const before = connectionsOf(f.model, p);
    draw(f, vec(1000, 0), vec(5000, 0), { side: 'right' });
    expect(connectionsOf(f.model, p)).toEqual(before);
  });

  it(`${D}: odpojený konec je volný – napojí se až na další novou stěnu, stejně jako u konce nové stěny`, () => {
    const f = fixture();
    const p = partition(f, 3000);
    host(f);
    f.run('wall.disconnect', { wallId: p, end: 'end' });
    draw(f, vec(0, 5000), vec(6000, 5000));
    expect(links(f, p)).toEqual([]);
    const next = draw(f, vec(1000, 0), vec(5000, 0), { side: 'right' });
    expect(links(f, p)).toEqual([['ATEND', next, 'ATPATH']]);
  });

  it(`${D}: jiné podlaží, jiná výška, mezera, souběh ani bouraná s novou se nenapojí`, () => {
    const cases: [string, (f: Fixture) => string][] = [
      ['mezera 5 mm', (f) => partition(f, 3000, -5)],
      ['za koncem stěny', (f) => partition(f, 7000)],
      ['souběžná', (f) => draw(f, vec(1000, 300), vec(4000, 300))],
      ['bouraná', (f) => partition(f, 3000, 0, { status: 'demolished' })],
      ['nad stěnou', (f) => partition(f, 3000, 0, { height: height(f, 2000, 1000) })],
      [
        'jiné podlaží',
        (f) => {
          const [storeyId] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
          return partition(f, 3000, 0, { storeyId, height: height(f, 0, 3000, storeyId) });
        },
      ],
    ];
    for (const [what, make] of cases) {
      const f = fixture();
      const p = make(f);
      host(f, { height: height(f, 0, 2000) });
      expect(links(f, p), what).toEqual([]);
    }
  });

  it(`${D}: stěny nad sebou na témže podlaží se nenapojí ani při opačném pořadí, ani křížem`, () => {
    const f = fixture();
    host(f, { height: height(f, 0, 2000) });
    const above = { height: height(f, 2000, 1000) };
    expect(links(f, partition(f, 3000, 0, above))).toEqual([]);
    expect(links(f, partition(f, 4000, 1500, above))).toEqual([]);
    expect(links(f, draw(f, vec(6000, 0), vec(6000, -3000), above))).toEqual([]);
  });

  it(`${D}: bez samočinného napojení (výchozí wall.create) se nenapojí nic`, () => {
    const f = fixture();
    const p = partition(f, 3000);
    host(f, { autoConnect: false });
    expect(links(f, p)).toEqual([]);
  });
});

describe(`${D}: jeden krok Zpět, myš = příkaz, zkouška nanečisto`, () => {
  it(`${D}: Zpět vrátí stěnu i napojení; parametry myši dají totéž co autoConnect`, () => {
    const f = fixture();
    const p = partition(f, 3000);
    const before = f.model;
    host(f);
    const byCommand = links(f, p);
    f.editor.undo();
    expect(f.model).toBe(before);
    // Nástroj Stěna posílá napojení vlastních konců v connections a autoCross.
    const mouse = host(f, { autoConnect: false, connections: [], autoCross: true });
    expect(links(f, p)).toEqual([['ATEND', mouse, 'ATPATH']]);
    expect(byCommand).toHaveLength(1);
  });

  it(`${D}: dryRun ukáže nové napojení a model nechá být`, () => {
    const f = fixture();
    partition(f, 3000);
    const ai = new AiSession(f.model, { newId: sequentialIds(5000), stepPrefix: 'AI: ' });
    const args = {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: vec(0, 0), end: vec(6000, 0) },
      autoConnect: true,
    };
    const dry = ai.call('command.run', { name: 'wall.create', args, dryRun: true });
    expect(dry.data).toMatchObject({ dryRun: true, diff: { relations: { added: [expect.any(String)] } } });
    expect(ai.model).toBe(f.model);
  });
});
