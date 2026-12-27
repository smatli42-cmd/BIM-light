// Složky Pohledů (navrh-obsah, etapa OB3): všechny druhy v jedné složce, vlastní pořadí, prázdná složka, zrušení
// složky pohledy nesmaže, každá změna jeden krok Zpět.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import type { Model } from '../model/types.ts';
import { parseProject, serializeProject } from '../persistence/index.ts';
import { organizerViews } from '../sheet/views.ts';
import { fixture } from '../testing/fixture.ts';
import { templateModel } from '../template/strip.ts';
import { orderedViewFolders, viewFolderOf, type ViewRef } from './index.ts';

const T = 'navrh-obsah / OB3';
type F = ReturnType<typeof fixture>;

const nameOf = (m: Model, r: ViewRef) => organizerViews(m).find((v) => v.id === r.id)?.name ?? '?';
/** Složky v pořadí s názvy pohledů. */
const tree = (m: Model) => orderedViewFolders(m).map((f) => [f.name, f.items.map((r) => nameOf(m, r))]);

/** Pohled každého druhu: uložený půdorys, řez, fasáda, čelo kusu, výkres obkladu a 3D. */
function setup() {
  const f = fixture();
  const one = (name: string, p: unknown) => f.run(name, p)[0] as Id;
  const at = (x: number, y: number) => ({ x, y });
  f.run('wall.chain', {
    ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300'), closed: true },
    points: [at(0, 0), at(6000, 0), at(6000, 5000), at(0, 5000)],
  });
  const roomId = one('room.create', { storeyId: f.storeyId, point: at(3000, 2500), name: 'Koupelna' });
  const plan = one('organizer.addView', { source: { kind: 'storey', id: f.storeyId } });
  const cut = (name: string, y: number) =>
    one('section.create', { name, start: at(-1000, y), end: at(7000, y) });
  const section = cut('Řez A', 2500);
  const cabinet = one('cabinet.create', {
    ...{ storeyId: f.storeyId, point: at(500, 500), mark: 'N01', name: 'Linka' },
    ...{ width: 900, height: 900, depth: 600 },
  });
  const drawing = one('pieceDrawing.create', { targetId: cabinet, sides: ['front', 'left'], view3d: true });
  const elevation = one('roomElevation.create', { roomId, name: 'Obklad' });
  const view3d = one('view3d.create', { name: 'Zahrada' });
  const add = (kind: string, id: Id) => f.run('organizer.addView', { source: { kind, id } });
  return { f, one, cut, add, plan, section, drawing, elevation, view3d };
}

let x: ReturnType<typeof setup>;
let f: F;
beforeEach(() => {
  x = setup();
  f = x.f;
});
const refuse = (name: string, p: unknown) => expect(f.editor.execute(name, p).ok).toBe(false);

describe(`${T}: zařazení do Pohledů`, () => {
  it(`${T}: řez, kus, obklad a 3D jdou samy do složky svého druhu, půdorys zůstane bez složky`, () => {
    x.add('section', x.section);
    x.add('pieceDrawing', x.drawing);
    x.add('roomElevation', x.elevation);
    x.add('view3d', x.view3d);
    expect(tree(f.model).map(([name, list]) => [name, list?.length])).toEqual([
      ['Řezy', 1],
      ['Nábytek', 3],
      ['Obklady', 1],
      ['3D', 1],
    ]);
    expect(viewFolderOf(f.model, { kind: 'view', id: x.plan })).toBeUndefined();
    // Zařazení i s novou složkou je jeden krok Zpět.
    f.editor.undo();
    expect(tree(f.model).map(([name]) => name)).toEqual(['Řezy', 'Nábytek', 'Obklady']);
  });

  it(`${T}: další pohled jde k pohledům téhož druhu, i když se složka jmenuje jinak`, () => {
    x.add('section', x.section);
    const [folder] = orderedViewFolders(f.model);
    f.run('viewFolder.update', { viewFolderId: folder?.id, name: 'Pro statika' });
    x.add('section', x.cut('Řez B', 3000));
    expect(tree(f.model)).toEqual([['Pro statika', ['Řez A', 'Řez B']]]);
  });

  it(`${T}: kdo nechává řezy bez složky, tomu se složka nezaloží`, () => {
    x.add('section', x.section);
    f.run('viewFolder.delete', { viewFolderId: orderedViewFolders(f.model)[0]?.id });
    x.add('section', x.cut('Řez B', 3000));
    expect(tree(f.model)).toEqual([]);
  });

  it(`${T}: další pohled kusu přijde hned za ostatní pohledy téhož kusu`, () => {
    const ids = f.editor.model;
    const piece = Object.values(ids.sections).filter((s) => s.piece);
    const [front, left] = piece;
    const id = x.one('viewFolder.create', { name: 'Kuchyně', views: [{ kind: 'section', id: front?.id }] });
    f.run('viewFolder.place', { viewFolderId: id, views: [{ kind: 'view', id: x.plan }] });
    x.add('section', left?.id ?? '');
    expect(tree(f.model)[0]?.[1]).toEqual([
      'N01 Linka – čelo',
      left?.name,
      expect.stringContaining('Půdorys'),
    ]);
  });

  it(`${T}: odebraný i smazaný pohled ze složky zmizí a prázdná složka zůstane`, () => {
    x.add('section', x.section);
    x.add('view3d', x.view3d);
    f.run('organizer.removeView', { source: { kind: 'section', id: x.section } });
    f.run('view3d.delete', { viewId: x.view3d });
    expect(tree(f.model)).toEqual([
      ['Řezy', []],
      ['3D', []],
    ]);
    expect(checkIntegrity(f.model)).toEqual([]);
    f.editor.undo();
    expect(tree(f.model)[1]).toEqual(['3D', ['Zahrada']]);
  });

  it(`${T}: kopie pohledu je ve složce hned pod původním`, () => {
    const id = x.one('viewFolder.create', { name: 'Vše' });
    const views = [
      { kind: 'view', id: x.plan },
      { kind: 'section', id: x.section },
    ];
    f.run('viewFolder.place', { viewFolderId: id, views });
    f.run('view.save', { viewId: x.plan });
    f.run('organizer.addView', { source: { kind: 'section', id: x.section }, copy: true });
    expect(tree(f.model)[0]?.[1]).toHaveLength(4);
    expect(orderedViewFolders(f.model)[0]?.items.map((r) => r.kind)).toEqual([
      'view',
      'view',
      'section',
      'section',
    ]);
  });
});

