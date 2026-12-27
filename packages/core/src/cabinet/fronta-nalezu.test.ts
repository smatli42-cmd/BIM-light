// Nálezy z fronty (docs/fronta-nalezu-2.md, 27. 12. 2026): obrys dílce, pokos profilů hran, podklad lamel, zámky kót.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Contour } from '../profile/types.ts';
import { fixture } from '../testing/fixture.ts';
import { fitContour } from './board-outline.ts';
import { edgeStrips } from './edge-profile.ts';
import { backingBand, slatLayoutOf } from './slat-clad.ts';
import { pathTotal } from '../geometry/bulge-path.ts';
import type { Cabinet } from './types.ts';

const N = 'fronta-nalezu-2';
const Q = Math.tan(Math.PI / 8);
const radius = (c: Contour, i: number) => {
  const [a, b] = [c.points[i]!, c.points[(i + 1) % c.points.length]!];
  const t = Math.abs(c.bulges[i]!);
  return (Math.hypot(b.x - a.x, b.y - a.y) * (1 + t * t)) / (4 * t);
};

function cab(more: object = {}) {
  const f = fixture();
  const size = { width: 1200, height: 800, depth: 600, ...more };
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size }) as [string];
  return { f, id, c: () => f.model.cabinets[id] as Cabinet };
}

