// Výkres kusu spolu se zakrýváním podle výšky a s posuvnými dveřmi (STAV-vykres-kusu, STAV-zakryvani-pudorys):
// „Zakryté dílce“ řídí vnitřek jednoho kusu, „Pořadí v půdorysu“ zakrytí mezi kusy – jedno druhé nemění.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { coverRow } from '../plan-cover/index.ts';
import { sheetFrame, frameRect } from '../sheet/formats.ts';
import { composeSheet, drawingTitle } from '../sheet/compose.ts';
import { sheetLook } from '../sheet/look.ts';
import { drawSection } from '../section/draw.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { textWidth } from '../drawing/text-width.ts';
import { drawView } from '../view/draw-view.ts';
import { pieceSections } from './names.ts';
import type { PieceViewSide } from './types.ts';

const T = 'STAV-vykres-kusu se zakrýváním a posuvnými dveřmi';

type Line = Extract<Primitive, { kind: 'line' }>;
const linesOf = (ps: readonly Primitive[], id: string) =>
  ps.filter((p): p is Line => p.kind === 'line' && p.source.elementId === id);
const dashed = (ls: readonly Line[]) => ls.filter((l) => l.stroke.lineType.startsWith('dashed'));
const solid = (ls: readonly Line[]) => ls.filter((l) => !l.stroke.lineType.startsWith('dashed'));
const ysOf = (ls: readonly Line[]) => ls.flatMap((l) => l.points.map((p) => p.y));

function scene(key: string) {
  const { editor, run } = sceneEditor(key);
  const by = (name: string): string => {
    const c = Object.values(editor.model.cabinets).find((x) => x.name === name || x.mark === name);
    if (!c) throw new Error(`Chybí ${name}`);
    return c.id;
  };
  const drawing = (targetId: string, sides: PieceViewSide[]) => {
    const [id] = run('pieceDrawing.create', { targetId, sides }) as string[];
    const view = (side: PieceViewSide) => {
      const s = pieceSections(editor.model, id as string).find((x) => x.piece.side === side);
      if (!s) throw new Error(`Chybí pohled ${side}`);
      return s;
    };
    return {
      id: id as string,
      view,
      prims: (side: PieceViewSide) => drawSection(editor.model, view(side).id).primitives,
    };
  };
  return { editor, run, by, drawing };
}

/** Pult s nástavcem jako sestava s výkresem; půdorys domu ve stylu Studie. */
function counter() {
  const x = scene('zakryvani-pudorys');
  const [pult, ext] = [x.by('Pult'), x.by('Nástavec pultu')];
  const [set] = x.run('assembly.create', { memberIds: [pult, ext], name: 'Pult s nástavcem' }) as string[];
  const planId = Object.keys(x.editor.model.views)[0] as string;
  const plan = () => drawView(x.editor.model, planId).primitives;
  const row = (id: string) => {
    const view = x.editor.model.views[planId];
    const r = view && coverRow(x.editor.model, view, id);
    if (!r) throw new Error('Kus se nekreslí');
    return r;
  };
  return { ...x, pult, ext, set: set as string, planId, plan, row };
}