describe(`${T}: kopie jde vedle původního i z jiných příkazů a bez složky (kontrola rozdílu 27. 12. 2026)`, () => {
  /** Tři způsoby kopie téhož pohledu: z Pohledů, z Projektu a AI. */
  const copies: [string, () => ViewRef, string, () => object][] = [
    [
      'řez',
      () => ({ kind: 'section', id: x.section }),
      'section.duplicate',
      () => ({ sectionId: x.section }),
    ],
    [
      'obklad',
      () => ({ kind: 'roomElevation', id: x.elevation }),
      'roomElevation.duplicate',
      () => ({ roomElevationId: x.elevation }),
    ],
    ['3D', () => ({ kind: 'view3d', id: x.view3d }), 'view3d.create', () => ({ fromViewId: x.view3d })],
  ];
  for (const [name, source, command, params] of copies)
    it(`${T}: ${name} – kopie zařazeného je pod ním, kopie nezařazeného zůstane bez složky`, () => {
      const ref = source();
      // V cizí složce je pohledů téhož druhu víc: kopii tam druh táhne, původní pohled ne.
      f.run('organizer.addView', { source: ref });
      for (let i = 0; i < 2; i++) f.run('organizer.addView', { source: ref, copy: true });
      const mine = x.one('viewFolder.create', { name: 'Moje', views: [ref] });
      const items = () => f.model.viewFolders[mine]?.items.map((r) => r.id);
      const a = x.one(command, params());
      expect(items()).toEqual([ref.id, a]);
      f.run('viewFolder.place', { viewFolderId: null, views: [ref] });
      const b = x.one(command, params());
      const c = x.one('organizer.addView', { source: ref, copy: true });
      for (const id of [b, c]) expect(viewFolderOf(f.model, { kind: ref.kind, id })).toBeUndefined();
    });
});

it(`${T}: další pohled kusu, který uživatel nechal bez složky, zůstane u něj bez složky`, () => {
  const other = x.one('cabinet.create', {
    ...{ storeyId: f.storeyId, point: { x: 3000, y: 500 }, mark: 'N02', name: 'Skříň' },
    ...{ width: 600, height: 900, depth: 600 },
  });
  // Jiný kus drží složku Nábytek plnou, sama by si další pohled přitáhla.
  x.add('pieceDrawing', x.one('pieceDrawing.create', { targetId: other, sides: ['front', 'left'] }));
  const mine = Object.values(f.model.sections).filter((s) => s.piece?.drawingId === x.drawing);
  const [front, left] = mine.map((s): ViewRef => ({ kind: 'section', id: s.id }));
  x.add('section', front?.id ?? '');
  f.run('viewFolder.place', { viewFolderId: null, views: [front] });
  x.add('section', left?.id ?? '');
  expect(viewFolderOf(f.model, left as ViewRef)).toBeUndefined();
  expect(tree(f.model).map(([name, list]) => [name, list?.length])).toEqual([['Nábytek', 2]]);
});

