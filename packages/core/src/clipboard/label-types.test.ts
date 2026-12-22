// Typy popisek při vložení z jiného projektu (docs/navrh-editor-popisek.md, P4/4): prvek si vlastní typ vezme
// s sebou, stejný se nezdvojí, jiný stejného názvu přibude jako „(2)“.
import { describe, expect, it } from 'vitest';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { labelTypesOf } from '../label/registry.ts';
import { labelList } from '../queries/label-types.ts';
import { errors, pack, project, type Project } from './testing.ts';

const P = 'navrh-editor-popisek P4/4';
interface Row {
  target: string;
  typeName: string;
  from: string;
  rows: string[];
}
const labels = (p: Project, target: string) =>
  (labelList.run(p.model, {}) as Row[]).filter((r) => r.target === target);
const names = (p: Project, target: string) =>
  Object.values(labelTypesOf(p.model.display)).flatMap((t) => (t.target === target ? [t.name] : []));
const wall = (p: Project, y = 0) =>
  p.run('wall.create', {
    storeyId: p.storeyId,
    typeId: p.byName('wallTypes', 'Zdivo 300'),
    path: { kind: 'line', start: vec(0, y), end: vec(6000, y) },
  })[0] as Id;

/** Stěna se značkou, oknem a dveřmi a skříň s popiskou; každý má vlastní typ „Kancelář“. */
function source() {
  const p = project(1);
  const w = wall(p);
  p.run('wallTag.create', { wallIds: [w], viewId: Object.keys(p.model.views)[0] });
  const put = (template: string, x: number) =>
    p.run('window.place', { wallId: w, template, center: vec(x, 0) })[0] as Id;
  const [o, d] = [put('okno-1k', 1500), put('dvere-1k', 4000)];
  const cabinet = p.run('cabinet.create', {
    ...{ storeyId: p.storeyId, point: vec(1000, 2000), width: 600, height: 720, depth: 560, doors: 1 },
  })[0] as Id;
  const [label] = p.run('label.add', { elementIds: [cabinet] }) as [Id];
  const make = (target: string, rows: string[]) =>
    p.run('labelType.create', { target, name: 'Kancelář', rows })[0] as Id;
  p.run('label.setType', { elementIds: [w], typeId: make('wall', ['{Značka}', '{Tloušťka}']) });
  p.run('label.setType', { elementIds: [o], typeId: make('window', ['{Šířka otvoru}']) });
  p.run('label.setType', { elementIds: [d], typeId: make('door', ['{Označení}']) });
  p.run('label.setType', { elementIds: [cabinet], typeId: make('furniture', ['{Název}']) });
  return { p, ids: [w, cabinet, label], w };
}
const paste = (t: Project, pkg: unknown, y = 5000) =>
  t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId, point: vec(3000, y) });