describe(`${T}: pult s nástavcem`, () => {
  it(`${T}: v půdorysu kusu je pult pod nástavcem jen čárkovaně, nástavec plně`, () => {
    const x = counter();
    const top = x.drawing(x.set, ['top']).prims('top');
    const ys = ysOf(solid(linesOf(top, x.ext)));
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    expect(hi - lo).toBeCloseTo(350, 0);
    // Nic plného z pultu neleží uvnitř nástavce (hloubka od jeho předního okraje dozadu).
    const inside = solid(linesOf(top, x.pult)).filter((l) =>
      l.points.every((p) => p.y > lo + 5 && p.y < hi - 5),
    );
    expect(inside).toEqual([]);
    expect(dashed(linesOf(top, x.pult)).length).toBeGreaterThan(0);
  });

  it(`${T}: pořadí v půdorysu výkres kusu nemění, zakrývá se v něm skutečná výška`, () => {
    const x = counter();
    const d = x.drawing(x.set, ['top']);
    const before = d.prims('top');
    x.run('furniture.setPlanOrder', { elementIds: [x.pult], order: 'top' });
    expect(x.row(x.ext)).toMatchObject({ coveredBy: [{ id: x.pult, reason: 'order' }] });
    expect(d.prims('top')).toEqual(before);
  });

  it(`${T}: Zakryté dílce vypnou jen vnitřek kusu; pořadí i zakrytí mezi kusy zůstanou`, () => {
    const x = counter();
    const set = (id: string, shown: boolean | null) =>
      x.run('view.setHiddenParts', { viewId: x.planId, elementIds: [id], shown });
    const [back, front] = [x.row(x.pult), Math.max(...ysOf(linesOf(x.plan(), x.pult)))];
    for (const shown of [false, true, null]) {
      set(x.pult, shown);
      const r = x.row(x.pult);
      expect([shown, r.order, r.state, r.coveredBy.map((b) => b.id)]).toEqual([
        shown,
        'auto',
        'partly',
        [x.ext],
      ]);
      expect(r.coveredBy).toEqual(back.coveredBy);
      // Zapnuté zakryté dílce neprokreslí pult pod nástavcem.
      expect(Math.max(...ysOf(linesOf(x.plan(), x.pult)))).toBeCloseTo(front, 6);
    }
  });

  it(`${T}: Vždy navrchu a Vždy vespod platí i s vypnutými zakrytými dílci`, () => {
    const x = counter();
    const order = (id: string, o: string) => x.run('furniture.setPlanOrder', { elementIds: [id], order: o });
    x.run('view.setHiddenParts', { viewId: x.planId, elementIds: [x.pult], shown: false });
    order(x.pult, 'top');
    expect(x.row(x.pult)).toMatchObject({ order: 'top', state: 'visible' });
    expect(dashed(linesOf(x.plan(), x.pult))).toEqual([]);
    expect(linesOf(x.plan(), x.pult).length).toBeGreaterThan(0);
    order(x.pult, 'bottom');
    expect(x.row(x.pult)).toMatchObject({ order: 'bottom', state: 'partly' });
    // Návrat zakrytých dílců podle stylu pořadí nezmění a naopak.
    x.run('view.setHiddenParts', { viewId: x.planId, elementIds: [x.pult], shown: null });
    expect(x.row(x.pult).order).toBe('bottom');
    expect(x.editor.model.views[x.planId]?.elementOverrides).toEqual({});
  });
});

describe(`${T}: posuvné dveře`, () => {
  const numbers = (ps: readonly Primitive[]) =>
    ps.flatMap((p) => (p.kind === 'text' && p.source.role === 'číslo kóty' ? [p.text] : []));

  it(`${T}: tloušťka dvou křídel za sebou je číslo, ne „1/2“ (bok, řez, půdorys)`, () => {
    const x = scene('posuvne-dvere');
    for (const mark of ['A30', 'A31', 'A34']) {
      const d = x.drawing(x.by(mark), ['top', 'left', 'section']);
      for (const side of ['top', 'left', 'section'] as const)
        expect([mark, side, numbers(d.prims(side)).filter((t) => t.includes('/'))]).toEqual([mark, side, []]);
    }
  });

  it(`${T}: čelo má šipky posunu, křídla před korpusem jsou v půdorysu vidět, mezi boky čárkovaně`, () => {
    const x = scene('posuvne-dvere');
    const wings = (ls: readonly Line[]) => ls.filter((l) => l.source.role.includes('otevírání'));
    const front = x.by('A31');
    const d = x.drawing(front, ['front', 'top']);
    expect(wings(linesOf(d.prims('front'), front)).length).toBeGreaterThanOrEqual(2);
    const top = linesOf(d.prims('top'), front);
    const range = (ls: readonly Line[]) => [Math.min(...ysOf(ls)), Math.max(...ysOf(ls))].map(Math.round);
    expect(range(solid(top))).toEqual(range(top));
    const inside = x.by('A30');
    expect(dashed(linesOf(x.drawing(inside, ['top']).prims('top'), inside)).length).toBeGreaterThan(4);
  });
});

describe(`${T}: list`, () => {
  it(`${T}: na nový list se vejdou i názvy kreseb`, () => {
    for (const [key, name] of [
      ['posuvne-dvere', 'A30'],
      ['posuvne-dvere', 'A31'],
    ] as const) {
      const x = scene(key);
      const d = x.drawing(x.by(name), ['top', 'front', 'left', 'section']);
      const [sheetId] = x.run('pieceDrawing.place', { drawingId: d.id }) as string[];
      const m = x.editor.model;
      const sheet = m.sheets[sheetId as string];
      if (!sheet) throw new Error('Chybí list');
      const f = frameRect(sheet.format, sheetFrame(sheet));
      const look = sheetLook(m.display);
      const titles = (composeSheet(m, sheet.id)?.drawings ?? []).flatMap((p) =>
        drawingTitle(p, look).flatMap((t) => (t.kind === 'text' ? [t] : [])),
      );
      expect(titles).toHaveLength(4);
      for (const t of titles) {
        expect(t.at.x + textWidth(t.text, t.heightMm)).toBeLessThan(f.x + f.w);
        expect(t.at.y - t.heightMm).toBeGreaterThan(f.y);
      }
    }
  });
});
