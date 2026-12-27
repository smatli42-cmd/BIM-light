// Výkres kusu v Pohledech (připomínka uživatele 2026-12-27 k výkresu linky: Projekt → Pohledy → Výkresy).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { organizerViews } from '../sheet/views.ts';
import { fixture } from '../testing/fixture.ts';
import { pieceSections, pieceViews3d } from './names.ts';
import { pieceViewRows } from './in-views.ts';

const P = 'připomínka 2026-12-27, výkres kusu / Projekt → Pohledy → Výkresy';

/** Skříň s výkresem (půdorys, čelo, bok, svislý řez, 3D) a řez domem. */
function setup() {
  const f = fixture();
  const [cabinet] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(1000, 1000), width: 900, height: 2000, depth: 500 },
    ...{ mark: 'S1', name: 'Skříň' },
  });
  const [cut] = f.run('section.create', { kind: 'section', points: [vec(-500, 1200), vec(3000, 1200)] });
  const [d] = f.run('pieceDrawing.create', { targetId: cabinet, view3d: true });
  const id = (side: string) => pieceSections(f.model, d!).find((s) => s.piece.side === side)!.id;
  const short = () => organizerViews(f.model).map((v) => v.piece?.short ?? v.name);
  return { f, cabinet: cabinet!, d: d!, cut: cut!, id, short, d3: pieceViews3d(f.model, d!)[0]!.id };
}

const ALL = ['půdorys', 'čelo', 'zleva', 'svislý řez A', '3D'];
const piece = (id: Id) => ({ source: { kind: 'pieceDrawing', id } });