describe(`${T}: příkazy složek`, () => {
  const ref = (): ViewRef[] => [
    { kind: 'view', id: x.plan },
    { kind: 'section', id: x.section },
    { kind: 'roomElevation', id: x.elevation },
    { kind: 'view3d', id: x.view3d },
  ];

  it(`${T}: v jedné složce jsou všechny druhy, pořadí mění viewFolder.place, vše vrátí Zpět`, () => {
    const id = x.one('viewFolder.create', { name: 'Pro úřad', views: ref() });
    expect(tree(f.model)).toEqual([['Pro úřad', ['Půdorys 1.NP', 'Řez A', 'Obklad', 'Zahrada']]]);
    f.run('viewFolder.place', { viewFolderId: id, views: [ref()[3]], index: 1 });
    expect(tree(f.model)[0]?.[1]).toEqual(['Půdorys 1.NP', 'Zahrada', 'Řez A', 'Obklad']);
    f.editor.undo();
    expect(tree(f.model)[0]?.[1]).toEqual(['Půdorys 1.NP', 'Řez A', 'Obklad', 'Zahrada']);
    f.editor.undo();
    expect(tree(f.model)).toEqual([]);
    // Zařazení řezu do Pohledů patří ke stejnému kroku.
    expect(f.model.sections[x.section]?.inViews).toBeFalsy();
  });

  it(`${T}: pohled je nejvýš v jedné složce; null ho nechá bez složky`, () => {
    const a = x.one('viewFolder.create', { name: 'A', views: ref() });
    const b = x.one('viewFolder.create', { name: 'B', views: [ref()[1]] });
    expect(tree(f.model).map(([, l]) => l?.length)).toEqual([3, 1]);
    f.run('viewFolder.place', { viewFolderId: null, views: [ref()[1]] });
    expect(f.model.viewFolders[b]?.items).toEqual([]);
    expect(f.model.viewFolders[a]?.items).toHaveLength(3);
    expect(f.model.sections[x.section]?.inViews).toBe(true);
  });

  it(`${T}: prázdná složka „Nová složka“, další „Nová složka 2“; pořadí složek mění index`, () => {
    f.run('viewFolder.create', {});
    const second = x.one('viewFolder.create', {});
    f.run('viewFolder.create', { name: 'První', index: 0 });
    expect(tree(f.model).map(([n]) => n)).toEqual(['První', 'Nová složka', 'Nová složka 2']);
    f.run('viewFolder.update', { viewFolderId: second, index: 0 });
    expect(tree(f.model).map(([n]) => n)).toEqual(['Nová složka 2', 'První', 'Nová složka']);
  });

  it(`${T}: zrušení složky pohledy nesmaže`, () => {
    const id = x.one('viewFolder.create', { views: ref() });
    const before = organizerViews(f.model).length;
    f.run('viewFolder.delete', { viewFolderId: id });
    expect(organizerViews(f.model)).toHaveLength(before);
    expect(viewFolderOf(f.model, ref()[0] as ViewRef)).toBeUndefined();
  });

  it(`${T}: prázdný nebo obsazený název a pracovní okno odmítne`, () => {
    const id = x.one('viewFolder.create', { name: 'A' });
    f.run('viewFolder.create', { name: 'B' });
    refuse('viewFolder.create', { name: ' B ' });
    refuse('viewFolder.update', { viewFolderId: id, name: 'B' });
    refuse('viewFolder.update', { viewFolderId: id, name: ' ' });
    f.run('viewFolder.update', { viewFolderId: id, name: 'A' });
    const work = Object.values(f.model.views).find((v) => !v.saved);
    refuse('viewFolder.place', { viewFolderId: id, views: [{ kind: 'view', id: work?.id }] });
  });

  it(`${T}: view.setFolder podle názvu založí složku a pohled, který v ní už je, nepřesune`, () => {
    f.run('view.setFolder', { viewIds: [x.plan], folder: ' DSP ' });
    f.run('viewFolder.place', { viewFolderId: orderedViewFolders(f.model)[0]?.id, views: ref().slice(1) });
    f.run('view.setFolder', { viewIds: [x.plan], folder: 'DSP' });
    expect(tree(f.model)).toEqual([['DSP', ['Půdorys 1.NP', 'Řez A', 'Obklad', 'Zahrada']]]);
  });
});

describe(`${T}: uložení a šablona`, () => {
  it(`${T}: pořadí i prázdná složka zůstanou po uložení a otevření`, () => {
    f.run('viewFolder.create', { name: 'Prázdná' });
    x.add('section', x.section);
    f.run('viewFolder.update', { viewFolderId: orderedViewFolders(f.model)[1]?.id, index: 0 });
    const r = parseProject(serializeProject(f.model));
    if (!r.ok) throw new Error(r.error);
    expect(tree(r.model)).toEqual([
      ['Řezy', ['Řez A']],
      ['Prázdná', []],
    ]);
  });

  it(`${T}: šablona nese složky, ale jen s pohledy, které v ní jsou`, () => {
    x.one('viewFolder.create', {
      name: 'Vše',
      views: [
        { kind: 'view', id: x.plan },
        { kind: 'roomElevation', id: x.elevation },
      ],
    });
    const t = templateModel(f.model);
    expect(tree(t)).toEqual([['Vše', ['Půdorys 1.NP']]]);
    expect(checkIntegrity(t).filter((i) => i.severity === 'error')).toEqual([]);
  });
});
