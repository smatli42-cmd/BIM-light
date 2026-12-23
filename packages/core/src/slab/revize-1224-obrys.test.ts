// Nález revize 2026-12-24 u obrysu desky (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

describe('RV-95', () => {
  // Obrys desky do osmičky přes společný vrchol.

  it('revize 12-24 RV-95: obrys do osmičky (křížení ve vrcholu) se odmítne', () => {
    const f = fixture();
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'structure')!.id;
    // Levý trojúhelník 2 × 2 m (2 m²) a pravý 4 × 4 m (8 m²) obíhané opačně.
    const outline = [
      [0, 0],
      [2000, 1000],
      [6000, 3000],
      [6000, -1000],
      [2000, 1000],
      [0, 2000],
    ].map(([x, y]) => ({ x: x!, y: y! }));
    const r = f.editor.execute('slab.create', { storeyId: f.storeyId, typeId, outline });
    const q = f.editor.query('slab.list', {});
    expect({ ok: r.ok, q: r.ok && q.ok ? JSON.stringify(q.data).slice(0, 700) : '' }).toEqual({
      ok: false,
      q: '',
    });
  });
  it('revize 12-24 RV-95: vrchol obrysu na jiné hraně (křížení přes bod na hraně) se odmítne', () => {
    const f = fixture();
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'structure')!.id;
    // Hrana (0,0)–(4000,0) a bod (2000,0), kterým obrys přejde na druhou stranu.
    const outline = [
      [0, 0],
      [4000, 0],
      [4000, 3000],
      [2000, 0],
      [1000, -1000],
      [0, -1000],
    ].map(([x, y]) => ({ x: x!, y: y! }));
    expect(f.editor.execute('slab.create', { storeyId: f.storeyId, typeId, outline }).ok).toBe(false);
  });
});
