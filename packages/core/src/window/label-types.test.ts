// Popisky oken a dveří z typu popisky (docs/navrh-editor-popisek.md 8.1, etapa P3).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { labelList } from '../queries/label-list.ts';
import { labelTypeFields, labelTypeList, labelTypePreview } from '../queries/label-types.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

const P = 'navrh-editor-popisek P3';
const CIRCLE = 'label-window-circle';
type Text = Extract<Primitive, { kind: 'text' }>;

function house() {
  const f = fixture();
  const walls = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(8000, 5000),
  }) as Id[];
  const place = (wall: number, template: string, center: { x: number; y: number }) =>
    f.run('window.place', { wallId: walls[wall], template, center })[0] as Id;
  const at = (y: number) =>
    walls.findIndex((id) => {
      const { start, end } = f.wall(id).path;
      return start.y === y && end.y === y;
    });
  const w1 = place(at(0), 'okno-1k', vec(2000, 0));
  const w2 = place(at(0), 'okno-2k', vec(5000, 0));
  const d1 = place(at(5000), 'dvere-1k', vec(3000, 5000));
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
  return { f, w1, w2, d1 };
}
const prims = (f: Fixture, id: Id, role: string) =>
  drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id && p.source.role === role);
const texts = (f: Fixture, id: Id, role = 'popiska okna') =>
  prims(f, id, role)
    .filter((p): p is Text => p.kind === 'text')
    .map((t) => t.text);
/** Kolečko = čára s mnoha body, rámeček má rohy čtyři. */
const circles = (ps: readonly Primitive[]) =>
  ps.filter((p) => p.kind === 'line' && p.points.length > 12).length;
const lines = (f: Fixture, id: Id) => prims(f, id, 'popiska okna').filter((p) => p.kind === 'line').length;
interface Row {
  elementId: Id;
  place: string;
  typeName: string;
  from: string;
  rows: string[];
  leader: boolean;
  visible: boolean;
}
const list = (f: Fixture, p = {}) => labelList.run(f.model, p) as Row[];

describe(`${P}: popiska oken a dveří z typu`, () => {
  it(`${P}/2: dveře s {Označení} a {Průchod} / {Výška otvoru} mají v ose D01 a pod ním 800 / 1 970`, () => {
    const { f, d1 } = house();
    expect(texts(f, d1, 'popiska dveří')).toEqual(['800', '1 970']);
    f.run('labelType.update', { target: 'door', rows: ['{Označení}', '{Průchod} / {Výška otvoru}'] });
    expect(texts(f, d1, 'popiska dveří')).toEqual(['D01', '800 / 1 970']);
    const [mark, size] = prims(f, d1, 'popiska dveří').filter((p): p is Text => p.kind === 'text');
    // Pod ním = ve směru kolmo k natočenému textu.
    const a = mark!.angle ?? 0;
    const down = (size!.at.x - mark!.at.x) * Math.sin(a) - (size!.at.y - mark!.at.y) * Math.cos(a);
    expect(down).toBeGreaterThan(0);
    f.editor.undo();
    expect(texts(f, d1, 'popiska dveří')).toEqual(['800', '1 970']);
  });

  it(`${P}/3: výchozí typ okna přepnutý na rámeček platí ve všech pohledech a stylem se nemění`, () => {
    const { f, w1, w2 } = house();
    expect(circles(prims(f, w1, 'popiska okna'))).toBe(1);
    const [box] = f.run('labelType.create', { target: 'window', name: 'Rámeček', shape: 'rect' }) as [Id];
    f.run('labelType.setDefault', { typeId: box });
    const [other] = f.run('view.create', {
      storeyId: f.storeyId,
      name: 'Druhý',
      styleId: f.style('Projekt'),
    }) as [Id];
    for (const viewId of [f.viewId, other]) {
      const d = drawView(f.model, viewId).primitives.filter((p) => p.source.role === 'popiska okna');
      expect(circles(d)).toBe(0);
      expect(d.filter((p) => p.kind === 'text')).toHaveLength(2);
    }
    const project = prims(f, w2, 'popiska okna').map((p) => p.kind);
    // Studie popisku zapíná stejná položka stylu; zapnutá vypadá stejně.
    f.run('style.setParts', { styleId: f.style('Studie'), parts: { 'window.tag': true } });
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Studie') });
    expect(prims(f, w2, 'popiska okna').map((p) => p.kind)).toEqual(project);
  });

  it(`${P}/4: výkaz oken nabídne pole Označení a ukáže O01, dveře i Průchod`, () => {
    const { f } = house();
    const table = (openings: string, fields: string[]) => {
      const [id] = f.run('schedule.create', {
        ...{ source: 'windows', name: openings, itemize: true, fields },
      }) as [Id];
      return JSON.stringify(computeSchedule(f.model, f.model.schedules[id]!));
    };
    expect(table('windows', ['tag', 'width'])).toContain('O01');
    const doors = table('doors', ['tag', 'passage', 'height']);
    expect(doors).toContain('D01');
    expect(doors).toMatch(/800/);
  });

  it(`${P}: jeden kus má jiný typ, zpět na výchozí; dveře mají místo v ose a před lícem zvlášť`, () => {
    const { f, w1, w2, d1 } = house();
    const [own] = f.run('labelType.duplicate', { typeId: CIRCLE, name: 'Se šířkou', elementIds: [w1] }) as [
      Id,
    ];
    f.run('labelType.update', { typeId: own, rows: ['{Označení}', '{Šířka otvoru}'] });
    expect([texts(f, w1).length, texts(f, w2)]).toEqual([2, ['O02']]);
    f.run('label.setType', { elementIds: [w1], typeId: null });
    expect(f.model.openings[w1]!.fill!.labelTypes).toBeUndefined();
    expect(texts(f, w1)).toEqual(['O01']);

    f.run('label.setType', { elementIds: [d1], typeId: 'label-door-circle' });
    f.run('label.setType', { elementIds: [d1], place: 'tag', typeId: 'label-door-size' });
    expect(f.model.openings[d1]!.fill!.labelTypes).toEqual({
      'door.label': 'label-door-circle',
      'door.tag': 'label-door-size',
    });
    expect(texts(f, d1, 'popiska dveří')).toEqual(['D01']);
  });

  it(`${P}: typ jiného druhu, prázdný otvor a vložení popisky k oknu se odmítnou srozumitelně`, () => {
    const { f, w1, d1 } = house();
    const type = (elementIds: Id[], typeId: Id) => () => f.run('label.setType', { elementIds, typeId });
    expect(type([w1], 'label-door-size')).toThrow(/jiný druh prvku/);
    expect(type([d1], 'label-furniture-circle')).toThrow(/jiný druh prvku/);
    expect(type([w1], 'nic')).toThrow(/neexistuje/);
    expect(() => f.run('label.setType', { elementIds: [w1], place: 'axis', typeId: null })).toThrow(
      /jen dveře/,
    );
    expect(() => f.run('label.add', { elementIds: [w1] })).toThrow(/styl pohledu/);
  });

  it(`${P}: čára kolečka jde vypnout jen u jednoho okna`, () => {
    const { f, w1, w2 } = house();
    const row = (id: Id) => list(f).find((r) => r.elementId === id)!;
    expect([row(w1).leader, row(w2).leader]).toEqual([true, true]);
    f.run('label.setLeader', { elementIds: [w1], leader: 'off' });
    expect([row(w1).leader, row(w2).leader]).toEqual([false, true]);
    expect([lines(f, w1), lines(f, w2)]).toEqual([1, 2]);
    f.run('label.setLeader', { elementIds: [w1], leader: null });
    expect(f.model.openings[w1]!.fill!.tagLeader).toBeUndefined();
  });
});

