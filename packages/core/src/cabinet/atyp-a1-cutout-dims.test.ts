// Připomínka uživatele k náhledu A1 (2026-12-15) 2 – „plné kótování“: kóta k hraně otvoru otvor posune,
// kóta šířky otvoru i délky dílce změní jeho rozměr (dolní / levý konec stojí). Odkazy přežijí rozdělení dílce.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cutoutBox } from './dim-cutouts.ts';
import { dimAnchorLines, editorSnapRef } from './editor-snap.ts';
import { userDimAt, userDimGeometry, viewMap } from './user-dims.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'připomínka uživatele A1 2026-12-15 / 2';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const back = () => c().boards.find((b) => b.role === 'back') as Board;
  f.run('cutout.add', {
    cabinetId: cid,
    boardId: back().id,
    x: 300,
    y: 800,
    width: 150,
    depth: 90,
    radius: 0,
  });
  const hole = () => back().cutouts![0]!;
  const box = () => cutoutBox(back(), hole())!;
  const left = c()
    .boards.filter((b) => b.orientation === 'side')
    .sort((a, b) => a.x - b.x)[0]!;
  /** Vodorovná kóta čela ve výšce středu otvoru, ukotvená k hranám. */
  const dim = (xs: number[]) => {
    const z = box().z + box().dz / 2;
    const [d] = f.run('cabinet.addDim', {
      cabinetId: cid,
      view: 'front',
      points: xs.map((x) => vec(x, z)),
      offset: 300,
      attach: true,
    });
    return d as string;
  };
  return { f, id: cid, c, back, hole, box, left, dim };
}

describe(P, () => {
  it(`${P}: kóta od boku k hraně otvoru – přepis posune otvor, bok stojí`, () => {
    const { f, id, c, hole, box, left, dim } = scene();
    const inner = left.x + left.thickness;
    const d = dim([inner, box().x]);
    expect(c().dims![0]!.anchors?.[1]).toMatchObject({ cutout: hole().id, edge: 'x0' });
    const before = box().x - inner;
    const x0 = hole().x;
    f.run('cabinet.setDimValue', {
      cabinetId: id,
      dimId: d,
      value: before + 50,
      move: `${c().dims![0]!.anchors![1]!.board}#${hole().id}`,
    });
    expect(hole().x).toBe(x0 + 50);
    expect(c().boards.find((b) => b.id === left.id)!.x).toBe(left.x);
  });

  it(`${P}: kóta šířky otvoru – přepis změní šířku, levá hrana stojí`, () => {
    const { f, id, hole, box, dim } = scene();
    const x0 = box().x;
    const d = dim([box().x, box().x + box().dx]);
    f.run('cabinet.setDimValue', { cabinetId: id, dimId: d, value: 200 });
    expect(hole().width).toBe(200);
    expect(box().x).toBe(x0);
  });

  it(`${P}: kóta délky police – přepis změní délku, levý konec stojí`, () => {
    const { f, id, c } = scene();
    f.run('cabinet.addBoard', {
      cabinetId: id,
      role: 'shelfFixed',
      orientation: 'flat',
      ...{ x: 118, y: 0, z: 800, length: 300, width: 500 },
    });
    const s = c().boards.at(-1) as Board;
    const [d] = f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(118, 809), vec(418, 809)],
      offset: 300,
      attach: true,
    });
    f.run('cabinet.setDimValue', { cabinetId: id, dimId: d, value: 350 });
    const after = c().boards.find((b) => b.id === s.id)!;
    expect([after.x, after.length]).toEqual([118, 350]);
  });

  it(`${P}: rozdělení dílce – kóta k otvoru ve druhé polovině jde s ním`, () => {
    const { f, id, c, back, box, left, dim } = scene();
    const inner = left.x + left.thickness;
    const d = dim([inner, box().x]);
    const value = box().x - inner;
    const [two] = f.run('cabinet.splitBoard', { cabinetId: id, boardId: back().id, axis: 'x', at: 200 });
    const a = c().dims!.find((x) => x.id === d)!.anchors![1]!;
    expect(a.board).toBe(two);
    expect(a.cutout).toBe('v1');
    const host = c().boards.find((b) => b.id === two)!;
    expect(cutoutBox(host, host.cutouts![0]!)!.x - inner).toBe(value);
  });
});

