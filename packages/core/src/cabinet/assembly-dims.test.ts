// VK2712-1: výkres sestavy z více skříní měl u každé skříně vlastní řetězy – svislé řady vnitřních skříní ležely přes
// kresbu a čísla sousedů se kryla („18“ a „18“ = „1118“). Společné řady vně celku na lince (spodní, horní, vysoká),
// na lince do L a na šatní stěně; všechny pohledy výkresu kusu.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { pieceSections } from '../piece-drawing/names.ts';
import { PIECE_VIEW_SIDES, type PieceViewSide } from '../piece-drawing/types.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { composeSheet } from '../sheet/compose.ts';
import { dimNumbers, numberBox, numberClashes } from '../testing/dim-numbers.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { viewAutoDims } from './section-dims.ts';

const T = 'fronta-nalezu VK2712-1';

const isAuto = (p: Primitive) => !!p.source.dimensionId?.startsWith('cabinet:');

/** Ukázka s výkresem každé sestavy ve všech pohledech. */
function drawn(key: string) {
  const { editor, run } = sceneEditor(key);
  const targets = Object.keys(editor.model.furnitureAssemblies);
  for (const targetId of targets) run('pieceDrawing.create', { targetId, sides: PIECE_VIEW_SIDES });
  const views = () =>
    Object.values(editor.model.pieceDrawings).flatMap((d) => pieceSections(editor.model, d.id));
  return { editor, run, views };
}

/** Kresba pohledu v daném měřítku. */
function at(m: Model, s: Section, scale: number) {
  return drawSection({ ...m, sections: { ...m.sections, [s.id]: { ...s, scale } } }, s.id).primitives;
}

/** Obálka nakresleného nábytku (bez kót a značek). */
function drawingBox(m: Model, ps: readonly Primitive[]) {
  const own = (id = '') => !!(m.cabinets[id] ?? m.items[id] ?? m.worktops[id]);
  const pts = ps
    .filter((p) => own(p.source.elementId) && !p.source.dimensionId)
    .flatMap((p) => (p.kind === 'line' ? p.points : []));
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** Kóty, jejichž číslo nebo čára zasahuje do kresby. */
function overDrawing(m: Model, ps: readonly Primitive[], scale: number): string[] {
  const b = drawingBox(m, ps);
  const inside = (x0: number, x1: number, y0: number, y1: number) =>
    x1 > b.x0 + 1 && x0 < b.x1 - 1 && y1 > b.y0 + 1 && y0 < b.y1 - 1;
  return ps.filter(isAuto).flatMap((p) => {
    if (p.kind === 'text') {
      const n = numberBox(p, scale);
      return inside(n.x - n.w, n.x + n.w, n.y - n.h, n.y + n.h) ? [`číslo ${p.text}`] : [];
    }
    if (p.kind !== 'line') return [];
    const [xs, ys] = [p.points.map((q) => q.x), p.points.map((q) => q.y)];
    return inside(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys))
      ? [`${p.source.role} ${p.source.dimensionId}`]
      : [];
  });
}

const LINE = drawn('vykres-linky');
const line = (side: PieceViewSide): Section => {
  const s = LINE.views().find((x) => x.piece?.side === side);
  if (!s) throw new Error(`chybí pohled ${side}`);
  return s;
};
const dims = (s: Section, m = LINE.editor.model) => viewAutoDims(m, s, effectiveFrame(m.sectionPresets, s));

/** Řady kót od kresby ven: čísla v pořadí po řadě. */
function rows(s: Section, vertical: boolean): { at: number; texts: string[] }[] {
  const by = new Map<number, { t: number; text: string }[]>();
  for (const d of dims(s).filter((x) => x.vertical === vertical)) {
    const [k, t] = vertical ? [d.a.x, d.a.y] : [d.a.y, d.a.x];
    const text = d.text ?? String(Math.round(Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y)));
    by.set(k, [...(by.get(k) ?? []), { t, text }]);
  }
  return [...by]
    .sort((p, q) => q[0] - p[0])
    .map(([k, xs]) => ({ at: k, texts: xs.sort((p, q) => p.t - q.t).map((x) => x.text) }));
}

