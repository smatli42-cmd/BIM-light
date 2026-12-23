// Typy popisek prvků (docs/navrh-editor-popisek.md 8.1, etapa P1; docs/maketa-editor-popisek.md 3).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { labelList } from '../queries/label-list.ts';
import { labelTypeFields, labelTypeList, labelTypePreview } from '../queries/label-types.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { composeLines } from './compose.ts';
import { layoutLabel } from './layout.ts';
import { builtinLabelType, labelTypesOf, type LabelType } from './index.ts';

const P = 'navrh-editor-popisek P1';
const T = 'label-furniture-text';
const CIRCLE = 'label-furniture-circle';
type Line = Extract<Primitive, { kind: 'line' }>;
type Text = Extract<Primitive, { kind: 'text' }>;

const cab = (f: Fixture, x: number, y = 300, extra: Record<string, unknown> = {}) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(x, y),
    ...{ width: 600, height: 720, depth: 560, doors: 1 },
    ...extra,
  })[0] as Id;
const add = (f: Fixture, ...ids: Id[]) => f.run('label.add', { elementIds: ids }) as Id[];
const own = (f: Fixture, id: Id, sectionId?: Id) => {
  const d = sectionId ? drawSection(f.model, sectionId) : drawView(f.model, f.viewId);
  return d.primitives.filter((p) => p.source.elementId === id);
};
const texts = (f: Fixture, id: Id, sectionId?: Id) =>
  own(f, id, sectionId)
    .filter((p): p is Text => p.kind === 'text')
    .map((t) => t.text);
const line = (f: Fixture, id: Id, role: string) =>
  own(f, id).find((p): p is Line => p.kind === 'line' && p.source.role === role);
const width = (l: Line | undefined) => {
  const xs = l?.points.map((p) => p.x) ?? [0];
  return Math.max(...xs) - Math.min(...xs);
};
const SIZE = { target: 'furniture', rows: ['{Označení}', '{Šířka} × {Hloubka}'] };