describe('připomínka uživatele A1 2026-12-15 / 3, 4', () => {
  it('připomínka uživatele A1 2026-12-15 / 3: přichycení k rohu otvoru – značka „roh otvoru“, obrys otvoru, konec dílec#výřez', () => {
    const { f, c, back, hole, box } = scene();
    const map = viewMap(f.model, c(), 'front');
    const corner = map.to(vec(box().x, box().z));
    const hit = editorSnapRef(f.model, c(), 'front', { x: corner.x + 2, y: corner.y + 1 }, 10);
    expect(hit.label).toBe('roh otvoru');
    expect(hit.boardId).toBe(`${back().id}#${hole().id}`);
    expect(hit.ring).toHaveLength(4);
    const mid = map.to(vec(box().x, box().z + box().dz / 2));
    const edge = editorSnapRef(f.model, c(), 'front', { x: mid.x + 3, y: mid.y + 20 }, 10);
    expect([edge.label, edge.edge?.length]).toEqual(['hrana otvoru', 2]);
    // Bez přepínače atyp-a1 (full = false) jen rohy a hrany dílců jako dřív.
    const old = editorSnapRef(f.model, c(), 'front', { x: corner.x + 2, y: corner.y + 1 }, 10, false);
    expect(old.boardId ?? '').not.toContain('#');
  });

  it('připomínka uživatele A1 2026-12-15 / 3, 4: vybraná kóta ukáže navázané hrany, klik na její čáru ji najde', () => {
    const { c, f, box, left, dim } = scene();
    const d = dim([left.x + left.thickness, box().x]);
    const k = c().dims!.find((x) => x.id === d)!;
    expect(dimAnchorLines(f.model, c(), k)).toHaveLength(2);
    const g = userDimGeometry(f.model, c(), k);
    const on = { x: (g.pts[0]!.x + g.pts[1]!.x) / 2, y: g.at + 2 };
    expect(userDimAt(f.model, c(), 'front', on, 5)).toBe(d);
    expect(userDimAt(f.model, c(), 'front', { x: on.x, y: g.at + 200 }, 5)).toBeNull();
  });
});

describe('kontrola rozdílu A1 připomínek', () => {
  it('kontrola rozdílu A1 připomínek: smazaný otvor smaže i kóty k němu (nové v1 se nenapojí)', () => {
    const { f, id, c, back, hole, box, left, dim } = scene();
    dim([left.x + left.thickness, box().x]);
    f.run('cutout.remove', { cabinetId: id, boardId: back().id, cutoutId: hole().id });
    expect(c().dims ?? []).toEqual([]);
  });

  it('kontrola rozdílu A1 připomínek: zrcadlení nechá hranu otvoru (výřez se nepřeklápí), u dílce prohodí', () => {
    const { f, id, c, box, left, dim } = scene();
    dim([left.x + left.thickness, box().x]);
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(5000, -9), b: vec(5000, 9) } });
    const [a, b] = c().dims![0]!.anchors!;
    expect([a?.edge, b?.edge, b?.cutout]).toEqual(['x0', 'x0', 'v1']);
  });

  it('kontrola rozdílu A1 připomínek: otvor u okraje dílce – attach vybere dílec, ne otvor', () => {
    const { f, id, c, back, box } = scene();
    f.run('cutout.update', { cabinetId: id, boardId: back().id, cutoutId: 'v1', x: 75 });
    const z = box().z + box().dz / 2;
    const b = back();
    f.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [vec(b.x, z), vec(box().x + box().dx, z)],
      offset: 300,
      attach: true,
    });
    expect(c().dims![0]!.anchors![0]!.board).not.toContain('#');
    expect(c().dims![0]!.anchors![0]!.cutout).toBeUndefined();
  });
});
