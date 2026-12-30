import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { memberKind } from '../group/members.ts';
import { allStairs } from './geometry.ts';
import { stairHoles } from './opening.ts';
import { stairsAt } from './pick.ts';

const K = 'katalog-schodiste 46';

function scene() {
  const m = buildSample(findSample('schodiste-pudorys')!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
  const run = (name: string, p: unknown) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created;
  };
  return { ed, run, id: allStairs(m)[0]!.id };
}

describe(`${K}: výběr, přesun, kopie, zrcadlení a mazání schodiště (společná služba)`, () => {
  it(`${K}: klik do nášlapu najde schodiště v podlaží nástupu i v podlaží nad; druh člena „stair“`, () => {
    const { ed, id } = scene();
    const views = Object.values(ed.model.views);
    for (const v of views.filter((x) => x.storeyId))
      expect(stairsAt(ed.model, v, { x: 1500, y: 900 })).toEqual([id]);
    expect(memberKind(ed.model, id)).toBe('stair');
  });

  it('zkušební stavby 10-2: schodiště nad sebou – klik v horním podlaží vezme jeho schodiště, ne to zespodu', () => {
    const { ed, run, id } = scene();
    const [upper] = run('storey.duplicate', { storeyId: ed.model.stairs[id]!.storeyId });
    const view = Object.values(ed.model.views).find((v) => v.storeyId === upper)!;
    const hits = stairsAt(ed.model, view, { x: 1500, y: 900 });
    expect(hits).toContain(id);
    expect(ed.model.stairs[hits[0]!]?.storeyId).toBe(upper);
  });

  it(`${K}: selection.move posune čáru i otvor ve stropě; selection.copy vytvoří druhé schodiště s otvorem`, () => {
    const { ed, run, id } = scene();
    const hole = stairHoles(ed.model, id)[0]!.outline[0]!;
    run('selection.move', { stairIds: [id], vector: { x: 500, y: 0, z: 0 } });
    expect(ed.model.stairs[id]?.points[0]).toEqual({ x: 1400, y: 900 });
    expect(stairHoles(ed.model, id)[0]!.outline.some((p) => p.x === hole.x + 500)).toBe(true);
    const [copy] = run('selection.copy', { stairIds: [id], vector: { x: 0, y: 2000, z: 0 } });
    expect(allStairs(ed.model)).toHaveLength(2);
    expect(stairHoles(ed.model, copy!).length).toBeGreaterThan(0);
  });

  it(`${K}: zrcadlení prohodí otočení L (čára vlevo ↔ vpravo)`, () => {
    const { ed, run, id } = scene();
    run('stair.update', { stairId: id, lineAt: 'left' });
    run('selection.transform', { stairIds: [id], mirror: { a: { x: 0, y: 900 }, b: { x: 10, y: 900 } } });
    const s = ed.model.stairs[id]!;
    expect(s.lineAt).toBe('right');
    expect(s.points[2]!.y).toBeLessThan(900);
  });

  it(`${K}: selection.delete smaže schodiště i jeho otvor`, () => {
    const { ed, run, id } = scene();
    run('selection.delete', { stairIds: [id] });
    expect(ed.model.stairs[id]).toBeUndefined();
    expect(stairHoles(ed.model, id)).toHaveLength(0);
  });
});
