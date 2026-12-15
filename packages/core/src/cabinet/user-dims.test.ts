// Vlastní kóty pohledů skříně (připomínka uživatele 2026-12-11 / 4): přidání ze dvou bodů pohledu
// s přichycením k dílcům, vykreslení ve stejném pohledu, pohyb se skříní, smazání, Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { editorSnap } from './editor-snap.ts';
import { dimFromView, userDims, viewMap } from './user-dims.ts';

const P = 'připomínka 4';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
    plinth: 100,
  });
  return { f, id: id as string, c: () => f.model.cabinets[id as string]! };
}

describe('připomínka uživatele 2026-12-11 / 4 – vlastní kóty', () => {
  for (const view of ['front', 'section', 'plan'] as const)
    it(`${P}: ${view} – převod lokální ↔ pohled je vratný`, () => {
      const { f, c } = cab();
      const map = viewMap(f.model, c(), view);
      const q = map.from(map.to(vec(120, 340)));
      expect([q.x, q.y].map((v) => Math.round(v * 1000) / 1000)).toEqual([120, 340]);
    });

  it(`${P}: kóta výšky soklu na čele – přichycení k rohům dílců, číslo 100, pohne se se skříní, smazat, Zpět`, () => {
    const { f, id, c } = cab();
    const map = viewMap(f.model, c(), 'front');
    // Body kousek vedle rohů: dole roh skříně (0, 0), nahoře roh dna mezi boky (18, 100).
    const a = editorSnap(f.model, c(), 'front', map.to(vec(3, 4)), 10);
    const b = editorSnap(f.model, c(), 'front', map.to(vec(21, 97)), 10);
    const d = dimFromView(f.model, c(), 'front', [a, b], { x: a.x - 200, y: a.y });
    const [dimId] = f.run('cabinet.addDim', { cabinetId: id, ...d });
    const [k] = userDims(f.model, c(), 'front');
    expect([k!.dir, k!.value, k!.target]).toEqual(['v', 100, { kind: 'user', id: dimId, segment: 0 }]);
    expect(userDims(f.model, c(), 'plan')).toEqual([]);
    f.run('cabinet.update', { cabinetId: id, elevation: 500 });
    expect(userDims(f.model, c(), 'front')[0]!.a.y - k!.a.y).toBe(500);
    f.run('cabinet.deleteDims', { cabinetId: id, dimIds: [dimId] });
    expect(c().dims).toEqual([]);
    f.editor.undo();
    expect(c().dims).toHaveLength(1);
  });

  it(`${P} / kontrola rozdílu: kóta s nekonečným nebo chybějícím číslem se odmítne`, () => {
    const { f, id } = cab();
    const bad = { cabinetId: id, view: 'front', points: [vec(0, 0), vec(0, 100)], offset: Number.NaN };
    expect(() => f.run('cabinet.addDim', bad)).toThrow();
  });

  it(`${P} / připomínka uživatele 2026-12-11 – 4: řetězová kóta – úseky mezi body, odsazení daleko mimo skříň, přetažení bodu`, () => {
    const { f, id, c } = cab();
    const pts = [vec(0, 0), vec(0, 100), vec(0, 1100), vec(0, 2000)];
    const [dimId] = f.run('cabinet.addDim', { cabinetId: id, view: 'front', points: pts, offset: -300 });
    expect(userDims(f.model, c(), 'front').map((d) => d.value)).toEqual([100, 1000, 900]);
    f.run('cabinet.setDim', { cabinetId: id, dimId, offset: -2500 });
    const map = viewMap(f.model, c(), 'front');
    expect(userDims(f.model, c(), 'front')[0]!.at).toBeCloseTo(map.to(vec(0, 0)).x - 2500, 3);
    f.run('cabinet.setDim', { cabinetId: id, dimId, points: [pts[0], pts[1], vec(0, 1200), pts[3]] });
    expect(userDims(f.model, c(), 'front').map((d) => d.value)).toEqual([100, 1100, 800]);
    expect(() => f.run('cabinet.setDim', { cabinetId: id, dimId, points: [vec(0, 5), vec(0, 5)] })).toThrow();
  });
});
