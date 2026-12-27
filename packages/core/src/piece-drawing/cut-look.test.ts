// Poloha a směr řezu výkresu kusu (připomínka uživatele 2026-12-27: „nemůžu nastavit, kde řez bude, a nevím, kam směřuje“).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { sectionFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { drawPieceCuts } from './cut-marks.ts';
import { pieceCutAt, pieceCutPlace, pieceCutPosition, snapPieceCut } from './cut-pick.ts';
import { pieceSections } from './names.ts';
import type { PieceViewSide } from './types.ts';

const P = 'připomínka 2026-12-27 / řez výkresu kusu';

function rig(angle = 30, cut: object | null = null) {
  const f = fixture();
  const [id = ''] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(1000, 1000), angle, width: 1000, height: 2000, depth: 600 },
    shelves: 0,
  });
  f.run('cabinet.addInside', { cabinetId: id, kind: 'railPullout', point: { x: 500, z: 1700 } });
  if (cut) f.run('cabinet.setEditorCut', { cabinetId: id, ...cut });
  const [d = ''] = f.run('pieceDrawing.create', {
    targetId: id,
    sides: ['top', 'front', 'section', 'sectionLong', 'sectionPlan'],
  });
  const view = (side: PieceViewSide) => pieceSections(f.model, d).find((s) => s.piece.side === side)!;
  return { f, id, d, view };
}

/** Hroty šipek značky řezu v pohledu proti patě: vektor na výkrese. */
function arrows(r: ReturnType<typeof rig>, on: PieceViewSide, cut: PieceViewSide) {
  const prims = drawPieceCuts(r.f.model, r.view(on)).find((x) => x.cutId === r.view(cut).id)?.prims ?? [];
  return prims.flatMap((p) => {
    if (p.kind !== 'line' || p.source.role !== 'šipka řezu') return [];
    const [a, b] = p.points;
    return [[Math.sign(Math.round(b!.x - a!.x)), Math.sign(Math.round(b!.y - a!.y))]];
  });
}

describe(P, () => {
  it(`${P}: nový výkres převezme polohu a směr řezu z editoru nábytku`, () => {
    const right = rig(30, { at: 320, look: 'right' });
    expect(right.view('section').piece).toMatchObject({ at: 320, look: 'right' });
    // Bez posunutí jde řez tam, kde ho ukazuje editor: 60 % přihrádky, pohled doleva.
    const own = rig();
    expect(own.view('section').piece).toMatchObject({ look: 'left' });
    expect(own.view('section').piece.at).toBeCloseTo(596, 0);
  });

  it.each([
    ['front', 'section', [-1, 0], [1, 0], 'right'],
    ['top', 'section', [-1, 0], [1, 0], 'right'],
    ['top', 'sectionLong', [0, 1], [0, -1], 'front'],
  ] as const)(`${P}: v pohledu %s ukáže šipka řezu %s směr a otočí se s ním`, (on, side, was, now, look) => {
    const r = rig();
    expect(arrows(r, on, side)).toEqual([was, was]);
    r.f.run('pieceDrawing.setCut', { sectionId: r.view(side).id, look });
    expect(arrows(r, on, side)).toEqual([now, now]);
    const f = sectionFrame(r.view(side));
    const a = (30 * Math.PI) / 180;
    const [x, y] = [f.look.x * Math.cos(a) + f.look.y * Math.sin(a), f.look.y * Math.cos(a) - f.look.x * Math.sin(a)]; // prettier-ignore
    expect([Math.round(x) + 0, Math.round(y) + 0]).toEqual(now);
  });

  it(`${P}: výsuvná tyč je v řezu vidět, po otočení směrem od ní ne; text na výkrese zůstane na místě`, () => {
    const r = rig(0, { at: 700, look: 'left' });
    const sectionId = r.view('section').id;
    const lines = () => drawSection(r.f.model, sectionId).primitives.filter((p) => p.kind === 'line').length;
    const [text = ''] = r.f.run('draft.create', {
      sectionId,
      shape: { kind: 'text', at: vec(100, 1000), text: 'dub', height: 2.5 },
    });
    const at = JSON.stringify(r.f.model.drafts[text]?.shape);
    const seen = lines();
    r.f.run('pieceDrawing.setCut', { sectionId, look: 'right' });
    expect(lines()).toBeLessThan(seen);
    expect(JSON.stringify(r.f.model.drafts[text]?.shape)).toBe(at);
    expect(r.view('section').piece.at).toBe(700);
  });

  it(`${P}: posun drží směr, směr drží polohu a vodorovný řez se otočit nedá`, () => {
    const r = rig();
    const id = r.view('section').id;
    r.f.run('pieceDrawing.setCut', { sectionId: id, look: 'right' });
    r.f.run('pieceDrawing.setCut', { sectionId: id, at: 250 });
    expect(r.view('section').piece).toMatchObject({ at: 250, look: 'right' });
    r.f.run('selection.move', { cabinetIds: [r.id], vector: { x: 500, y: 0 } });
    expect(r.view('section').piece).toMatchObject({ at: 250, look: 'right' });
    const plan = r.f.editor.execute('pieceDrawing.setCut', {
      sectionId: r.view('sectionPlan').id,
      look: 'back',
    });
    expect(!plan.ok && plan.error.message).toMatch(/vždy dolů/);
    const none = r.f.editor.execute('pieceDrawing.setCut', { sectionId: id });
    expect(none.ok).toBe(false);
  });

  it.each([
    ['front', 'section'],
    ['top', 'section'],
    ['top', 'sectionLong'],
    ['front', 'sectionPlan'],
  ] as const)(`${P}: značka v pohledu %s se chytí za čáru i šipku a tah dá polohu řezu %s`, (on, side) => {
    const r = rig();
    const m = r.f.model;
    const [view, cut] = [r.view(on), r.view(side)];
    const prims = drawPieceCuts(m, view).find((x) => x.cutId === cut.id)!.prims;
    const arrow = prims.find((p) => p.kind === 'fill')!;
    const tip = arrow.kind === 'fill' ? arrow.polygon[0]! : vec(0, 0);
    expect(pieceCutAt(m, view.id, tip, 5)).toEqual({ cutId: cut.id, part: 'arrow' });
    const thick = prims.find((p) => p.kind === 'line' && p.source.role === 'značka řezu')!;
    const [a, b] = thick.kind === 'line' ? thick.points : [];
    const mid = vec((a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
    expect(pieceCutAt(m, view.id, mid, 5)).toEqual({ cutId: cut.id, part: 'line' });
    expect(pieceCutPosition(m, view, cut, mid)).toBeCloseTo(pieceCutPlace(m, cut)!, 1);
    expect(pieceCutAt(m, view.id, vec(mid.x + 400, mid.y + 400), 5)).toBeNull();
  });

  it(`${P}: tažený řez se přichytí ke středu kusu a přihrádky`, () => {
    const r = rig();
    r.f.run('cabinet.addInside', { cabinetId: r.id, kind: 'divider', point: { x: 500, z: 1000 } });
    const cut = r.view('section');
    expect(snapPieceCut(r.f.model, cut, 508, 20)).toBe(500);
    expect(snapPieceCut(r.f.model, cut, 420.26, 1)).toBe(420);
    expect(Math.round(snapPieceCut(r.f.model, cut, 245, 20))).not.toBe(245);
  });
});