describe(`${T}: společné řady kót výkresu sestavy`, () => {
  for (const key of ['vykres-linky', 'linka'])
    it.each([10, 20, 25])(`${T}: ${key} v 1 : %i – žádná kóta přes kresbu a žádná čísla na sobě`, (scale) => {
      const { editor, views } = key === 'vykres-linky' ? LINE : drawn(key);
      expect(views().length).toBeGreaterThanOrEqual(8);
      for (const s of views()) {
        const ps = at(editor.model, s, scale);
        expect(dimNumbers(ps).length, s.name).toBeGreaterThan(4);
        expect([s.name, numberClashes(ps, scale)]).toEqual([s.name, []]);
        expect([s.name, overDrawing(editor.model, ps, scale)]).toEqual([s.name, []]);
      }
    });

  it(`${T}: ani na listu a po otočení kresby se čísla nekryjí`, () => {
    const { editor, run } = sceneEditor('vykres-linky');
    const [sheet] = Object.values(editor.model.sheets);
    if (!sheet) throw new Error('chybí list');
    for (const rotation of [0, 90, 180, 270]) {
      for (const d of sheet.drawings)
        if (d.source.kind !== 'view3d')
          run('sheet.rotateDrawing', { sheetId: sheet.id, drawingId: d.id, rotation });
      for (const p of composeSheet(editor.model, sheet.id)?.drawings ?? [])
        if (p.content)
          expect(numberClashes(p.content.primitives, p.content.scale), `${rotation}°`).toEqual([]);
    }
  });

  it(`${T}: čelo má dole dílce, skříně a celek, nahoře horní skříňky; boky sousedů jsou jedno číslo`, () => {
    const all = rows(line('front'), false).map((r) => r.texts);
    // Horní řada je kratší než spodní, má tedy i svou celkovou délku (fronta-nalezu ZN2812-3).
    expect(all).toEqual([
      ['2450'],
      ['700', '700', '600', '450'],
      ['18', '664', '2×18', '664', '18', '600', '18', '414', '18'],
      ['18', '564', '2×18', '764', '2×18', '564', '2×18', '414', '2×18', '564', '18'],
      ['600', '800', '600', '450', '600'],
      ['3050'],
    ]);
  });

  it(`${T}: svisle jsou řady jen po stranách, výšky skříní a desky na sebe navazují a stejná míra je jednou`, () => {
    const s = line('front');
    const up = dims(s).filter((d) => d.vertical);
    const spans = up.map((d) => `${d.a.y}–${d.b.y}`);
    expect(spans.filter((x, i) => spans.indexOf(x) !== i)).toEqual([]);
    const left = [...new Set(up.map((d) => d.a.x))].filter((x) => x < 0).sort((p, q) => p - q);
    const texts = rows(s, true);
    expect(texts.find((r) => r.at === left[0])?.texts).toEqual(['2170']);
    expect(texts.find((r) => r.at === left[1])?.texts).toEqual(['862', '38', '550', '720']);
  });

  it(`${T}: bok a řez kótují jen skříně, které jsou vidět; půdorys má hloubku horních i spodních`, () => {
    const [left, top] = [rows(line('left'), false), rows(line('top'), true)].map((r) =>
      r.map((x) => x.texts),
    );
    expect(left).toContainEqual(['320']);
    expect(left).toContainEqual(['580']);
    expect(left).toHaveLength(5);
    expect(top).toContainEqual(['320']);
    expect(top).toContainEqual(['580']);
  });

  it(`${T}: jedna kóta společné řady jde smazat, Zpět ji vrátí a Obnovit také`, () => {
    const { editor, run } = drawn('vykres-linky');
    const s = pieceSections(editor.model, Object.keys(editor.model.pieceDrawings)[0] as string).find(
      (x) => x.piece.side === 'front',
    );
    if (!s) throw new Error('chybí čelo');
    const now = () => dims(s, editor.model);
    const before = now();
    const ids = before.map((d) => `${d.cabinetId}/${d.key}`);
    expect(new Set(ids).size).toBe(ids.length);
    for (const text of ['3050', '2×18', '564', '550', '800']) {
      const d = before.find(
        (x) => (x.text ?? String(Math.round(Math.hypot(x.b.x - x.a.x, x.b.y - x.a.y)))) === text,
      );
      if (!d) throw new Error(`chybí kóta ${text}`);
      run('cabinet.hideAutoDims', { cabinetId: d.cabinetId, keys: [d.key] });
      expect(now().map((x) => `${x.cabinetId}/${x.key}`)).toEqual(
        ids.filter((x) => x !== `${d.cabinetId}/${d.key}`),
      );
      editor.undo();
      expect(now()).toEqual(before);
    }
    const [d] = before;
    if (!d) throw new Error('chybí kóta');
    run('cabinet.hideAutoDims', { cabinetId: d.cabinetId, keys: [d.key] });
    // Smazaná kóta zůstane smazaná i po změně sousední skříně.
    const other = Object.keys(editor.model.cabinets).find((id) => id !== d.cabinetId);
    run('cabinet.setCorpus', { cabinetId: other, depth: 540 });
    expect(now().some((x) => x.cabinetId === d.cabinetId && x.key === d.key)).toBe(false);
    run('cabinet.resetAutoDims', { cabinetId: d.cabinetId });
    expect(now().some((x) => x.cabinetId === d.cabinetId && x.key === d.key)).toBe(true);
  });

  it(`${T}: vypnuté kóty po dílcích společné řady schovají; běžný řez má dál kóty každé skříně zvlášť`, () => {
    const { editor, run } = drawn('vykres-linky');
    const s = Object.values(editor.model.sections).find((x) => x.piece?.side === 'front');
    run('cabinet.setViewChains', { sectionId: s?.id, chains: false });
    expect(drawSection(editor.model, s?.id as string).primitives.filter(isAuto)).toEqual([]);
    const [plain] = run('section.create', {
      ...{ start: { x: 400, y: 1500 }, end: { x: 4000, y: 1500 }, depth: 2000 },
    });
    run('cabinet.setViewChains', { sectionId: plain, chains: true });
    const keys = dims(editor.model.sections[plain as string] as Section, editor.model).map((d) => d.key);
    expect(keys.filter((k) => k === 'čelo:celková-v/0')).toHaveLength(8);
    expect(keys.some((k) => /linka|sestava/.test(k))).toBe(false);
  });
});
