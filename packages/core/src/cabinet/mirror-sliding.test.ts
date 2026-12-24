// Čela zrcadlené skříně: posuvná křídla a vestavěná lednice (docs/revize/2026-12-24-data-ai.md RD-110, RD-114).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { isSlideWing, wingIndex } from './sliding.ts';
import type { Cabinet } from './types.ts';

describe('revize 2026-12-24 RD-110: zrcadlená skříň s posuvnými dveřmi', () => {
  it.each([2, 3])('RD-110: u %s křídel zůstane každé křídlo týmž dílcem na své straně', (leaves) => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 2400, height: 2400, depth: 600, plinth: 0 },
    }) as [string];
    f.run('cabinet.setSliding', { cabinetId: id, sliding: { leaves } });
    const wings = () =>
      (f.model.cabinets[id] as Cabinet).boards
        .filter(isSlideWing)
        .sort((a, b) => wingIndex(a) - wingIndex(b))
        .map((b) => ({ id: b.id, name: b.name, x: b.x }));
    const was = wings();
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    const now = wings();
    expect(now.map((w) => w.id)).toEqual(was.map((w) => w.id).reverse());
    expect(now.map((w) => [w.name, w.x])).toEqual(was.map((w) => [w.name, w.x]));
  });

  it.each([2, 3, 4])('RD-110: ručně upravené křídlo z %s nezůstane na koleji souseda', (leaves) => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 2400, height: 2400, depth: 600, plinth: 0 },
    }) as [string];
    f.run('cabinet.setSliding', { cabinetId: id, sliding: { leaves } });
    const wings = () => (f.model.cabinets[id] as Cabinet).boards.filter(isSlideWing);
    const first = wings().find((b) => wingIndex(b) === 0)!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: first.id, z: first.z + 5 });
    const depths = () => [...wings()].sort((a, b) => wingIndex(a) - wingIndex(b)).map((b) => b.y);
    const was = depths();
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    expect(wings().find((b) => b.id === first.id)!.locked).toBe(true);
    expect(depths()).toEqual(was);
  });
});

describe('revize 2026-12-24 RD-114: zrcadlená skříň s vestavěnou lednicí', () => {
  it('RD-114: čelo lednice má po zrcadlení závěsy na druhé straně jako dvířka nad ním', () => {
    const m = buildSample(
      SAMPLES.find((s) => s.key === 'dum-podkrovi')!,
      sequentialIds(),
    );
    const c = Object.values(m.cabinets).find((x) =>
      x.boards.some((b) => b.name === 'čelo spotřebiče' && b.hinge),
    )!;
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const mirror = { a: vec(0, 0), b: vec(0, 1000) };
    expect(e.execute('selection.transform', { cabinetIds: [c.id], mirror }).ok).toBe(true);
    const hinges = (x: Cabinet) => x.boards.flatMap((b) => (b.hinge ? [`${b.id} ${b.hinge}`] : []));
    const flip = (s: string) => s.replace(/left|right/, (h) => (h === 'left' ? 'right' : 'left'));
    expect(hinges(c).length).toBeGreaterThan(1);
    expect(hinges(e.model.cabinets[c.id]!)).toEqual(hinges(c).map(flip));
  });
});
