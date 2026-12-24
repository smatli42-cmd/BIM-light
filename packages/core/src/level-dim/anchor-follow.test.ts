// Kóta terénu navázaná na roh stěny (revize 2026-12-24 RD-72): kreslí se v rohu, uložený bod může být starší.
// Smazání stěny, sloučení stěn, posun, otočení ani kopie ji nesmí přenést na staré místo ani nechat na cizím rohu.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { planLevelPoint } from './plan.ts';

const R = 'revize 2026-12-24 RD-72';

/** Stěna a kóta terénu u jejího začátku; stěna je pak posunutá o 1 m nahoru (uložený bod kóty zůstal). */
function marked() {
  const f = fixture();
  const wall = f.line(vec(0, 0), vec(5000, 0));
  const at = { point: f.wall(wall).path.start, textAt: vec(-1500, -800) };
  const [id = ''] = f.run('planLevelDim.create', { storeyId: f.storeyId, ...at, marker: 'circle', rt: 0 });
  f.run('wall.move', { wallIds: [wall], vector: vec(0, 1000) });
  return { f, wall, id };
}
const dimOf = (f: Fixture, id: Id) => {
  const d = f.model.planLevelDims[id];
  if (!d) throw new Error('kóta chybí');
  return d;
};
const at = (f: Fixture, id: Id): Vec2 => planLevelPoint(f.model, dimOf(f, id));
/** Poloha nakreslených textů kóty. */
const text = (f: Fixture, id: Id) =>
  drawView(f.model, f.viewId).primitives.flatMap((p) =>
    p.kind === 'text' && p.source.dimensionId === id ? [p.at] : [],
  );
const moved = (ps: readonly Vec2[], x: number, y: number) =>
  ps.map(
    (p) =>
      expect.objectContaining({
        x: expect.closeTo(p.x + x, 3) as number,
        y: expect.closeTo(p.y + y, 3) as number,
      }) as Vec2,
  );

describe(`${R}: kóta terénu u rohu stěny`, () => {
  it(`${R}: po smazání stěny zůstane, kde je nakreslená`, () => {
    const { f, wall, id } = marked();
    const [p, t] = [at(f, id), text(f, id)];
    f.run('selection.delete', { wallIds: [wall] });
    expect([at(f, id)]).toEqual(moved([p], 0, 0));
    expect(text(f, id)).toEqual(moved(t, 0, 0));
    expect(dimOf(f, id).anchor).toBeNull();
  });

  it(`${R}: samotná se posune od rohu, se stěnou jde s ní`, () => {
    const { f, wall, id } = marked();
    const [p, t] = [at(f, id), text(f, id)];
    f.run('selection.move', { planLevelDimIds: [id], wallIds: [wall], vector: vec(700, 300) });
    expect([at(f, id)]).toEqual(moved([p], 700, 300));
    expect(dimOf(f, id).anchor?.wallId).toBe(wall);
    f.run('selection.move', { planLevelDimIds: [id], vector: vec(-2000, 500) });
    expect([at(f, id)]).toEqual(moved([p], -1300, 800));
    expect(text(f, id)).toEqual(moved(t, -1300, 800));
    expect(dimOf(f, id).anchor).toBeNull();
  });

  it(`${R}: otočená o 180° kolem bodu se nakreslí na druhé straně`, () => {
    const { f, id } = marked();
    const p = at(f, id);
    f.run('selection.transform', { planLevelDimIds: [id], rotate: { center: vec(0, 5000), angleDeg: 180 } });
    expect([at(f, id)]).toEqual(moved([vec(-p.x, 10000 - p.y)], 0, 0));
  });

  it(`${R}: kopie samotné kóty leží v cíli, kopie se stěnou drží roh kopie stěny – i na jiném podlaží`, () => {
    const { f, wall, id } = marked();
    const [p, t] = [at(f, id), text(f, id)];
    const [alone = ''] = f.run('selection.copy', { planLevelDimIds: [id], vector: vec(0, 9000) });
    expect([at(f, alone)]).toEqual(moved([p], 0, 9000));
    expect(text(f, alone)).toEqual(moved(t, 0, 9000));
    const both = { planLevelDimIds: [id], wallIds: [wall] };
    const [w2 = '', d2 = ''] = f.run('selection.copy', { ...both, vector: vec(0, 20000) });
    expect(dimOf(f, d2).anchor?.wallId).toBe(w2);
    expect([at(f, d2)]).toEqual(moved([p], 0, 20000));
    const [up] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [w3 = '', d3 = ''] = f.run('selection.copy', { ...both, vector: vec(0, 0), storeyId: up });
    expect(dimOf(f, d3).anchor?.wallId).toBe(w3);
    const [d4 = ''] = f.run('selection.copy', { planLevelDimIds: [id], vector: vec(0, 0), storeyId: up });
    expect([at(f, d4)]).toEqual(moved([p], 0, 0));
  });

  it(`${R}: po sloučení stěn zůstane kóta u zaniklého rohu na místě i s textem`, () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(8000, 0));
    f.run('wall.split', { wallId: a, point: vec(4000, 0) });
    const b = Object.keys(f.model.elements).find((x) => x !== a) ?? '';
    const point = f.wall(b).path.start;
    const params = { storeyId: f.storeyId, point, textAt: vec(3000, -900), marker: 'circle', rt: 0 };
    const [id = ''] = f.run('planLevelDim.create', params);
    f.run('wall.move', { wallIds: [a, b], vector: vec(0, 1000) });
    const [p, t] = [at(f, id), text(f, id)];
    expect(p.y).toBeCloseTo(1000, 3);
    f.run('wall.deleteNode', { wallId: a, end: 'end' });
    expect(Object.keys(f.model.elements)).toHaveLength(1);
    expect([at(f, id)]).toEqual(moved([p], 0, 0));
    expect(text(f, id)).toEqual(moved(t, 0, 0));
  });
});