describe(`${P}: obsah`, () => {
  it(`${P}/2: jeden příkaz dá všem skříním označení a pod něj šířku × hloubku, jedno Zpět to vrátí`, () => {
    const f = fixture();
    const ls = add(f, cab(f, 0), cab(f, 1000), cab(f, 2000));
    f.run('labelType.update', SIZE);
    for (const l of ls) expect(texts(f, l)).toEqual(['A01', '600 × 560']);
    const ring = line(f, ls[0]!, 'kolečko popisky')!;
    const [mark, size] = own(f, ls[0]!).filter((p): p is Text => p.kind === 'text');
    const low = Math.min(...ring.points.map((p) => p.y));
    expect(mark!.at.y).toBeGreaterThan(low);
    expect(size!.at.y).toBeLessThan(low);
    f.editor.undo();
    for (const l of ls) expect(texts(f, l)).toEqual(['A01']);
  });

  it(`${P}/3: změna rozměru je v popisce i ve výpisu`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const [l] = add(f, a);
    f.run('labelType.update', SIZE);
    f.run('cabinet.setCorpus', { cabinetId: a, width: 800 });
    expect(texts(f, l!)[1]).toBe('800 × 560');
    const [s] = f.run('schedule.create', { source: 'furniture', name: 'Výpis', fields: ['mark', 'width'] });
    const row = computeSchedule(f.model, f.model.schedules[s as Id]!).rows.find((r) => r.kind === 'item');
    expect(row?.cells['width']).toBe(800);
  });

  it(`${P}/3: prázdné pole zmizí s předponou, celý prázdný řádek nenechá mezeru; jinak pomlčka`, () => {
    const t = { ...(builtinLabelType('label-furniture-circle') as LabelType) };
    const rows = [
      { parts: [{ field: 'mark' }] },
      { parts: [{ field: 'material', prefix: 'mat.: ' }] },
      { parts: [{ field: 'name' }, { text: ' / ' }, { field: 'room' }] },
      { parts: [{ field: 'room' }, { text: ' / ' }, { field: 'name' }] },
    ];
    const values = { mark: 'N01', material: '', name: 'Stůl', room: '' };
    const text = (x: LabelType) => composeLines(x, values).map((l) => l.text);
    expect(text({ ...t, rows })).toEqual(['N01', 'Stůl', 'Stůl']);
    expect(text({ ...t, rows, empty: 'dash' })).toEqual(['N01', '–', 'Stůl / –', '– / Stůl']);
    // Chybějící označení má být vidět.
    expect(composeLines(t, { mark: '' }).map((l) => l.text)).toEqual(['?']);
  });

  it(`${P}/3: předpona, jednotka, desetinná místa, písmena a řádek jen když`, () => {
    const f = fixture();
    const [low, high] = [cab(f, 0), cab(f, 1000, 300, { height: 2200 })];
    const [l1, l2] = add(f, low, high);
    f.run('labelType.update', {
      target: 'furniture',
      rows: [
        '{Označení}',
        { parts: [{ field: 'width', unit: 'cm', suffix: ' cm' }] },
        { parts: [{ field: 'name', case: 'upper' }] },
        {
          parts: [{ field: 'height', prefix: 'v. ', unit: 'm', decimals: 1 }],
          when: { field: 'Výška', op: 'greater', value: 2000 },
        },
      ],
    });
    expect(texts(f, l1!)).toEqual(['A01', '60,0 cm', 'SKŘÍŇ']);
    expect(texts(f, l2!)).toEqual(['A02', '60,0 cm', 'SKŘÍŇ', 'v. 2,2']);
  });

  it(`${P}/4: neznámé pole se odmítne s nabídkou podobného`, () => {
    const f = fixture();
    expect(() => f.run('labelType.update', { target: 'furniture', rows: ['{Šířkaa}'] })).toThrow(/„Šířka“/);
    expect(() => f.run('labelType.update', { target: 'furniture', rows: ['{xyz}'] })).toThrow(/Označení/);
  });

  it(`${P}/4: popiska s vlastním typem se změnou výchozího typu nezmění`, () => {
    const f = fixture();
    const [a, b] = add(f, cab(f, 0), cab(f, 1000));
    const [t] = f.run('labelType.create', { name: 'Jen název', shape: 'none', rows: ['{Název}'] });
    f.run('label.setType', { labelIds: [a], typeId: t });
    f.run('labelType.update', SIZE);
    expect(texts(f, a!)).toEqual(['Skříň']);
    expect(texts(f, b!)).toEqual(['A01', '600 × 560']);
    // Zpět na výchozí typ projektu; výchozí jde přepnout.
    f.run('label.setType', { labelIds: [a], typeId: null });
    f.run('labelType.setDefault', { typeId: t });
    expect(texts(f, a!)).toEqual(['Skříň']);
    expect(texts(f, b!)).toEqual(['Skříň']);
  });
});

