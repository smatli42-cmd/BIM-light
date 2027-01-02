// Kontrola výstupů 2026-12-29, část 4: každá čára a každý text výkresu × PDF přečtené zpět (pdf.js). Poloha na papíře se
// počítá znovu z bodu kresby a měřítka, tloušťka z pera; text musí být celý uvnitř rámečku své kresby a na papíře.
import {
  composeSheet,
  createCoreRegistry,
  createGlobalId,
  Editor,
  orderedSheets,
  penWidthMm,
  type Model,
  type Primitive,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { readLayers, readPage } from '../pdf/read.ts';
import { exported, sampleModel } from './read-back.ts';

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
type Page = Awaited<ReturnType<typeof readPage>>;
const T = 'export PDF 2';
/** Rámeček kresby se v PDF ořezává s tímto přesahem (mm). */
const PAD = 0.3;

const inside = (b: Box, p: Vec2, tol = 0) =>
  p.x >= b[0] - tol && p.x <= b[2] + tol && p.y >= b[1] - tol && p.y <= b[3] + tol;
const key = (w: number, x: number, y: number) => `${Math.round(w * 1000)}:${x}:${y}`;
const cell = (v: number) => Math.round(v * 50);

/** Je v PDF konec čáry s touto tloušťkou v daném bodě (do 0,03 mm)? */
function lineIndex(page: Page) {
  const ends = new Set<string>();
  for (const p of page.paths.filter((x) => x.paint === 'stroke'))
    for (const q of p.subpaths.flat().flatMap((s) => [s.a, s.b]))
      ends.add(key(p.width, cell(q.x), cell(q.y)));
  return (w: number, q: Vec2) =>
    [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => ends.has(key(w, cell(q.x) + i, cell(q.y) + j))));
}

