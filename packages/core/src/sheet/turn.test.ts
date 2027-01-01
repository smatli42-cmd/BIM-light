// Připomínka uživatele 2026-12-26, bod 7: pohled na listu jde otočit, texty a kóty zůstanou čitelné. Bod 12: rámeček
// listu jde vypnout.
import { describe, expect, it } from 'vitest';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { composeSheet, type PlacedDrawing } from './compose.ts';
import { drawingRect, fromPaper, toPaper } from './layout.ts';
import { turnedDrawing, SHEET_TURNS } from './turn.ts';

const T = 'připomínka 2026-12-26, bod 7';

function setup() {
  const { editor, run } = sceneEditor('vykres-kusu');
  const sheetId = Object.keys(editor.model.sheets)[0] as string;
  const first = () => editor.model.sheets[sheetId]?.drawings[0] as PlacedDrawing['drawing'];
  const placed = () => composeSheet(editor.model, sheetId)?.drawings[0] as PlacedDrawing;
  const turn = (rotation: number) => run('sheet.rotateDrawing', { sheetId, drawingId: first().id, rotation });
  return { editor, run, sheetId, first, placed, turn };
}

const texts = (d: Drawing | null) =>
  (d?.primitives ?? []).filter((p): p is Extract<Primitive, { kind: 'text' }> => p.kind === 'text');

