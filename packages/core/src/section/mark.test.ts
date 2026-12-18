import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

type Text = Extract<Primitive, { kind: 'text' }>;

const texts = (f: Fixture) =>
  drawView(f.model, f.viewId).primitives.filter(
    (p): p is Text => p.kind === 'text' && p.source.role === 'značka řezu',
  );

/** Obdélník písmene v modelu (výška na papíře × měřítko, šířka 0,7 výšky na znak). */
function box(t: Text, scale: number) {
  const h = t.heightMm * scale;
  const w = 0.7 * h * t.text.length;
  return { x0: t.at.x - w / 2, x1: t.at.x + w / 2, y0: t.at.y - h / 2, y1: t.at.y + h / 2 };
}

const overlap = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

function section(f: Fixture, start: { x: number; y: number }, end: { x: number; y: number }) {
  f.run('section.create', { start, end, styleId: f.style('Projekt') });
}

describe('mezery recepce 3, bod 3: značky řezů v hrubém měřítku se nepřekrývají', () => {
  it('základ 29: velikost písmene zůstává podle výšky popisu, jen se rozsune', () => {
    const f = fixture();
    f.run('view.setScale', { viewId: f.viewId, scale: 100 });
    // Tři podélné řezy skříní skoro na jedné přímce, konce 60 mm od sebe (vymyšlená data).
    section(f, { x: 1200, y: 1020 }, { x: 1200, y: -240 });
    section(f, { x: 1200, y: 960 }, { x: 1200, y: -600 });
    section(f, { x: 1210, y: 0 }, { x: 1210, y: -2400 });
    const ts = texts(f);
    expect(ts).toHaveLength(6);
    expect(new Set(ts.map((t) => t.heightMm))).toEqual(new Set([f.model.display.paperSizes.labelText * 2]));
    const boxes = ts.map((t) => box(t, 100));
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++)
        expect(overlap(boxes[i]!, boxes[j]!), `${ts[i]!.text} × ${ts[j]!.text}`).toBe(false);
    // Rozsunutá značka má k řezu tenkou odkazovou čáru.
    const leaders = drawView(f.model, f.viewId).primitives.filter(
      (p) => p.source.role === 'odkaz značky řezu',
    );
    expect(leaders.length).toBeGreaterThan(0);
  });

  it('mezery recepce 3, bod 3: samotný řez se nerozsunuje (písmeno u konce, bez odkazové čáry)', () => {
    const f = fixture();
    f.run('view.setScale', { viewId: f.viewId, scale: 100 });
    section(f, { x: 1200, y: 1000 }, { x: 1200, y: -1000 });
    const ys = texts(f)
      .map((t) => t.at.y)
      .sort((a, b) => a - b);
    expect(ys).toEqual([-1000, 1000]);
    const leaders = drawView(f.model, f.viewId).primitives.filter(
      (p) => p.source.role === 'odkaz značky řezu',
    );
    expect(leaders).toHaveLength(0);
  });
});