/** Rohy textu přečteného z PDF a vzdálenost jeho vložného bodu od očekávaného. */
function textAt(t: Page['texts'][number], p: Extract<Primitive, { kind: 'text' }>, at: Vec2) {
  const [c, s] = [Math.cos(p.angle), Math.sin(p.angle)];
  const go = (u: number, v: number) => ({ x: t.at.x + c * u - s * v, y: t.at.y + s * u + c * v });
  const k = p.align === 'left' ? 0 : p.align === 'right' ? 1 : 0.5;
  const own = go(t.width * k, p.heightMm / 2);
  const corners = [go(0, 0), go(t.width, 0), go(t.width, p.heightMm), go(0, p.heightMm)];
  return { off: Math.hypot(own.x - at.x, own.y - at.y), corners };
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Porovná všechny výkresy modelu s jejich PDF: počet zkontrolovaných bodů, co nesedí a texty v PDF. */
async function compareSheets(m: Model) {
  const { doc } = await exported(m);
  const layers = await readLayers(doc);
  const wrong: string[] = [];
  const texts: string[] = [];
  let count = 0;
  for (const [i, sheet] of orderedSheets(m).entries()) {
    const c = composeSheet(m, sheet.id)!;
    const page = await readPage(doc, i + 1, layers);
    texts.push(...page.texts.map((t) => clean(t.str)));
    const has = lineIndex(page);
    const check = (p: Primitive, at: (q: Vec2) => Vec2, scale: number, clip: Box) => {
      const where = `${sheet.name} ${p.source.role}`;
      if (p.kind === 'line') {
        const pts = p.points.map(at);
        const long = pts.some((q) => Math.hypot(q.x - pts[0]!.x, q.y - pts[0]!.y) > 0.01);
        if (!long || !pts.some((q) => inside(clip, q))) return;
        count += pts.length;
        const w = penWidthMm(m.display.penTable, p.stroke.pen, scale);
        for (const q of pts) if (!has(w, q)) wrong.push(`${where}: chybí ${q.x}; ${q.y}`);
      } else if (p.kind === 'text' && p.text.trim() && inside(clip, at(p.at))) {
        const found = page.texts
          .filter((t) => clean(t.str) === clean(p.text))
          .map((t) => textAt(t, p, at(p.at)))
          .sort((a, b) => a.off - b.off)[0];
        if (!found || found.off > 0.3) wrong.push(`${where}: text „${p.text}“`);
        else if (!found.corners.every((q) => inside(clip, q, 0.02)))
          wrong.push(`${where}: uříznutý „${p.text}“`);
      }
    };
    for (const d of c.drawings) {
      const [{ at, anchor }, r] = [d.drawing, d.rect];
      const place = (q: Vec2) => ({
        x: at.x + (q.x - anchor.x) / d.scale,
        y: at.y + (q.y - anchor.y) / d.scale,
      });
      const clip: Box = [r.x - PAD, r.y - PAD, r.x + r.w + PAD, r.y + r.h + PAD];
      for (const p of d.content?.primitives ?? []) check(p, place, d.scale, clip);
    }
    for (const p of c.paper.primitives) check(p, (q) => q, 1, [0, 0, c.size.width, c.size.height]);
  }
  return { count, wrong, texts };
}

describe(`${T}: každá čára a text výkresu je v PDF na svém místě`, () => {
  it.each(['vykresy', 'zaklady-vykres', 'situace-site', 'vypis-oken'])(`${T}: ukázka %s`, async (sample) => {
    const { count, wrong } = await compareSheets(sampleModel(sample));
    expect(count).toBeGreaterThan(500);
    expect(wrong).toEqual([]);
  });

  it(`${T}: řez a půdorys na jednom listu, každý jinak otočený a oříznutý; skrytá střecha ani její kóty v PDF nejsou`, async () => {
    const ed = new Editor(sampleModel('koty-rez'), { registry: createCoreRegistry(), newId: createGlobalId });
    const run = (name: string, params: object) => {
      const r = ed.execute(name, params);
      if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
      return r.created;
    };
    const section = Object.values(ed.model.sections).find((s) => s.name === 'Řez A')!;
    const storeyId = Object.keys(ed.model.storeys)[0]!;
    for (const [i, landscape] of [true, false].entries()) {
      const [sheetId = ''] = run('sheet.create', { name: `List ${i}`, format: { key: 'A1', landscape } });
      const middle = landscape ? { x: 250, y: 330 } : { x: 300, y: 560 };
      run('sheet.place', { sheetId, source: { kind: 'section', id: section.id }, at: middle });
      const beside = landscape ? { x: 620, y: 400 } : { x: 200, y: 200 };
      run('sheet.place', { sheetId, source: { kind: 'storey', id: storeyId }, at: beside });
      const [cut, plan] = ed.model.sheets[sheetId]!.drawings;
      run('sheet.rotateDrawing', { sheetId, drawingId: cut!.id, rotation: landscape ? 90 : 180 });
      run('sheet.rotateDrawing', { sheetId, drawingId: plan!.id, rotation: landscape ? 180 : 270 });
      const crop = { min: { x: -500, y: -300 }, max: { x: 6000, y: 5000 } };
      if (!landscape) run('sheet.cropDrawing', { sheetId, drawingId: cut!.id, crop });
    }
    const shown = await compareSheets(ed.model);
    expect(shown.count).toBeGreaterThan(500);
    expect(shown.wrong).toEqual([]);
    const roof = Object.values(ed.model.elements).find((e) => e.category === 'roof')!;
    const numbers = composeSheet(
      ed.model,
      orderedSheets(ed.model)[0]!.id,
    )!.drawings[0]!.content!.primitives.flatMap((p) =>
      p.kind === 'text' && p.source.role === 'číslo kóty' ? [clean(p.text)] : [],
    );
    expect(numbers.length).toBeGreaterThan(5);
    expect(shown.texts).toEqual(expect.arrayContaining(numbers));

    run('view.hideCategoryOf', { viewId: section.id, elementIds: [roof.id] });
    const hidden = await compareSheets(ed.model);
    expect(hidden.wrong).toEqual([]);
    const gone = numbers.filter((n) => !hidden.texts.includes(n));
    expect(gone).toContain('2 934');
    expect(hidden.count).toBeLessThan(shown.count);
  });
});