describe(T, () => {
  it(`${T}: otočení prohodí šířku a výšku rámečku, střed zůstane na místě a jiný list se nezmění`, () => {
    const x = setup();
    const before = x.placed().rect;
    const other = Object.values(x.editor.model.sheets).filter((s) => s.id !== x.sheetId);
    x.turn(90);
    const after = x.placed().rect;
    expect(after.w).toBeCloseTo(before.h, 6);
    expect(after.h).toBeCloseTo(before.w, 6);
    expect(after.x + after.w / 2).toBeCloseTo(before.x + before.w / 2, 6);
    expect(after.y + after.h / 2).toBeCloseTo(before.y + before.h / 2, 6);
    for (const s of other) expect(x.editor.model.sheets[s.id]).toBe(s);
    x.turn(0);
    expect(x.first().rotation).toBeUndefined();
    expect(x.placed().rect.x).toBeCloseTo(before.x, 6);
  });

  it(`zkouška novinek 2027-01-02: titulek umístěný nad kresbou nebo na střed tam po otočení zůstane`, () => {
    const x = setup();
    const ids = { sheetId: x.sheetId, drawingId: x.first().id };
    const { rect } = x.placed();
    for (const above of [true, false]) {
      x.turn(0);
      const pos = { x: rect.w / 2, y: above ? rect.h + 4 : -6, align: 'center' };
      x.run('sheet.setTitlePos', { ...ids, pos });
      for (const turn of [90, 180, 270]) {
        x.turn(turn);
        const r = x.placed().rect;
        expect(x.first().titlePos?.x).toBeCloseTo(r.w / 2, 6);
        expect(x.first().titlePos?.y).toBeCloseTo(above ? r.h + 4 : -6, 6);
      }
      x.turn(0);
      expect(x.first().titlePos?.x).toBeCloseTo(pos.x, 6);
    }
  });

  it(`${T}: převod papír ↔ pohled sedí v každém natočení (tah, ořez, výběr)`, () => {
    const d = { anchor: { x: 700, y: -300 }, at: { x: 120, y: 80 } };
    for (const rotation of SHEET_TURNS) {
      const p = { x: 1234, y: 567 };
      const back = fromPaper({ ...d, rotation }, 20, toPaper({ ...d, rotation }, 20, p));
      expect(back.x).toBeCloseTo(p.x, 6);
      expect(back.y).toBeCloseTo(p.y, 6);
    }
  });

  it(`${T}: všechny texty zůstanou čitelné zdola nebo zprava a obsah leží v rámečku kresby`, () => {
    const x = setup();
    for (const t of [90, 180, 270]) {
      x.turn(t);
      const p = x.placed();
      expect(texts(p.content).length).toBeGreaterThan(3);
      for (const text of texts(p.content)) {
        expect(text.angle).toBeGreaterThan(-Math.PI / 2 + 1e-7);
        expect(text.angle).toBeLessThanOrEqual(Math.PI / 2 + 1e-6);
      }
      const plain = { anchor: p.drawing.anchor, at: p.drawing.at };
      for (const q of p.content?.primitives ?? []) {
        if (q.kind !== 'fill') continue;
        const at = toPaper(plain, p.scale, q.polygon[0] ?? { x: 0, y: 0 });
        expect(at.x).toBeGreaterThan(p.rect.x - 1);
        expect(at.x).toBeLessThan(p.rect.x + p.rect.w + 1);
        expect(at.y).toBeGreaterThan(p.rect.y - 1);
        expect(at.y).toBeLessThan(p.rect.y + p.rect.h + 1);
      }
    }
  });

  it(`${T}: číslo kóty stojí nad svou čarou i po otočení (ČSN 01 3420)`, () => {
    const stroke = { pen: 1, color: '#000', lineType: 'solid' } as const;
    const line: Primitive = { kind: 'line', points: [{ x: 0, y: 0 }, { x: 1000, y: 0 }], closed: false, stroke, source: { dimensionId: 'k', role: 'kótovací čára' } }; // prettier-ignore
    const num: Primitive = { kind: 'text', at: { x: 500, y: 30 }, text: '1000', heightMm: 2, angle: 0, color: '#000', source: { dimensionId: 'k', role: 'číslo kóty' } }; // prettier-ignore
    const drawing: Drawing = { scale: 20, primitives: [line, num] };
    const at = (rotation: 90 | 180 | 270) =>
      texts(turnedDrawing({ anchor: { x: 0, y: 0 }, rotation }, drawing))[0];
    expect(at(180)?.at.y).toBeCloseTo(30, 6);
    expect(at(180)?.angle).toBeCloseTo(0, 6);
    // Svislá čára: číslo vlevo od ní, čte se zprava – z obou stran otočení.
    for (const r of [90, 270] as const) {
      expect(at(r)?.at.x).toBeCloseTo(-30, 6);
      expect(at(r)?.angle).toBeCloseTo(Math.PI / 2, 6);
    }
  });

  it(`${T}: ořez otočené kresby v mm pohledu zmenší správný rozměr`, () => {
    const x = setup();
    x.turn(90);
    const [d, r] = [x.first(), x.placed().rect];
    const half = { x: r.x, y: r.y + r.h / 2 };
    const [a, b] = [
      fromPaper(d, x.placed().scale, half),
      fromPaper(d, x.placed().scale, { x: r.x + r.w, y: r.y + r.h }),
    ];
    const crop = {
      min: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) },
      max: { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) },
    };
    x.run('sheet.cropDrawing', { sheetId: x.sheetId, drawingId: d.id, crop });
    const cut = drawingRect(x.editor.model, x.first());
    expect(cut.h).toBeCloseTo(r.h / 2, 6);
    expect(cut.w).toBeCloseTo(r.w, 6);
    expect(cut.y).toBeCloseTo(half.y, 6);
  });
});

it('připomínka 2026-12-26, bod 12: rámeček listu jde vypnout, okraje a razítko zůstanou', () => {
  const x = setup();
  const paper = () => composeSheet(x.editor.model, x.sheetId);
  const frames = () => paper()?.paper.primitives.filter((p) => p.source.role === 'frame').length;
  const was = paper()?.frame;
  expect(frames()).toBe(1);
  x.run('sheet.setFrame', { sheetIds: [x.sheetId], visible: false });
  expect(frames()).toBe(0);
  expect(paper()?.frame).toEqual(was);
  x.run('sheet.setFrame', { sheetIds: [x.sheetId], visible: true });
  expect(frames()).toBe(1);
  expect(x.editor.model.sheets[x.sheetId]?.frame?.hidden).toBeUndefined();
});