describe(P, () => {
  it(`${P} 1: založení ani další pohled kusu do Pohledů nic nepřidá`, () => {
    const x = setup();
    x.f.run('pieceDrawing.addView', { drawingId: x.d, side: 'back' });
    expect(x.short()).toEqual([]);
  });

  it(`${P} 2: do Pohledů jde jeden pohled i celý kus, odebrat také; bez změny se model nemění`, () => {
    const x = setup();
    x.f.run('organizer.addView', { source: { kind: 'section', id: x.id('front') } });
    expect(x.short()).toEqual(['čelo']);
    x.f.run('organizer.addView', piece(x.d));
    expect(x.short()).toEqual(ALL);
    const full = x.f.model;
    x.f.run('organizer.addView', piece(x.d));
    expect(x.f.model.sections).toBe(full.sections);
    x.f.run('organizer.removeView', { source: { kind: 'view3d', id: x.d3 } });
    expect(x.short()).toEqual(ALL.slice(0, 4));
    x.f.run('organizer.removeView', piece(x.d));
    expect(x.short()).toEqual([]);
    expect(pieceViewRows(x.f.model, x.f.model.pieceDrawings[x.d]!)).toHaveLength(5);
    const copy = x.f.editor.execute('organizer.addView', { ...piece(x.d), copy: true });
    expect(!copy.ok && copy.error.message).toMatch(/jednoho pohledu/);
    const none = x.f.editor.execute('organizer.addView', piece('neni'));
    expect(none.ok).toBe(false);
  });

  it(`${P} 3: Na list zařadí položené pohledy mezi Pohledy, jedním krokem Zpět`, () => {
    const x = setup();
    const before = x.f.model;
    x.f.run('pieceDrawing.place', { drawingId: x.d });
    expect(x.short()).toEqual(ALL);
    x.f.editor.undo();
    expect(x.f.model).toBe(before);
  });

  it(`${P} 3: pohled odebraný z Pohledů se při doplnění jiného pohledu na list nevrátí`, () => {
    const x = setup();
    const [sheetId] = x.f.run('pieceDrawing.place', { drawingId: x.d });
    x.f.run('organizer.removeView', { source: { kind: 'section', id: x.id('left') } });
    x.f.run('pieceDrawing.addView', { drawingId: x.d, side: 'back' });
    x.f.run('pieceDrawing.place', { drawingId: x.d, sheetId });
    expect(x.short()).toEqual(['půdorys', 'čelo', 'svislý řez A', 'zezadu', '3D']);
    expect(x.f.model.sheets[sheetId!]?.drawings).toHaveLength(6);
  });

  it(`${P} 3: na list jdou i jen vybrané pohledy (viewIds), cizí pohled příkaz odmítne`, () => {
    const x = setup();
    const viewIds = [x.id('front'), x.id('top')];
    const [sheetId] = x.f.run('pieceDrawing.place', { drawingId: x.d, viewIds });
    expect(x.f.model.sheets[sheetId!]?.drawings.map((d) => d.source.id)).toEqual(viewIds);
    expect(x.short()).toEqual(['půdorys', 'čelo']);
    const bad = x.f.editor.execute('pieceDrawing.place', { drawingId: x.d, viewIds: [x.cut] });
    expect(!bad.ok && bad.error.message).toMatch(/nepatří/);
  });

  it(`${P} 3: jeden pohled kusu na list (sheet.place) je i v Pohledech, řez domem se nezařadí`, () => {
    const x = setup();
    const [sheetId] = x.f.run('sheet.place', { source: { kind: 'section', id: x.id('front') } });
    x.f.run('sheet.place', { sheetId, source: { kind: 'view3d', id: x.d3 } });
    x.f.run('sheet.place', { sheetId, source: { kind: 'section', id: x.cut } });
    expect(x.short()).toEqual(['čelo', '3D']);
    expect(x.f.model.sections[x.cut]?.inViews).toBeUndefined();
  });

  it(`${P} 4: pohledy kusu jsou pohromadě pod jeho názvem i vedle řezů domu a druhého kusu`, () => {
    const x = setup();
    const [other] = x.f.run('cabinet.create', {
      ...{ storeyId: x.f.storeyId, point: vec(3000, 1000), width: 600, height: 700, depth: 400 },
      ...{ mark: 'A1', name: 'Komoda' },
    });
    const [d2] = x.f.run('pieceDrawing.create', { targetId: other, sides: ['front', 'right'] });
    for (const id of [x.d, d2!]) x.f.run('organizer.addView', piece(id));
    x.f.run('organizer.addView', { source: { kind: 'section', id: x.cut } });
    const list = organizerViews(x.f.model);
    expect(list.map((v) => v.piece?.name ?? '')).toEqual(['', ...Array(2).fill('A1 Komoda'), ...ALL.map(() => 'S1 Skříň')]); // prettier-ignore
    expect(x.short().slice(1, 3)).toEqual(['čelo', 'zprava']);
    expect(list[1]?.name).toBe('A1 Komoda – čelo');
  });

  it(`${P} 4: přejmenovaný pohled drží svůj název, kopie je bez jména kusu`, () => {
    const x = setup();
    x.f.run('section.rename', { sectionId: x.id('left'), name: 'Bok u okna' });
    x.f.run('section.duplicate', { sectionId: x.id('front') });
    const rows = pieceViewRows(x.f.model, x.f.model.pieceDrawings[x.d]!).map((r) => r.short);
    expect(rows).toEqual(['půdorys', 'čelo', 'Bok u okna', 'svislý řez A', 'čelo (2)', '3D']);
  });

  it(`${P} 4: kopie pohledů mají krátký název i po přejmenování výkresu kusu`, () => {
    const x = setup();
    for (const side of ['left', 'section']) x.f.run('section.duplicate', { sectionId: x.id(side) });
    x.f.run('view3d.create', { fromViewId: x.d3 });
    x.f.run('pieceDrawing.update', { drawingId: x.d, name: 'Šatní skříň' });
    const rows = pieceViewRows(x.f.model, x.f.model.pieceDrawings[x.d]!).map((r) => r.short);
    expect(rows).toEqual([...ALL.slice(0, 4), 'zleva (2)', 'svislý řez A (2)', '3D', '3D (2)']);
  });

  it.each(['vykres-linky', 'vykres-kusu'])(`${P} 5: ukázka %s má vše z listů i v Pohledech`, (key) => {
    const m = buildSample(findSample(key)!, sequentialIds());
    const views = new Set(organizerViews(m).map((v) => v.id));
    const placed = Object.values(m.sheets).flatMap((s) => s.drawings.map((d) => d.source.id));
    expect(placed.length).toBeGreaterThan(4);
    expect(placed.filter((id) => !views.has(id))).toEqual([]);
  });
});
