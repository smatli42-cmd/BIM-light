// docs/navrh-podkrovi-detaily.md 4, „Co má vyjít“ 1–5: rovný podhled vikýře.
import { describe, expect, it } from 'vitest';
import { drawCeilings } from '../ceiling/draw-view.ts';
import { ceilingFaces } from '../ceiling/edge-bodies.ts';
import { solvedCeiling } from '../ceiling/solve.ts';
import { roomHeights } from '../ceiling/zones.ts';
import { intersectPolys, polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { meshProblem } from '../mesh/check.ts';
import { fixture, room } from '../testing/fixture.ts';
import { dormerCeiling, flatCeiling, flatCeilingWarning } from './ceiling-part.ts';

const P = 'navrh-podkrovi-detaily 4';

/** Hlavní střecha 35° s nadezdívkou, vikýř v líci fasády 3 400, čelo 2 700, sklon 6°; `walls` = místnost přes celý dům. */
function scene(over: Record<string, unknown> = {}, walls = false) {
  const f = fixture();
  const ids = walls ? room(f, 12000, 10000) : [];
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(0, 0), b: vec(12000, 10000) },
    shape: 'gable',
    slope: 35,
    overhang: 500,
    refOffset: 1200,
  });
  if (walls) f.run('wall.attachRoof', { wallIds: ids, roofId });
  if (walls) f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 5000) });
  const [id] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: 6000, front: 'facade', eaveDistance: 0, width: 3400 },
    ...{ frontHeight: 2700, roofTo: 'slope', slope: 6, overhangFront: 450, window: false },
    ...over,
  });
  const d = () => f.model.dormers[id!]!;
  const shape = () => flatCeiling(f.model, d())!;
  const ceiling = () => dormerCeiling(f.model, id!);
  const faces = () => {
    const c = ceiling();
    const s = c && solvedCeiling(f.model, c.id);
    return s ? ceilingFaces(f.model, s).filter((q) => q.role === 'board') : [];
  };
  const plan = (cid: string) => solvedCeiling(f.model, cid)?.plan ?? [];
  const fitted = (cid: string) => {
    const o = f.model.ceilings[cid]?.outline;
    return o?.kind === 'own' && !!o.rises;
  };
  return { fitted, f, id: id!, roofId: roofId!, d, shape, ceiling, faces, plan };
}
const ON = { flatCeiling: true };
const near = (a: number, b: number) => expect(Math.abs(a - b), `${a} × ${b}`).toBeLessThan(1);