describe(`${P}: odkazová čára a velikost`, () => {
  it(`${P}/5: čára se objeví, až když je celá popiska mimo kus; label.setLeader ji schová jen u jednoho`, () => {
    const f = fixture();
    const [a, b] = add(f, cab(f, 0), cab(f, 2000));
    const lead = (l: Id) => !!line(f, l, 'odkazová čára');
    expect(lead(a!)).toBe(false);
    // Kus je 560 hluboký: střed kolečka (poloměr 400 v 1 : 100) je venku, kolečko ještě zasahuje do kusu.
    f.run('label.move', { labelIds: [a, b], offset: { x: 0, y: -600 } });
    expect(lead(a!)).toBe(false);
    f.run('label.move', { labelIds: [a, b], offset: { x: 0, y: -900 } });
    expect([lead(a!), lead(b!)]).toEqual([true, true]);
    f.run('label.setLeader', { labelIds: [a], leader: 'off' });
    expect([lead(a!), lead(b!)]).toEqual([false, true]);
    f.run('labelType.update', { target: 'furniture', leader: 'off' });
    expect([lead(a!), lead(b!)]).toEqual([false, false]);
    f.run('label.setLeader', { labelIds: [a], leader: 'auto' });
    expect([lead(a!), lead(b!)]).toEqual([true, false]);
    f.run('label.setLeader', { labelIds: [a], leader: null });
    f.run('labelType.update', { target: 'furniture', leader: 'auto' });
    f.run('label.move', { labelIds: [a, b], offset: null });
    expect([lead(a!), lead(b!)]).toEqual([false, false]);
  });

  it(`${P}/5: i řádek pod kolečkem musí být mimo kus`, () => {
    const f = fixture();
    const [a] = add(f, cab(f, 0));
    f.run('label.move', { labelIds: [a], offset: { x: 0, y: 720 } });
    expect(line(f, a!, 'odkazová čára')).toBeDefined();
    f.run('labelType.update', SIZE);
    expect(line(f, a!, 'odkazová čára')).toBeUndefined();
  });

  it(`${P}/6: velikost 8 → 12 mm zvětší kolečko i písmo ve stejném poměru v každém měřítku`, () => {
    const f = fixture();
    const [a] = add(f, cab(f, 0));
    f.run('labelType.update', { target: 'furniture', size: 12 });
    for (const scale of [50, 100]) {
      f.run('view.setScale', { viewId: f.viewId, scale });
      expect(width(line(f, a!, 'kolečko popisky')) / scale).toBeCloseTo(12);
      const t = own(f, a!).find((p): p is Text => p.kind === 'text');
      expect(t?.heightMm).toBeCloseTo(3.75);
    }
    // Vlastní výška písma jde s velikostí také.
    f.run('labelType.update', { target: 'furniture', textHeight: 3 });
    f.run('labelType.update', { target: 'furniture', size: 8 });
    expect(own(f, a!).find((p): p is Text => p.kind === 'text')?.heightMm).toBeCloseTo(2);
  });

  it(`${P}: maketa S1 – dlouhé označení protáhne kolečko do oválu, nebo zmenší písmo`, () => {
    const t = builtinLabelType('label-furniture-circle') as LabelType;
    const at = { x: 0, y: 0 };
    const layout = (type: LabelType, mark: string) =>
      layoutLabel({ type, lines: composeLines(type, { mark }), at, piece: null }, 1);
    expect(layout(t, 'A01').radius).toBeCloseTo(4);
    const oval = layout(t, 'A05.12');
    expect(oval.radius).toBeNull();
    const [xs, ys] = [oval.outline!.map((p) => p.x), oval.outline!.map((p) => p.y)];
    expect(Math.max(...ys)).toBeCloseTo(4);
    expect(Math.max(...xs)).toBeGreaterThan(6);
    const small = layout({ ...t, shape: { ...t.shape, long: 'shrink' } }, 'A05.12');
    expect(small.radius).toBeCloseTo(4);
    expect(small.texts[0]!.height).toBeLessThan(2.5);
  });

  it(`${P}: polička, rámeček, elipsa i jen text drží celý obsah uvnitř svých ploch`, () => {
    for (const kind of ['circle', 'ellipse', 'rect', 'shelf', 'none'] as const) {
      const base = builtinLabelType('label-furniture-size') as LabelType;
      const type = {
        ...base,
        shape: { ...base.shape, kind },
        rows: base.rows.map(({ parts }) => ({ parts })),
      };
      const lines = composeLines(type, { mark: 'A05.12', width: 600, depth: 560 });
      const l = layoutLabel({ type, lines, at: { x: 0, y: 0 }, piece: null }, 1);
      expect(l.texts).toHaveLength(2);
      const xs = l.areas.flat().map((p) => p.x);
      const ys = l.areas.flat().map((p) => p.y);
      for (const t of l.texts) {
        expect(t.at.y + t.height / 2).toBeLessThanOrEqual(Math.max(...ys) + 0.01);
        expect(t.at.y - t.height / 2).toBeGreaterThanOrEqual(Math.min(...ys) - 0.01);
        expect(t.text.length * t.height * 0.6).toBeLessThan(Math.max(...xs) - Math.min(...xs));
      }
    }
  });
});

