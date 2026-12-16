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
});
