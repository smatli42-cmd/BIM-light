// Krajní vstupy příkazů skříně (revize 2026-12-24 RN-3, RN-4).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

function make() {
  const f = fixture();
  const box = { width: 1200, height: 900, depth: 560, plinth: 60 };
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, ...box, point: { x: 0, y: 0 } }) as [string];
  return { f, id, c: () => f.model.cabinets[id]! };
}

describe('základ 6: krajní vstupy příkazů skříně', () => {
  it('základ 6: sloučení neexistující přihrádky se odmítne hláškou, příkaz nespadne', () => {
    const { f, id } = make();
    const r = f.editor.execute('cabinet.mergeSpace', { cabinetId: id, path: [3, 1] });
    expect(r.ok ? 'přijato' : r.error.message).toBe('V mřížce není pole 3.1');
  });

  it('základ 16: ručně zkrácený dílec nemá po zmenšení skříně zápornou délku', () => {
    const { f, id, c } = make();
    const door = () => c().boards.find((b) => b.gen === 'back')!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: door().id, width: 50 });
    f.run('cabinet.setCorpus', { cabinetId: id, height: 700 });
    expect(door().width).toBeGreaterThan(0);
  });
});
