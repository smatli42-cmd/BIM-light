// Zrcadlení skříně (revize 2026-12-24 RN-1): tělesa zrcadlené skříně = zrcadlená tělesa původní, i po další
// přestavbě. Bez toho zůstávaly výřezy, dolištování, ruční šikmina, lišty a kování na nezrcadlené straně
// a zamčený bok se zdvojil.
import { describe, expect, it } from 'vitest';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';
import { dimFromView, userDims, viewMap } from './user-dims.ts';
import { fixture } from '../testing/fixture.ts';
import { vec } from '../geometry/index.ts';

type F = ReturnType<typeof fixture>;
const make = (f: F, extra: Record<string, unknown> = {}) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(1000, 0),
    width: 800,
    height: 2000,
    depth: 600,
    plinth: 80,
    shelves: 2,
    doors: 1,
    hinge: 'left',
    ...extra,
  })[0] as string;
const cab = (f: F, id: string) => f.model.cabinets[id] as Cabinet;
/** Obálky těles v půdorysu (x zrcadlené podle x = 0, je-li sign −1), seřazené. */
const boxes = (f: F, id: string, sign: number) =>
  cabinetSolids(f.model, cab(f, id))
    .map((s) => {
      const p = s.faces.flat();
      const r = (v: number) => Math.round(v * 10) / 10 + 0;
      const xs = p.map((q) => q.x * sign);
      const ys = p.map((q) => q.y);
      const zs = p.map((q) => q.z);
      return [
        Math.min(...xs),
        Math.max(...xs),
        Math.min(...ys),
        Math.max(...ys),
        Math.min(...zs),
        Math.max(...zs),
      ]
        .map(r)
        .join(' ');
    })
    .sort();
function check(name: string, set: (f: F, id: string) => void, extra: Record<string, unknown> = {}) {
  it(name, () => {
    const f = fixture();
    const id = make(f, extra);
    set(f, id);
    const before = boxes(f, id, -1);
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    expect(boxes(f, id, 1)).toEqual(before);
    const c = cab(f, id);
    if (c.corpus) {
      f.run('cabinet.setCorpus', { cabinetId: id, depth: c.corpus.depth });
      expect(boxes(f, id, 1)).toEqual(before);
    }
  });
}
const byGen = (f: F, id: string, g: string) => cab(f, id).boards.find((b) => b.gen === g)!.id;
it('pravidla-interakce / Přesun a kopie: boky a dvířka po zrcadlení mají název podle strany (RN-1)', () => {
  const f = fixture();
  const id = make(f, { doors: 2 });
  const l = byGen(f, id, 'side-l');
  f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
  const c = cab(f, id);
  expect(c.boards.map((b) => `${b.gen} ${b.name}`)).toContain('side-l bok levý');
  expect(c.boards.map((b) => `${b.gen} ${b.name}`)).toContain('front:r:0 dvířka levá');
  expect(c.boards.find((b) => b.id === l)?.gen).toBe('side-r');
});
describe('pravidla-interakce / Přesun a kopie: zrcadlení skříně (RN-1)', () => {
  check('prostá', () => undefined);
  check('dolištování vlevo', () => undefined, { fillers: { left: 50 } });
  check('ruční šikmina vlevo', (f, id) =>
    f.run('cabinet.setSlope', { cabinetId: id, low: 'left', angle: 30, height: 1700 }),
  );
  check('výřez v boku', (f, id) =>
    f.run('cutout.add', {
      cabinetId: id,
      boardId: byGen(f, id, 'side-l'),
      shape: 'rect',
      x: 150,
      y: 300,
      width: 100,
      depth: 100,
    }),
  );
  it('výřez v zádech zůstane u svého boku', () => {
    const f = fixture();
    const id = make(f);
    const back = byGen(f, id, 'back');
    f.run('cutout.add', {
      cabinetId: id,
      boardId: back,
      shape: 'rect',
      x: 150,
      y: 300,
      width: 100,
      depth: 60,
      angle: 30,
    });
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    expect(cab(f, id).boards.find((b) => b.id === back)?.cutouts).toMatchObject([
      { x: 614, y: 300, angle: -30 },
    ]);
  });
  check('zamčený levý bok', (f, id) =>
    f.run('cabinet.setBoard', { cabinetId: id, boardId: byGen(f, id, 'side-l'), width: 1800 }),
  );
  check('obrys police', (f, id) =>
    f.run('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: byGen(f, id, 'shelf:r:0'),
      contour: {
        points: [vec(0, 0), vec(400, 0), vec(764, 200), vec(764, 500), vec(0, 500)],
        bulges: [0, 0, 0, 0, 0],
      },
    }),
  );
  check('profil', (f, id) =>
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      sides: ['left', 'front'],
      z: 0,
    }),
  );
  check('profil s obloukem na boku', (f, id) =>
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      plane: 'left',
      path: [
        { x: 0, y: 0, z: 900 },
        { x: 0, y: 300, z: 1100 },
        { x: 0, y: 500, z: 1100 },
      ],
      arcs: [0.3, null],
    }),
  );
  check('profil v čele', (f, id) =>
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      plane: 'front',
      path: [
        { x: 0, y: 0, z: 900 },
        { x: 300, y: 0, z: 1100 },
        { x: 500, y: 0, z: 1100 },
      ],
      arcs: [0.3, null],
    }),
  );
  check('ohýbaná deska', (f, id) =>
    f.run('cabinet.addBentBoard', {
      cabinetId: id,
      path: [
        { x: 0, y: -100, z: 0 },
        { x: 300, y: -100, z: 0 },
        { x: 500, y: 100, z: 0 },
      ],
      arcs: [0.2, null],
      z: 100,
      height: 300,
      thickness: 18,
    }),
  );
  check('ohýbaná deska a lamely podle obrysu', (f, id) => {
    const b = byGen(f, id, 'shelf:r:0');
    f.run('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: b,
      contour: {
        points: [vec(200, 0), vec(764, 0), vec(764, 500), vec(0, 500), vec(0, 200)],
        bulges: [0, 0, 0, 0, 0.4142],
      },
    });
    f.run('cabinet.addBentBoard', {
      cabinetId: id,
      follow: { boardId: b, from: 4, to: 0, offset: 25, toLength: 300 },
      z: 140,
      height: 585,
      thickness: 18,
    });
    f.run('cabinet.addSlats', {
      cabinetId: id,
      host: { kind: 'bent', id: 'o1' },
      layout: { kind: 'pitch', value: 40, justify: 'start' },
      from: 30,
    });
    f.run('cabinet.addSlats', {
      cabinetId: id,
      host: { kind: 'board', id: byGen(f, id, 'side-l'), face: 'front' },
      layout: { kind: 'pitch', value: 90, justify: 'start' },
      from: 30,
    });
  });
  check('profil hrany', (f, id) => {
    f.run('cabinet.setEdgeProfile', {
      cabinetId: id,
      boardId: byGen(f, id, 'shelf:r:0'),
      edge: 1,
      template: 'hrana-r3',
    });
  });
  check('zdvojená příčka a zásuvky', (f, id) => {
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 2, double: true, gap: 40 });
    f.run('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 250 });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: 3 });
    f.run('cabinet.setBoard', { cabinetId: id, boardId: byGen(f, id, 'bar:r:0'), length: 400 });
    f.run('cabinet.setBoard', {
      cabinetId: id,
      boardId: byGen(f, id, 'drawer:0:1:bočnice levá'),
      length: 300,
    });
  });
  check('háčky', (f, id) =>
    f.run('cabinet.addFitting', {
      cabinetId: id,
      kind: 'hook',
      host: byGen(f, id, 'back'),
      count: 2,
      x: 100,
      z: 1500,
    }),
  );
  check('madlo', (f, id) =>
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { template: 'handleBar' } }),
  );
  check('dvě výsuvné tyče a nožky', (f, id) =>
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'legs' }),
  );
});