describe(`${P}: typy v projektu`, () => {
  it(`${P}: projekt má tři typy nábytku, výchozí Kolečko; popiska v pohledu ukazuje totéž`, () => {
    const f = fixture();
    const a = cab(f, 1000, 2000);
    const [s] = f.run('section.create', {
      ...{ start: vec(0, 0), end: vec(4000, 0), direction: 'left', kind: 'elevation', name: 'P' },
    }) as [Id];
    const [p] = add(f, a);
    const [e] = f.run('label.add', { elementIds: [a], sectionId: s });
    f.run('labelType.update', SIZE);
    expect(texts(f, e as Id, s)).toEqual(texts(f, p!));
    const list = labelTypeList.run(f.model, { target: 'furniture' }) as {
      name: string;
      isDefault: boolean;
      usage: unknown;
    }[];
    expect(list.map((t) => [t.name, t.isDefault])).toEqual([
      ['Kolečko', true],
      ['Kolečko a rozměr', false],
      ['Text s čarou', false],
    ]);
    expect(list[0]!.usage).toMatchObject({ labels: 2, drawings: [{ count: 1 }, { count: 1 }] });
  });

  it('navrh-editor-popisek 10: kus má na všech výkresech stejnou popisku – vlastní typ platí kusu', () => {
    const f = fixture();
    const [a, b] = [cab(f, 1000, 2000), cab(f, 2500, 2000)];
    const [s] = f.run('section.create', {
      ...{ start: vec(0, 0), end: vec(4000, 0), direction: 'left', kind: 'elevation', name: 'P' },
    }) as [Id];
    const [p] = add(f, a, b);
    f.run('label.setType', { labelIds: [p], typeId: T });
    // Nová popiska téhož kusu v pohledu typ převezme, i z nástroje (draft.create).
    f.run('label.add', { elementIds: [a, b], sectionId: s });
    const typesOf = (id: Id) =>
      (labelList.run(f.model, { elementId: id }) as { typeId: string }[]).map((l) => l.typeId);
    expect(typesOf(a)).toEqual([T, T]);
    expect(typesOf(b)).toEqual([CIRCLE, CIRCLE]);
    // Zamčená je jen poloha: typ se změní i zamčené popisce.
    f.run('draft.update', { draftIds: [p], locked: true });
    const [copy] = f.run('labelType.duplicate', { typeId: T, labelIds: [p] });
    expect(typesOf(a)).toEqual([copy, copy]);
  });

  it(`${P}: smazání použitého typu chce náhradu, poslední typ smazat nejde, výchozí převezme náhrada`, () => {
    const f = fixture();
    const [a, b] = add(f, cab(f, 0), cab(f, 1000));
    const C = 'label-furniture-circle';
    const S = 'label-furniture-size';
    f.run('label.setType', { labelIds: [a], typeId: C });
    expect(() => f.run('labelType.delete', { typeId: C })).toThrow(/2 popisek|replaceWith/);
    f.run('labelType.delete', { typeId: C, replaceWith: S });
    expect(texts(f, a!)).toEqual(['A01', '600 × 560']);
    expect(texts(f, b!)).toEqual(['A01', '600 × 560']);
    f.run('labelType.delete', { typeId: 'label-furniture-text' });
    expect(() => f.run('labelType.delete', { typeId: S })).toThrow(/poslední/);
    f.editor.undo();
    f.editor.undo();
    expect(texts(f, a!)).toEqual(['A01']);
  });

  it(`${P}: kopie dostane volný název, stejný název se odmítne, vestavěný typ jde vrátit`, () => {
    const f = fixture();
    const C = 'label-furniture-circle';
    const [d] = f.run('labelType.duplicate', { typeId: C });
    expect(labelTypesOf(f.model.display)[d as Id]?.name).toBe('Kolečko (2)');
    expect(() => f.run('labelType.update', { typeId: d, name: 'kolečko' })).toThrow(/už v projektu je/);
    f.run('labelType.update', { typeId: C, size: 14, name: 'Velké' });
    f.run('labelType.reset', { typeId: C });
    expect(labelTypesOf(f.model.display)[C]).toEqual(builtinLabelType(C));
    expect(() => f.run('labelType.reset', { typeId: d })).toThrow(/výchozí podobu/);
  });

  it(`${P}: dotazy pro AI – pole s hodnotou, náhled typu na prvku a přehled popisek`, () => {
    const f = fixture();
    const a = cab(f, 0);
    const [l] = add(f, a);
    const { fields } = labelTypeFields.run(f.model, { elementId: a }) as {
      fields: { key: string; value: unknown }[];
    };
    expect(fields.find((x) => x.key === 'width')?.value).toBe(600);
    expect(fields.some((x) => x.key === 'count')).toBe(false);
    expect(labelTypePreview.run(f.model, { typeId: 'label-furniture-size', elementId: a })).toMatchObject({
      rows: [{ text: 'A01' }, { text: '600 × 560', place: 'below' }],
      radius: 4,
    });
    f.run('label.move', { labelIds: [l], offset: { x: 1500, y: 0 } });
    expect(labelList.run(f.model, { storeyId: f.storeyId })).toMatchObject([
      {
        id: l,
        elementId: a,
        typeName: 'Kolečko',
        from: 'default',
        rows: ['A01'],
        outside: true,
        leader: true,
      },
    ]);
  });
});