describe(P, () => {
  it(`${P} / 1: světlá výška 2 500 dá podhled hluboký 1 851 od čela a vzadu čelo vysoké 161`, () => {
    const s = scene(ON);
    near(s.shape().depth, 1851);
    near(s.shape().face, 161);
    const back = s.faces().filter((q) => !q.mesh);
    expect(back).toHaveLength(1);
    near(back[0]!.z1, 2661);
    // Po stranách od šikminy k čelu trojúhelník, podél bočnic nic.
    expect(s.faces().filter((q) => q.mesh)).toHaveLength(2);
    // Trojúhelníky jsou uzavřená tělesa, jdou řezat i exportovat.
    for (const q of s.faces()) expect(q.mesh ? meshProblem(q.mesh) : null).toBeNull();
  });

  it(`${P} / 2: 2 690 dojde k šikmině v hloubce 1 892 a čelo nemá`, () => {
    const s = scene({ ...ON, clearHeight: 2690 });
    // Návrh 1 892 počítá ze zaokrouhlených mezivýsledků.
    expect(Math.abs(s.shape().depth - 1892)).toBeLessThan(2);
    expect(s.shape().face).toBe(0);
    expect(s.faces()).toEqual([]);
  });

  it(`${P} / 3: 2 750 program odmítne a napíše nejvyšší možnou výšku`, () => {
    const s = scene(ON);
    const before = s.f.model;
    const r = s.f.editor.execute('dormer.update', { dormerId: s.id, clearHeight: 2750 });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).toContain('nejvyšší možná světlá výška je 2 700 mm');
    expect(s.f.model).toBe(before);
    expect(s.f.editor.execute('dormer.update', { dormerId: s.id, clearHeight: 2700 }).ok).toBe(true);
  });

  it(`${P} / 4: s rovným podhledem místnosti ve stejné výšce je to jedna plocha bez čáry a čela`, () => {
    const s = scene(ON, true);
    const alone = polygonsArea(s.plan(s.ceiling()!.id));
    const roomId = Object.keys(s.f.model.rooms)[0];
    const [main] = s.f.run('ceiling.create', { roomId, clearHeight: 2500 });
    const joined = polygonsArea(s.plan(main!)) + (s.ceiling() ? polygonsArea(s.plan(s.ceiling()!.id)) : 0);
    expect(alone).toBeGreaterThan(5e6);
    expect(s.faces()).toEqual([]);
    const ms = solvedCeiling(s.f.model, main!)!;
    expect(ceilingFaces(s.f.model, ms).filter((q) => q.role === 'board')).toEqual([]);
    expect(flatCeilingWarning(s.f.model, s.d())).toBeNull();
    expect(joined).toBe(polygonsArea(s.plan(main!)));
    // Podhled místnosti vyplní vikýř sám; po jeho smazání se vrátí podhled vikýře.
    expect(s.ceiling()).toBeUndefined();
    s.f.run('selection.delete', { ceilingIds: [main] });
    near(polygonsArea(s.plan(s.ceiling()!.id)), alone);
  });

  it(`${P} / 4: podhled místnosti v jiné výšce ohlásí upozornění`, () => {
    const s = scene(ON, true);
    const roomId = Object.keys(s.f.model.rooms)[0];
    s.f.run('ceiling.create', { roomId, clearHeight: 2400 });
    expect(flatCeilingWarning(s.f.model, s.d())).toContain('světlou výškou 2 400');
  });

  it(`${P} / 5: vikýř posunutý o 600 vezme podhled s sebou jedním krokem Zpět`, () => {
    const s = scene(ON);
    const [before, was] = [s.f.model, s.ceiling()!];
    s.f.run('dormer.update', { dormerId: s.id, along: 6600 });
    const now = s.ceiling()!;
    expect(now.id).toBe(was.id);
    const xs = (c: typeof was) => (c.outline.kind === 'own' ? c.outline.points.map((p) => p.x) : []);
    xs(now).forEach((x, i) => near(x - xs(was)[i]!, 600));
    s.f.editor.undo();
    expect(s.f.model).toEqual(before);
  });

  it(`${P}: podhled nakreslený jen za vikýřem ve stejné výšce naváže bez čela a plocha se nepočítá dvakrát`, () => {
    const s = scene(ON);
    const points = [vec(3000, 1900), vec(9000, 1900), vec(9000, 8000), vec(3000, 8000)];
    const [main] = s.f.run('ceiling.create', { storeyId: s.f.storeyId, points, clearHeight: 2500 });
    const own = solvedCeiling(s.f.model, s.ceiling()!.id)!;
    const over = intersectPolys(own.plan, s.plan(main!));
    expect(polygonsArea(over)).toBeLessThan(1);
    expect(s.faces().filter((q) => !q.mesh)).toEqual([]);
  });

  it(`${P}: místnost má pod vikýřem světlou výšku podhledu`, () => {
    const s = scene(ON, true);
    const r = Object.values(s.f.model.rooms)[0]!;
    const z = roomHeights(s.f.model, r).zones.find((x) => x.ceilingId === s.ceiling()!.id);
    expect(z?.height).toBe(2500);
  });

  it(`${P}: smazaný podhled = vypnutý, skladba změněná ručně zůstane a Vrátit generátoru ji vrátí`, () => {
    const s = scene(ON);
    const auto = s.ceiling()!;
    s.f.run('ceiling.update', { ceilingIds: [auto.id], clearHeight: 2400 });
    expect(s.ceiling()?.generator?.locked).toBe(true);
    s.f.run('dormer.update', { dormerId: s.id, along: 6600 });
    expect(s.ceiling()?.height).toEqual({ from: 'floor', value: 2400 });
    s.f.run('dormer.restore', { dormerId: s.id });
    expect(s.ceiling()?.height).toEqual({ from: 'floor', value: 2500 });
    s.f.run('selection.delete', { ceilingIds: [s.ceiling()!.id] });
    expect(s.ceiling()).toBeUndefined();
    expect(s.d().settings.flatCeiling).toBe(false);
  });

  it(`${P}: odpojený vikýř podhled nechá, smazaný ho vezme s sebou`, () => {
    const s = scene(ON);
    const id = s.ceiling()!.id;
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    expect(s.f.model.ceilings[id]?.generator).toBeUndefined();
    near(polygonsArea(s.plan(id)), 5468713);
    s.f.editor.undo();
    s.f.run('dormer.delete', { dormerIds: [s.id] });
    expect(s.f.model.ceilings[id]).toBeUndefined();
  });

  it(`${P}: v půdorysu je jen zadní hrana čela čárkovaně, podhled k šikmině čáru nemá`, () => {
    const lines = (over: Record<string, unknown>) => {
      const s = scene({ ...ON, ...over });
      const view = Object.values(s.f.model.views).find((v) => v.storeyId === s.f.storeyId)!;
      return drawCeilings(s.f.model, view).flatMap((p) => (p.kind === 'line' ? [p] : []));
    };
    const [edge, ...more] = lines({});
    expect(more).toEqual([]);
    expect(edge?.stroke.lineType).not.toBe('solid');
    for (const p of edge!.points) near(p.y, 2110);
    expect(lines({ clearHeight: 2690 })).toEqual([]);
  });

  it(`${P}: bez podhledu se vikýř nemění a nižší čelo podhled sníží s upozorněním`, () => {
    const s = scene();
    expect(Object.keys(s.f.model.ceilings)).toEqual([]);
    s.f.run('dormer.update', { dormerId: s.id, flatCeiling: true });
    s.f.run('dormer.update', { dormerId: s.id, frontHeight: 2400 });
    expect(s.ceiling()?.height).toEqual({ from: 'floor', value: 2400 });
    expect(flatCeilingWarning(s.f.model, s.d())).toContain('2 400 mm');
  });

  it(`${P} (kontrola rozdílu): ručně změněný podhled neupozorní sám na sebe, vypnutý zmizí i se zámkem`, () => {
    const s = scene(ON);
    s.f.run('ceiling.update', { ceilingIds: [s.ceiling()!.id], clearHeight: 2400 });
    expect(flatCeilingWarning(s.f.model, s.d())).toBeNull();
    expect(s.fitted(s.ceiling()!.id)).toBe(false);
    s.f.run('dormer.update', { dormerId: s.id, flatCeiling: false });
    expect(Object.keys(s.f.model.ceilings)).toEqual([]);
  });

  it(`${P} (kontrola rozdílu): zapnutí podhledu hned ohlásí jiný podhled v témže místě`, () => {
    const s = scene({}, true);
    const roomId = Object.keys(s.f.model.rooms)[0];
    s.f.run('ceiling.create', { roomId, clearHeight: 2400 });
    const r = s.f.editor.execute('dormer.update', { dormerId: s.id, flatCeiling: true });
    expect(JSON.stringify(r)).toContain('už jiný podhled se světlou výškou 2 400');
  });

  it(`${P} (kontrola rozdílu): kopie samotného podhledu už konec u šikminy nedrží, odpojený na místě ano`, () => {
    const s = scene(ON);
    const id = s.ceiling()!.id;
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    expect(s.fitted(id)).toBe(true);
    const [copy] = s.f.run('selection.copy', { ceilingIds: [id], vectors: [{ x: 500, y: 0, z: 0 }] });
    expect(s.fitted(copy!)).toBe(false);
    expect(s.fitted(id)).toBe(true);
  });

  it(`${P} (kontrola rozdílu): bouraný vikýř má svůj podhled i vedle nového podhledu místnosti`, () => {
    const s = scene({ ...ON, status: 'demolished' }, true);
    const roomId = Object.keys(s.f.model.rooms)[0];
    s.f.run('ceiling.create', { roomId, clearHeight: 2500 });
    expect(s.ceiling()?.status).toBe('demolished');
  });
});