describe('STAV-nabytek (revize 2026-12-24 RN-94): kóta a řez editoru v zrcadle', () => {
  const mirror = (f: F, id: string) =>
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
  it('svislá kóta vlevo od skříně je po zrcadlení vpravo od ní, podruhé zpátky', () => {
    const f = fixture();
    const id = make(f);
    const points = [vec(0, 0), vec(0, 2000)];
    f.run('cabinet.addDim', { cabinetId: id, view: 'front', points, offset: -100 });
    const at = () => {
      const [d] = userDims(f.model, cab(f, id), 'front');
      return d!.at - (d!.a.x + d!.b.x) / 2;
    };
    const was = at();
    mirror(f, id);
    expect(at()).toBeCloseTo(-was);
    mirror(f, id);
    expect(at()).toBeCloseTo(was);
  });
  it.each([
    [0, 'mirror'],
    [90, 'mirror'],
    [0, 'turn'],
    [0, 'angle'],
  ])('kóta před skříní v půdorysu zůstane před ní (úhel %i, %s)', (angle, how) => {
    const f = fixture();
    const id = make(f, { angle });
    const map = () => viewMap(f.model, cab(f, id), 'plan');
    const pts = [vec(0, 0), vec(800, 0)].map((p) => map().to(p));
    f.run('cabinet.addDim', {
      cabinetId: id,
      ...dimFromView(f.model, cab(f, id), 'plan', pts, map().to(vec(0, -200))),
    });
    // Bod kótovací čáry zpět v soustavě skříně: 200 mm před lícem.
    const y = () => {
      const [d] = userDims(f.model, cab(f, id), 'plan');
      return map().from(d!.dir === 'h' ? vec(d!.a.x, d!.at) : vec(d!.at, d!.a.y)).y;
    };
    expect(y()).toBeCloseTo(-200);
    if (how === 'mirror') mirror(f, id);
    else if (how === 'angle') f.run('cabinet.update', { cabinetId: id, angle: 90 });
    else f.run('selection.transform', { cabinetIds: [id], rotate: { center: vec(0, 0), angleDeg: 90 } });
    expect(y()).toBeCloseTo(-200);
  });
  it('řez editoru skříně s dolištováním jen vlevo zůstane ve stejném místě', () => {
    const f = fixture();
    const id = make(f);
    f.run('cabinet.setCorpus', { cabinetId: id, fillers: { left: 50 } });
    f.run('cabinet.setEditorCut', { cabinetId: id, at: 200 });
    mirror(f, id);
    expect(cab(f, id).editorCut).toBe(650);
  });
});
