// Oprava 2026-12-18 (kóty oken): řada kót otvorů nesmí vést přes kroužek popisky okna – číslo kóty ani
// „výška (parapet)“ pod čarou nesmí ležet v kroužku (Rozhodl Code okna 21, 24 a 51).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';

type Text = Extract<Primitive, { kind: 'text' }>;
const texts = (p: readonly Primitive[], role: string) =>
  p.filter((q): q is Text => q.kind === 'text' && q.source.role === role);

describe('STAV-okna-dvere Rozhodl Code 51: řada kót otvorů za popiskou okna', () => {
  it('STAV-okna-dvere Rozhodl Code 51: ve scéně koty-oken číslo kóty ani výška (parapet) neleží v kroužku popisky', () => {
    const m = buildSample(findSample('koty-oken')!, sequentialIds());
    const view = Object.values(m.views)[0]!;
    const p = drawView(m, view.id).primitives;
    const tags = texts(p, 'popiska okna');
    const dims = [...texts(p, 'číslo kóty'), ...texts(p, 'výška otvoru')];
    expect(tags.length).toBeGreaterThan(4);
    // Poloměr kroužku 3,2 × 2,5 mm / 2 = 4 mm na papíře + polovina výšky písma kóty.
    const reach = (4 + 1.25) * view.scale;
    for (const t of tags)
      for (const d of dims)
        expect(Math.hypot(d.at.x - t.at.x, d.at.y - t.at.y), `${t.text} × ${d.text}`).toBeGreaterThan(reach);
  });
});