describe(`${P}: správa typů oken a dveří`, () => {
  it(`${P}: počet popisek podle výkresů; vypnuté styl nekreslí, ohlásí se zvlášť`, () => {
    const { f } = house();
    const types = labelTypeList.run(f.model, { target: 'door' }) as {
      id: Id;
      defaultPlaces: string[];
      usage: { labels: number; hidden?: number };
    }[];
    const use = Object.fromEntries(
      types.map((t) => [t.id, [t.defaultPlaces, t.usage.labels, t.usage.hidden]]),
    );
    expect(use).toEqual({
      'label-door-circle': [['tag'], 0, 1],
      'label-door-size': [['axis'], 1, undefined],
    });
    expect(list(f, { target: 'door' }).map((r) => [r.place, r.visible])).toEqual([
      ['axis', true],
      ['tag', false],
    ]);
    expect(list(f, { target: 'window' }).map((r) => r.rows)).toEqual([['O01'], ['O02']]);
  });

  it(`${P}: smazání typu chce náhradu, vlastní i výchozí typ převezme, odkaz nezůstane`, () => {
    const { f, w1, w2 } = house();
    const [box] = f.run('labelType.create', { target: 'window', name: 'Rámeček', shape: 'rect' }) as [Id];
    f.run('label.setType', { elementIds: [w1], typeId: box });
    expect(() => f.run('labelType.delete', { typeId: box })).toThrow();
    f.run('labelType.delete', { typeId: box, replaceWith: CIRCLE });
    expect(f.model.openings[w1]!.fill!.labelTypes).toBeUndefined();

    const [next] = f.run('labelType.create', { target: 'window', name: 'Elipsa', shape: 'ellipse' }) as [Id];
    f.run('labelType.delete', { typeId: CIRCLE, replaceWith: next });
    expect(list(f, { target: 'window' }).map((r) => [r.typeName, r.from])).toEqual([
      ['Elipsa', 'default'],
      ['Elipsa', 'default'],
    ]);
    expect(texts(f, w2)).toEqual(['O02']);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${P}: nabídka polí oken a dveří je z výkazu, náhled pro AI spočítá skutečný kus`, () => {
    const { f, w1, d1 } = house();
    const names = (target: 'window' | 'door') =>
      (labelTypeFields.run(f.model, { target }) as { fields: { label: string }[] }).fields.map(
        (x) => x.label,
      );
    expect(names('window')).toEqual(expect.arrayContaining(['Označení', 'Značka', 'Šířka otvoru']));
    expect(names('window')).not.toContain('Průchod');
    expect(names('door')).toEqual(expect.arrayContaining(['Označení', 'Průchod', 'Výška otvoru']));
    expect(names('door')).not.toContain('Počet');
    expect(JSON.stringify(labelTypePreview.run(f.model, { typeId: CIRCLE, elementId: w1 }))).toContain('O01');
    expect(
      JSON.stringify(labelTypePreview.run(f.model, { typeId: 'label-door-size', elementId: d1 })),
    ).toContain('1 970');
  });
});