describe(N, () => {
  it(`${N} A3b-1: oblouk přes polovinu dílce si při změně rozměru drží poloměr`, () => {
    const quarter: Contour = {
      points: [vec(0, 600), vec(0, 400), vec(400, 0), vec(600, 0), vec(600, 600)],
      bulges: [0, Q, 0, 0, 0],
    };
    const wide = fitContour(quarter, 900, 700);
    expect(radius(wide, 1)).toBeCloseTo(400, 6);
    expect(wide.points).toEqual([vec(0, 700), vec(0, 400), vec(400, 0), vec(900, 0), vec(900, 700)]);
  });

  it(`${N} A3b-1: kruhový otvor uprostřed zůstane kruhem, půlkruhový konec roste se šířkou`, () => {
    const hole = { points: [vec(400, 300), vec(200, 300)], bulges: [1, 1] };
    const half: Contour = {
      points: [vec(0, 0), vec(600, 0), vec(600, 300), vec(0, 300)],
      bulges: [0, 0, 1, 0],
      holes: [hole],
    };
    const wide = fitContour(half, 800, 600);
    expect(radius(wide.holes![0]!, 0)).toBeCloseTo(100, 6);
    expect(radius(wide, 2)).toBeCloseTo(400, 6);
  });

  it(`${N} A3b-2: pásy hran s různě hlubokým profilem na sebe v rohu dosednou`, () => {
    const { f, id, c } = cab();
    const profile = (name: string, w: number) => {
      const contour = { points: [vec(0, 0), vec(w, 0), vec(w, 18), vec(0, 18)], bulges: [0, 0, 0, 0] };
      return f.run('profile.create', { name, contour })[0] as string;
    };
    const [a, b] = [profile('úzký', 10), profile('široký', 30)];
    const top = [...c().boards].filter((x) => x.orientation === 'flat').sort((x, y) => y.z - x.z)[0]!;
    f.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: top.id, edge: 0, profileId: a });
    f.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: top.id, edge: 1, profileId: b });
    const [s0, s1] = edgeStrips(
      f.model,
      c().boards.find((x) => x.id === top.id)!,
    ) as [ReturnType<typeof edgeStrips>[number], ReturnType<typeof edgeStrips>[number]];
    const [end, start] = [s0.quad[2]!, s1.quad[3]!];
    expect(end.x).toBeCloseTo(start.x, 6);
    expect(end.y).toBeCloseTo(start.y, 6);
    expect(end).toEqual(vec(top.length - 30, 10));
  });

  it(`${N} A3d-2: odsazený podklad lamel začíná a končí na oblouku tam, kde lamely`, () => {
    const { f, id, c } = cab();
    const path = [
      { x: 0, y: 0, z: 0 },
      { x: 600, y: 600, z: 0 },
    ];
    f.run('cabinet.addSlats', {
      ...{ cabinetId: id, host: { kind: 'path', path, arcs: [Q] }, height: 400 },
      ...{ from: 200, to: 100, backing: { kind: 'board', thickness: 20 } },
    });
    const s = c().slatClads![0]!;
    const r = slatLayoutOf(f.model, c(), s)!;
    const band = backingBand(r, s)!;
    expect(pathTotal(band.b)).toBeCloseTo(pathTotal(r.lay) - 300, 3);
    expect(r.backingLength).toBeCloseTo(pathTotal(band.a), 3);
  });

  it(`${N} AT-2: zámek kóty vezme s sebou i dílec vázaný na kus, který posunula přestavba`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], shelves: 1 });
    const bar = c().boards.find((b) => b.gen?.startsWith('bar:'))!;
    const shelf = c().boards.find((b) => b.gen?.startsWith('shelf:'))!;
    f.run('cabinet.addBoard', {
      ...{
        cabinetId: id,
        role: 'cover',
        orientation: 'side',
        x: shelf.x + 100,
        y: 20,
        z: 500,
        length: 300,
        width: 200,
      },
    });
    const board = c().boards.at(-1)!;
    const dim = (points: object[], anchors: object[]) =>
      f.run('cabinet.addDim', { cabinetId: id, view: 'front', points, offset: 200, anchors })[0] as string;
    const lock = dim(
      [vec(shelf.x, 500), vec(board.x, 500)],
      [
        { board: shelf.id, edge: 'x0' },
        { board: board.id, edge: 'x0' },
      ],
    );
    f.run('cabinet.lockDim', { cabinetId: id, dimId: lock, segment: 0, locked: true });
    const side = c().boards.find((b) => b.gen === 'side-l')!;
    const drive = dim(
      [vec(18, 300), vec(bar.x, 300)],
      [
        { board: side.id, edge: 'x1' },
        { board: bar.id, edge: 'x0' },
      ],
    );
    f.run('cabinet.setDimValue', { cabinetId: id, dimId: drive, value: bar.x - 18 + 60, move: bar.id });
    const at = (bid: string) => c().boards.find((b) => b.id === bid)!.x;
    expect(at(shelf.id)).toBeCloseTo(shelf.x + 60, 3);
    expect(at(board.id)).toBeCloseTo(board.x + 60, 3);
  });

  it(`${N} PM5-14: ručně zúžená dvířka přežijí změnu korpusu (cabinet.setCorpus)`, () => {
    const { f, id, c } = cab({ doors: 1 });
    const door = () => c().boards.find((b) => b.role === 'door')!;
    const was = door();
    f.run('cabinet.setBoard', { cabinetId: id, boardId: was.id, length: was.length - 100 });
    f.run('cabinet.setCorpus', { cabinetId: id, plinth: 80 });
    expect(door().id).toBe(was.id);
    expect(door().length).toBe(was.length - 100);
  });

  it(`${N} A5c-1: příkaz mimo sestavu nechá společné díly velké sestavy beze změny`, () => {
    const f = fixture();
    const ids = Array.from({ length: 40 }, (_, i) => {
      const at = { storeyId: f.storeyId, point: vec(i * 600, 0), width: 600, height: 820, depth: 560 };
      return f.run('cabinet.create', { ...at, plinth: 100 })[0] as string;
    });
    const [aid] = f.run('assembly.create', { memberIds: ids }) as [string];
    const parts = ['plinth', 'topCover'].map(
      (kind) => f.run('assembly.addSharedPart', { assemblyId: aid, kind })[0] as string,
    );
    const was = parts.map((p) => f.model.cabinets[p]);
    const at = { storeyId: f.storeyId, point: vec(0, 9000), width: 600, height: 800, depth: 500 };
    f.run('cabinet.create', at);
    parts.forEach((p, i) => expect(f.model.cabinets[p]).toBe(was[i]));
  });
});