describe(`${P}: schránka mezi projekty`, () => {
  it(`${P}: stěna, okno, dveře i skříň přinesou svůj typ; podruhé se nezdvojí; Zpět jedním krokem`, () => {
    const { p, ids } = source();
    const t = project(2);
    const pkg = pack(p, { ids });
    paste(t, pkg);
    for (const target of ['wall', 'window', 'furniture'])
      expect(
        labels(t, target).map((r) => [r.typeName, r.from]),
        target,
      ).toEqual([['Kancelář', 'own']]);
    expect(labels(t, 'door').some((r) => r.typeName === 'Kancelář' && r.from === 'own')).toBe(true);
    expect(labels(t, 'wall')[0]?.rows).toEqual(['S1', '300']);
    expect(errors(t.model)).toEqual([]);
    paste(t, pkg, 12000);
    for (const target of ['wall', 'window', 'door', 'furniture'])
      expect(
        names(t, target).filter((n) => n.startsWith('Kancelář')),
        target,
      ).toEqual(['Kancelář']);
    expect(labels(t, 'wall')).toHaveLength(2);
    t.editor.undo();
    t.editor.undo();
    expect(Object.keys(t.model.wallTags)).toEqual([]);
    expect(t.model.display.labelTypes).toBeUndefined();
  });

  it(`${P}: jiný typ stejného názvu v cíli zůstane a vložený přibude jako „(2)“`, () => {
    const { p, w } = source();
    const t = project(2);
    t.run('labelType.create', { target: 'wall', name: 'Kancelář', rows: ['{Výška}'] });
    // Stejný název u jiného druhu prvku kolize není.
    t.run('labelType.create', { target: 'window', name: 'Kancelář', rows: ['{Výška otvoru}'] });
    paste(t, pack(p, { ids: [w] }));
    expect(labels(t, 'wall')[0]?.typeName).toBe('Kancelář (2)');
    expect(names(t, 'wall')).toEqual(['Značka typu', 'Kancelář', 'Kancelář (2)']);
  });

  it(`${P}: prvek bez vlastního typu dostane výchozí typ cíle a typy projektu se nevypíšou`, () => {
    const p = project(1);
    const w = wall(p);
    p.run('wallTag.create', { wallIds: [w], viewId: Object.keys(p.model.views)[0] });
    p.run('labelType.update', { target: 'wall', rows: ['{Značka}', '{Tloušťka}'] });
    const t = project(2);
    paste(t, pack(p, { ids: [w] }));
    expect(labels(t, 'wall').map((r) => [r.typeName, r.from, r.rows])).toEqual([
      ['Značka typu', 'default', ['S1']],
    ]);
    expect(t.model.display.labelTypes).toBeUndefined();
  });

  it(`${P}: upravený vestavěný typ, který má kus jako vlastní, se k nezměněnému přidá`, () => {
    const p = project(1);
    const w = wall(p);
    p.run('wallTag.create', {
      wallIds: [w],
      viewId: Object.keys(p.model.views)[0],
      typeId: 'label-wall-mark',
    });
    p.run('labelType.update', { target: 'wall', size: 9 });
    const t = project(2);
    paste(t, pack(p, { ids: [w] }));
    expect(names(t, 'wall')).toEqual(['Značka typu', 'Značka typu (2)']);
    expect(labels(t, 'wall')[0]?.typeName).toBe('Značka typu (2)');
  });
});

describe(`${P} + STAV-tvary-3d / D 7: vlastní díly i popiska najednou`, () => {
  it(`${P}: skříň s konzolí a stůl s vlastní podnoží si s popiskou vezmou šablonu dílu i typ popisky`, () => {
    const a = project(0);
    const at = { storeyId: a.storeyId, point: vec(0, 0) };
    const [shelf] = a.run('cabinet.create', { ...at, width: 900, height: 800, depth: 300 }) as [Id];
    a.run('cabinet.setSpace', { cabinetId: shelf, path: [], front: 'none', shelves: 1 });
    const host = (a.model.cabinets[shelf] as Cabinet).boards.find((x) => x.role.startsWith('shelf'))?.id;
    const part = { template: 'bent-bracket' };
    a.run('cabinet.addFitting', { cabinetId: shelf, kind: 'bracket', host, count: 2, part });
    const [table] = a.run('cabinet.createTable', {
      ...{ storeyId: a.storeyId, point: vec(3000, 0), width: 1800, depth: 800, height: 750 },
      basePart: { template: 'x-frame' },
    }) as [Id];
    const marks = a.run('label.add', { elementIds: [shelf, table] });
    const rows = ['{Název}'];
    const [typeId] = a.run('labelType.create', { target: 'furniture', name: 'Atyp', rows }) as [Id];
    a.run('label.setType', { elementIds: [shelf, table], typeId });
    const b = project(1);
    paste(b, pack(a, { ids: [shelf, table, ...marks] }));
    const parts = Object.keys(b.model.cabinets).flatMap((id) =>
      cabinetCustomParts(b.model, b.model.cabinets[id] as Cabinet).map((x) => x.type.name),
    );
    expect(parts.sort()).toEqual(['Ohýbaná konzole', 'Ohýbaná konzole', 'Rám X', 'Rám X']);
    expect(labels(b, 'furniture').map((r) => [r.typeName, r.from])).toEqual([
      ['Atyp', 'own'],
      ['Atyp', 'own'],
    ]);
    expect(errors(b.model)).toEqual([]);
  });
});
