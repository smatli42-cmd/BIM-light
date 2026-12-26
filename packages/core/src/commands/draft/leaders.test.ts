// Připomínka uživatele 2026-12-26, bod 10: popiska s více odkazovými čárami – jeden text, čáry drží při posunu.
import { describe, expect, it } from 'vitest';
import type { DraftShape } from '../../drafting/types.ts';
import { drawView } from '../../view/draw-view.ts';
import { fixture } from '../../testing/fixture.ts';

const T = 'připomínka 2026-12-26, bod 10';
type Label = Extract<DraftShape, { kind: 'label' }>;

function setup() {
  const f = fixture();
  const [id = ''] = f.run('draft.create', {
    storeyId: f.storeyId,
    shape: { kind: 'label', tip: { x: 0, y: 0 }, elbow: { x: 1000, y: 800 }, text: 'lamely 30 × 18' },
  });
  const shape = () => f.model.drafts[id]?.shape as Label;
  const drawn = () => {
    const view = Object.values(f.model.views).find((v) => v.storeyId === f.storeyId);
    return drawView(f.model, view?.id ?? '').primitives.filter((p) => p.source.elementId === id);
  };
  const count = (kind: string) => drawn().filter((p) => p.kind === kind).length;
  return { f, id, shape, count };
}

describe(T, () => {
  it(`${T}: další čára má vlastní hrot a tečku, text je pořád jeden`, () => {
    const x = setup();
    x.f.run('draft.addLeader', { draftId: x.id, point: { x: 300, y: -200 } });
    x.f.run('draft.addLeader', { draftId: x.id });
    expect(x.shape().tips).toHaveLength(2);
    expect([x.count('line'), x.count('fill'), x.count('text')]).toEqual([3, 3, 1]);
  });

  it(`${T}: posun textu nechá hroty na místě, posun popisky a otočení je vezme s sebou`, () => {
    const x = setup();
    x.f.run('draft.addLeader', { draftId: x.id, point: { x: 300, y: -200 } });
    x.f.run('draft.setVertex', { draftId: x.id, index: 1, point: { x: 1500, y: 900 } });
    expect(x.shape()).toMatchObject({
      tip: { x: 0, y: 0 },
      tips: [{ x: 300, y: -200 }],
      elbow: { x: 1500, y: 900 },
    });
    x.f.run('selection.move', { draftIds: [x.id], vector: { x: 100, y: 50 } });
    expect(x.shape()).toMatchObject({ tip: { x: 100, y: 50 }, tips: [{ x: 400, y: -150 }] });
    x.f.run('draft.setVertex', { draftId: x.id, index: 2, point: { x: 0, y: 0 } });
    expect(x.shape().tips).toEqual([{ x: 0, y: 0 }]);
  });

  it(`${T}: čáru jde odebrat, poslední ne; popiska kusu víc čar nemá`, () => {
    const x = setup();
    x.f.run('draft.addLeader', { draftId: x.id, point: { x: 300, y: -200 } });
    x.f.run('draft.removeLeader', { draftId: x.id, index: 0 });
    expect(x.shape().tip).toEqual({ x: 300, y: -200 });
    expect(x.shape().tips).toBeUndefined();
    expect(x.f.editor.execute('draft.removeLeader', { draftId: x.id }).ok).toBe(false);
  });
});
