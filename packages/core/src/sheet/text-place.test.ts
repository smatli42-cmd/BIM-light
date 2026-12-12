// Texty výkresu nepřetínají čáry (připomínka k V2, 2026-12-11): kotva textu je svislý střed velkých písmen
// (vykreslení: účaří = kotva − výška / 2), dolní tahy (p, y, j) sahají ~0,3 výšky pod účaří. Spodek textu
// i s dolními tahy musí ležet nad čárou pole razítka i nad čárou titulku kresby o odsazení TEXT_PAD.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { composeSheet } from './compose.ts';
import { TEXT_DESCENT, TEXT_PAD } from './text-place.ts';

const T = 'navrh-vykresove-listy / připomínka V2-1';
const LONG = 'Novostavba rodinného domu se dvěma byty, garáží a zahradním domkem';
type Text = Extract<Primitive, { kind: 'text' }>;
type Line = Extract<Primitive, { kind: 'line' }>;

function sheetWithDrawing() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created ?? [];
  };
  run('project.setInfo', { values: { officeName: 'Ateliér Vzor', projectName: LONG } });
  const [folderId] = run('sheetFolder.create', { preset: 'architektura' });
  const storeyId = Object.keys(h.editor.model.storeys)[0];
  const [sheetId] = run('sheet.place', { folderId, source: { kind: 'storey', id: storeyId } });
  return composeSheet(h.editor.model, sheetId as string) ?? (undefined as never);
}

/** Spodek textu (účaří minus dolní tahy) v mm papíru. */
const bottom = (t: Text) => t.at.y - t.heightMm / 2 - TEXT_DESCENT * t.heightMm;

/** Nejbližší vodorovná čára pod textem, která leží pod jeho levým okrajem. */
function lineBelow(t: Text, lines: readonly Line[]): number {
  const ys = lines.flatMap((l) =>
    l.points.slice(1).flatMap((b, i) => {
      const a = l.points[i] ?? b;
      const flat = Math.abs(a.y - b.y) < 1e-6;
      const under = Math.min(a.x, b.x) <= t.at.x + 1e-6 && Math.max(a.x, b.x) >= t.at.x;
      return flat && under && a.y <= t.at.y ? [a.y] : [];
    }),
  );
  return Math.max(...ys);
}

describe(`${T}: texty nad čarou`, () => {
  it(`${T}: hodnoty razítka a titulek kresby leží nad čárou o odsazení (i s dolními tahy písmen)`, () => {
    const c = sheetWithDrawing();
    const prims = c.paper.primitives;
    const lines = prims.filter((p): p is Line => p.kind === 'line');
    const texts = prims.filter(
      (p): p is Text => p.kind === 'text' && ['titleBlock', 'drawingTitle'].includes(p.source.role ?? ''),
    );
    expect(texts.length).toBeGreaterThan(20);
    for (const t of texts) {
      const gap = bottom(t) - lineBelow(t, lines);
      expect(gap, `${t.text}`).toBeGreaterThanOrEqual(TEXT_PAD - 1e-6);
    }
  });

  it(`${T}: hodnota delší než pole se zmenší, aby se vešla i širším písmem (CI na Linuxu)`, () => {
    const c = sheetWithDrawing();
    const t = c.paper.primitives.find((p): p is Text => p.kind === 'text' && p.text === LONG);
    expect(t).toBeDefined();
    // Pole „Stavba“ je 90 mm široké, text se do něj vejde i při šířce znaku 0,75 × výška.
    expect((t?.text.length ?? 0) * (t?.heightMm ?? 0) * 0.75).toBeLessThanOrEqual(90 - 2);
    expect(t?.heightMm).toBeGreaterThan(1.2);
  });
});
