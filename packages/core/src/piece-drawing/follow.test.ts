// Výkres kusu za kusem (kontrola rozdílu 2026-12-26): výška, předání stejnému kusu, přenos ve skupině, šablona,
// kopie pohledu a neviditelné značky v půdorysu domu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { Model } from '../model/types.ts';
import { sectionDimPoints } from '../section-dim/points.ts';
import { sectionOnStorey } from '../section/mark.ts';
import { packStandards } from '../standards/package.ts';
import { templateModel } from '../template/strip.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { pieceSections, pieceViewIds } from './names.ts';

const P = 'připomínka 2026-12-26, výkres kusu';

const box = (f: Fixture, x: number, more: object = {}) =>
  f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(x, 900), width: 900, height: 2000, depth: 500, shelves: 2 },
    ...more,
  })[0] as string;
const errors = (m: Model) => checkIntegrity(m).filter((i) => i.severity === 'error');
const front = (f: Fixture, id: string) => pieceViewIds(f.model, id).front as string;
const shelf = (f: Fixture, id: string) =>
  f.model.cabinets[id]!.boards.find((b) => b.role.startsWith('shelf'))!.id;

/** Kóta přes šířku skříně a od spodku k polici v čele, text v čele. */
function annotate(f: Fixture, id: string) {
  const sectionId = front(f, id);
  const side = (s: string) => ({ kind: 'side', elementId: id, side: s });
  const [wide] = f.run('sectionDim.create', { sectionId, a: side('left'), b: side('right'), offset: -300 });
  const board = { kind: 'board', cabinetId: id, boardId: shelf(f, id), edge: 'top' };
  const [high] = f.run('sectionDim.create', {
    ...{ sectionId, offset: -200 },
    ...{ a: { kind: 'board', cabinetId: id, boardId: shelf(f, id), edge: 'bottom' }, b: board },
  });
  const [text] = f.run('draft.create', {
    sectionId,
    shape: { kind: 'text', at: { x: 100, y: 1000 }, text: 'dub', height: 2.5 },
  });
  return { sectionId, wide: wide!, high: high!, text: text! };
}
const textY = (f: Fixture, id: string) => {
  const s = f.model.drafts[id]!.shape;
  return s.kind === 'text' ? s.at.y : NaN;
};

