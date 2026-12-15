// Okno Editoru 2D (ED2, standard ručního kreslení 2.16): přiblížit na celé (Home, `Z`) ukáže celou kresbu bloku
// i s kótami a bodem vložení – kóta nesmí zůstat mimo výřez.
import { drawBlockDim, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';

const { Session } = await import('../../session/session.ts');
const { newSymbol } = await import('../../session/editor2d.ts');
const { Editor2DInput } = await import('./host.ts');

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  kind: 'polyline' as const,
  path: {
    points: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
    bulges: [0, 0, 0, 0],
    closed: true,
  },
});

describe('standard-rucni-kresleni 2.16: přiblížit na celé počítá i s kótami', () => {
  it('standard-rucni-kresleni 2.16: kóta nad symbolem (Umyvadlo) leží po Home celá ve výřezu', () => {
    const s = new Session();
    const id = newSymbol(s) ?? '';
    const r = s.run('draft.create', { blockId: id, shape: box(-6, -9, 6, 0) });
    const outline = r.ok ? r.created[0] : '';
    s.run('block.addDim', {
      blockId: id,
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: outline, vertex: 1 },
      offset: 4,
    });
    const h = new Editor2DInput(s, id);
    h.v.width = 800;
    h.v.height = 600;
    h.fit();
    const b = s.model.blocks[id]!;
    const pts: Vec2[] = Object.values(b.dims ?? {}).flatMap((d) =>
      drawBlockDim(s.model, b, d).flatMap((p) =>
        p.kind === 'line' ? p.points : p.kind === 'text' ? [p.at] : [],
      ),
    );
    expect(pts.length).toBeGreaterThan(0);
    for (const p of pts.map((q) => h.v.toScreen(q))) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(800);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(600);
    }
  });
});
