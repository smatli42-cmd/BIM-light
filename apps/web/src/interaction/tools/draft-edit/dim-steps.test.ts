// Kóta 2D v motoru úprav (standard ručního kreslení 2.20; kontrola rozdílu): klik na úchyt je bod, od kterého
// vede gumová čára a Shift (standard 2.2), i když krok kóty nese položku pod kurzorem.
import { describe, expect, it } from 'vitest';
import type { DraftEditEngine } from './engine.ts';

const { Session } = await import('../../../session/session.ts');
const { newSymbol } = await import('../../../session/editor2d.ts');
const { Editor2DInput } = await import('../../editor2d/host.ts');

const T = 'standard-rucni-kresleni 2.20';

describe(`${T}: kóta v motoru úprav`, () => {
  it(`${T}: po kliku na úchyt čáry vede od bodu gumová čára (lastPoint), jako u jiných úprav`, () => {
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    s.run('draft.create', { blockId, shape: { kind: 'line', a: { x: 10, y: 0 }, b: { x: 10, y: 30 } } });
    const h = new Editor2DInput(s, blockId);
    h.v.zoomToBox(-5, -5, 55, 35);
    s.setTool('draftDimAligned');
    h.down(h.v.toScreen({ x: 10, y: 0 }), 0, false, false);
    h.up();
    const engine = (h.draft.edit as unknown as { engine: DraftEditEngine }).engine;
    expect(engine.inputs).toHaveLength(1);
    expect(engine.lastPoint()).toEqual({ x: 10, y: 0 });
  });

  it('standard-rucni-kresleni 2.21: dvojklik na kótu v okně Editoru 2D otevře pole okna; číslo posune čáru', () => {
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    const make = (x: number) => {
      const r = s.run('draft.create', { blockId, shape: { kind: 'line', a: { x, y: 0 }, b: { x, y: 30 } } });
      if (!r.ok) throw new Error(r.error.message);
      return (r.created ?? [])[0] as string;
    };
    const a = make(10);
    const b = make(40);
    const picks = [
      { point: { x: 10, y: 5 }, id: a },
      { point: { x: 40, y: 5 }, id: b },
    ];
    s.run('draft.dimension', { blockId, dim: 'linear', picks, at: { x: 25, y: 20 } });
    const h = new Editor2DInput(s, blockId);
    h.v.zoomToBox(-5, -5, 55, 35);
    let got: { value: number; apply?: (v: number) => void } | null = null;
    h.onDimEdit = (_screen, _id, value, apply) => (got = { value, ...(apply && { apply }) });
    h.move(h.v.toScreen({ x: 30, y: 20 }), false, false);
    h.dbl();
    const ed = got as { value: number; apply?: (v: number) => void } | null;
    expect(ed?.value).toBe(30);
    ed?.apply?.(50);
    const shape = s.model.drafts[b]?.shape;
    expect(shape?.kind === 'line' && shape.a.x).toBe(60);
  });

  it('standard-rucni-kresleni 2.21: kóta bez vazby a bez bodu pod koncem – číslo text NEpřepíše, rozměr se nezmění', async () => {
    const { draftDimEdit } = await import('./dim-edit.ts');
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    const points = [
      { x: 0, y: 0 },
      { x: 33, y: 0 },
    ];
    const r = s.run('draft.dimension', { blockId, dim: 'aligned', points, at: { x: 10, y: 10 } });
    const id = r.ok ? ((r.created ?? [])[0] as string) : '';
    expect(draftDimEdit(s, id)?.apply(40)).toBe(false);
    const shape = s.model.drafts[id]?.shape;
    expect(shape?.kind === 'dim' && shape.text).toBeFalsy();
    expect(shape?.kind === 'dim' && shape.points[1]).toEqual({ x: 33, y: 0 });
  });
});