describe('výkres kusu – jde za kusem', () => {
  it(`${P} 3: kus zvednutý nad podlahu bere texty, vodorovné kóty i kresbu na listu s sebou`, () => {
    const f = fixture();
    const id = box(f, 0);
    const [d] = f.run('pieceDrawing.create', { targetId: id });
    const a = annotate(f, id);
    const [sheetId] = f.run('pieceDrawing.place', { drawingId: d });
    const anchor = () =>
      f.model.sheets[sheetId!]!.drawings.find((x) => x.source.id === a.sectionId)!.anchor.y;
    const was = [textY(f, a.text), f.model.sectionDims[a.wide]!.offset, anchor()];
    f.run('selection.move', { cabinetIds: [id], vector: { x: 0, y: 0, z: 400 } });
    expect(f.model.cabinets[id]!.elevation).toBe(400);
    const now = [textY(f, a.text), f.model.sectionDims[a.wide]!.offset, anchor()];
    expect(now.map((v, i) => v - was[i]!)).toEqual([400, 400, 400]);
  });

  it(`${P} 6: smazaný kus předá výkres stejnému kusu i s kótami k dílcům a okrajům`, () => {
    const f = fixture();
    const [first, second] = [box(f, 0), box(f, 3000, { angle: 30 })];
    f.run('selection.move', { cabinetIds: [second], vector: { x: 0, y: 0, z: 100 } });
    const [d] = f.run('pieceDrawing.create', { targetId: first });
    const a = annotate(f, first);
    const r = f.editor.execute('selection.delete', { cabinetIds: [first] });
    expect(r.ok && r.notes?.join(' ')).toMatch(/zůstal i s kótami/);
    expect(f.model.pieceDrawings[d!]!.targetId).toBe(second);
    for (const x of [a.wide, a.high]) {
      const dim = f.model.sectionDims[x]!;
      expect(JSON.stringify([dim.a, dim.b])).not.toContain(first);
      expect(sectionDimPoints(f.model, f.model.sections[dim.sectionId]!, dim)).not.toBeNull();
    }
    expect(textY(f, a.text)).toBe(1100);
    expect(errors(f.model)).toEqual([]);
  });

  it(`${P} 6: kóta smazaná zároveň s kusem se dalšímu kusu nevrátí`, () => {
    const f = fixture();
    const [first, second] = [box(f, 0), box(f, 3000)];
    f.run('pieceDrawing.create', { targetId: first });
    const a = annotate(f, first);
    f.run('selection.delete', { cabinetIds: [first], levelDimIds: [a.wide] });
    expect(f.model.sectionDims[a.wide]).toBeUndefined();
    expect(f.model.sectionDims[a.high]).toBeDefined();
    expect(front(f, second)).toBe(a.sectionId);
  });

  it(`${P} 6: změna jedné instance skupiny nechá výkres i kóty kusu v druhé instanci`, () => {
    const f = fixture();
    const [first, extra] = [box(f, 0), box(f, 1500, { width: 600 })];
    const wall = f.line(vec(0, 0), vec(4000, 0));
    const [groupId] = f.run('group.create', { memberIds: [wall, first, extra], name: 'Sestava' });
    f.run('group.copy', { groupId, vector: { x: 0, y: 4000 } });
    const copy = Object.values(f.model.groups).find((g) => g.id !== groupId)!;
    const twin = copy.memberIds.find((id) => f.model.cabinets[id]?.boards.length && f.model.cabinets[id]!.position.x < 1000)!; // prettier-ignore
    const [d] = f.run('pieceDrawing.create', { targetId: twin });
    const a = annotate(f, twin);
    f.run('selection.move', { cabinetIds: [extra], vector: { x: 200, y: 0 } });
    expect(f.model.cabinets[twin]).toBeUndefined();
    const now = f.model.pieceDrawings[d!]!.targetId;
    expect(f.model.groups[copy.id]!.memberIds).toContain(now);
    expect([a.wide, a.high, a.text].map((x) => !!(f.model.sectionDims[x] ?? f.model.drafts[x]))).toEqual([true, true, true]); // prettier-ignore
    expect(errors(f.model)).toEqual([]);
  });

  it(`${P} 6: šablona bez prvků výkres kusu ani jeho 3D pohled nenese`, () => {
    const f = fixture();
    f.run('pieceDrawing.create', { targetId: box(f, 0), view3d: true });
    const m = templateModel(f.model);
    expect(m.pieceDrawings).toEqual({});
    expect(Object.values(m.views3d).filter((v) => v.piece)).toEqual([]);
    expect(errors(m)).toEqual([]);
    const pkg = packStandards(f.model, fixture().model);
    expect(Object.values(pkg.model.views3d).filter((v) => v.piece)).toEqual([]);
  });

  it(`${P} 2: řez výkresu kusu není v půdorysu domu vidět ani vybrat`, () => {
    const f = fixture();
    const [d] = f.run('pieceDrawing.create', { targetId: box(f, 0) });
    const cut = pieceSections(f.model, d!).find((s) => s.kind === 'section')!;
    expect(sectionOnStorey(f.model, cut, f.storeyId)).toBe(false);
  });

  it(`${P} 5: kopie pohledu drží zadaný název a řez dostane další písmeno výkresu`, () => {
    const f = fixture();
    const id = box(f, 0);
    const [d] = f.run('pieceDrawing.create', { targetId: id });
    const cut = pieceSections(f.model, d!).find((s) => s.kind === 'section')!;
    const [copy] = f.run('section.duplicate', { sectionId: cut.id, name: 'Detail soklu' });
    f.run('selection.move', { cabinetIds: [id], vector: { x: 500, y: 0 } });
    expect([f.model.sections[copy!]!.name, f.model.sections[copy!]!.mark]).toEqual(['Detail soklu', 'B']);
  });
});
